import {
  ApiErrorSchema,
  CreateMemberResponseSchema,
  IssueInviteResponseSchema,
  ListMembersResponseSchema,
  type CreateMemberRequest,
} from "@kinetiq/contracts";
import { DATA_SOURCE_KIND } from "@/lib/data-source";
import { authRequest, type AuthFetch } from "./http";
import { createMockMemberService, type MockMemberService } from "./mock";
import type {
  AuthFailure,
  CreateMemberFieldErrors,
  CreateMemberResult,
  IssueInviteResult,
  ListMembersResult,
} from "./types";

/** Độ trễ giả lập ở chế độ mock để thấy trạng thái đang tải và đang gửi. */
const MOCK_DELAY_MS = 400;

const MEMBERS_PATH = "/api/admin/users";
const FIELDS = ["name", "email"] as const;

/** Máy chủ trả 2xx nhưng thân không đúng hợp đồng: coi như máy chủ lỗi. */
function malformed(status: number): AuthFailure {
  return { kind: "unavailable", status };
}

/**
 * `400 VALIDATION_FAILED` dùng khuôn lỗi chung (`details: [{ path, message }]`), không thuộc mã của
 * hợp đồng auth nên `toAuthFailure` coi là `unavailable`. Đọc riêng ở đây để báo đúng ô.
 */
function validationFailure(status: number | undefined, body: unknown): CreateMemberResult | undefined {
  if (status !== 400) return undefined;
  const parsed = ApiErrorSchema.safeParse(body);
  if (!parsed.success || parsed.data.error.code !== "VALIDATION_FAILED") return undefined;
  const fields: CreateMemberFieldErrors = {};
  for (const { path, message } of parsed.data.error.details ?? []) {
    const field = FIELDS.find((name) => path === name || path.startsWith(`${name}.`));
    if (field && !fields[field]) fields[field] = message;
  }
  return { kind: "validation-failed", fields };
}

/** `GET /api/admin/users`: mọi tài khoản trong gia đình, Admin trước rồi theo ngày tạo tăng dần. */
export async function requestMemberList(fetchImpl?: AuthFetch): Promise<ListMembersResult> {
  const response = await authRequest("GET", MEMBERS_PATH, { context: "session", fetch: fetchImpl });
  if (!response.ok) return response.failure;
  const parsed = ListMembersResponseSchema.safeParse(response.body);
  return parsed.success ? { kind: "listed", users: parsed.data.users } : malformed(response.status);
}

/**
 * `POST /api/admin/users` (thành công là 201 kèm link mời). Họ tên và email được cắt khoảng trắng hai
 * đầu; thân chỉ có hai trường vì máy chủ từ chối trường lạ (kể cả `password`).
 */
export async function requestMemberCreation(
  { name, email }: CreateMemberRequest,
  fetchImpl?: AuthFetch,
): Promise<CreateMemberResult> {
  const response = await authRequest("POST", MEMBERS_PATH, {
    body: { name: name.trim(), email: email.trim() },
    context: "session",
    fetch: fetchImpl,
  });
  if (!response.ok) return validationFailure(response.status, response.body) ?? response.failure;
  const parsed = CreateMemberResponseSchema.safeParse(response.body);
  return parsed.success
    ? { kind: "created", user: parsed.data.user, invite: parsed.data.invite }
    : malformed(response.status);
}

/**
 * `POST /api/admin/users/{id}/invite` (thành công là 201): link mới cho thành viên. Link cũ chưa dùng
 * hết hiệu lực và mọi phiên của người đó bị thu hồi; passkey giữ nguyên.
 */
export async function requestMemberInvite(userId: string, fetchImpl?: AuthFetch): Promise<IssueInviteResult> {
  const response = await authRequest("POST", `${MEMBERS_PATH}/${encodeURIComponent(userId)}/invite`, {
    context: "session",
    fetch: fetchImpl,
  });
  if (!response.ok) return response.failure;
  const parsed = IssueInviteResponseSchema.safeParse(response.body);
  return parsed.success
    ? { kind: "issued", user: parsed.data.user, invite: parsed.data.invite }
    : malformed(response.status);
}

let mockService: MockMemberService | undefined;

