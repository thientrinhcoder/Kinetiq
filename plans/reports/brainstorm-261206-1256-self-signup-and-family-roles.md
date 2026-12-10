# Kinetiq: tự đăng ký và vai trò trong gia đình

Ngày: 06/12/2026 · Trạng thái: chủ dự án đã duyệt hướng.

Báo cáo này thay mục 4.4 của [báo cáo brainstorm ngày 14/11](./brainstorm-261114-1705-family-health-tracker.md)
và dòng "Mỗi người một tài khoản… Admin xem được mọi dữ liệu" trong mục "Quyết định đã chốt
(14/11/2026)" của [kế hoạch](../261114-1052-family-health-tracker/plan.md). Áp vào F1.1, F1.2, F1.3,
F9.1, F9.2, F9.3 của [backlog](./pm-261114-1836-kinetiq-backlog-epics-features-stories.md).

## Kết quả cần có

- Người dùng tự đăng ký và đăng nhập bằng Google hoặc mã gửi qua email. Không có mật khẩu.
- Admin hệ thống chỉ quản lý tài khoản: xem danh sách tài khoản đã đăng ký, vô hiệu hoá và kích hoạt
  lại; sau này thêm quản lý gói thuê bao. Admin không đọc dữ liệu sức khoẻ của ai.
- Chủ gia đình mời người khác vào nhóm gia đình, xoá thành viên khỏi nhóm, và xem toàn bộ dữ liệu của
  thành viên ở chế độ chỉ đọc, gồm cả hội thoại và ghi nhớ của trợ lý AI.

## Quy tắc đã chốt

**Đăng nhập**

- Hai cách: nút "Tiếp tục với Google", hoặc nhập email rồi nhập mã 6 số gửi tới email đó. Mã hết hạn
  sau 10 phút; sai 5 lần thì phải xin mã mới.
- Lần đăng nhập đầu tiên tự tạo tài khoản. Google và mã email cùng một địa chỉ email là cùng một tài
  khoản.
- Dùng mã nhập tay thay vì link trong email: trên iPhone, link mở ở Safari chứ không mở trong PWA đã
  cài, nên phiên sẽ nằm sai chỗ.
- Bỏ mật khẩu và passkey ở bản này. Hệ quả: bỏ các story khoá do sai mật khẩu, đổi và đặt lại mật khẩu.

**Hai lớp vai trò**

| Lớp | Giá trị | Ai có | Được làm |
|---|---|---|---|
| Hệ thống | `admin`, `user` | `admin` gán theo danh sách email trong biến môi trường `ADMIN_EMAILS` lúc đăng ký; mọi người khác là `user` | `admin`: trang `/quan-tri` |
| Gia đình | `owner`, `member` | Người tạo gia đình là `owner`; người chấp nhận lời mời là `member` | `owner`: mời, thu hồi lời mời, xoá thành viên, xem thay |

Admin cũng có thể là chủ hoặc thành viên một gia đình như mọi người; quyền xem dữ liệu chỉ đến từ
vai trò gia đình.

**Gia đình và lời mời**

- Ai cũng tạo được một gia đình và trở thành chủ. Mỗi người thuộc tối đa một gia đình.
- Chủ mời bằng email. Lời mời hết hạn sau 7 ngày; chủ thu hồi được khi chưa ai chấp nhận.
- Người được mời phải đăng nhập bằng đúng email được mời rồi bấm chấp nhận. Màn chấp nhận nói rõ:
  "Chủ gia đình Minh sẽ xem được toàn bộ số liệu sức khoẻ, nhật ký và hội thoại với trợ lý AI của
  bạn." Từ chối thì không có gì thay đổi.
- Thành viên tự rời gia đình được. Chủ xoá được thành viên. Cả hai trường hợp, chủ mất quyền xem
  ngay lập tức; dữ liệu của người đó vẫn là của họ.
- Chủ không rời được gia đình khi còn thành viên. Chuyển quyền chủ chưa làm ở bản này.

**Quyền đọc dữ liệu**

- Chính sách đọc RLS: dòng của chính mình, hoặc dòng của người là `member` trong gia đình mà mình
  là `owner`. Chính sách ghi: chỉ dòng của chính mình. Vai trò `admin` không còn trong chính sách
  đọc dữ liệu cá nhân.
- Chế độ Audit cũ của Admin đổi thành chế độ xem thay của chủ gia đình, giữ nguyên cơ chế
  `viewAsUserId` phía máy chủ, dải "Đang xem dữ liệu của Lan", không ghi nhật ký các lần xem.
