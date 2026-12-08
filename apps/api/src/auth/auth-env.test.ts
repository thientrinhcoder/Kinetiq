import { describe, it } from "vitest";

describe("readAuthEnv: biến môi trường của auth", () => {
  it.todo("đọc đủ năm biến KINETIQ_DATABASE_URL, KINETIQ_AUTH_SECRET, KINETIQ_AUTH_URL, KINETIQ_PASSKEY_RP_ID, KINETIQ_WEB_ORIGIN");
  it.todo("bỏ dấu / cuối của KINETIQ_AUTH_URL và KINETIQ_WEB_ORIGIN");
  it.todo("secureCookies = false với http://localhost:4111, = true với https://kinetiq.example.vn");
  it.todo("biên: KINETIQ_AUTH_SECRET đúng 32 ký tự được chấp nhận, 31 ký tự bị từ chối");
  it.todo("lỗi: thiếu biến thì ném lỗi liệt kê mọi biến hỏng và chỉ tới apps/api/.env.example");
  it.todo("lỗi: KINETIQ_DATABASE_URL không bắt đầu bằng postgres:// hoặc URL không phải http(s)");
});
