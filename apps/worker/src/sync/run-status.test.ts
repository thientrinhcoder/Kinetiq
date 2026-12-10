import { describe, it } from "vitest";

describe("failStaleRuns", () => {
  it.todo("đóng dòng queued/running không cập nhật quá 1800 giây thành failed với lời 'bị gián đoạn', trả số dòng đã đóng");
  it.todo("biên: dòng cập nhật 1799 giây trước giữ nguyên");
  it.todo("bỏ qua keepRunId, dòng người khác, nguồn khác và dòng đã succeeded/failed");
  it.todo("dòng queued đang chờ thử lại sau 429 (cập nhật dưới 15 phút trước) không bị đóng");
  it.todo("chạy trong withUserContext của chính người đó (RLS)");
});
