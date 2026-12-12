// Link mời thành viên (docs/auth-account-rules.md, quy tắc 8 và 9). Mã gốc chỉ nằm trong link trả cho
// Admin; CSDL chỉ giữ SHA-256 của mã. Link dùng một lần, hết hạn sau 24 giờ, mỗi thành viên tối đa một
// link còn hiệu lực.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { InviteTokenSchema } from "@kinetiq/contracts";
import { memberInvite, type Database } from "@kinetiq/db";
import { and, eq, gt, isNull } from "drizzle-orm";

/** Thời gian sống của link mời. */
export const INVITE_TTL_MS = 24 * 60 * 60 * 1000;

/** Đường trang nhận link trên web; mã đi sau `#` nên không tới máy chủ khi ứng dụng chat xem trước link. */
export const INVITE_PAGE_PATH = "/moi";

/** Giao dịch hoặc kết nối Drizzle; các hàm dưới chạy được trong giao dịch của người gọi. */
type Executor = Pick<Database, "select" | "insert" | "update">;

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Mã mới: 32 byte ngẫu nhiên, base64url không đệm (43 ký tự). */
export function newInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

export function inviteUrl(webOrigin: string, token: string): string {
  return `${new URL(INVITE_PAGE_PATH, webOrigin).toString()}#${token}`;
}

/**
 * Tạo link mới cho `userId`: thu hồi link cũ còn chờ (chưa dùng, chưa thu hồi) rồi thêm link mới. Gọi trong
 * giao dịch để index unique một phần `member_invite_one_active_per_user_uidx` không bao giờ thấy hai link.
 */
export async function issueInvite(
  db: Executor,
  input: { userId: string; createdBy: string | null; now?: Date },
): Promise<{ token: string; expiresAt: Date }> {
  const now = input.now ?? new Date();
  await db
    .update(memberInvite)
    .set({ revokedAt: now })
    .where(and(eq(memberInvite.userId, input.userId), isNull(memberInvite.usedAt), isNull(memberInvite.revokedAt)));
  const token = newInviteToken();
  const expiresAt = new Date(now.getTime() + INVITE_TTL_MS);
  await db.insert(memberInvite).values({
    id: randomUUID(),
    userId: input.userId,
    tokenHash: hashInviteToken(token),
    createdBy: input.createdBy,
    createdAt: now,
    expiresAt,
  });
  return { token, expiresAt };
}

/**
 * Dùng link: một câu UPDATE có điều kiện nên hai lượt mở cùng lúc chỉ một lượt thắng. Trả mã người dùng,
 * hoặc `null` khi mã sai định dạng, không tồn tại, hết hạn, đã dùng hay đã bị thay (không phân biệt).
 */
export async function consumeInvite(db: Executor, token: string, now: Date = new Date()): Promise<string | null> {
  if (!InviteTokenSchema.safeParse(token).success) return null;
  const [row] = await db
    .update(memberInvite)
    .set({ usedAt: now })
    .where(
      and(
        eq(memberInvite.tokenHash, hashInviteToken(token)),
        isNull(memberInvite.usedAt),
        isNull(memberInvite.revokedAt),
        gt(memberInvite.expiresAt, now),
      ),
    )
    .returning({ userId: memberInvite.userId });
  return row?.userId ?? null;
}
