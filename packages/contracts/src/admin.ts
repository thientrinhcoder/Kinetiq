import { z } from "zod";
import { RoleSchema } from "./auth.js";
import { IsoDateTimeSchema } from "./common.js";

/** Độ dài tối đa của họ tên thành viên (sau khi cắt khoảng trắng). */
export const MEMBER_NAME_MAX_LENGTH = 80;

/** Một tài khoản trong gia đình, trả về từ `GET /api/admin/users` và `POST /api/admin/users`. */
export const MemberSummarySchema = z
  .object({
    id: z.string().min(1),
    email: z.email(),
    name: z.string().min(1),
    role: RoleSchema,
    /** Tài khoản cũ đang dùng mật khẩu tạm Admin đặt, chưa đổi. */
    mustChangePassword: z.boolean(),
    /** Đã đăng ký ít nhất một passkey. */
    hasPasskey: z.boolean(),
    /**
     * Hạn của link mời chưa dùng, chưa bị thay (có thể đã quá hạn); `null` khi không có link nào đang chờ.
     * Ví dụ `2026-12-12T13:30:00.000Z`.
     */
    inviteExpiresAt: IsoDateTimeSchema.nullable(),
    /** Thời điểm tạo, ISO 8601, ví dụ `2026-12-07T08:30:00.000Z`. */
    createdAt: IsoDateTimeSchema,
  })
  .meta({ id: "MemberSummary" });
export type MemberSummary = z.infer<typeof MemberSummarySchema>;

/**
 * Thân `POST /api/admin/users`: Admin thêm thành viên. Tài khoản mới luôn có vai trò `member` và không
 * có mật khẩu; thân có trường lạ (kể cả `role`, `password`) bị từ chối `400 VALIDATION_FAILED`. Email đã
 * có tài khoản (không phân biệt hoa thường) trả `409 EMAIL_TAKEN`. Thành công trả `201` kèm
 * `CreateMemberResponse` (có link mời).
 */
export const CreateMemberRequestSchema = z
  .strictObject(
    {
      name: z
        .string("Nhập họ tên.")
        .trim()
        .min(1, "Nhập họ tên.")
        .max(MEMBER_NAME_MAX_LENGTH, `Họ tên dài tối đa ${MEMBER_NAME_MAX_LENGTH} ký tự.`),
      // Cắt khoảng trắng, chuyển chữ thường rồi mới kiểm định dạng; OpenAPI vẫn ghi `format: email`.
      email: z
        .string("Email không hợp lệ.")
        .trim()
        .toLowerCase()
        .pipe(z.email("Email không hợp lệ."))
        .meta({ format: "email" }),
    },
    {
      error: (issue) =>
        issue.code === "unrecognized_keys" ? `Không nhận trường: ${issue.keys.join(", ")}.` : undefined,
    },
  )
  .meta({ id: "CreateMemberRequest" });
export type CreateMemberRequest = z.infer<typeof CreateMemberRequestSchema>;

/**
 * Link mời dùng một lần (docs/auth-account-rules.md, quy tắc 8). `url` chỉ có trong phản hồi tạo link;
 * máy chủ chỉ lưu SHA-256 của mã nên không đọc lại được link cũ.
 */
export const MemberInviteSchema = z
  .object({
    /** Ví dụ `https://kinetiq.rikkaus.capital/moi#mR3v…` (mã 43 ký tự base64url sau `#`). */
    url: z.url(),
    /** Hết hạn sau 24 giờ, ISO 8601. */
    expiresAt: IsoDateTimeSchema,
  })
  .meta({ id: "MemberInvite" });
export type MemberInvite = z.infer<typeof MemberInviteSchema>;

/** Phản hồi `201` của `POST /api/admin/users`. */
export const CreateMemberResponseSchema = z
  .object({ user: MemberSummarySchema, invite: MemberInviteSchema })
  .meta({ id: "CreateMemberResponse" });
export type CreateMemberResponse = z.infer<typeof CreateMemberResponseSchema>;

/** Phản hồi `GET /api/admin/users`: Admin trước, rồi theo `createdAt` tăng dần. */
export const ListMembersResponseSchema = z
  .object({ users: z.array(MemberSummarySchema) })
  .meta({ id: "ListMembersResponse" });
export type ListMembersResponse = z.infer<typeof ListMembersResponseSchema>;

/**
 * Phản hồi `201` của `POST /api/admin/users/{id}/invite`: link mới cho thành viên (quy tắc 9). Link cũ
 * chưa dùng hết hiệu lực, mọi phiên của người đó bị thu hồi, mật khẩu cũ (nếu có) bị xoá; passkey giữ
 * nguyên. Lỗi: `404 MEMBER_NOT_FOUND`, `400 CANNOT_INVITE_ADMIN`.
 */
export const IssueInviteResponseSchema = z
  .object({ user: MemberSummarySchema, invite: MemberInviteSchema })
  .meta({ id: "IssueInviteResponse" });
export type IssueInviteResponse = z.infer<typeof IssueInviteResponseSchema>;
