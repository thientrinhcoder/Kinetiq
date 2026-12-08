import { describe, it } from "vitest";

describe("nextPathAfterChange", () => {
  it.todo("'?tiep=%2Fchi-so' trả '/chi-so'");
  it.todo("không có tiep trả '/'");
  it.todo("'?tiep=%2F%2Fevil.example.com' trả '/', không ra trang ngoài");
  it.todo("'?tiep=%2Fdoi-mat-khau' trả '/' để không quay vòng");
});

describe("màn /doi-mat-khau", () => {
  describe("ca thường", () => {
    it.todo("thành viên mustChangePassword true thấy h1 'Đặt mật khẩu mới', 'Tài khoản: lan.tran@kinetiq.local' và ô 'Mật khẩu tạm'");
    it.todo("không có thanh điều hướng đáy; tiêu đề tab là 'Đặt mật khẩu mới · Kinetiq'");
    it.todo("nhập mật khẩu tạm đúng và mật khẩu mới đạt quy tắc: nút 'Đang lưu…' rồi chuyển về '/'");
    it.todo("mở '/doi-mat-khau?tiep=%2Fchi-so' rồi đổi xong thì chuyển về '/chi-so'");
    it.todo("đổi xong, đăng nhập lại bằng mật khẩu tạm nhận 'Email hoặc mật khẩu không đúng.'");
    it.todo("đổi xong, mở '/toi' không còn bị đưa về '/doi-mat-khau'");
    it.todo("bấm 'Đăng xuất' thì về '/dang-nhap', Back không quay lại màn này");
    it.todo("chỉ báo độ mạnh cập nhật theo từng phím ở ô mật khẩu mới");
  });

  describe("ca biên", () => {
    it.todo("người không có mustChangePassword mở '/doi-mat-khau' thì chuyển về '/toi'");
    it.todo("chưa đăng nhập mở '/doi-mat-khau' thì về '/dang-nhap?tiep=%2Fdoi-mat-khau'");
    it.todo("thành viên mustChangePassword mở '/chi-so' thì bị đưa về '/doi-mat-khau'");
    it.todo("mật khẩu mới trùng mật khẩu tạm: 'Mật khẩu mới phải khác mật khẩu hiện tại.', không gọi API");
    it.todo("đang chờ phiên thì không vẽ biểu mẫu");
  });

  describe("ca lỗi", () => {
    it.todo("mật khẩu tạm sai (WRONG_CURRENT_PASSWORD): 'Mật khẩu hiện tại không đúng.' dưới ô mật khẩu tạm");
    it.todo("WEAK_PASSWORD từ máy chủ: câu lỗi quy tắc 4 dưới ô mật khẩu mới");
    it.todo("trình duyệt báo offline: khối 'Bạn đang ngoại tuyến', không gọi API, giữ giá trị đã gõ");
    it.todo("máy chủ 500: khối đỏ 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'");
    it.todo("phiên bị thu hồi giữa chừng (401): đọc lại phiên và về '/dang-nhap' với lý do hết phiên");
  });
});
