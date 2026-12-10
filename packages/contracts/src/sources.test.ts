import { describe, it } from "vitest";

describe("sources: hợp đồng kết nối Garmin", () => {
  it.todo("chấp nhận key dài từ 20 tới 512 ký tự, tự cắt khoảng trắng hai đầu");
  it.todo("từ chối key ngắn hơn 20 ký tự với lời tiếng Việt");
  it.todo("từ chối key dài hơn 512 ký tự");
  it.todo("historyBackfill.lastError: chấp nhận lời tiếng Việt hoặc null, mặc định null khi thiếu");
  it.todo("SourceConnection không có trường nào chứa key");
  it.todo("chấp nhận năm trạng thái not_connected, unverified, active, invalid, needs_reauth");
  it.todo("ConnectionCheckResult: ok = false bắt buộc có errorCode và message");
  it.todo("ConnectionCheckResult: ok = true từ chối errorCode khác null");
  it.todo("ConnectionCheckResult: retryAfterSec chỉ nhận khi errorCode là RATE_LIMITED, mặc định null");
  it.todo("HistoryBackfill từ chối daysLoaded lớn hơn daysTotal");
});
