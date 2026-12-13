import { METRIC_TILE_KEYS, stressBandOf, type StressDay } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { buildMetricTiles, type DailyMetricRow } from "./metric-tiles.js";
import { shiftDate } from "./today-date.js";

describe("baselineMean", () => {
  it.todo("14 ngày có giá trị trong 28 ngày trước: trả trung bình của 14 ngày đó");
  it.todo("biên: 13 ngày có giá trị trả null, 14 ngày trả số");
  it.todo("không tính chính ngày xem và ngày sau nó; ngày thứ 28 trước ngày xem vẫn tính, ngày thứ 29 thì không");
  it.todo("giá trị null bị bỏ, không tính là 0 (ngày không đo bước không kéo trung bình xuống)");
});

describe("buildMetricTiles", () => {
  it.todo("ca thường: 90 ngày dữ liệu, HRV 58 ms với trung bình 54 trả deltaFromBaseline 4");
  it.todo("đủ bốn ô theo thứ tự hrv_night, resting_hr, sleep_duration, steps với đơn vị ms, bpm, min, steps");
  it.todo("thời gian ngủ đổi giây sang phút làm tròn số nguyên: 25.920 giây là 432 phút");
  it.todo("số bước 8.432 với trung bình 7.900 trả chênh 532");
  it.todo("biên: ngày xem chỉ có 13 ngày trước đó thì deltaFromBaseline là null, value vẫn có");
  it.todo("ngày xem không có số đo: value null và deltaFromBaseline null");
  it.todo("ngày xem có HRV nhưng không có giấc ngủ: ô thời gian ngủ null, ba ô còn lại đủ");
  it.todo("HRV và chênh làm tròn một chữ số, không để lại số thập phân dài");
});

function metricRow(patch: Partial<DailyMetricRow> = {}): DailyMetricRow {
  return {
    date: "2026-12-11",
    hrvNightMs: null,
    restingHrBpm: null,
    steps: null,
    caloriesTotal: null,
    caloriesActive: null,
    minHrBpm: null,
    maxHrBpm: null,
    intensityMinutesModerate: null,
    intensityMinutesVigorous: null,
    intensityMinutesGoal: null,
    ...patch,
  };
}

/** Căng thẳng đã lưu ở `derived_days`; chỉ `avg` và `band` mà ô chỉ số dùng. */
const stressDay = (avg: number | null): StressDay => ({ avg, band: avg === null ? null : stressBandOf(avg) }) as StressDay;

const tile = (rows: DailyMetricRow[], key: string, stress: StressDay | null = null) =>
  buildMetricTiles("2026-12-11", rows, [], undefined, stress).find((t) => t.key === key)!;

