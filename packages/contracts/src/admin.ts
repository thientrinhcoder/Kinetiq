import { z } from "zod";
import { PasswordSchema, RoleSchema } from "./auth.js";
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
    /** Đang dùng mật khẩu tạm Admin đặt, chưa đổi. */
    mustChangePassword: z.boolean(),
    /** Thời điểm tạo, ISO 8601, ví dụ `2026-12-07T08:30:00.000Z`. */
    createdAt: IsoDateTimeSchema,
  })
  .meta({ id: "MemberSummary" });
export type MemberSummary = z.infer<typeof MemberSummarySchema>;

/**
 * Thân `POST /api/admin/users`: Admin thêm thành viên. Tài khoản mới luôn có vai trò `member` và
 * `mustChangePassword = true`; thân có trường lạ (kể cả `role`) bị từ chối `400 VALIDATION_FAILED`.
 * `temporaryPassword` yếu trả `400 WEAK_PASSWORD`; email đã có tài khoản (không phân biệt hoa thường)
 * trả `409 EMAIL_TAKEN`. Thành công trả `201` kèm `CreateMemberResponse`.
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
      temporaryPassword: PasswordSchema,
    },
    {
      error: (issue) =>
        issue.code === "unrecognized_keys" ? `Không nhận trường: ${issue.keys.join(", ")}.` : undefined,
    },
  )
  .meta({ id: "CreateMemberRequest" });
export type CreateMemberRequest = z.infer<typeof CreateMemberRequestSchema>;

/** Phản hồi `201` của `POST /api/admin/users`. */
export const CreateMemberResponseSchema = z.object({ user: MemberSummarySchema }).meta({ id: "CreateMemberResponse" });
export type CreateMemberResponse = z.infer<typeof CreateMemberResponseSchema>;

/** Phản hồi `GET /api/admin/users`: Admin trước, rồi theo `createdAt` tăng dần. */
export const ListMembersResponseSchema = z
  .object({ users: z.array(MemberSummarySchema) })
  .meta({ id: "ListMembersResponse" });
export type ListMembersResponse = z.infer<typeof ListMembersResponseSchema>;
