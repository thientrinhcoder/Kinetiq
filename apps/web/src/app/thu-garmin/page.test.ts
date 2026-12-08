import { describe, it } from "vitest";

describe("/thu-garmin", () => {
  it.todo("trả 200, có đúng một h1 'Kết nối Garmin' và robots noindex");
  it.todo("mở được khi chưa đăng nhập (route-guard cho qua /thu-*), không nằm trong thanh điều hướng đáy");
  it.todo("mục Hướng dẫn tạo key hiện bốn bước và liên kết 'Mở Garmin Connect'");
  it.todo("mục Dán key hiện: mặc định, quay lại sau key sai, key hết hạn, mất mạng, máy chủ Kinetiq lỗi");
  it.todo("mục Đang kiểm tra hiện vòng xoay và 'Đang kiểm tra key với Garmin…'");
  it.todo("mục Kết quả hiện: đang nạp 12/28, chờ nạp 0/28, đã kết nối, nạp dừng 12/28, key sai, key hết hạn, giới hạn lượt gọi, Garmin bận");
  it.todo("mẫu 12/28, đã kết nối, key sai, key hết hạn lấy trạng thái từ fixture hợp đồng qua toGarminScreen/screenFromCheckResult");
  it.todo("mỗi mẫu có id neo (mau-*) để chụp ảnh từng trạng thái");
  it.todo("bản thật: key 'sai…' ra INVALID_KEY, 'Nhập lại key' về màn dán key có thông báo key sai");
  it.todo("bản thật: key hợp lệ khác chạy nạp lịch sử 0→28 ngày rồi sang 'Đã kết nối Garmin'");
  it.todo("mở trang không giành focus vào ô nào dù nhiều mẫu ở sẵn trạng thái lỗi");
  it.todo("không cuộn ngang ở 402×874 và 430×932 (scrollWidth === clientWidth)");
  it.todo("mọi vùng chạm bấm được ≥ 44×44");
});
