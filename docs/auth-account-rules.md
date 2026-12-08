# Quy tắc tài khoản và đăng nhập

Chốt ngày 06/12/2026 cho story #19 (feature #18 F1.2); cập nhật 07/12/2026 cho story #27 (feature #25
F1.3, Admin tạo tài khoản). Áp dụng cho `apps/api` (Better Auth) và
`apps/web`. Thay đổi quy tắc phải sửa tệp này trước, rồi mới sửa code.

## Quy tắc

| # | Quy tắc | Giá trị |
|---|---|---|
| 1 | Ai tạo tài khoản | Chỉ Admin, qua đường duy nhất `POST /api/admin/users` (họ tên, email, mật khẩu tạm). Không có đường đăng ký công khai: `POST /api/auth/sign-up/*` bị tắt. Đường ghi của plugin admin Better Auth (`/api/auth/admin/create-user`, `set-role`, `update-user`, `set-user-password`, `impersonate-user`, `stop-impersonating`, `ban-user`, `unban-user`, `revoke-user-session(s)`, `remove-user`) bị tắt qua HTTP (404); chỉ lời gọi phía server `auth.api.createUser` (của `seed:admin` và `POST /api/admin/users`) tạo được người dùng. Email chuẩn hoá chữ thường; email đã có tài khoản (không phân biệt hoa thường) nhận `409 EMAIL_TAKEN`. |
| 2 | Admin đầu tiên | `pnpm --filter @kinetiq/api seed:admin`. Lệnh từ chối chạy khi đã có tài khoản `admin`. |
| 3 | Vai trò | `admin` và `member`. Tài khoản đầu tiên là `admin` (từ `seed:admin`); mọi tài khoản Admin tạo sau đó luôn là `member` và có `mustChangePassword = true` (đặt ngay khi tạo, cùng luồng quy tắc 8). API không nhận trường `role` (gửi kèm trả `400 VALIDATION_FAILED`); không có đường đổi vai trò hay tạo thêm Admin. |
| 4 | Độ mạnh mật khẩu | Ít nhất 10 ký tự, có ít nhất một chữ cái và một chữ số. Áp cho seed, Admin tạo tài khoản, đổi mật khẩu, Admin đặt lại. |
| 5 | Sai mật khẩu | 5 lần sai trong cửa sổ 15 phút thì khoá tài khoản 15 phút; lần sai thứ 5 nhận ngay `ACCOUNT_LOCKED`. Trong lúc khoá, nhập đúng mật khẩu vẫn bị từ chối. Đăng nhập thành công đặt lại bộ đếm; Admin đặt lại mật khẩu cũng đặt lại bộ đếm. Khoá chỉ chặn đăng nhập bằng mật khẩu: **passkey vẫn đăng nhập được khi tài khoản đang khoá**, vì khoá nhằm chặn đoán mật khẩu. |
| 6 | Phiên | Sống 30 ngày, tự gia hạn khi dùng (cập nhật tối đa một lần mỗi ngày). Cookie `HttpOnly`, `SameSite=Lax`, `Secure` ngoài môi trường dev. Client không có cookie dùng `Authorization: Bearer <token>`. |
| 7 | Passkey | Tuỳ chọn cho mọi người. Admin chưa có passkey thấy banner gợi ý sau khi đăng nhập; không chặn. |
| 8 | Quên mật khẩu | Không gửi email. Admin đặt mật khẩu tạm cho thành viên; người đó buộc đổi mật khẩu ở lần đăng nhập kế. Mọi phiên cũ của người đó bị thu hồi. |
| 9 | Đổi mật khẩu | Ở `/toi`, cần mật khẩu hiện tại. Đổi xong thu hồi mọi phiên khác; mật khẩu cũ không dùng được nữa. |

Thông báo đăng nhập không cho biết email có tồn tại hay không: email lạ và mật khẩu sai nhận cùng một
lỗi. Email lạ cũng được đếm lần sai và khoá y hệt tài khoản thật (bảng `login_throttle`, theo email đã
chuẩn hoá chữ thường), nên `details.attemptsRemaining` và `ACCOUNT_LOCKED` giống hệt nhau ở hai trường hợp.
Email sai định dạng, thiếu trường hay JSON hỏng ở `POST /api/auth/sign-in/email` cũng trả
`401 INVALID_CREDENTIALS` (không kèm `attemptsRemaining` vì không có lần thử mật khẩu).

## Mã lỗi và lời hiển thị

| Mã lỗi | HTTP | Khi nào | Lời hiển thị (tiếng Việt) |
|---|---|---|---|
| `INVALID_CREDENTIALS` | 401 | Email không tồn tại hoặc mật khẩu sai | Email hoặc mật khẩu không đúng. |
| `INVALID_CREDENTIALS` (còn 1 lần) | 401 | Lần sai thứ 4 trong cửa sổ | Email hoặc mật khẩu không đúng. Còn 1 lần thử trước khi tài khoản bị khoá 15 phút. |
| `ACCOUNT_LOCKED` | 423 | Đang trong thời gian khoá; kèm `retryAfterSeconds` | Tài khoản tạm khoá do nhập sai nhiều lần. Thử lại sau 12 phút. |
| `PASSWORD_CHANGE_REQUIRED` | 403 | Đang dùng mật khẩu tạm Admin đặt | Bạn cần đặt mật khẩu mới trước khi tiếp tục. |
| `WEAK_PASSWORD` | 400 | Mật khẩu không đạt quy tắc 4 | Mật khẩu cần ít nhất 10 ký tự, gồm cả chữ và số. |
| `UNAUTHENTICATED` | 401 | Không có phiên hợp lệ | Phiên đăng nhập đã hết. Vui lòng đăng nhập lại. |
| `FORBIDDEN` | 403 | Không đủ vai trò | Bạn không có quyền thực hiện thao tác này. |
| `WRONG_CURRENT_PASSWORD` | 400 | Đổi mật khẩu (`POST /api/me/password`) mà mật khẩu hiện tại sai | Mật khẩu hiện tại không đúng. |
| `MEMBER_NOT_FOUND` | 404 | Admin đặt lại mật khẩu cho email không có tài khoản | Không tìm thấy thành viên có email này trong gia đình. |
| `CANNOT_RESET_OWN_PASSWORD` | 400 | Admin đặt lại mật khẩu tạm cho chính mình | Bạn không thể tự đặt lại mật khẩu của mình ở đây. Hãy dùng mục Đổi mật khẩu. |
| `EMAIL_TAKEN` | 409 | Admin tạo tài khoản (`POST /api/admin/users`) với email đã có tài khoản, không phân biệt hoa thường | Email này đã có tài khoản trong gia đình. |
| (passkey bị huỷ) | — | Người dùng huỷ hộp thoại passkey | Đã huỷ đăng nhập bằng passkey. |
| (không hỗ trợ passkey) | — | Trình duyệt không có WebAuthn | Thiết bị này chưa hỗ trợ passkey. Hãy đăng nhập bằng mật khẩu. |

Số phút còn lại làm tròn lên (`retryAfterSeconds = 690` hiển thị "12 phút"). Phản hồi `ACCOUNT_LOCKED` kèm header `Retry-After` (giây) cùng giá trị.

## Ngoài phạm vi

Sửa, xoá, khoá thành viên; đổi vai trò; tạo thêm Admin; gửi email (kể cả email mời); xác thực hai lớp
ngoài passkey; chính sách RLS (F1.1).
