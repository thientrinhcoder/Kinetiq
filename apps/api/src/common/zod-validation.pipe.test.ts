import { describe, it } from "vitest";

describe("ZodValidationPipe", () => {
  it.todo("trả giá trị đã parse (đã bỏ trường lạ) khi đầu vào hợp lệ");
  it.todo("ném ApiException 400 VALIDATION_FAILED kèm details { path, message } cho từng trường sai");
  it.todo("biên: lỗi ở gốc body có path là chuỗi rỗng");
  it.todo("biên: path lồng nhau nối bằng dấu chấm, ví dụ \"metrics.0.value\"");
});