- Bảng Gia đình và `share_settings` (F9.1) vẫn dùng cho việc thành viên xem lẫn nhau; chủ gia đình
  không phụ thuộc vào cài đặt chia sẻ.

**Garmin và người dùng ngoài gia đình**

- Gia đình chủ dự án (3–4 người) mỗi người tự tạo key Garmin Personal và nhập vào Kinetiq, chấp
  nhận rủi ro Garmin thu hồi key. Màn Kết nối Garmin nói rõ rủi ro này trước khi nhận key.
- Chưa mở Kinetiq cho người ngoài gia đình. Khi mở thì kết nối Garmin qua gói Starter (OAuth) khi đủ
  điều kiện, không nhận key Personal của họ. Chi tiết ở mục 4.4 của
  [bảng trường Garmin](../261114-1052-family-health-tracker/reports/garmin-field-matrix.md).

**Admin**

- Trang `/quan-tri` liệt kê: tên, email, cách đăng nhập (Google, mã email), ngày đăng ký, lần đăng
  nhập cuối, trạng thái, gia đình đang thuộc.
- Vô hiệu hoá: thu hồi mọi phiên, chặn đăng nhập, worker ngừng đồng bộ người đó. Kích hoạt lại thì
  mọi thứ chạy tiếp, dữ liệu cũ còn nguyên.
- Gói thuê bao chỉ ghi nhận ở E11, chưa thiết kế.
- Trang quản trị không có cột lượng dùng AI hay trạng thái đồng bộ theo người. Trần sử dụng AI theo
  người vẫn chạy tự động (F8), không cần Admin theo dõi.
- Chủ gia đình bị vô hiệu hoá: gia đình giữ nguyên, thành viên vẫn dùng bình thường, không ai có
  quyền chủ và không ai xem thay được cho tới khi chủ được kích hoạt lại.

## Ràng buộc

- Better Auth trong `apps/api` vẫn là lớp xác thực; nó có sẵn Google OAuth, mã OTP qua email và
  plugin tổ chức có lời mời. Spike #244 phải xác nhận các plugin này chạy được với NestJS.
- Cần dịch vụ gửi email (SMTP hoặc dịch vụ gửi thư) cho mã đăng nhập và lời mời.
- RLS vẫn là lớp chặn chính; quan hệ gia đình phải nằm trong cơ sở dữ liệu để chính sách đọc dùng
  được.

## Ngoài phạm vi

- Thiết kế và thanh toán gói thuê bao.
- Chuyển quyền chủ gia đình, một người thuộc nhiều gia đình.
- Xuất và xoá toàn bộ dữ liệu cá nhân, chính sách quyền riêng tư (vẫn ở F11.4).

## Tiêu chí hoàn thành của bản sửa tài liệu

- Backlog, kế hoạch và các phase 2, 6, 7 không còn "Admin tạo tài khoản", "không có đăng ký công
  khai" hay quyền đọc dữ liệu của Admin.
- F1.3 là "Nhóm gia đình và lời mời"; F9.2 là chế độ xem thay của chủ gia đình; F9.3 chỉ còn quản lý
  tài khoản.

## Rủi ro

| Rủi ro | Xử lý |
|---|---|
| Điều khoản gói Garmin Personal không cho đưa key cho phần mềm do người khác vận hành; Garmin có thể thu hồi key của người dùng | Chủ dự án chấp nhận cho gia đình 3–4 người; màn Kết nối Garmin báo rủi ro trước khi nhận key; người ngoài gia đình chờ gói Starter |
| Đăng nhập Google trong PWA đã cài trên iPhone có thể bật sang Safari và mất phiên | Thêm Google vào spike PWA iOS #206; nếu lỗi thì PWA chỉ dùng mã email |
| Đăng ký công khai khi chưa có chính sách quyền riêng tư | Màn đăng ký có dòng đồng ý điều khoản; F11.4 cần làm trước khi mời người ngoài gia đình |
| Chủ gia đình đọc được hội thoại AI của thành viên | Màn chấp nhận lời mời nói rõ trước; thành viên tự rời được bất cứ lúc nào |

## Câu hỏi còn mở

- Cảnh báo quá 8 giờ chưa đồng bộ (#133) gửi cho chính người đó và chủ gia đình thay vì Admin; cần
  chủ dự án xác nhận.