/** Dịch vụ thành viên giả dùng chung cho `members.ts` và `invite.ts` ở chế độ mock. */
export function getMockMemberService(): MockMemberService {
  mockService ??= createMockMemberService({ delayMs: MOCK_DELAY_MS });
  return mockService;
}

/**
 * Điểm vào của giao diện: `mock` dùng tài khoản giả, `api` gọi máy chủ. Ở `mock`, trình duyệt báo
 * ngoại tuyến thì trả `offline` như khi fetch thất bại, để thấy và thử được trạng thái lỗi danh sách.
 */
export function listMembers(): Promise<ListMembersResult> {
  if (DATA_SOURCE_KIND !== "mock") return requestMemberList();
  if (typeof navigator !== "undefined" && navigator.onLine === false) return Promise.resolve({ kind: "offline" });
  return getMockMemberService().listMembers();
}

/** Điểm vào của giao diện: `mock` dùng tài khoản giả, `api` gọi máy chủ. */
export function createMember(request: CreateMemberRequest): Promise<CreateMemberResult> {
  if (DATA_SOURCE_KIND !== "mock") return requestMemberCreation(request);
  return getMockMemberService().createMember({ name: request.name.trim(), email: request.email.trim() });
}

/** Điểm vào của giao diện: `mock` dùng tài khoản giả, `api` gọi máy chủ. */
export function issueMemberInvite(userId: string): Promise<IssueInviteResult> {
  if (DATA_SOURCE_KIND !== "mock") return requestMemberInvite(userId);
  return getMockMemberService().issueInvite(userId);
}

/**
 * Lỗi tải danh sách, đã quy về thứ giao diện cần thể hiện. `session-ended`: phiên hết, bị thu hồi
 * hoặc phải đổi mật khẩu trước; đọc lại phiên để `AuthGate` chuyển hướng.
 */
export type MemberListFailureKind = "forbidden" | "session-ended" | "offline" | "unavailable";

export function memberListFailureKind(result: Exclude<ListMembersResult, { kind: "listed" }>): MemberListFailureKind {
  if (result.kind !== "rejected") return result.kind;
  switch (result.error.error.code) {
    case "FORBIDDEN":
      return "forbidden";
    case "UNAUTHENTICATED":
    case "PASSWORD_CHANGE_REQUIRED":
      return "session-ended";
    default:
      return "unavailable";
  }
}

/** Lỗi thêm thành viên, khớp các trạng thái lỗi của `CreateMemberForm`, cộng `session-ended`. */
export type CreateMemberFailureKind =
  | "validation-failed"
  | "email-taken"
  | "forbidden"
  | "offline"
  | "unavailable"
  | "session-ended";

export function createMemberFailureKind(
  result: Exclude<CreateMemberResult, { kind: "created" }>,
): CreateMemberFailureKind {
  if (result.kind !== "rejected") return result.kind;
  switch (result.error.error.code) {
    case "EMAIL_TAKEN":
      return "email-taken";
    case "FORBIDDEN":
      return "forbidden";
    case "UNAUTHENTICATED":
    case "PASSWORD_CHANGE_REQUIRED":
      return "session-ended";
    default:
      return "unavailable";
  }
}

/**
 * Lỗi tạo link mới, đã quy về thứ giao diện cần thể hiện. `member-not-found`: tài khoản vừa bị xoá ở
 * nơi khác; `cannot-invite-admin`: dòng của Admin (giao diện không có nút này, chỉ phòng hờ).
 */
export type IssueInviteFailureKind =
  | "member-not-found"
  | "cannot-invite-admin"
  | "forbidden"
  | "offline"
  | "unavailable"
  | "session-ended";

export function issueInviteFailureKind(result: Exclude<IssueInviteResult, { kind: "issued" }>): IssueInviteFailureKind {
  if (result.kind !== "rejected") return result.kind;
  switch (result.error.error.code) {
    case "MEMBER_NOT_FOUND":
      return "member-not-found";
    case "CANNOT_INVITE_ADMIN":
      return "cannot-invite-admin";
    case "FORBIDDEN":
      return "forbidden";
    case "UNAUTHENTICATED":
    case "PASSWORD_CHANGE_REQUIRED":
      return "session-ended";
    default:
      return "unavailable";
  }
}
