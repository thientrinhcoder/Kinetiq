import { describe, it } from "vitest";

describe("CreateMemberForm", () => {
  describe("ca thường", () => {
    it.todo("h2 'Thêm thành viên' kèm mô tả 'Tài khoản mới luôn là Thành viên. Thành viên sẽ phải đặt mật khẩu mới ở lần đăng nhập đầu.'");
    it.todo("có đúng ba ô 'Họ tên', 'Email', 'Mật khẩu tạm'; không có ô hay lựa chọn vai trò");
    it.todo("cuối biểu mẫu có dòng 'Chỉ Admin thêm được thành viên; Kinetiq không có trang đăng ký.'");
    it.todo("ba ô dùng autocomplete='off'; ô Email type='email' inputmode='email' tắt viết hoa; ô Họ tên autocapitalize='words'");
    it.todo("hợp lệ: gọi onSubmit({ name: 'Trần Thị Lan', email: 'lan.tran@kinetiq.local', temporaryPassword }) với họ tên và email đã bỏ khoảng trắng hai đầu");
    it.todo("phím Tiếp ở ô Họ tên chuyển sang ô Email, ở ô Email chuyển sang ô Mật khẩu tạm; gõ bộ gõ tiếng Việt (isComposing) thì không chuyển");
    it.todo("nút 'Tạo mật khẩu' điền mật khẩu dạng 'kq7m-tr4x-p9bz' đạt quy tắc, hiện chữ ngay (nút mắt thành 'Ẩn mật khẩu') và chỉ báo 'Mật khẩu đã đạt yêu cầu'");
    it.todo("bấm 'Tạo mật khẩu' lần nữa thay bằng mật khẩu khác và xoá lỗi ô mật khẩu tạm nếu có");
    it.todo("sinh mật khẩu đọc 'Đã tạo mật khẩu tạm mới và hiện trong ô.' qua vùng role='status' ẩn");
  });
  describe("ca biên", () => {
    it.todo("họ tên chỉ toàn khoảng trắng coi như trống: 'Nhập họ tên của thành viên.'");
    it.todo("họ tên đúng 80 ký tự (đếm theo điểm mã, 'ệ' là một) được gửi; 81 ký tự báo 'Họ tên tối đa 80 ký tự.'");
    it.todo("họ tên có dấu 'Nguyễn Minh Khôi' giữ nguyên dạng NFC khi gửi");
    it.todo("email hoa thường lẫn lộn 'Lan.Tran@Kinetiq.Local' gửi nguyên, máy chủ chuẩn hoá");
    it.todo("mật khẩu tạm đúng 10 ký tự có chữ và số được gửi; 9 ký tự báo câu WEAK_PASSWORD");
    it.todo("tên và email rất dài trong thông báo thành công xuống dòng, không cuộn ngang ở 402×874");
    it.todo("mở trang ở sẵn trạng thái lỗi không giành focus (trang thử)");
  });
  describe("ca lỗi", () => {
    it.todo("gửi khi trống cả ba ô: hiện ba lỗi, focus vào ô Họ tên, không gọi onSubmit");
    it.todo("email sai dạng 'lan.tran@' báo 'Email chưa đúng định dạng, ví dụ lan.tran@kinetiq.local.'");
    it.todo("state email-taken: 'Email này đã có tài khoản trong gia đình.' dưới ô Email, focus ô Email, giữ giá trị ba ô");
    it.todo("state weak-password: câu WEAK_PASSWORD dưới ô Mật khẩu tạm, focus ô đó");
    it.todo("state validation-failed có fields: hiện lỗi đúng ô; không có fields: khối đỏ 'Thông tin chưa hợp lệ. Kiểm tra lại các ô được đánh dấu.'");
    it.todo("state forbidden: 'Bạn không có quyền thực hiện thao tác này.' role='alert'");
    it.todo("state offline: khối 'Bạn đang ngoại tuyến' role='status', giữ giá trị ba ô để gửi lại");
    it.todo("state unavailable: khối đỏ 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'");
    it.todo("gõ lại vào ô đang lỗi thì xoá lỗi của riêng ô đó");
  });
  describe("thành công", () => {
    it.todo("state success: 'Đã tạo tài khoản cho Trần Thị Lan (lan.tran@kinetiq.local).' và 'Gửi mật khẩu tạm cho họ qua kênh riêng.' role='status'");
    it.todo("success xoá ba ô, ẩn lại mật khẩu, hiện mật khẩu tạm vừa gửi trong thông báo kèm nút 'Sao chép'");
    it.todo("bấm 'Sao chép' ghi mật khẩu vào bộ nhớ tạm, nút thành 'Đã chép' trong 2 giây; trình duyệt chặn bộ nhớ tạm thì không vỡ giao diện");
  });
  describe("trợ năng", () => {
    it.todo("submitting: nút 'Đang tạo tài khoản…' aria-busy, form aria-busy, chặn gửi lặp, nút 'Tạo mật khẩu' vô hiệu");
    it.todo("ô mật khẩu tạm nối aria-describedby tới lỗi rồi chỉ báo độ mạnh");
    it.todo("mọi nút (Tạo mật khẩu, hiện/ẩn, Sao chép, Tạo tài khoản) ≥ 44×44");
    it.todo("form có aria-labelledby trỏ tới tiêu đề 'Thêm thành viên'");
  });
});

describe("validateCreateMember", () => {
  it.todo("trả không lỗi cho { name: 'Trần Thị Lan', email: 'lan.tran@kinetiq.local', temporaryPassword: 'bienhoa2026x' }");
  it.todo("trả lỗi từng trường độc lập, không dừng ở lỗi đầu");
});
