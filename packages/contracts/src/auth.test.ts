import { describe, it } from "vitest";

describe("auth: SessionUser và MeResponse", () => {
  it.todo("chấp nhận { user: { id, email, name, role, mustChangePassword, hasPasskey } } của Admin và thành viên");
  it.todo("chấp nhận tên có dấu tiếng Việt, ví dụ \"Nguyễn Minh Anh\"");
  it.todo("từ chối role ngoài admin/member, ví dụ \"user\" (vai trò mặc định của Better Auth)");
  it.todo("từ chối email sai định dạng, id rỗng hoặc tên rỗng");
  it.todo("từ chối thiếu mustChangePassword hoặc hasPasskey, hay giá trị không phải boolean");
});

describe("auth: quy tắc mật khẩu PasswordSchema", () => {
  it.todo("chấp nhận \"BuoiSang07giay\" (đủ 10 ký tự, có chữ và số)");
  it.todo("biên: chấp nhận đúng 10 ký tự \"matkhau123\" và đúng 128 ký tự");
  it.todo("biên: từ chối 9 ký tự \"matkhau12\" với lời \"Mật khẩu cần ít nhất 10 ký tự, gồm cả chữ và số.\"");
  it.todo("chấp nhận chữ có dấu làm chữ cái, ví dụ \"đổimậtkhẩu9\"");
  it.todo("từ chối chỉ có số \"0123456789\" và chỉ có chữ \"abcdefghij\"");
  it.todo("từ chối dài hơn 128 ký tự");
});

describe("auth: ChangePasswordRequest và AcceptInviteRequest", () => {
  it.todo("chấp nhận { currentPassword, newPassword } hợp lệ");
  it.todo("từ chối currentPassword rỗng");
  it.todo("từ chối newPassword yếu với lời của quy tắc 4");
  it.todo("từ chối newPassword trùng currentPassword, lỗi ở path newPassword");
  it.todo("AcceptInviteRequest chấp nhận token 43 ký tự base64url \"q8Zt3VbN1xR7mK2pL9sW4yHc6Fj0Ud5Ga_EiOn-Te3A\"");
  it.todo("lỗi: AcceptInviteRequest từ chối token 42 hoặc 44 ký tự, hay có ký tự ngoài base64url như \"+\", \"/\", \"=\"");
});

describe("auth: mã lỗi và thân lỗi AuthApiErrorSchema", () => {
  it.todo("liệt kê đủ mười ba mã INVALID_CREDENTIALS, ACCOUNT_LOCKED, PASSWORD_CHANGE_REQUIRED, PASSKEY_REQUIRED, WEAK_PASSWORD, INVITE_INVALID, UNAUTHENTICATED, FORBIDDEN, WRONG_CURRENT_PASSWORD, MEMBER_NOT_FOUND, CANNOT_INVITE_ADMIN, LAST_PASSKEY, EMAIL_TAKEN");
  it.todo("AUTH_ERROR_STATUS: 401, 423, 403, 403, 400, 410, 401, 403, 400, 404, 400, 400, 409 theo đúng bảng mã lỗi");
  it.todo("AUTH_ERROR_MESSAGES: EMAIL_TAKEN là \"Email này đã có tài khoản trong gia đình.\"");
  it.todo("AUTH_ERROR_MESSAGES: WRONG_CURRENT_PASSWORD là \"Mật khẩu hiện tại không đúng.\", MEMBER_NOT_FOUND là \"Không tìm thấy thành viên này trong gia đình.\", INVITE_INVALID là \"Link mời không còn dùng được. Hãy nhờ Admin gửi link mới.\"");
  it.todo("chấp nhận INVALID_CREDENTIALS kèm details.attemptsRemaining = 1");
  it.todo("chấp nhận ACCOUNT_LOCKED kèm details.retryAfterSeconds = 690");
  it.todo("từ chối ACCOUNT_LOCKED thiếu retryAfterSeconds");
  it.todo("từ chối retryAfterSeconds bằng 0, âm hoặc không nguyên; attemptsRemaining âm");
  it.todo("từ chối mã lỗi ngoài danh sách, ví dụ \"UNAUTHORIZED\" của hợp đồng lỗi chung");
});

describe("auth: lời hiển thị", () => {
  it.todo("retryAfterMinutes(690) bằng 12; biên: 60 → 1, 61 → 2, 1 → 1");
  it.todo("accountLockedMessage(690) là \"Tài khoản tạm khoá do nhập sai nhiều lần. Thử lại sau 12 phút.\"");
  it.todo("invalidCredentialsMessage(1) thêm câu \"Còn 1 lần thử trước khi tài khoản bị khoá 15 phút.\"");
  it.todo("invalidCredentialsMessage() và invalidCredentialsMessage(3) chỉ là \"Email hoặc mật khẩu không đúng.\"");
});
