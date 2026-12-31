import { describe, expect, it } from "vitest";
import type { TrendResponse } from "@kinetiq/contracts";
import { fetchTrend } from "./load-metrics";
import { trendTooDense } from "./trend-range";

describe("parseTrendRange (?khoang=)", () => {
  it.todo("'7', '30', '90' cho đúng 7, 30, 90");
  it.todo("thiếu tham số cho mặc định 30");
  it.todo("giá trị lạ '14', 'abc', '30.5', '-7', '' cho 30, không ném lỗi");
  it.todo("có khoảng trắng hai đầu ' 90 ' vẫn cho 90");
  it.todo("tham số lặp ?khoang=90&khoang=7 lấy giá trị đầu là 90");
});

describe("trendRangeLabel", () => {
  it.todo("7 hiển thị '7 ngày', 30 hiển thị '30 ngày', 90 hiển thị '90 ngày'");
});

describe("khoảng dài và kỳ gộp trên URL", () => {
  it.todo("?khoang=365 → 365, ?khoang=tat-ca → all, ?khoang=all → 30");
  it.todo("?ky=tuan với 90 ngày → week; ?ky=nam với 90 ngày → bỏ; ?ky=tuan với 30 ngày → bỏ");
  it.todo("trendBucketFits: 1096 ngày cho month và year, không cho day (1096 cột) và week (157 cột)");
});

describe("giới hạn số cột của Tất cả", () => {
  const twoYears = { range: "all", from: "2025-01-01", end: "2026-12-31" } as const;

  it("730 ngày theo ngày là quá dày; theo tuần thì vẽ được", () => {
    expect(trendTooDense({ ...twoYears, bucket: "day" })).toBe(true);
    expect(trendTooDense({ ...twoYears, bucket: "week" })).toBe(false);
  });
  it("biên: 120 ngày theo ngày vẽ được, 121 ngày thì không", () => {
    expect(trendTooDense({ range: "all", bucket: "day", from: "2026-09-03", end: "2026-12-31" })).toBe(false);
    expect(trendTooDense({ range: "all", bucket: "day", from: "2026-09-02", end: "2026-12-31" })).toBe(true);
  });

  function source(auto: "day" | "week") {
    const asked: unknown[] = [];
    const getMetricTrend = async (q: { bucket?: string }) => {
      asked.push(q.bucket);
      return { ...twoYears, bucket: q.bucket ?? auto } as TrendResponse;
    };
    return { asked, getMetricTrend };
  }
  it("?khoang=tat-ca&ky=ngay với hai năm dữ liệu: tải lại theo kỳ API tự chọn", async () => {
    const s = source("week");
    expect((await fetchTrend(s, { metric: "hr.resting", range: "all", bucket: "day" })).bucket).toBe("week");
    expect(s.asked).toEqual(["day", undefined]);
  });
  it("kỳ vẽ được thì chỉ tải một lần", async () => {
    const s = source("week");
    await fetchTrend(s, { metric: "hr.resting", range: "all", bucket: "month" });
    expect(s.asked).toEqual(["month"]);
  });
});
