import type {
  NormalizedActivity,
  NormalizedActivityDetail,
  NormalizedDailyMetric,
  NormalizedFitnessMetric,
  NormalizedGarminData,
} from "@kinetiq/sources";
import { describe, expect, it } from "vitest";
import { changedPhysiologicalDays } from "./changed-days.js";

const empty: NormalizedGarminData = {
  dailyMetrics: [],
  sleeps: [],
  hrSamples: [],
  activities: [],
  daySeries: [],
  activityDetails: [],
  fitnessMetrics: [],
  bodyMeasurements: [],
  cycleDays: [],
};

const emptyRows = { dailyMetrics: [], sleeps: [], hrSamples: [], activities: [], daySeries: [], activityDetails: [], fitnessMetrics: [], bodyMeasurements: [], cycleDays: [] };

const vo2 = (metricDate: string, value: number): NormalizedFitnessMetric => ({
  metricDate,
  rawPayloadId: "raw",
  vo2max: value,
  vo2maxCycling: null,
  fitnessAge: null,
  fitnessAgePrevious: null,
  chronologicalAge: null,
  fitnessAgeBmi: null,
  fitnessAgeRhrBpm: null,
  vigorousDaysAvg: null,
  vigorousMinutesAvg: null,
});

const activity = (): NormalizedActivity => ({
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
});

/** Chi tiết buổi tập mang Training Load của Garmin (`vendor_load`). */
const detail = (vendorLoad: number | null, startAt = new Date("2026-12-01T01:00:00Z")): NormalizedActivityDetail =>
  ({ sourceActivityId: "a-1", rawPayloadId: "raw", startAt, vendorLoad }) as NormalizedActivityDetail;

const metric = (metricDate: string, hrvStatus: string | null): NormalizedDailyMetric =>
  ({ metricDate, rawPayloadId: "raw", hrvNightAvgMs: 48, hrvStatus }) as NormalizedDailyMetric;

const hrSample = (at: string) => ({ ts: new Date(at), bpm: 62, rawPayloadId: "raw" }) as NormalizedGarminData["hrSamples"][number];

const days = (from: string, count: number): string[] =>
  Array.from({ length: count }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));

describe("changedPhysiologicalDays: ngày Trạng thái tập luyện phải tính lại", () => {
  it("lần đo VO2 max mới đánh dấu ngày đo và các ngày sau, không quá ngày through", () => {
    const out = changedPhysiologicalDays({ before: empty, after: { ...empty, fitnessMetrics: [vo2("2026-12-08", 53.1)] }, through: "2026-12-13" });
    expect(out).toEqual(days("2026-12-08", 6));
  });

  it("lần đo VO2 max cũ 40 ngày vẫn đánh dấu mọi ngày tới through (nhãn phát lại 14 ngày cộng cửa sổ 28 ngày)", () => {
    const out = changedPhysiologicalDays({ before: empty, after: { ...empty, fitnessMetrics: [vo2("2026-10-01", 51.7)] }, through: "2026-12-13" });
    expect(out).toEqual(days("2026-10-01", 74));
    expect(out).toContain("2026-11-10");
  });

  it("buổi tải đổi ở hôm nay − 30 vẫn đánh dấu hôm nay − 2 (mãn tính EWMA không có cửa sổ)", () => {
    const session = (vendorLoad: number | null) => detail(vendorLoad, new Date("2026-11-13T01:00:00Z"));
    const out = changedPhysiologicalDays({
      before: { ...empty, activityDetails: [session(null)] },
      after: { ...empty, activityDetails: [session(150)] },
      through: "2026-12-13",
    });
    expect(out).toContain("2026-12-11");
    expect(out).toEqual(days("2026-11-13", 31));
  });

  it("mẫu nhịp tim đổi ở hôm nay − 30 đánh dấu mọi ngày sau tới through (ACWR Strain dùng chuỗi 112 ngày)", () => {
    const out = changedPhysiologicalDays({
      before: empty,
      after: { ...empty, hrSamples: [hrSample("2026-11-13T05:00:00Z")] },
      through: "2026-12-13",
    });
    expect(out).toEqual(days("2026-11-13", 31));
  });

  it("mẫu nhịp tim bị xoá cũng đánh dấu từ ngày của nó tới through", () => {
    const out = changedPhysiologicalDays({
      before: empty,
      after: empty,
      removed: { ...emptyRows, hrSamples: [{ ts: new Date("2026-12-01T05:00:00Z") }] },
      through: "2026-12-05",
    });
    expect(out).toEqual(days("2026-12-01", 5));
  });

  it("lần đo đã có và không đổi nội dung thì không đánh dấu; đổi giá trị thì đánh dấu", () => {
    const row = vo2("2026-12-08", 53.1);
    const same = changedPhysiologicalDays({
      before: { ...empty, fitnessMetrics: [row] },
      after: { ...empty, fitnessMetrics: [{ ...row, rawPayloadId: "raw-khac" }] },
      through: "2026-12-13",
    });
    expect(same).toEqual([]);
    const changed = changedPhysiologicalDays({
      before: { ...empty, fitnessMetrics: [row] },
      after: { ...empty, fitnessMetrics: [vo2("2026-12-08", 53.4)] },
      through: "2026-12-13",
    });
    expect(changed).toEqual(days("2026-12-08", 6));
  });

  it("lần đo VO2 max bị xoá đánh dấu ngày đo và các ngày sau", () => {
    const out = changedPhysiologicalDays({
      before: empty,
      after: empty,
      removed: { ...emptyRows, fitnessMetrics: [{ metricDate: "2026-12-10" }] },
      through: "2026-12-13",
    });
    expect(out).toEqual(days("2026-12-10", 4));
  });

  it("Training Load (`vendor_load`) của buổi đổi đánh dấu ngày buổi tập và các ngày sau", () => {
    const out = changedPhysiologicalDays({
      before: { ...empty, activities: [activity()], activityDetails: [detail(null)] },
      after: { ...empty, activities: [activity()], activityDetails: [detail(81.2)] },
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
