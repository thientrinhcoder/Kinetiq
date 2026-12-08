import { describe, it } from "vitest";

describe("GarminKeyForm (màn 2)", () => {
  describe("ca thường", () => {
    it.todo("dựng lại từ màn Đang kiểm tra với trạng thái server-error hoặc invalid-key: focus ở ô key, chữ được chọn sẵn");
    it.todo("hiện 'Bước 2/4 · Dán key', tiêu đề 'Dán key Garmin', ô 'Key Personal API' và nút 'Kiểm tra kết nối'");
    it.todo("ô key mặc định type='password'; bấm 'Hiện key' đổi sang text, aria-pressed=true, tên nút thành 'Ẩn key'");
    it.todo("gửi key 40 ký tự có khoảng trắng hai đầu gọi onSubmit với apiKey đã bỏ khoảng trắng");
    it.todo("có onShowGuide thì nút ghost 'Xem lại cách tạo key' gọi onShowGuide");
    it.todo("Enter trong ô key gửi biểu mẫu (enterKeyHint='go')");
  });
  describe("chặn tự điền và lưu", () => {
    it.todo("form và ô có autocomplete='off'; tên ô là 'garmin-api-key', không phải 'password'");
    it.todo("ô có data-1p-ignore, data-lpignore='true', data-bwignore, data-form-type='other'");
    it.todo("tắt autoCapitalize, autoCorrect, spellCheck");
  });
  describe("lỗi phía giao diện", () => {
    it.todo("ô trống hoặc chỉ khoảng trắng: lỗi 'Dán key Garmin vào ô này.', con trỏ về ô, không gọi onSubmit");
    it.todo("key 19 ký tự: lỗi 'Key quá ngắn, hãy chép lại toàn bộ key từ Garmin Connect.'");
    it.todo("key 513 ký tự: lỗi 'Key quá dài, hãy chép lại đúng key từ Garmin Connect.'");
    it.todo("key đúng 20 và đúng 512 ký tự được gửi");
    it.todo("gõ lại vào ô thì lỗi biến mất; lỗi nối aria-describedby trước gợi ý");
  });
  describe("trạng thái", () => {
    it.todo("invalid-key: thông báo role='alert' 'Garmin không nhận key này' kèm cách khắc phục");
    it.todo("needs-reauth: tiêu đề 'Nhập key Garmin mới', thông báo 'Key Garmin đã hết hạn' có biểu tượng tam giác");
    it.todo("offline: thông báo role='status' 'Bạn đang ngoại tuyến' biểu tượng WifiOff, nói key chưa được gửi đi");
    it.todo("server-error: thông báo role='alert' 'Máy chủ Kinetiq chưa phản hồi', nói key chưa được lưu");
    it.todo("state đổi sang invalid-key, offline hoặc server-error sau lần dựng đầu: con trỏ về ô key và chọn sẵn chữ");
    it.todo("mở sẵn ở needs-reauth (tải trang) thì không giành focus");
  });
  describe("trợ năng", () => {
    it.todo("form aria-labelledby trỏ tới tiêu đề; nút hiện/ẩn là IconButton 44×44");
    it.todo("chạm nút hiện/ẩn không lấy focus khỏi ô (pointerdown bị chặn), phím Tab vẫn tới được nút");
    it.todo("không bao giờ ghi key ra console, thuộc tính data hay URL");
  });
});
