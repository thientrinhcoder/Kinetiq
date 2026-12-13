import { ReadinessDaySchema } from "@kinetiq/contracts";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { describe, expect, it } from "vitest";
import { inScoreDay, scoreDayFromStoredRows } from "../scores/score-day.js";
import { buildReadinessDay, type ReadinessScoreRow } from "./readiness-day.js";

const components = {
  band: "ready",
  parts: [
    { key: "recovery", value: 76, score: 76, weight: 0.3, share: 0.3, contribution: 22.8 },
    { key: "sleep_score", value: 85, score: 85, weight: 0.1, share: 0.1, contribution: 8.5 },
    { key: "sleep_debt", value: 33.5, score: 44.167, weight: 0.1, share: 0.1, contribution: 4.4167 },
    { key: "load", value: 1.42, score: 70, weight: 0.15, share: 0.15, contribution: 10.5 },
    { key: "recovery_time", value: 24, score: 50, weight: 0.25, share: 0.25, contribution: 12.5 },
    { key: "stress", value: -0.5, score: 69.146, weight: 0.1, share: 0.1, contribution: 6.9146 },
  ],
  missing: [],
  recoveryHours: 24,
  recoverySessions: [
    {
      id: "act-1",
      type: "boxing",
      name: "Võ thuật",
      endAt: "2026-12-07T16:10:00.000Z",
      load: 90,
      source: "garmin",
      needHours: 36,
      hoursSinceEnd: 14,
      remainingHours: 22,
    },
  ],
  wakeAt: "2026-12-07T23:00:00.000Z",
  flags: ["readiness_uncalibrated"],
};

const row = (algoVersion: string, value: number | null = 65.631, over: Partial<ReadinessScoreRow> = {}): ReadinessScoreRow => ({
  value,
  confidence: "full",
  algoVersion,
  components,
  ...over,
});

describe("buildReadinessDay", () => {
  it("ghép dòng đã lưu thành ReadinessDay đúng hợp đồng, kèm nhãn Tạm tính khi chưa hiệu chỉnh", () => {
    const day = buildReadinessDay("2026-12-08", [row(ALGO_VERSION)]);
    expect(() => ReadinessDaySchema.parse(day)).not.toThrow();
    expect(day).toMatchObject({
      date: "2026-12-08",
      algoVersion: ALGO_VERSION,
      kinetiq: { value: 65.631, confidence: "full", provisional: true, band: "ready", recoveryHours: 24 },
    });
    expect(day.kinetiq!.parts).toHaveLength(6);
  });

  it("đã hiệu chỉnh và Hồi phục đủ nền thì không còn Tạm tính; Hồi phục nền 7–13 ngày vẫn Tạm tính", () => {
    const calibrated = { ...components, flags: [] };
    expect(buildReadinessDay("2026-12-08", [row(ALGO_VERSION, 65, { components: calibrated })]).kinetiq!.provisional).toBe(false);
    expect(
      buildReadinessDay("2026-12-08", [row(ALGO_VERSION, 65, { components: calibrated, confidence: "provisional" })]).kinetiq!.provisional,
    ).toBe(true);
  });

  it("đọc phiên bản hiện hành nếu có, không thì phiên bản mới nhất, không trộn", () => {
    expect(buildReadinessDay("2026-12-08", [row("1.4.0", 20), row(ALGO_VERSION, 70)]).kinetiq!.value).toBe(70);
    const older = buildReadinessDay("2026-12-08", [row("1.4.0", 20), row("1.4.1", 30)]);
    expect(older.algoVersion).toBe("1.4.1");
    expect(older.kinetiq!.value).toBe(30);
  });

  it("ngày không có dòng điểm: kinetiq null, algoVersion hiện hành", () => {
    const day = buildReadinessDay("2026-12-08", []);
    expect(day).toEqual({ date: "2026-12-08", algoVersion: ALGO_VERSION, kinetiq: null });
    expect(() => ReadinessDaySchema.parse(day)).not.toThrow();
  });

  it("components sai dạng, dải lạ hoặc ít hơn 4 thành phần thì ném lỗi, không trả điểm sai", () => {
    expect(() => buildReadinessDay("2026-12-08", [row(ALGO_VERSION, 1, { components: { band: "ready" } })])).toThrow();
    expect(() => buildReadinessDay("2026-12-08", [row(ALGO_VERSION, 1, { components: { ...components, band: "peak" } })])).toThrow();
    expect(() => buildReadinessDay("2026-12-08", [row(ALGO_VERSION, 1, { components: { ...components, parts: components.parts.slice(0, 3) } })])).toThrow();
  });

  it("điểm ngoài 0–100 thì ném lỗi", () => {
    expect(() => buildReadinessDay("2026-12-08", [row(ALGO_VERSION, 120)])).toThrow();
  });
});

describe("dòng readiness trong ScoreDay", () => {
  it("không nằm trong ScoreDay: bỏ qua, không ném lỗi kind lạ và không quyết định phiên bản", () => {
    expect(inScoreDay({ kind: "readiness" })).toBe(false);
    const day = scoreDayFromStoredRows(
      "2026-12-08",
      [{ kind: "readiness", value: 65.6, confidence: "full", algoVersion: "9.9.9", components }],
      10,
    );
    expect(day.algoVersion).toBe(ALGO_VERSION);
    expect(day.strain.value).toBeNull();
  });
});
