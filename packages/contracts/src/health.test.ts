import { describe, it } from "vitest";

describe("health: phản hồi GET /api/health", () => {
  it.todo("chấp nhận { status: \"ok\", service: \"kinetiq-api\", version, time, uptimeSec } đúng hợp đồng");
  it.todo("chấp nhận time có độ lệch múi giờ +07:00");
  it.todo("biên: chấp nhận uptimeSec = 0 ngay sau khi khởi động");
  it.todo("từ chối status khác \"ok\"");
  it.todo("từ chối uptimeSec âm hoặc time không phải ISO 8601");
});
