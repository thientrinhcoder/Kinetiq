import { describe, it } from "vitest";

describe("HealthProfileCard", () => {
  describe("ca thường", () => {
    it.todo("hiện sáu dòng đúng thứ tự: Năm sinh, Giới tính, Cân nặng, Chiều cao, Nhu cầu ngủ, Hút thuốc");
    it.todo("mỗi dòng là cặp dt/dd kèm dòng giải thích; không đặt aria-label đè lên dl");
    it.todo("liên kết Sửa trỏ /toi/ho-so, tên truy cập 'Sửa hồ sơ sức khoẻ', cao 44px");
    it.todo("dòng 'Kết quả xét nghiệm' trỏ /toi/xet-nghiem");
    it.todo("có ?da-luu=ho-so thì hiện dải role=status, gỡ tham số bằng router.replace, nút × đóng dải");
    it.todo("tinh-lai=1 hiện câu nhắc tính lại điểm 28 ngày; thiếu thì chỉ 'Đã lưu hồ sơ sức khoẻ.'");
  });
  describe("ca biên", () => {
    it.todo("hồ sơ trống: các dòng 'Chưa nhập' chữ xám, nhu cầu ngủ 7g30p, có lời nhắc năm sinh và giới tính");
    it.todo("đủ năm sinh và giới tính thì không có lời nhắc");
    it.todo("cân nặng 68 hiện '68 kg', 68,5 hiện '68,5 kg'");
    it.todo("đang tải: skeleton trong LoadingState, nhãn ẩn 'Đang tải hồ sơ sức khoẻ…', nút Sửa vẫn có");
    it.todo("tải lại trang sau khi đã gỡ tham số thì không hiện lại dải");
  });
  describe("ca lỗi", () => {
    it.todo("GET lỗi: ErrorState 'Không tải được hồ sơ sức khoẻ', nút Sửa ẩn, dòng xét nghiệm vẫn hiện");
    it.todo("bấm Thử lại tải lại hồ sơ và hiện dữ liệu khi thành công");
    it.todo("401 gọi refresh phiên của app");
  });
});
