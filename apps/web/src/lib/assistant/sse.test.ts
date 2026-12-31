import { describe, it } from "vitest";

describe("sse: tách sự kiện từ luồng chữ", () => {
  it.todo("cắt luồng ở mọi vị trí, kể cả giữa \\r và \\n: ra cùng danh sách sự kiện như khi nhận một lần");
  it.todo("nhiều dòng data trong một sự kiện: nối bằng xuống dòng");
  it.todo("dòng chú thích `: ping`: bỏ qua, không ra sự kiện");
  it.todo("luồng đứt trước dòng trống: không phát sự kiện dở");
});
