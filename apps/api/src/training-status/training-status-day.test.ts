import { TrainingStatusDaySchema } from "@kinetiq/contracts";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { describe, expect, it } from "vitest";
import { inScoreDay, scoreDayFromStoredRows } from "../scores/score-day.js";
import { buildTrainingStatusDay, type TrainingStatusScoreRow } from "./training-status-day.js";

const components = {
  label: "maintaining",
  rawLabel: "productive",
  rule: 7,
  acwr: 1.052,
  acuteLoad: 41.3,
  chronicLoad: 39.3,
  chainDays: 81,
  validSessions14d: 4,
  hrvStatus: "BALANCED",
  hrvBad: false,
  vo2: {
    trend: "up",
    delta: 1.4,
    first: { date: "2026-11-16", value: 51.7 },
    last: { date: "2026-12-08", value: 53.1 },
  },
  sessions: [{ id: "act-1", type: "boxing", name: "Võ thuật", date: "2026-12-07", load: 94.2, source: "garmin" }],
  flags: [],
};

const row = (algoVersion: string, value: number | null = 1.052, over: Partial<TrainingStatusScoreRow> = {}): TrainingStatusScoreRow => ({
  value,
  confidence: "full",
  algoVersion,
  components,
  ...over,
});

describe("buildTrainingStatusDay", () => {
  it("ghép dòng đã lưu thành TrainingStatusDay đúng hợp đồng, value là ACWR", () => {
    const day = buildTrainingStatusDay("2026-12-08", [row(ALGO_VERSION)]);
    expect(() => TrainingStatusDaySchema.parse(day)).not.toThrow();
    expect(day).toMatchObject({
      date: "2026-12-08",
      algoVersion: ALGO_VERSION,
      kinetiq: { value: 1.052, confidence: "full", label: "maintaining", rawLabel: "productive", rule: 7, chainDays: 81 },
    });
    expect(day.kinetiq!.sessions[0]).toMatchObject({ type: "boxing", load: 94.2, source: "garmin" });
  });

  it("đọc phiên bản hiện hành nếu có, không thì phiên bản mới nhất, không trộn", () => {
    expect(buildTrainingStatusDay("2026-12-08", [row("1.3.0", 2), row(ALGO_VERSION, 1)]).kinetiq!.value).toBe(1);
    const older = buildTrainingStatusDay("2026-12-08", [row("1.3.0", 2), row("1.3.1", 3)]);
    expect(older.algoVersion).toBe("1.3.1");
    expect(older.kinetiq!.value).toBe(3);
  });

  it("ngày không có dòng điểm: kinetiq null, algoVersion hiện hành", () => {
    const day = buildTrainingStatusDay("2026-12-08", []);
    expect(day).toEqual({ date: "2026-12-08", algoVersion: ALGO_VERSION, kinetiq: null });
    expect(() => TrainingStatusDaySchema.parse(day)).not.toThrow();
  });

  it("components sai dạng hoặc nhãn lạ thì ném lỗi, không trả nhãn sai", () => {
    expect(() => buildTrainingStatusDay("2026-12-08", [row(ALGO_VERSION, 1, { components: { label: "maintaining" } })])).toThrow();
    expect(() => buildTrainingStatusDay("2026-12-08", [row(ALGO_VERSION, 1, { components: { ...components, label: "peaking" } })])).toThrow();
  });
});

describe("dòng training_status trong ScoreDay", () => {
  it("không nằm trong ScoreDay: bỏ qua, không ném lỗi kind lạ và không quyết định phiên bản", () => {
    expect(inScoreDay({ kind: "training_status" })).toBe(false);
    expect(inScoreDay({ kind: "strain" })).toBe(true);
    const day = scoreDayFromStoredRows(
      "2026-12-08",
      [{ kind: "training_status", value: 1.05, confidence: "full", algoVersion: "9.9.9", components }],
      10,
    );
    expect(day.algoVersion).toBe(ALGO_VERSION);
    expect(day.strain.value).toBeNull();
  });
});
