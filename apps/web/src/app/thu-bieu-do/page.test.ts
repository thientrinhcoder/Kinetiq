import { describe, it } from "vitest";

describe("/thu-bieu-do", () => {
  it.todo("trả 200, có đúng một h1 'Thư viện biểu đồ' và robots noindex, nofollow");
  it.todo("mở được khi chưa đăng nhập (đường /thu-*) và không nằm trong thanh điều hướng đáy");
  it.todo("bảy mục h2 đúng thứ tự: Vòng điểm nhỏ, Bộ chọn khoảng, Xu hướng, Trong ngày, Giai đoạn ngủ, Vùng nhịp tim, Bản đồ");
  it.todo("mục Xu hướng có đủ: HRV 30 ngày, nhịp nghỉ 7 ngày, bước chân 90 ngày, Hồi phục đang học, cân nặng trống, mức sẵn sàng không hỗ trợ, HRV có chu kỳ, đang tải");
  it.todo("mục Trong ngày có đủ: Căng thẳng đầy đủ, thiếu dữ liệu đeo, đang học, trống; Năng lượng đầy đủ và đang hiệu chỉnh; nhịp tim; đang tải");
  it.todo("?khoang=7 đổi thẻ HRV của mục Bộ chọn khoảng sang 7 ngày; ?khoang=90 không có fixture thì hiện 'Chưa có dữ liệu trong 90 ngày'");
  it.todo("?khoang=abc hoặc thiếu tham số dùng 30 ngày");
  it.todo("mọi id tiêu đề và câu tóm tắt biểu đồ trên trang là duy nhất");
  it.todo("mỗi figure[data-chart] có aria-labelledby, aria-describedby; SVG vẽ có aria-hidden");
  it.todo("không cuộn ngang ở 402×874 và 430×932; mọi vùng chạm ≥ 44×44");
  it.todo("không gọi fetch hay API nào");
});
