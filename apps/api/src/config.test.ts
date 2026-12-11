import { describe, expect, it } from "vitest";
import { readTrustProxy } from "./config.js";

describe("config: đọc cổng KINETIQ_API_PORT", () => {
  it.todo("trả 3001 khi KINETIQ_API_PORT không đặt hoặc là chuỗi rỗng");
  it.todo("trả 4101 khi KINETIQ_API_PORT=4101");
  it.todo("biên: chấp nhận cổng 1 và 65535");
  it.todo("lỗi: từ chối khởi động khi cổng là 0, 65536, \"abc\" hoặc \"30.5\"");
});

describe("config: đọc KINETIQ_TRUST_PROXY", () => {
  it("không tin proxy nào khi biến không đặt hoặc chỉ có khoảng trắng", () => {
    expect(readTrustProxy({})).toBeUndefined();
    expect(readTrustProxy({ KINETIQ_TRUST_PROXY: "  " })).toBeUndefined();
  });

  it("trả nguyên giá trị đã cắt khoảng trắng, ví dụ uniquelocal sau Caddy của môi trường beta", () => {
    expect(readTrustProxy({ KINETIQ_TRUST_PROXY: " uniquelocal " })).toBe("uniquelocal");
  });
});

describe("config: đọc KINETIQ_RATE_LIMIT_PER_MIN", () => {
  it.todo("trả 60 khi biến không đặt hoặc chỉ có khoảng trắng");
  it.todo("trả 600 khi KINETIQ_RATE_LIMIT_PER_MIN=600");
  it.todo("biên: chấp nhận 1");
  it.todo("lỗi: từ chối 0, -5, \"abc\", \"30.5\" để dừng khởi động");
});
