import { describe, it } from "vitest";

describe("errors: hợp đồng lỗi chung", () => {
  it.todo("chấp nhận { error: { code: \"VALIDATION_FAILED\", message, details } } với details là danh sách trường sai");
  it.todo("chấp nhận lỗi không có details (details là tuỳ chọn)");
  it.todo("liệt kê đủ bảy mã VALIDATION_FAILED, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, RATE_LIMITED, SOURCE_NOT_CONNECTED, INTERNAL");
  it.todo("biên: chấp nhận details rỗng [] và path rỗng (lỗi ở gốc body)");
  it.todo("từ chối lỗi thiếu code hoặc thiếu message");
  it.todo("từ chối code nằm ngoài danh sách, ví dụ \"BAD_REQUEST\"");
  it.todo("từ chối message rỗng");
});
