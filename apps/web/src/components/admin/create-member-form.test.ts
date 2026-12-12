import { describe, it } from "vitest";

describe("CreateMemberForm", () => {
  describe("ca thường", () => {
    it.todo("h2 'Thêm thành viên' kèm mô tả 'Tài khoản mới luôn là Thành viên và không có mật khẩu. Bạn nhận một link mời để gửi cho người đó qua Zalo hoặc tin nhắn.'");
    it.todo("có đúng hai ô 'Họ tên', 'Email'; không có ô mật khẩu tạm, nút tạo mật khẩu hay lựa chọn vai trò");
    it.todo("nút gửi ghi 'Tạo tài khoản và link mời'");
    it.todo("cuối biểu mẫu có dòng 'Chỉ Admin thêm được thành viên; Kinetiq không có trang đăng ký.'");
    it.todo("hai ô dùng autocomplete='off'; ô Email type='email' inputmode='email' tắt viết hoa; ô Họ tên autocapitalize='words'");
    it.todo("hợp lệ: gọi onSubmit({ name: 'Trần Thị Lan', email: 'lan.tran@kinetiq.local' }) với họ tên và email đã bỏ khoảng trắng hai đầu");
    it.todo("phím Tiếp ở ô Họ tên chuyển sang ô Email; gõ bộ gõ tiếng Việt (isComposing) thì không chuyển");
  });
  describe("ca biên", () => {
    it.todo("họ tên chỉ toàn khoảng trắng coi như trống: 'Nhập họ tên của thành viên.'");
    it.todo("họ tên đúng 80 ký tự (đếm theo điểm mã, 'ệ' là một) được gửi; 81 ký tự báo 'Họ tên tối đa 80 ký tự.'");
    it.todo("họ tên có dấu 'Nguyễn Minh Khôi' giữ nguyên dạng NFC khi gửi");
    it.todo("email hoa thường lẫn lộn 'Lan.Tran@Kinetiq.Local' gửi nguyên, máy chủ chuẩn hoá");
    it.todo("tên và email rất dài trong thông báo thành công xuống dòng, không cuộn ngang ở 402×874");
    it.todo("mở trang ở sẵn trạng thái lỗi không giành focus (trang thử)");
  });
  describe("ca lỗi", () => {
    it.todo("gửi khi trống cả hai ô: hiện hai lỗi, focus vào ô Họ tên, không gọi onSubmit");
    it.todo("email sai dạng 'lan.tran@' báo 'Email chưa đúng định dạng, ví dụ lan.tran@kinetiq.local.'");
    it.todo("state email-taken: 'Email này đã có tài khoản trong gia đình.' dưới ô Email, focus ô Email, giữ giá trị hai ô");
    it.todo("state validation-failed có fields: hiện lỗi đúng ô; không có fields: khối đỏ 'Thông tin chưa hợp lệ. Kiểm tra lại các ô được đánh dấu.'");
    it.todo("state forbidden: 'Bạn không có quyền thực hiện thao tác này.' role='alert'");
    it.todo("state offline: khối 'Bạn đang ngoại tuyến' role='status', giữ giá trị hai ô để gửi lại");
    it.todo("state unavailable: khối đỏ 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'");
    it.todo("gõ lại vào ô đang lỗi thì xoá lỗi của riêng ô đó");
  });
  describe("thành công", () => {
    it.todo("state success: 'Đã tạo tài khoản cho Trần Thị Lan (lan.tran@kinetiq.local).' và 'Gửi link này cho họ qua Zalo hoặc tin nhắn. Họ mở link, tạo passkey bằng Face ID hoặc vân tay là vào được.' role='status'");
    it.todo("success xoá hai ô, hiện link mời đầy đủ 'https://kinetiq.rikkaus.capital/moi#<43 ký tự>' chọn được, kèm nút 'Sao chép link' và 'Hết hạn lúc 22:45 ngày 12/12/2026'");
    it.todo("thông báo thành công ghi 'Link chỉ dùng được một lần.'");
    it.todo("bấm 'Sao chép link' ghi link vào bộ nhớ tạm, nút thành 'Đã chép' trong 2 giây; trình duyệt chặn bộ nhớ tạm thì hiện 'Trình duyệt không cho chép tự động. Hãy chọn link rồi chép tay.' và link vẫn hiện");
  });
  describe("trợ năng", () => {
    it.todo("submitting: nút 'Đang tạo tài khoản…' aria-busy, form aria-busy, chặn gửi lặp");
    it.todo("mọi nút (Tạo tài khoản và link mời, Sao chép link) ≥ 44×44");
    it.todo("form có aria-labelledby trỏ tới tiêu đề 'Thêm thành viên'");
  });
});

describe("validateCreateMember", () => {
  it.todo("trả không lỗi cho { name: 'Trần Thị Lan', email: 'lan.tran@kinetiq.local' }");
  it.todo("trả lỗi từng trường độc lập, không dừng ở lỗi đầu");
});
