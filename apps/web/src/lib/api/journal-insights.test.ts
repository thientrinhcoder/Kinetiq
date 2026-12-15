import { describe, expect, it } from "vitest";
import { createApiClient } from "./client";
import { habitImpacts, weeklySummaries } from "./journal-insights";

function fakeClient(body: unknown, seen: string[]) {
  return createApiClient({
    baseUrl: "http://api.test",
    fetch: async (input) => {
      seen.push(String(input));
      return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
    },
  });
}

describe("lớp gọi API của tác động thói quen và tổng kết tuần", () => {
  it("weeklySummaries gửi limit vào query và trả mảng summaries", async () => {
    const seen: string[] = [];
    await expect(weeklySummaries(4, fakeClient({ summaries: [] }, seen))).resolves.toEqual([]);
    expect(seen).toEqual(["http://api.test/api/me/weekly-summaries?limit=4"]);
  });

  it("weeklySummaries từ chối limit ngoài 1–12 trước khi gọi mạng", async () => {
    const seen: string[] = [];
    await expect(weeklySummaries(13, fakeClient({ summaries: [] }, seen))).rejects.toThrow(RangeError);
    await expect(weeklySummaries(0, fakeClient({ summaries: [] }, seen))).rejects.toThrow(RangeError);
    expect(seen).toEqual([]);
  });

  it("habitImpacts lệch hợp đồng (clear mà không có Δ) ném lỗi kind contract", async () => {
    const body = {
      windowDays: 90,
      from: "2026-09-17",
      to: "2026-12-15",
      items: [
        {
          itemId: "00000000-0000-4000-8000-000000000001",
          name: "Giãn cơ",
          category: "activity",
          kind: "check",
          withCount: 7,
          withoutCount: 13,
          metrics: {
            recovery: { status: "clear", withCount: 7, withoutCount: 12, unit: "point" },
            hrv: { status: "unclear", withCount: 7, withoutCount: 12, unit: "ms" },
            sleep: { status: "unclear", withCount: 7, withoutCount: 12, unit: "point" },
          },
          sentence: null,
        },
      ],
    };
    await expect(habitImpacts(fakeClient(body, []))).rejects.toMatchObject({ kind: "contract" });
  });

  it.todo("habitImpacts gọi GET /api/me/journal/habit-impacts và trả nguyên phản hồi đã parse");
  it.todo("401 từ hai route ném ApiClientError kind unauthorized để trang làm mới phiên");
  it.todo("summaries không xếp tuần mới nhất trước thì ném kind contract");
});
