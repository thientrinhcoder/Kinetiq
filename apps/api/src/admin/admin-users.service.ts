import { Inject, Injectable } from "@nestjs/common";
import { MemberSummarySchema, type CreateMemberRequest, type MemberSummary } from "@kinetiq/contracts";
import { user, type Database } from "@kinetiq/db";
import { APIError } from "better-auth/api";
import { asc, eq, sql } from "drizzle-orm";
import type { Auth } from "../auth/auth.js";
import { AUTH, DATABASE } from "../auth/auth.module.js";
import { AuthApiException } from "../common/auth-api-exception.js";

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
};

function toMemberSummary(row: {
  id: string;
  email: string;
  name: string;
  role: string | null | undefined;
  mustChangePassword: boolean | null | undefined;
  createdAt: Date;
}): MemberSummary {
  return MemberSummarySchema.parse({
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    mustChangePassword: row.mustChangePassword ?? false,
    createdAt: row.createdAt.toISOString(),
  });
}

/** Admin xem danh sách và thêm thành viên (docs/auth-account-rules.md, quy tắc 1 và 3). */
@Injectable()
export class AdminUsersService {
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
   * Tạo thành viên vai trò `member` (vai trò mặc định của plugin admin) bằng `auth.api.createUser` (băm mật khẩu theo cấu hình Better Auth).
   * `mustChangePassword = true` nằm ngay trong câu INSERT tạo người dùng, nên không bao giờ có tài khoản
   * mới thiếu cờ. Email đã chuẩn hoá chữ thường ở hợp đồng; trùng thì `409 EMAIL_TAKEN`.
   */
  async createMember(input: CreateMemberRequest): Promise<MemberSummary> {
    const [existing] = await this.db.select({ id: user.id }).from(user).where(eq(user.email, input.email)).limit(1);
    if (existing) throw new AuthApiException("EMAIL_TAKEN");

    let createdId: string;
    try {
      const created = await this.auth.api.createUser({
        body: {
          email: input.email,
          name: input.name,
          password: input.temporaryPassword,
          // Không truyền `role`: plugin admin gán `defaultRole` là `member` (auth.ts); truyền tường minh
          // thì plugin đòi vai trò nằm trong bảng quyền mặc định của nó (`admin`, `user`).
          data: { mustChangePassword: true },
        },
      });
      createdId = created.user.id;
    } catch (error) {
      // Request song song cùng email lọt qua bước kiểm ở trên.
      if (isEmailTakenError(error)) throw new AuthApiException("EMAIL_TAKEN");
      throw error;
    }

    const [row] = await this.db.select(memberColumns).from(user).where(eq(user.id, createdId)).limit(1);
    if (!row) throw new Error(`Không đọc lại được người dùng vừa tạo (id ${createdId})`);
    return toMemberSummary(row);
  }
}
