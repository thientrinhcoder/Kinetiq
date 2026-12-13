import type { NormalizedActivity, NormalizedDailyMetric, NormalizedGarminData, NormalizedVo2Max } from "@kinetiq/sources";
import { describe, expect, it } from "vitest";
import { changedPhysiologicalDays, TRAINING_FORWARD_DAYS } from "./changed-days.js";

const empty: NormalizedGarminData = { dailyMetrics: [], sleeps: [], hrSamples: [], activities: [], vo2Max: [], fitnessAge: [] };

const vo2 = (metricDate: string, value: number): NormalizedVo2Max => ({
  metricDate,
  rawPayloadId: "raw",
  vo2MaxPrecise: value,
  vo2MaxValue: Math.round(value),
});

const activity = (trainingLoad: number | null): NormalizedActivity => ({
  sourceActivityId: "a-1",
  rawPayloadId: "raw",
  activityType: "running",
  name: null,
  startAt: new Date("2026-12-01T01:00:00Z"),
  durationSeconds: 1800,
  distanceM: null,
  avgHrBpm: 150,
  maxHrBpm: 170,
  hrZone1Seconds: null,
  hrZone2Seconds: null,
  hrZone3Seconds: null,
  hrZone4Seconds: null,
  hrZone5Seconds: null,
  trainingLoad,
});

const metric = (metricDate: string, hrvStatus: string | null): NormalizedDailyMetric =>
  ({ metricDate, rawPayloadId: "raw", hrvNightAvgMs: 48, hrvStatus }) as NormalizedDailyMetric;

const days = (from: string, count: number): string[] =>
  Array.from({ length: count }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));

describe("changedPhysiologicalDays: ngày Trạng thái tập luyện phải tính lại", () => {
  it("lần đo VO2 max mới đánh dấu ngày đo và các ngày sau, không quá ngày through", () => {
    const out = changedPhysiologicalDays({ before: empty, after: { ...empty, vo2Max: [vo2("2026-12-08", 53.1)] }, through: "2026-12-13" });
    expect(out).toEqual(days("2026-12-08", 6));
  });

  it("through đủ xa thì mở rộng đủ 27 ngày sau ngày đo", () => {
    const out = changedPhysiologicalDays({ before: empty, after: { ...empty, vo2Max: [vo2("2026-10-01", 51.7)] }, through: "2026-12-31" });
    expect(out).toEqual(days("2026-10-01", TRAINING_FORWARD_DAYS + 1));
  });

  it("lần đo đã có và không đổi nội dung thì không đánh dấu; đổi giá trị thì đánh dấu", () => {
    const row = vo2("2026-12-08", 53.1);
    const same = changedPhysiologicalDays({
      before: { ...empty, vo2Max: [row] },
      after: { ...empty, vo2Max: [{ ...row, rawPayloadId: "raw-khac" }] },
      through: "2026-12-13",
    });
    expect(same).toEqual([]);
    const changed = changedPhysiologicalDays({
      before: { ...empty, vo2Max: [row] },
      after: { ...empty, vo2Max: [vo2("2026-12-08", 53.4)] },
      through: "2026-12-13",
    });
    expect(changed).toEqual(days("2026-12-08", 6));
  });

  it("lần đo VO2 max bị xoá đánh dấu ngày đo và các ngày sau", () => {
    const out = changedPhysiologicalDays({
      before: empty,
      after: empty,
      removed: { dailyMetrics: [], sleeps: [], hrSamples: [], activities: [], vo2Max: [{ metricDate: "2026-12-10" }] },
      through: "2026-12-13",
    });
    expect(out).toEqual(days("2026-12-10", 4));
  });

  it("Training Load của buổi đổi đánh dấu ngày buổi tập và các ngày sau", () => {
    const out = changedPhysiologicalDays({
      before: { ...empty, activities: [activity(null)] },
      after: { ...empty, activities: [activity(81.2)] },
      through: "2026-12-05",
    });
    expect(out).toEqual(days("2026-12-01", 5));
  });

  it("HRV Status đổi đánh dấu ngày đó và các ngày sau; không đổi thì không", () => {
    const before = { ...empty, dailyMetrics: [metric("2026-12-02", "BALANCED")] };
    expect(changedPhysiologicalDays({ before, after: { ...empty, dailyMetrics: [metric("2026-12-02", "LOW")] }, through: "2026-12-04" })).toEqual(
      days("2026-12-02", 3),
    );
    expect(changedPhysiologicalDays({ before, after: { ...before }, through: "2026-12-04" })).toEqual([]);
  });

  it("không có through thì không mở rộng về sau, chỉ ngày của chính dòng đổi", () => {
    const out = changedPhysiologicalDays({ before: empty, after: { ...empty, dailyMetrics: [metric("2026-12-02", "LOW")] } });
    expect(out).toEqual(["2026-12-02"]);
  });
});

const hrSample = (at: string) => ({ ts: new Date(at), bpm: 62, rawPayloadId: "raw" }) as NormalizedGarminData["hrSamples"][number];

describe("changedPhysiologicalDays: ngày sau ngày đổi cho Sẵn sàng tập", () => {
  it("ngày có số đo đổi kéo theo ngày kế tiếp (đọc căng thẳng và Hồi phục hôm qua), không quá ngày through", () => {
    const out = changedPhysiologicalDays({
      before: empty,
      after: { ...empty, hrSamples: [hrSample("2026-12-12T05:00:00Z")] },
      through: "2026-12-13",
    });
    expect(out).toEqual(["2026-12-12", "2026-12-13"]);
    const capped = changedPhysiologicalDays({
      before: empty,
      after: { ...empty, hrSamples: [hrSample("2026-12-13T05:00:00Z")] },
      through: "2026-12-13",
    });
    expect(capped).toEqual(["2026-12-13"]);
  });

  it("không có through thì không mở rộng", () => {
    const out = changedPhysiologicalDays({ before: empty, after: { ...empty, hrSamples: [hrSample("2026-12-05T05:00:00Z")] } });
    expect(out).toEqual(["2026-12-05"]);
  });
});
