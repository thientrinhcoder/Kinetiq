import { describe, it } from "vitest";

describe("requestMemberList: GET /api/admin/users", () => {
  describe("ca thường", () => {
    it.todo("gọi GET '/api/admin/users' kèm cookie, 200 { users } thành { kind: 'listed', users } giữ nguyên thứ tự máy chủ");
    it.todo("gia đình chỉ có Admin: 200 { users: [admin] } thành listed với một dòng");
  });
  describe("ca biên", () => {
    it.todo("200 thân không đúng ListMembersResponseSchema (thiếu createdAt) thành unavailable");
    it.todo("200 thân rỗng thành unavailable");
  });
  describe("ca lỗi", () => {
    it.todo("403 FORBIDDEN thành rejected FORBIDDEN");
    it.todo("401 không thân thành rejected UNAUTHENTICATED");
    it.todo("403 PASSWORD_CHANGE_REQUIRED thành rejected PASSWORD_CHANGE_REQUIRED");
    it.todo("500 thành unavailable; fetch ném TypeError thành offline");
    it.todo("AbortError do người gọi huỷ được ném lại nguyên");
  });
});

describe("requestMemberCreation: POST /api/admin/users", () => {
  describe("ca thường", () => {
    it.todo("gửi đúng ba trường { name, email, temporaryPassword }, không có role; 201 { user } thành { kind: 'created', user }");
    it.todo("họ tên ' Nguyễn Minh Khôi ' và email ' khoi.nguyen@kinetiq.local ' được cắt khoảng trắng trước khi gửi");
  });
  describe("ca biên", () => {
    it.todo("201 thân không đúng CreateMemberResponseSchema thành unavailable");
  });
  describe("ca lỗi", () => {
    it.todo("400 VALIDATION_FAILED kèm details [{ path: 'email', message: 'Email không hợp lệ.' }] thành validation-failed với fields.email");
    it.todo("400 VALIDATION_FAILED nhiều lỗi cùng ô chỉ giữ lời đầu tiên của ô đó");
    it.todo("400 VALIDATION_FAILED với path lạ ('role') hoặc không có details thành validation-failed với fields rỗng");
    it.todo("400 WEAK_PASSWORD thành rejected WEAK_PASSWORD");
    it.todo("409 EMAIL_TAKEN thành rejected với lời 'Email này đã có tài khoản trong gia đình.'");
    it.todo("403 FORBIDDEN (member gọi) thành rejected FORBIDDEN");
    it.todo("401 không thân thành rejected UNAUTHENTICATED");
    it.todo("500 thành unavailable; fetch ném TypeError thành offline");
  });
});

describe("listMembers, createMember: chọn nguồn theo NEXT_PUBLIC_KINETIQ_DATA_SOURCE", () => {
  it.todo("chế độ api gọi requestMemberList và requestMemberCreation");
  it.todo("chế độ mock dùng createMockMemberService với độ trễ 400 ms, một bản dùng chung");
  it.todo("chế độ mock cắt khoảng trắng họ tên và email trước khi tạo");
  it.todo("chế độ mock, navigator.onLine false: listMembers trả offline, không đọc tài khoản giả");
});

describe("memberListFailureKind", () => {
  it.todo("FORBIDDEN thành 'forbidden'");
  it.todo("UNAUTHENTICATED và PASSWORD_CHANGE_REQUIRED thành 'session-ended'");
  it.todo("offline thành 'offline'; unavailable và mã lạ thành 'unavailable'");
});

describe("createMemberFailureKind", () => {
  it.todo("validation-failed giữ nguyên 'validation-failed'");
  it.todo("WEAK_PASSWORD thành 'weak-password'; EMAIL_TAKEN thành 'email-taken'; FORBIDDEN thành 'forbidden'");
  it.todo("UNAUTHENTICATED và PASSWORD_CHANGE_REQUIRED thành 'session-ended'");
  it.todo("offline thành 'offline'; unavailable và mã lạ (MEMBER_NOT_FOUND) thành 'unavailable'");
});
