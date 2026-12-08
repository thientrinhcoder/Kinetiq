import { describe, it } from "vitest";

describe("/thu-dong-bo", () => {
  it.todo("trả 200, có đúng một h1 'Nút Đồng bộ ngay' và robots noindex");
  it.todo("mở được khi chưa đăng nhập (đường /thu-*) và không nằm trong thanh điều hướng đáy");
  it.todo("mục Bốn trạng thái hiện: chưa đồng bộ lần nào, cập nhật lúc 14:02, cập nhật ngày khác, đang chạy, chờ 04:12 đếm lùi, lỗi, lỗi còn thời gian chờ");
  it.todo("mục Vị trí dựng lại hàng tiêu đề 'Hôm nay' với nút ngay bên dưới");
  it.todo("bản thật thành công: bấm → 'Đang đồng bộ…' → 'Cập nhật lúc <giờ hiện tại>'; bấm lại trong 5 phút → 'Thử lại sau 04:xx'");
  it.todo("bản thật thất bại: bấm → 'Đang đồng bộ…' → khối lỗi và nút 'Thử lại'");
  it.todo("không cuộn ngang ở 402×874 và 430×932; mọi vùng chạm ≥ 44×44");
});
