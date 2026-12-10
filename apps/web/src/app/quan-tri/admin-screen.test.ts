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
    it.todo("Admin có huy hiệu 'Admin'; người còn mật khẩu tạm có huy hiệu 'Chờ đổi mật khẩu'");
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
    it.todo("thành công: ba ô được xoá, mật khẩu tạm vừa gửi hiện trong thông báo kèm nút 'Sao chép'");
    it.todo("thành công: người mới hiện cuối danh sách với nhãn 'Vừa thêm' và 'Chờ đổi mật khẩu', tiêu đề tăng 'Thành viên (n+1)'");
    it.todo("tạo người thứ hai: nhãn 'Vừa thêm' chuyển sang người mới nhất");
    it.todo("thành công khi danh sách đang lỗi: tải lại danh sách, người mới có nhãn 'Vừa thêm'");
  });
  describe("ca biên", () => {
    it.todo("bấm 'Tạo tài khoản' hai lần liên tiếp chỉ gửi một request");
    it.todo("email 'Khoi.Nguyen@Kinetiq.Local' hiện trong thông báo và danh sách dạng chữ thường máy chủ trả");
  });
  describe("ca lỗi", () => {
    it.todo("trống cả ba ô: lỗi từng ô, không gọi API, con trỏ về ô 'Họ tên'");
    it.todo("409 EMAIL_TAKEN với 'LAN.TRAN@kinetiq.local': 'Email này đã có tài khoản trong gia đình.' dưới ô Email, giữ giá trị đã gõ, danh sách không đổi");
    it.todo("400 WEAK_PASSWORD: câu lỗi quy tắc 4 dưới ô 'Mật khẩu tạm'");
    it.todo("400 VALIDATION_FAILED có details: lời lỗi dưới đúng ô; không có details: khối đỏ chung");
    it.todo("trình duyệt báo offline: khối 'Bạn đang ngoại tuyến', không gọi API, giữ giá trị đã gõ");
    it.todo("lỗi mạng khi gửi: khối 'Bạn đang ngoại tuyến', giữ giá trị đã gõ");
    it.todo("máy chủ 500: khối đỏ 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'");
    it.todo("403 FORBIDDEN: khối đỏ 'Bạn không có quyền thực hiện thao tác này.'");
    it.todo("401 UNAUTHENTICATED hoặc 403 PASSWORD_CHANGE_REQUIRED: đọc lại phiên để AuthGate chuyển hướng");
  });
});

describe("AdminScreen: tiêu chí chung", () => {
  it.todo("không cuộn ngang ở 402×874 và 430×932");
  it.todo("mọi nút và liên kết trong trang có vùng chạm ≥ 44×44 pt");
  it.todo("trang có đúng một h1 'Quản trị gia đình'");
});
