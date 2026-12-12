# Quy tắc tài khoản và đăng nhập

Chốt ngày 06/12/2026 cho story #19 (feature #18 F1.2); cập nhật 07/12/2026 cho story #27 (feature #25
F1.3, Admin tạo tài khoản); cập nhật 11/12/2026: thành viên không dùng mật khẩu, vào bằng link mời rồi
đăng nhập bằng passkey. Áp dụng cho `apps/api` (Better Auth) và `apps/web`. Thay đổi quy tắc phải sửa
tệp này trước, rồi mới sửa code.

## Quy tắc

| # | Quy tắc | Giá trị |
|---|---|---|
| 1 | Ai tạo tài khoản | Chỉ Admin, qua đường duy nhất `POST /api/admin/users` (họ tên, email; **không có mật khẩu**). Phản hồi kèm link mời (quy tắc 8). Không có đường đăng ký công khai: `POST /api/auth/sign-up/*` bị tắt. Đường ghi của plugin admin Better Auth (`/api/auth/admin/create-user`, `set-role`, `update-user`, `set-user-password`, `impersonate-user`, `stop-impersonating`, `ban-user`, `unban-user`, `revoke-user-session(s)`, `remove-user`) bị tắt qua HTTP (404); chỉ lời gọi phía server tạo được người dùng (`seed:admin` và `POST /api/admin/users`). Email chuẩn hoá chữ thường; email đã có tài khoản (không phân biệt hoa thường) nhận `409 EMAIL_TAKEN`. |
| 2 | Admin đầu tiên | `pnpm --filter @kinetiq/api seed:admin` (trên beta: xem `docs/deployment-beta.md`). Lệnh từ chối chạy khi đã có tài khoản `admin`. Admin có mật khẩu và nên thêm passkey sau lần đăng nhập đầu. |
| 3 | Vai trò | `admin` và `member`. Tài khoản đầu tiên là `admin` (từ `seed:admin`); mọi tài khoản Admin tạo sau đó luôn là `member` và **không có mật khẩu**. API không nhận trường `role` hay `password` (gửi kèm trả `400 VALIDATION_FAILED`); không có đường đổi vai trò hay tạo thêm Admin. |
| 4 | Độ mạnh mật khẩu | Chỉ áp cho Admin (seed, đổi mật khẩu): ít nhất 10 ký tự, có ít nhất một chữ cái và một chữ số. |
| 5 | Sai mật khẩu | 5 lần sai trong cửa sổ 15 phút thì khoá đăng nhập bằng mật khẩu 15 phút; lần sai thứ 5 nhận ngay `ACCOUNT_LOCKED`. Trong lúc khoá, nhập đúng mật khẩu vẫn bị từ chối. Đăng nhập thành công đặt lại bộ đếm. Khoá chỉ chặn đăng nhập bằng mật khẩu: **passkey vẫn đăng nhập được khi đang khoá**. Thành viên không có mật khẩu nên mọi lần thử mật khẩu bằng email của họ nhận `INVALID_CREDENTIALS` như email lạ. |
| 6 | Phiên | Sống 30 ngày, tự gia hạn khi dùng (cập nhật tối đa một lần mỗi ngày). Cookie `HttpOnly`, `SameSite=Lax`, `Secure` ngoài môi trường dev. Client không có cookie dùng `Authorization: Bearer <token>`. |
| 7 | Passkey | **Bắt buộc với thành viên** (cách đăng nhập duy nhất của họ); tuỳ chọn với Admin (Admin chưa có passkey thấy banner gợi ý, không chặn). Thành viên chưa có passkey nào chỉ được tạo passkey, xem `/api/me` và đăng xuất; mọi API khác trả `403 PASSKEY_REQUIRED`. Thêm hoặc xoá passkey ở `/toi`; thành viên không xoá được passkey cuối cùng. |
| 8 | Link mời | Admin tạo thành viên thì nhận ngay link `https://<máy chủ>/moi#<mã>` và tự gửi cho người đó (Zalo, tin nhắn); hệ thống không gửi email. Mã là 32 byte ngẫu nhiên (base64url), CSDL chỉ lưu SHA-256 của mã. Link dùng **một lần**, hết hạn sau **24 giờ**. Mã nằm sau `#` nên không tới máy chủ khi trình xem trước link của ứng dụng chat mở trang; chỉ khi người dùng mở trang, JavaScript mới gửi mã qua `POST /api/auth/invite/accept`. Nhận mã hợp lệ thì đánh dấu link đã dùng, tạo phiên cho người đó và chuyển tới bước tạo passkey. Mã sai, hết hạn, đã dùng hay đã bị thay đều nhận cùng một lỗi `INVITE_INVALID`. Không phát link cho Admin. |
| 9 | Mất máy, máy mới | Admin bấm **Tạo link mới** cho thành viên (`POST /api/admin/users/{id}/invite`): link cũ chưa dùng hết hiệu lực, mọi phiên của người đó bị thu hồi, passkey cũ giữ nguyên (người đó tự xoá ở `/toi` nếu mất máy). Thêm máy mới khi còn máy cũ: tạo thêm passkey ở `/toi` trên máy mới, hoặc dùng passkey đồng bộ qua iCloud Keychain / Trình quản lý mật khẩu Google. |
| 10 | Đổi mật khẩu | Chỉ Admin, ở `/toi`, cần mật khẩu hiện tại. Đổi xong thu hồi mọi phiên khác; mật khẩu cũ không dùng được nữa. |

