import { z } from "zod";

/** Vai trò tài khoản: tài khoản đầu tiên là `admin`, tài khoản Admin tạo sau mặc định `member`. */
export const ROLES = ["admin", "member"] as const;
export const RoleSchema = z.enum(ROLES).meta({ id: "Role" });
export type Role = z.infer<typeof RoleSchema>;

/** Quy tắc độ mạnh mật khẩu (docs/auth-account-rules.md, quy tắc 4). */
export const PASSWORD_MIN_LENGTH = 10;
/** Trần độ dài, khớp giới hạn mặc định của Better Auth. */
export const PASSWORD_MAX_LENGTH = 128;
export const WEAK_PASSWORD_MESSAGE = "Mật khẩu cần ít nhất 10 ký tự, gồm cả chữ và số.";

/**
 * Mật khẩu mới: ít nhất 10 ký tự, có ít nhất một chữ cái (kể cả chữ có dấu) và một chữ số.
 * Chỉ Admin có mật khẩu: dùng cho seed Admin và đổi mật khẩu, ở cả web lẫn API.
 */
export const PasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, WEAK_PASSWORD_MESSAGE)
  .max(PASSWORD_MAX_LENGTH, `Mật khẩu dài tối đa ${PASSWORD_MAX_LENGTH} ký tự.`)
  .regex(/\p{L}/u, WEAK_PASSWORD_MESSAGE)
  .regex(/\p{Nd}/u, WEAK_PASSWORD_MESSAGE)
  .meta({ id: "Password" });

/** Người dùng của phiên hiện tại, trả về từ `GET /api/me`. */
export const SessionUserSchema = z
  .object({
    id: z.string().min(1),
    email: z.email(),
    name: z.string().min(1),
    role: RoleSchema,
    /** Tài khoản cũ đang dùng mật khẩu tạm Admin đặt: phải đổi trước khi dùng tiếp. */
    mustChangePassword: z.boolean(),
    /** Đã đăng ký ít nhất một passkey. */
    hasPasskey: z.boolean(),
  })
  .meta({ id: "SessionUser" });
export type SessionUser = z.infer<typeof SessionUserSchema>;

/** Phản hồi `GET /api/me`. */
export const MeResponseSchema = z.object({ user: SessionUserSchema }).meta({ id: "MeResponse" });
export type MeResponse = z.infer<typeof MeResponseSchema>;

/**
 * Thân `POST /api/me/password`. Thành công trả `204 No Content`: mật khẩu mới có hiệu lực, mọi phiên
 * khác bị thu hồi (giữ phiên hiện tại) và `mustChangePassword` về `false`; client đọc lại `GET /api/me`
 * nếu cần. Sai mật khẩu hiện tại trả `400 WRONG_CURRENT_PASSWORD`, mật khẩu mới yếu trả `400 WEAK_PASSWORD`.
 */
export const ChangePasswordRequestSchema = z
  .object({
    currentPassword: z.string().min(1, "Nhập mật khẩu hiện tại."),
    newPassword: PasswordSchema,
  })
  .refine((body) => body.newPassword !== body.currentPassword, {
    message: "Mật khẩu mới phải khác mật khẩu hiện tại.",
    path: ["newPassword"],
  })
  .meta({ id: "ChangePasswordRequest" });
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequestSchema>;

/** Mã trong link mời: 32 byte ngẫu nhiên mã hoá base64url, không đệm (43 ký tự). */
export const InviteTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/, "Link mời không còn dùng được. Hãy nhờ Admin gửi link mới.")
  .meta({ id: "InviteToken" });

/**
 * Thân `POST /api/auth/invite/accept` (không cần phiên). Mã hợp lệ thì link bị đánh dấu đã dùng, phản
 * hồi đặt cookie phiên (và header `set-auth-token` cho client bearer) rồi trả `200 AcceptInviteResponse`.
 * Mã sai, hết hạn, đã dùng hay đã bị thay đều trả `410 INVITE_INVALID`.
 */
export const AcceptInviteRequestSchema = z.object({ token: InviteTokenSchema }).meta({ id: "AcceptInviteRequest" });
export type AcceptInviteRequest = z.infer<typeof AcceptInviteRequestSchema>;

/** Phản hồi `200` của `POST /api/auth/invite/accept`: người vừa vào, để chào và chuyển tới bước tạo passkey. */
export const AcceptInviteResponseSchema = z
  .object({ user: z.object({ id: z.string().min(1), name: z.string().min(1) }) })
  .meta({ id: "AcceptInviteResponse" });
export type AcceptInviteResponse = z.infer<typeof AcceptInviteResponseSchema>;

/** Mã lỗi riêng của đăng nhập, phân quyền và quản lý tài khoản. */
export const AUTH_ERROR_CODES = [
  "INVALID_CREDENTIALS",
  "ACCOUNT_LOCKED",
  "PASSWORD_CHANGE_REQUIRED",
  "PASSKEY_REQUIRED",
  "WEAK_PASSWORD",
  "INVITE_INVALID",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "WRONG_CURRENT_PASSWORD",
  "MEMBER_NOT_FOUND",
  "CANNOT_INVITE_ADMIN",
  "LAST_PASSKEY",
  "EMAIL_TAKEN",
] as const;
export const AuthErrorCodeSchema = z.enum(AUTH_ERROR_CODES).meta({ id: "AuthErrorCode" });
export type AuthErrorCode = z.infer<typeof AuthErrorCodeSchema>;

