import { describe, it } from "vitest";

describe("MetricCell", () => {
  it.todo("ok hiện số và đơn vị nhỏ; chữ ẩn đọc giá trị thành lời");
  it.todo("no_data hiện — kèm chữ ẩn Không có dữ liệu, không hiện 0");
  it.todo("unsupported hiện Thiết bị không hỗ trợ thay số");
  it.todo("có nền thì có dòng −42p so với nền; không có nền thì không có dòng");
});

describe("MetricSummaryCard", () => {
  it.todo("Cập nhật lúc 14:02 từ updatedAt; null thì Chưa đồng bộ; bỏ prop thì không có dòng");
  it.todo("điểm có số khi đang học nền thì thêm chip Đang học cơ thể bạn (5/14 ngày)");
  it.todo("không cuộn ngang ở 402×874 và 430×932; nhãn ô không bị cắt");
});