describe("buildMetricTiles: Căng thẳng, Calo, Nhịp tim trong ngày", () => {
  it("đủ chín ô theo thứ tự METRIC_TILE_KEYS, ba ô đo trong ngày không có chênh so với nền", () => {
    const tiles = buildMetricTiles("2026-12-11", [metricRow()], []);
    expect(tiles.map((t) => t.key)).toEqual([...METRIC_TILE_KEYS]);
    expect(tiles.map((t) => t.key).slice(4)).toEqual(["stress", "calories", "heart_rate", "vo2max", "fitness_age"]);
    for (const key of ["stress", "calories", "heart_rate"]) expect(tile([metricRow()], key).deltaFromBaseline).toBeNull();
  });

  it("số thật 11/12/2026: Căng thẳng 16 (dải Nghỉ), calo 803 (vận động 12), nhịp tim 49–75", () => {
    const rows = [metricRow({ caloriesTotal: 803, caloriesActive: 12, minHrBpm: 49, maxHrBpm: 75 })];
    expect(tile(rows, "stress", stressDay(15.6))).toMatchObject({ value: 16, unit: "level", qualifier: "rest" });
    expect(tile(rows, "calories")).toMatchObject({ value: 803, unit: "kcal", secondaryValue: 12 });
    expect(tile(rows, "heart_rate")).toMatchObject({ value: 49, unit: "bpm", secondaryValue: 75 });
  });

  it("ô Căng thẳng mang dải của Kinetiq: 39 là dải Thấp, 62 là Vừa, 80 là Cao", () => {
    expect(tile([metricRow()], "stress", stressDay(39)).qualifier).toBe("low");
    expect(tile([metricRow()], "stress", stressDay(62)).qualifier).toBe("medium");
    expect(tile([metricRow()], "stress", stressDay(80)).qualifier).toBe("high");
  });

  it("ngày không có dòng, hoặc số đo vắng hay âm: value null, không thành 0", () => {
    const empty = buildMetricTiles("2026-12-11", [], []);
    for (const key of ["stress", "calories", "heart_rate"]) {
      expect(empty.find((t) => t.key === key)).toMatchObject({ value: null, secondaryValue: null, qualifier: null });
    }
    const negative = [metricRow({ caloriesTotal: -1, caloriesActive: 5, minHrBpm: -1, maxHrBpm: 80 })];
    expect(tile(negative, "stress", stressDay(null))).toMatchObject({ value: null, qualifier: null });
    expect(tile(negative, "calories")).toMatchObject({ value: null, secondaryValue: null });
    expect(tile(negative, "heart_rate")).toMatchObject({ value: null, secondaryValue: null });
  });

  it("Căng thẳng 0 và calo vận động 0 là số đo thật, giữ 0", () => {
    const rows = [metricRow({ caloriesTotal: 1800, caloriesActive: 0 })];
    expect(tile(rows, "stress", stressDay(0)).value).toBe(0);
    expect(tile(rows, "calories")).toMatchObject({ value: 1800, secondaryValue: 0 });
  });

  it("khoảng nhịp tim cần đủ hai đầu và đúng thứ tự", () => {
    expect(tile([metricRow({ minHrBpm: 49 })], "heart_rate")).toMatchObject({ value: null, secondaryValue: null });
    expect(tile([metricRow({ minHrBpm: 90, maxHrBpm: 60 })], "heart_rate")).toMatchObject({ value: null, secondaryValue: null });
    expect(tile([metricRow({ minHrBpm: 60, maxHrBpm: 60 })], "heart_rate")).toMatchObject({ value: 60, secondaryValue: 60 });
  });

  it("bốn ô cũ vẫn có chênh so với nền khi đủ 14 ngày", () => {
    const rows = Array.from({ length: 15 }, (_, i) =>
      metricRow({ date: shiftDate("2026-12-10", i - 14), steps: i === 14 ? 9000 : 8000 }),
    );
    const steps = buildMetricTiles("2026-12-10", rows, []).find((t) => t.key === "steps");
    expect(steps?.value).toBe(9000);
    expect(steps?.deltaFromBaseline).toBe(1000);
  });
});

describe("buildMetricTiles: VO2 max và Tuổi thể lực", () => {
  const fitnessTile = (fitness: Parameters<typeof buildMetricTiles>[3], key: "vo2max" | "fitness_age", date = "2026-12-11") =>
    buildMetricTiles(date, [metricRow()], [], fitness).find((t) => t.key === key)!;

  it("không có số nào: hai ô value null, không có ngày, không thành 0", () => {
    const tiles = buildMetricTiles("2026-12-11", [metricRow()], []);
    expect(tiles.find((t) => t.key === "vo2max")).toEqual({
      key: "vo2max", value: null, unit: "ml_kg_min", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null,
    });
    expect(tiles.find((t) => t.key === "fitness_age")).toEqual({
      key: "fitness_age", value: null, unit: "years", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null,
    });
  });

  it("VO2 max đo đúng ngày xem: có số, asOfDate null", () => {
    const tile = fitnessTile({ vo2Max: { date: "2026-12-11", value: 53.1 }, fitnessAge: null }, "vo2max");
    expect(tile).toMatchObject({ value: 53.1, unit: "ml_kg_min", asOfDate: null, deltaFromBaseline: null });
  });

  it("VO2 max đo trước ngày xem: giữ số và ghi ngày đo vào asOfDate", () => {
    const tile = fitnessTile({ vo2Max: { date: "2026-12-08", value: 53.1 }, fitnessAge: null }, "vo2max");
    expect(tile).toMatchObject({ value: 53.1, asOfDate: "2026-12-08" });
  });

  it("VO2 max làm tròn một chữ số", () => {
    expect(fitnessTile({ vo2Max: { date: "2026-12-11", value: 51.7000007 }, fitnessAge: null }, "vo2max").value).toBe(51.7);
  });

  it("Tuổi thể lực làm tròn số nguyên, kèm tuổi thật ở secondaryValue và ngày Garmin tính", () => {
    const tile = fitnessTile(
      { vo2Max: null, fitnessAge: { date: "2026-11-29", fitnessAge: 33.9, chronologicalAge: 39 } },
      "fitness_age",
    );
    expect(tile).toMatchObject({ value: 34, unit: "years", secondaryValue: 39, asOfDate: "2026-11-29", deltaFromBaseline: null });
  });

  it("Tuổi thể lực tính đúng ngày xem: asOfDate null", () => {
    const tile = fitnessTile(
      { vo2Max: null, fitnessAge: { date: "2026-12-11", fitnessAge: 33.5, chronologicalAge: 39 } },
      "fitness_age",
    );
    expect(tile).toMatchObject({ value: 34, asOfDate: null });
  });
});
