import { describe, it } from "vitest";

describe("AdminScreen: phân quyền '/quan-tri'", () => {
  it.todo("member thấy 'Bạn không có quyền xem trang này' với nút 'Về Hôm nay' tới '/'");
  it.todo("member vào '/quan-tri': không gọi GET /api/admin/users (không có request nào tới '/api/admin/users')");
  it.todo("member không thấy biểu mẫu 'Thêm thành viên' hay danh sách");
  it.todo("chưa đăng nhập: AuthGate chuyển '/dang-nhap?tiep=%2Fquan-tri', không gọi danh sách");
  it.todo("Admin còn mustChangePassword: AuthGate chuyển '/doi-mat-khau', không gọi danh sách");
  it.todo("đang kiểm phiên: không vẽ gì của trang, không gọi danh sách");
  it.todo("tiêu đề tab trình duyệt là 'Quản trị gia đình · Kinetiq'");
});

describe("AdminScreen: danh sách thành viên (Admin)", () => {
  describe("ca thường", () => {
    it.todo("mở trang: hiện khung đang tải 'Đang tải danh sách thành viên…' rồi 'Thành viên (n)' theo thứ tự máy chủ trả");
    it.todo("Admin có huy hiệu 'Admin'; thành viên có huy hiệu 'Có passkey' hoặc 'Chưa có passkey' cùng 'Link chờ dùng' hay 'Link hết hạn' theo inviteExpiresAt");
    it.todo("ngày tạo hiện 'Tạo ngày 07/12/2026' theo giờ Asia/Ho_Chi_Minh");
  });
  describe("ca biên", () => {
    it.todo("gia đình chỉ có Admin: 'Thành viên (1)' kèm 'Chưa có thành viên nào'");
    it.todo("rời trang trước khi danh sách về: kết quả về sau không đổi state");
  });
  describe("ca lỗi", () => {
    it.todo("máy chủ 500: 'Không tải được danh sách thành viên' có nút 'Thử lại'; biểu mẫu vẫn dùng được");
    it.todo("mất mạng khi tải: cùng trạng thái lỗi có 'Thử lại'");
    it.todo("bấm 'Thử lại': nút chuyển trạng thái đang thử lại, thành công thì hiện danh sách");
    it.todo("bấm 'Thử lại' mà vẫn lỗi: giữ trạng thái lỗi, bấm lại được");
    it.todo("máy chủ trả 403 FORBIDDEN (vai trò vừa bị đổi): thay cả trang bằng 'Bạn không có quyền xem trang này'");
    it.todo("401 UNAUTHENTICATED: đọc lại phiên, AuthGate đưa về '/dang-nhap' với lý do hết phiên");
  });
});

describe("AdminScreen: thêm thành viên (Admin)", () => {
  describe("ca thường", () => {
    it.todo("tạo Nguyễn Minh Khôi 'khoi.nguyen@kinetiq.local': nút 'Đang tạo tài khoản…', rồi khối xanh 'Đã tạo tài khoản cho Nguyễn Minh Khôi (khoi.nguyen@kinetiq.local).'");
    it.todo("thành công: hai ô được xoá, link mời 'https://<host>/moi#<mã>' hiện trong thông báo kèm nút 'Sao chép link' và giờ hết hạn 24 giờ sau");
    it.todo("thành công: người mới hiện cuối danh sách với nhãn 'Vừa thêm', 'Chưa có passkey' và 'Link chờ dùng', tiêu đề tăng 'Thành viên (n+1)'");
    it.todo("tạo người thứ hai: nhãn 'Vừa thêm' chuyển sang người mới nhất");
    it.todo("thành công khi danh sách đang lỗi: tải lại danh sách, người mới có nhãn 'Vừa thêm'");
  });
  describe("ca biên", () => {
    it.todo("bấm 'Tạo tài khoản' hai lần liên tiếp chỉ gửi một request");
    it.todo("email 'Khoi.Nguyen@Kinetiq.Local' hiện trong thông báo và danh sách dạng chữ thường máy chủ trả");
  });
  describe("ca lỗi", () => {
    it.todo("trống cả hai ô: lỗi từng ô, không gọi API, con trỏ về ô 'Họ tên'");
    it.todo("409 EMAIL_TAKEN với 'LAN.TRAN@kinetiq.local': 'Email này đã có tài khoản trong gia đình.' dưới ô Email, giữ giá trị đã gõ, danh sách không đổi");
    it.todo("400 VALIDATION_FAILED có details: lời lỗi dưới đúng ô; không có details: khối đỏ chung");
    it.todo("trình duyệt báo offline: khối 'Bạn đang ngoại tuyến', không gọi API, giữ giá trị đã gõ");
    it.todo("lỗi mạng khi gửi: khối 'Bạn đang ngoại tuyến', giữ giá trị đã gõ");
    it.todo("máy chủ 500: khối đỏ 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'");
    it.todo("403 FORBIDDEN: khối đỏ 'Bạn không có quyền thực hiện thao tác này.'");
    it.todo("401 UNAUTHENTICATED hoặc 403 PASSWORD_CHANGE_REQUIRED: đọc lại phiên để AuthGate chuyển hướng");
  });
});

describe("AdminScreen: Tạo link mới cho thành viên (Admin)", () => {
  describe("ca thường", () => {
    it.todo("bấm 'Tạo link mới' ở dòng Trần Thị Lan: mở xác nhận trong dòng, chưa gọi POST /api/admin/users/{id}/invite");
    it.todo("bấm 'Tạo link và đăng xuất': nút 'Đang tạo link…', rồi khối xanh 'Đã tạo link mới cho Trần Thị Lan. Gửi link này cho họ.' kèm link và nút 'Sao chép link'");
    it.todo("tạo link xong: dòng đó đổi sang 'Link chờ dùng' với hạn mới, các dòng khác giữ nguyên");
    it.todo("bấm 'Để sau' không gọi API");
  });
  describe("ca biên", () => {
    it.todo("đang tạo link cho một người thì bấm tiếp ở người khác không gửi request thứ hai");
  });
  describe("ca lỗi", () => {
    it.todo("404 MEMBER_NOT_FOUND: 'Không tìm thấy thành viên này trong gia đình.' ở dòng đó");
    it.todo("400 CANNOT_INVITE_ADMIN: 'Tài khoản Admin đăng nhập bằng mật khẩu hoặc passkey, không dùng link mời.'");
    it.todo("trình duyệt báo offline: khối 'Bạn đang ngoại tuyến' ở dòng đó, không gọi API");
    it.todo("máy chủ 500: khối đỏ 'Đã có lỗi xảy ra. Vui lòng thử lại sau.' ở dòng đó");
    it.todo("403 FORBIDDEN: thay cả trang bằng 'Bạn không có quyền xem trang này'");
    it.todo("401 UNAUTHENTICATED hoặc 403 PASSWORD_CHANGE_REQUIRED: đọc lại phiên để AuthGate chuyển hướng");
  });
});

describe("AdminScreen: tiêu chí chung", () => {
  it.todo("không cuộn ngang ở 402×874 và 430×932");
  it.todo("mọi nút và liên kết trong trang có vùng chạm ≥ 44×44 pt");
  it.todo("trang có đúng một h1 'Quản trị gia đình'");
});
