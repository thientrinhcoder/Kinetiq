import { METRIC_TILE_KEYS } from "@kinetiq/contracts";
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
    stressAvg: null,
    stressQualifier: null,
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

const tile = (rows: DailyMetricRow[], key: string) => buildMetricTiles("2026-12-11", rows, []).find((t) => t.key === key)!;

describe("buildMetricTiles: Căng thẳng, Calo, Nhịp tim trong ngày", () => {
  it("đủ bảy ô theo thứ tự METRIC_TILE_KEYS, ba ô mới không có chênh so với nền", () => {
    const tiles = buildMetricTiles("2026-12-11", [metricRow()], []);
    expect(tiles.map((t) => t.key)).toEqual([...METRIC_TILE_KEYS]);
    expect(tiles.map((t) => t.key).slice(4)).toEqual(["stress", "calories", "heart_rate"]);
    for (const key of ["stress", "calories", "heart_rate"]) expect(tile([metricRow()], key).deltaFromBaseline).toBeNull();
  });

  it("số thật 11/12/2026: stress 16 chưa xếp mức, calo 803 (vận động 12), nhịp tim 49–75", () => {
    const rows = [
      metricRow({ stressAvg: 16, stressQualifier: "unknown", caloriesTotal: 803, caloriesActive: 12, minHrBpm: 49, maxHrBpm: 75 }),
    ];
    expect(tile(rows, "stress")).toMatchObject({ value: 16, unit: "level", qualifier: null });
    expect(tile(rows, "calories")).toMatchObject({ value: 803, unit: "kcal", secondaryValue: 12 });
    expect(tile(rows, "heart_rate")).toMatchObject({ value: 49, unit: "bpm", secondaryValue: 75 });
  });

  it("giữ nhãn mức stress của Garmin khi đã xếp mức", () => {
    expect(tile([metricRow({ stressAvg: 39, stressQualifier: "stressful" })], "stress").qualifier).toBe("stressful");
  });

  it("ngày không có dòng, hoặc số đo vắng hay âm: value null, không thành 0", () => {
    const empty = buildMetricTiles("2026-12-11", [], []);
    for (const key of ["stress", "calories", "heart_rate"]) {
      expect(empty.find((t) => t.key === key)).toMatchObject({ value: null, secondaryValue: null, qualifier: null });
    }
    const negative = [metricRow({ stressAvg: -1, stressQualifier: "balanced", caloriesTotal: -1, caloriesActive: 5, minHrBpm: -1, maxHrBpm: 80 })];
    expect(tile(negative, "stress")).toMatchObject({ value: null, qualifier: null });
    expect(tile(negative, "calories")).toMatchObject({ value: null, secondaryValue: null });
    expect(tile(negative, "heart_rate")).toMatchObject({ value: null, secondaryValue: null });
  });

  it("stress 0 và calo vận động 0 là số đo thật, giữ 0", () => {
    const rows = [metricRow({ stressAvg: 0, caloriesTotal: 1800, caloriesActive: 0 })];
    expect(tile(rows, "stress").value).toBe(0);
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
