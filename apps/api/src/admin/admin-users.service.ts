import { Inject, Injectable } from "@nestjs/common";
import {
  MemberSummarySchema,
  type CreateMemberRequest,
  type CreateMemberResponse,
  type IssueInviteResponse,
  type MemberInvite,
  type MemberSummary,
} from "@kinetiq/contracts";
import { account, session, user, type Database } from "@kinetiq/db";
import { APIError } from "better-auth/api";
import { and, asc, eq, sql } from "drizzle-orm";
import type { Auth } from "../auth/auth.js";
import { readAuthEnv } from "../auth/auth-env.js";
import { AUTH, DATABASE } from "../auth/auth.module.js";
import { CREDENTIAL_PROVIDER } from "../auth/sign-in-methods.js";
import { AuthApiException } from "../common/auth-api-exception.js";
import { inviteUrl, issueInvite } from "../invites/member-invites.js";

/** Mã lỗi Better Auth trả khi email đã có tài khoản. */
const BETTER_AUTH_EMAIL_TAKEN = "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL";
/** Mã SQLSTATE của Postgres khi vi phạm ràng buộc unique (hai request tạo cùng email chạy song song). */
const PG_UNIQUE_VIOLATION = "23505";

function sqlState(error: unknown): unknown {
  if (typeof error !== "object" || error === null) return undefined;
  const { code, cause } = error as { code?: unknown; cause?: unknown };
  if (code !== undefined) return code;
  // Drizzle bọc lỗi của driver pg trong `cause`.
  return typeof cause === "object" && cause !== null ? (cause as { code?: unknown }).code : undefined;
}

function isEmailTakenError(error: unknown): boolean {
  if (error instanceof APIError) {
    const body: unknown = error.body;
    return typeof body === "object" && body !== null && (body as { code?: unknown }).code === BETTER_AUTH_EMAIL_TAKEN;
  }
  return sqlState(error) === PG_UNIQUE_VIOLATION;
}

/** Các cột tạo nên `MemberSummary`. */
const memberColumns = {
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role,
  mustChangePassword: user.mustChangePassword,
  createdAt: user.createdAt,
  // Câu con viết tên bảng đầy đủ: Drizzle bỏ tên bảng khỏi cột khi chỉ select một bảng, nên `${user.id}`
  // trong câu con sẽ thành `"id"` và trỏ nhầm sang bảng của câu con.
  hasPasskey: sql<boolean>`exists(select 1 from "passkey" p where p."user_id" = "user"."id")`,
  inviteExpiresAt: sql<Date | string | null>`(
    select mi."expires_at" from "member_invite" mi
    where mi."user_id" = "user"."id" and mi."used_at" is null and mi."revoked_at" is null
  )`,
};

function toMemberSummary(row: {
  id: string;
  email: string;
  name: string;
  role: string | null | undefined;
  mustChangePassword: boolean | null | undefined;
  createdAt: Date;
  hasPasskey: boolean;
  /** Cột lấy qua câu `sql` con: driver pg trả chuỗi thay vì Date. */
  inviteExpiresAt: Date | string | null;
}): MemberSummary {
  return MemberSummarySchema.parse({
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    mustChangePassword: row.mustChangePassword ?? false,
    hasPasskey: row.hasPasskey,
    inviteExpiresAt: row.inviteExpiresAt === null ? null : new Date(row.inviteExpiresAt).toISOString(),
    createdAt: row.createdAt.toISOString(),
  });
}

/** Admin xem danh sách, thêm thành viên và cấp lại link mời (docs/auth-account-rules.md, quy tắc 1, 3, 8, 9). */
@Injectable()
export class AdminUsersService {
  private readonly webOrigin = readAuthEnv().webOrigin;

  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(DATABASE) private readonly db: Database,
  ) {}

  /** Mọi tài khoản trong gia đình: Admin trước, rồi theo thời điểm tạo tăng dần. */
  async listMembers(): Promise<MemberSummary[]> {
    const rows = await this.db
      .select(memberColumns)
      .from(user)
      .orderBy(sql`case when ${user.role} = 'admin' then 0 else 1 end`, asc(user.createdAt), asc(user.id));
    return rows.map(toMemberSummary);
  }

  /**
   * Tạo thành viên vai trò `member` (vai trò mặc định của plugin admin), không có mật khẩu, bằng
   * `auth.api.createUser`; rồi phát link mời đầu tiên. Email đã chuẩn hoá chữ thường ở hợp đồng; trùng
   * thì `409 EMAIL_TAKEN`. Nếu bước phát link lỗi, tài khoản vẫn còn và Admin cấp lại link được.
   */
  async createMember(input: CreateMemberRequest, adminUserId: string): Promise<CreateMemberResponse> {
    const [existing] = await this.db.select({ id: user.id }).from(user).where(eq(user.email, input.email)).limit(1);
    if (existing) throw new AuthApiException("EMAIL_TAKEN");

    let createdId: string;
    try {
      // Không truyền `role`: plugin admin gán `defaultRole` là `member` (auth.ts); truyền tường minh thì
      // plugin đòi vai trò nằm trong bảng quyền mặc định của nó (`admin`, `user`). Không truyền
      // `password`: Better Auth không tạo tài khoản credential.
      const created = await this.auth.api.createUser({ body: { email: input.email, name: input.name } });
      createdId = created.user.id;
    } catch (error) {
      // Request song song cùng email lọt qua bước kiểm ở trên.
      if (isEmailTakenError(error)) throw new AuthApiException("EMAIL_TAKEN");
      throw error;
    }

    const invite = await this.db.transaction((tx) => issueInvite(tx, { userId: createdId, createdBy: adminUserId }));
    return { user: await this.readMember(createdId), invite: this.toInvite(invite) };
  }

  /**
   * Quy tắc 9: link mới cho thành viên. Trong một giao dịch: thu hồi link cũ còn chờ, thêm link mới, thu
   * hồi mọi phiên của người đó, xoá mật khẩu (tài khoản cũ) và cờ `mustChangePassword`. Passkey giữ nguyên.
   */
  async issueMemberInvite(memberId: string, adminUserId: string): Promise<IssueInviteResponse> {
    const [target] = await this.db.select({ id: user.id, role: user.role }).from(user).where(eq(user.id, memberId)).limit(1);
    if (!target) throw new AuthApiException("MEMBER_NOT_FOUND");
    if (target.role === "admin") throw new AuthApiException("CANNOT_INVITE_ADMIN");

    const invite = await this.db.transaction(async (tx) => {
      const issued = await issueInvite(tx, { userId: target.id, createdBy: adminUserId });
      await tx.delete(session).where(eq(session.userId, target.id));
      await tx.delete(account).where(and(eq(account.userId, target.id), eq(account.providerId, CREDENTIAL_PROVIDER)));
      await tx.update(user).set({ mustChangePassword: false, updatedAt: new Date() }).where(eq(user.id, target.id));
      return issued;
    });
    return { user: await this.readMember(target.id), invite: this.toInvite(invite) };
  }

  private toInvite(issued: { token: string; expiresAt: Date }): MemberInvite {
    return { url: inviteUrl(this.webOrigin, issued.token), expiresAt: issued.expiresAt.toISOString() };
  }

  private async readMember(id: string): Promise<MemberSummary> {
    const [row] = await this.db.select(memberColumns).from(user).where(eq(user.id, id)).limit(1);
    if (!row) throw new Error(`Không đọc lại được người dùng (id ${id})`);
    return toMemberSummary(row);
  }
}