Thông báo đăng nhập không cho biết email có tồn tại hay không: email lạ và mật khẩu sai nhận cùng một
lỗi. Email lạ cũng được đếm lần sai và khoá y hệt tài khoản thật (bảng `login_throttle`, theo email đã
chuẩn hoá chữ thường), nên `details.attemptsRemaining` và `ACCOUNT_LOCKED` giống hệt nhau ở hai trường hợp.
Email sai định dạng, thiếu trường hay JSON hỏng ở `POST /api/auth/sign-in/email` cũng trả
`401 INVALID_CREDENTIALS` (không kèm `attemptsRemaining` vì không có lần thử mật khẩu).

Tài khoản thành viên đã tạo trước ngày 11/12/2026 bằng mật khẩu tạm vẫn đăng nhập được bằng mật khẩu đó
(và vẫn bị buộc đổi nếu `mustChangePassword = true`) cho tới khi Admin tạo link mới cho họ; khi đó mật
khẩu của họ bị xoá.

## Mã lỗi và lời hiển thị

| Mã lỗi | HTTP | Khi nào | Lời hiển thị (tiếng Việt) |
|---|---|---|---|
| `INVALID_CREDENTIALS` | 401 | Email không tồn tại, mật khẩu sai, hoặc email của thành viên (không có mật khẩu) | Email hoặc mật khẩu không đúng. |
| `INVALID_CREDENTIALS` (còn 1 lần) | 401 | Lần sai thứ 4 trong cửa sổ | Email hoặc mật khẩu không đúng. Còn 1 lần thử trước khi tài khoản bị khoá 15 phút. |
| `ACCOUNT_LOCKED` | 423 | Đang trong thời gian khoá; kèm `retryAfterSeconds` | Tài khoản tạm khoá do nhập sai nhiều lần. Thử lại sau 12 phút. |
| `PASSWORD_CHANGE_REQUIRED` | 403 | Tài khoản cũ đang dùng mật khẩu tạm | Bạn cần đặt mật khẩu mới trước khi tiếp tục. |
| `PASSKEY_REQUIRED` | 403 | Thành viên chưa có passkey gọi API khác ngoài tạo passkey, `/api/me`, đăng xuất | Bạn cần tạo passkey trước khi tiếp tục. |
| `WEAK_PASSWORD` | 400 | Mật khẩu không đạt quy tắc 4 | Mật khẩu cần ít nhất 10 ký tự, gồm cả chữ và số. |
| `INVITE_INVALID` | 410 | Mã mời sai, hết hạn, đã dùng hoặc đã bị thay bằng link mới | Link mời không còn dùng được. Hãy nhờ Admin gửi link mới. |
| `UNAUTHENTICATED` | 401 | Không có phiên hợp lệ | Phiên đăng nhập đã hết. Vui lòng đăng nhập lại. |
| `FORBIDDEN` | 403 | Không đủ vai trò | Bạn không có quyền thực hiện thao tác này. |
| `WRONG_CURRENT_PASSWORD` | 400 | Đổi mật khẩu (`POST /api/me/password`) mà mật khẩu hiện tại sai | Mật khẩu hiện tại không đúng. |
| `MEMBER_NOT_FOUND` | 404 | Admin tạo link mới cho `id` không có tài khoản | Không tìm thấy thành viên này trong gia đình. |
| `CANNOT_INVITE_ADMIN` | 400 | Admin tạo link mới cho tài khoản Admin | Tài khoản Admin đăng nhập bằng mật khẩu hoặc passkey, không dùng link mời. |
| `LAST_PASSKEY` | 400 | Thành viên xoá passkey cuối cùng | Bạn cần giữ ít nhất một passkey để đăng nhập. |
| `EMAIL_TAKEN` | 409 | Admin tạo tài khoản (`POST /api/admin/users`) với email đã có tài khoản, không phân biệt hoa thường | Email này đã có tài khoản trong gia đình. |
| (passkey bị huỷ) | — | Người dùng huỷ hộp thoại passkey | Đã huỷ đăng nhập bằng passkey. |
| (không hỗ trợ passkey) | — | Trình duyệt không có WebAuthn | Thiết bị này chưa hỗ trợ passkey. Hãy mở link bằng Safari hoặc Chrome bản mới. |

Số phút còn lại làm tròn lên (`retryAfterSeconds = 690` hiển thị "12 phút"). Phản hồi `ACCOUNT_LOCKED` kèm header `Retry-After` (giây) cùng giá trị.

## Ngoài phạm vi

Sửa, xoá, khoá thành viên; đổi vai trò; tạo thêm Admin; gửi email (kể cả email mời); mã OTP; đăng nhập
bằng Google; xác thực hai lớp ngoài passkey; chính sách RLS (F1.1).
