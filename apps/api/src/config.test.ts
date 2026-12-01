import { describe, it } from "vitest";

describe("config: đọc cổng KINETIQ_API_PORT", () => {
  it.todo("trả 3001 khi KINETIQ_API_PORT không đặt hoặc là chuỗi rỗng");
  it.todo("trả 4101 khi KINETIQ_API_PORT=4101");
  it.todo("biên: chấp nhận cổng 1 và 65535");
  it.todo("lỗi: từ chối khởi động khi cổng là 0, 65536, \"abc\" hoặc \"30.5\"");
});
