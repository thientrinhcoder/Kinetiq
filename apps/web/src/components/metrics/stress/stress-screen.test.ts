import { describe, it } from "vitest";

describe("màn Stress và năng lượng", () => {
  it.todo("thứ tự khối: Căng thẳng, số Garmin, Năng lượng, đối chiếu Body Battery, sự kiện, Xu hướng; đúng một h1");
  it.todo("câu giải thích 'không phải đo cảm xúc' luôn hiện, kể cả ngày trống");
  it.todo("chữ 'Ước tính từ nhịp tim' có ở khối Căng thẳng và hai thẻ xu hướng Căng thẳng, không có ở số Garmin");
  it.todo("lowWear: chip 'Thiếu dữ liệu đeo', dòng cuối 'Độ phủ dữ liệu đeo 48%', data-state partial");
  it.todo("ngày không có dữ liệu: biểu đồ trống, thẻ Garmin ghi 'Garmin chưa trả số stress cho ngày này.', ô thiếu là '—', không ghi 0");
  it.todo("không có sự kiện Body Battery: ẩn cả khối sự kiện");
  it.todo("ngày đã qua: dòng 'Cuối ngày' thay 'Hiện tại', không có đường Bây giờ");
  it.todo("API lỗi: khung giữ nguyên, thay phần dưới bằng 'Không tải được dữ liệu' và nút 'Thử lại'; 401 chuyển về đăng nhập");
  it.todo("một xu hướng lỗi chỉ làm hỏng thẻ đó");
  it.todo("neo #nang-luong dẫn tới khối Năng lượng, không bị đầu trang che");
  it.todo("không cuộn ngang, vùng chạm ≥ 44 ở 402×874 và 430×932");
  it.todo("?kich-ban=stress-low-wear chỉ đổi màn Stress; chế độ api bỏ qua ?kich-ban=");
});