/** Mã HTTP đi kèm từng mã lỗi. */
export const AUTH_ERROR_STATUS: Record<AuthErrorCode, number> = {
  INVALID_CREDENTIALS: 401,
  ACCOUNT_LOCKED: 423,
  PASSWORD_CHANGE_REQUIRED: 403,
  PASSKEY_REQUIRED: 403,
  WEAK_PASSWORD: 400,
  INVITE_INVALID: 410,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  WRONG_CURRENT_PASSWORD: 400,
  MEMBER_NOT_FOUND: 404,
  CANNOT_INVITE_ADMIN: 400,
  LAST_PASSKEY: 400,
  EMAIL_TAKEN: 409,
};

/** Lời hiển thị mặc định; `ACCOUNT_LOCKED` và lần thử cuối có lời riêng bên dưới. */
export const AUTH_ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  INVALID_CREDENTIALS: "Email hoặc mật khẩu không đúng.",
  ACCOUNT_LOCKED: "Tài khoản tạm khoá do nhập sai nhiều lần. Vui lòng thử lại sau.",
  PASSWORD_CHANGE_REQUIRED: "Bạn cần đặt mật khẩu mới trước khi tiếp tục.",
  PASSKEY_REQUIRED: "Bạn cần tạo passkey trước khi tiếp tục.",
  WEAK_PASSWORD: WEAK_PASSWORD_MESSAGE,
  INVITE_INVALID: "Link mời không còn dùng được. Hãy nhờ Admin gửi link mới.",
  UNAUTHENTICATED: "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  WRONG_CURRENT_PASSWORD: "Mật khẩu hiện tại không đúng.",
  MEMBER_NOT_FOUND: "Không tìm thấy thành viên này trong gia đình.",
  CANNOT_INVITE_ADMIN: "Tài khoản Admin đăng nhập bằng mật khẩu hoặc passkey, không dùng link mời.",
  LAST_PASSKEY: "Bạn cần giữ ít nhất một passkey để đăng nhập.",
  EMAIL_TAKEN: "Email này đã có tài khoản trong gia đình.",
};

/** Số phút còn khoá, làm tròn lên: 690 giây hiển thị 12 phút. */
export function retryAfterMinutes(retryAfterSeconds: number): number {
  return Math.max(1, Math.ceil(retryAfterSeconds / 60));
}

/** Lời cho `ACCOUNT_LOCKED`, ví dụ "… Thử lại sau 12 phút.". */
export function accountLockedMessage(retryAfterSeconds: number): string {
  return `Tài khoản tạm khoá do nhập sai nhiều lần. Thử lại sau ${retryAfterMinutes(retryAfterSeconds)} phút.`;
}

/** Lời cho `INVALID_CREDENTIALS`, thêm cảnh báo khi chỉ còn 1 lần thử. */
export function invalidCredentialsMessage(attemptsRemaining?: number): string {
  return attemptsRemaining === 1
    ? "Email hoặc mật khẩu không đúng. Còn 1 lần thử trước khi tài khoản bị khoá 15 phút."
    : AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS;
}

/** Thông tin thêm của lỗi đăng nhập. */
export const AuthErrorDetailsSchema = z
  .object({
    /** Số giây còn khoá; có với `ACCOUNT_LOCKED` (phản hồi kèm header `Retry-After` cùng giá trị). */
    retryAfterSeconds: z.number().int().positive().optional(),
    /**
     * Số lần thử còn lại trước khi bị khoá; có với `INVALID_CREDENTIALS` sau mỗi lần sai mật khẩu.
     * Email không tồn tại được đếm y hệt một tài khoản thật, nên trường này không cho biết email có tồn tại.
     */
    attemptsRemaining: z.number().int().min(0).optional(),
  })
  .meta({ id: "AuthErrorDetails" });
export type AuthErrorDetails = z.infer<typeof AuthErrorDetailsSchema>;

/**
 * Thân lỗi đăng nhập và phân quyền, cùng khuôn `{ error: { code, message, details? } }` với
 * `ApiErrorSchema`; khác ở danh sách mã và `details` là đối tượng thay vì danh sách trường sai.
 */
export const AuthApiErrorSchema = z
  .object({
    error: z.object({
      code: AuthErrorCodeSchema,
      message: z.string().min(1),
      details: AuthErrorDetailsSchema.optional(),
    }),
  })
  .refine((body) => body.error.code !== "ACCOUNT_LOCKED" || body.error.details?.retryAfterSeconds !== undefined, {
    message: "ACCOUNT_LOCKED phải kèm details.retryAfterSeconds",
    path: ["error", "details", "retryAfterSeconds"],
  })
  .meta({ id: "AuthApiError" });
export type AuthApiError = z.infer<typeof AuthApiErrorSchema>;
