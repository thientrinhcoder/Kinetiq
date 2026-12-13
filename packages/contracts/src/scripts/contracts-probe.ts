// Probe đối kháng cho hợp đồng E5: đưa dữ liệu sai (và dữ liệu Garmin lệch như mốc trùng, lẻ giây, NaN)
// vào schema và hàm chuẩn hoá, in `ĐẠT` hoặc `LỆCH` từng ca, thoát mã 1 khi có ca lệch. Là bằng chứng cho
// manual test của danh mục chỉ số; chạy: `pnpm --filter @kinetiq/contracts contracts:probe`.
import {
  ActivityDetailSchema,
  EnergyCalibrationSchema,
  EnergyDaySchema,
  IntradaySeriesSchema,
  METRIC_CATALOG,
  MetricBaselineSchema,
  MetricSeriesSchema,
  MetricValueSchema,
  NapSessionSchema,
  RecoveryScreenResponseSchema,
  StressDaySchema,
  StressScreenResponseSchema,
  TrendQuerySchema,
  TrendResponseSchema,
  buildScreenMetrics,
  buildScreenSeries,
  energyCalibrationForDay,
  normalizeIntradaySeries,
  scalarMetricsForScreen,
  seriesMetricsForScreen,
  stressBandOf,
  type MetricCode,
} from "../index.js";
import {
  activityRunFixture,
  energyDayNoDataFixture,
  energyDayTestVectorFixture,
  recoveryScreenFullFixture,
  sleepScreenFullFixture,
  stressDayFullFixture,
  stressScreenFullFixture,
  todayEnergyFixture,
  trendRestingHr7Fixture,
} from "../fixtures/index.js";

// Gói không nạp kiểu của Node (dùng lại ở trình duyệt); script này chỉ cần `console.log` và `process.exitCode`.
const runtime = globalThis as unknown as { console: { log(line: string): void }; process: { exitCode?: number } };

let failed = 0;
let total = 0;

function check(name: string, run: () => boolean): void {
  total += 1;
  let pass: boolean;
  let detail = "";
  try {
    pass = run();
  } catch (error) {
    pass = false;
    detail = ` — ném lỗi: ${String(error)}`;
  }
  if (!pass) failed += 1;
  runtime.console.log(`${pass ? "ĐẠT " : "LỆCH"} ${name}${detail}`);
}

/** Schema phải từ chối mà không ném lỗi ra ngoài `safeParse`. */
const rejects = (schema: { safeParse(v: unknown): { success: boolean } }, value: unknown) => !schema.safeParse(value).success;
const accepts = (schema: { safeParse(v: unknown): { success: boolean } }, value: unknown) => schema.safeParse(value).success;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

runtime.console.log("— Xu hướng: end sai dạng");
check("TrendResponse end 2026-13-45 trả issue, không ném RangeError", () =>
  rejects(TrendResponseSchema, { ...trendRestingHr7Fixture, end: "2026-13-45" }),
);
check("TrendResponse end 'abc' trả issue", () => rejects(TrendResponseSchema, { ...trendRestingHr7Fixture, end: "abc" }));
check("TrendResponse unsupported với mọi ngày null được nhận", () =>
  accepts(TrendResponseSchema, {
    ...trendRestingHr7Fixture,
    status: "unsupported",
    points: trendRestingHr7Fixture.points.map((p) => ({ ...p, value: null })),
    baseline: null,
  }),
);

runtime.console.log("— Giá trị chỉ số");
check("hr.resting ok value null chỉ có range bị từ chối", () =>
  rejects(MetricValueSchema, { code: "hr.resting", status: "ok", value: null, range: { low: 50, high: 58 } }),
);
check("hr.resting ok có value kèm range phụ được nhận", () =>
  accepts(MetricValueSchema, { code: "hr.resting", status: "ok", value: 54, range: { low: 50, high: 58 } }),
);
check("hr.resting ok kèm text bị từ chối", () => rejects(MetricValueSchema, { code: "hr.resting", status: "ok", value: 54, text: "THẤP" }));
check("hrv.vendor_status text rỗng bị từ chối", () => rejects(MetricValueSchema, { code: "hrv.vendor_status", status: "ok", value: null, text: "" }));
check("hrv.vendor_status text toàn khoảng trắng bị từ chối", () =>
  rejects(MetricValueSchema, { code: "hrv.vendor_status", status: "ok", value: null, text: "   " }),
);
check("label kèm value bị từ chối", () =>
  rejects(MetricValueSchema, { code: "hrv.vendor_status", status: "ok", value: 3, text: "BALANCED" }),
);
check("strain.target (dạng khoảng) ok chỉ có range được nhận", () =>
  accepts(MetricValueSchema, { code: "strain.target", status: "ok", value: null, range: { low: 11.1, high: 14.1 } }),
);
check("strain.target ok thiếu range bị từ chối", () => rejects(MetricValueSchema, { code: "strain.target", status: "ok", value: 12 }));
check("mã supported hr.resting mang unsupported được nhận (chưa từng có giá trị)", () =>
  accepts(MetricValueSchema, { code: "hr.resting", status: "unsupported", value: null }),
);
check("mã unsupported recovery.skin_temp mang ok bị từ chối", () =>
  rejects(MetricValueSchema, { code: "recovery.skin_temp", status: "ok", value: 0.3 }),
);
check("no_data với value 0 bị từ chối", () => rejects(MetricValueSchema, { code: "hr.resting", status: "no_data", value: 0 }));
check("value NaN bị từ chối", () => rejects(MetricValueSchema, { code: "hr.resting", status: "ok", value: Number.NaN }));
check("value Infinity bị từ chối", () => rejects(MetricValueSchema, { code: "hr.resting", status: "ok", value: Number.POSITIVE_INFINITY }));

runtime.console.log("— Nền cá nhân");
check("nền HRV không đối xứng (58; 53,54–62,83) được nhận", () =>
  accepts(MetricBaselineSchema, { mean: 58, sd: 5, low: 53.54, high: 62.83 }),
);
check("nền low lớn hơn mean bị từ chối", () => rejects(MetricBaselineSchema, { mean: 58, sd: 5, low: 59, high: 63 }));
check("nền thiếu low, high bị từ chối", () => rejects(MetricBaselineSchema, { mean: 58, sd: 5 }));

runtime.console.log("— Chuỗi và dải giá trị");
check("MetricSeries ok mà mọi điểm null bị từ chối", () => rejects(MetricSeriesSchema, { code: "hr.series", status: "ok", points: [[0, null]] }));
check("StressDay chuỗi có S = 250 bị từ chối", () => rejects(StressDaySchema, { ...stressDayFullFixture, series: [[400, 250]] }));
check("StressDay chuỗi có S = −9 bị từ chối", () => rejects(StressDaySchema, { ...stressDayFullFixture, series: [[400, -9]] }));
check("EnergyDay chuỗi có E = 0 bị từ chối", () => rejects(EnergyDaySchema, { ...energyDayTestVectorFixture, series: [[0, 0]] }));
check("EnergyDay chuỗi có E = 140 bị từ chối", () => rejects(EnergyDaySchema, { ...energyDayTestVectorFixture, series: [[0, 140]] }));
check("EnergyDay gaps loại activity bị từ chối", () =>
  rejects(EnergyDaySchema, { ...energyDayTestVectorFixture, gaps: [{ kind: "activity", startMin: 400, endMin: 460 }] }),
);
check("StressDay max nhỏ hơn avg bị từ chối", () => rejects(StressDaySchema, { ...stressDayFullFixture, max: 1 }));
check("EnergyDay current null mà min có số bị từ chối", () => rejects(EnergyDaySchema, { ...energyDayNoDataFixture, min: 30 }));
check("IntradaySeries phút lẻ 1015,25 bị từ chối (phải chuẩn hoá trước)", () => rejects(IntradaySeriesSchema, [[1015.25, 50]]));

runtime.console.log("— Hiệu chỉnh Năng lượng");
check("ngày 1, 2, 3 là calibrating; ngày 4 là ready", () =>
  [1, 2, 3].every((d) => energyCalibrationForDay(d).stage === "calibrating") && energyCalibrationForDay(4).stage === "ready",
);
check("ready ở ngày thứ 3 (đã trọn 2 ngày) bị từ chối", () =>
  rejects(EnergyCalibrationSchema, { stage: "ready", daysCollected: 2, daysRequired: 3 }),
);
check("energyCalibrationForDay(0) ném RangeError", () => {
  try {
    energyCalibrationForDay(0);
    return false;
  } catch (error) {
    return error instanceof RangeError;
  }
});

runtime.console.log("— Cửa sổ Năng lượng");
check("test vector §17.3: chuỗi từ phút −60 (đi ngủ đêm trước) tới 1380 (đi ngủ đêm nay), nạp 65,1", () => {
  const s = energyDayTestVectorFixture.series;
  return s[0]![0] === -60 && s[s.length - 1]![0] === 1380 && energyDayTestVectorFixture.charged === 65.1;
});
check("Hôm nay 16:12 nạp 63,9 (giấc đêm qua) và tiêu 36,0 khớp chuỗi cùng cửa sổ", () => {
  const e = todayEnergyFixture.kinetiqEnergy!;
  const at = (m: number) => energyDayTestVectorFixture.series.find((p) => p[0] === m)?.[1];
  return e.charged === 63.9 && e.drained === 36 && at(-60) === 30 && e.atWake === 93.9 && e.updatedAt.endsWith("16:12:00+07:00");
});
check("màn Stress: energy.self_charged bằng energyDay.charged", () => {
  const m = stressScreenFullFixture.metrics.find((x) => x.code === "energy.self_charged");
  return m?.value === stressScreenFullFixture.energyDay?.charged;
});

runtime.console.log("— Căng thẳng: fixture tự nhất quán, một đơn vị giây");
check("tổng thời lượng theo dải bằng số mẫu × 120 giây", () => {
  const d = stressDayFullFixture.durations;
  return d.rest + d.low + d.medium + d.high + d.activity + d.unmeasured === stressDayFullFixture.series.length * 120;
});
check("dải high có thời lượng khi và chỉ khi chuỗi có điểm trên 75", () => {
  const hasHigh = stressDayFullFixture.series.some(([, v]) => v !== null && stressBandOf(v) === "high");
  return hasHigh && stressDayFullFixture.durations.high > 0;
});
check("unmeasured khớp khoảng gaps unmeasured", () => {
  const gapSec = stressDayFullFixture.gaps
    .filter((g) => g.kind === "unmeasured")
    .reduce((sum, g) => sum + (g.endMin - g.startMin) * 60, 0);
  return gapSec > 0 && gapSec === stressDayFullFixture.durations.unmeasured;
});
check("max không nhỏ hơn mọi điểm trung bình trượt và không vượt điểm lớn nhất", () => {
  const values = stressDayFullFixture.series.flatMap(([, v]) => (v === null ? [] : [v]));
  return stressDayFullFixture.max! <= Math.max(...values) && stressDayFullFixture.max! >= stressDayFullFixture.avg!;
});
check("stress.self_duration.* và stress.duration.* có đơn vị giây; số bằng StressDurations", () => {
  const codes = Object.keys(METRIC_CATALOG).filter((c) => c.startsWith("stress.self_duration.") || c.startsWith("stress.duration."));
  const sameUnit = codes.every((c) => METRIC_CATALOG[c as MetricCode].unit === "giây");
  const rest = stressScreenFullFixture.metrics.find((m) => m.code === "stress.self_duration.rest");
  return codes.length === 12 && sameUnit && rest?.value === stressScreenFullFixture.stressDay?.durations.rest;
});

runtime.console.log("— Mốc giờ theo đêm");
check("circadian.optimal_window theo đêm trước (Garmin âm): low < 0", () => {
  const m = sleepScreenFullFixture.metrics.find((x) => x.code === "circadian.optimal_window");
  return m?.range != null && m.range.low < 0 && m.range.high < 720;
});
check("sleep.vendor_bedtime_window theo đêm nay: low ≥ 1080 (sau 18:00)", () => {
  const m = sleepScreenFullFixture.metrics.find((x) => x.code === "sleep.vendor_bedtime_window");
  return m?.range != null && m.range.low >= 1080;
});

runtime.console.log("— Chuẩn hoá chuỗi Garmin");
const D = "2026-12-01";
const midnight = Date.parse("2026-11-30T17:00:00Z"); // 00:00 giờ Việt Nam ngày 01/12
check("HRV readingTimeGMT có giây (16:55:15Z) thành phút 1435 giờ Việt Nam", () => {
  const out = normalizeIntradaySeries([["2026-12-01T16:55:15Z", 52]], { date: D });
  return out.length === 1 && out[0]![0] === 1435 && accepts(IntradaySeriesSchema, out);
});
check("Body Battery mốc trùng, sai thứ tự: sắp tăng, giữ điểm sau", () => {
  const out = normalizeIntradaySeries(
    [
      [midnight + 61 * 60_000, 50],
      [midnight + 60 * 60_000, 40],
      [midnight + 61 * 60_000 + 20_000, 55],
      [midnight + 30 * 60_000, 38],
    ],
    { date: D },
  );
  return JSON.stringify(out) === JSON.stringify([[30, 38], [60, 40], [61, 55]]) && accepts(IntradaySeriesSchema, out);
});
check("mốc lẻ giây làm tròn tới phút gần nhất", () => {
  const out = normalizeIntradaySeries([[midnight + 90_000 + 1, 70]], { date: D });
  return out[0]![0] === 2;
});
check("bỏ NaN, Infinity, chuỗi số, mốc hỏng; giữ null là khoảng trống", () => {
  const out = normalizeIntradaySeries(
    [
      [midnight, Number.NaN],
      [midnight + 60_000, Number.POSITIVE_INFINITY],
      [midnight + 120_000, "70"],
      ["không phải ngày", 50],
      [midnight + 180_000, null],
      [midnight + 240_000, 61],
    ],
    { date: D },
  );
  return JSON.stringify(out) === JSON.stringify([[3, null], [4, 61]]);
});
check("bỏ điểm ngoài −1440…2880 phút", () => {
  const out = normalizeIntradaySeries([[midnight - 1441 * 60_000, 1], [midnight + 2881 * 60_000, 2], [midnight - 30 * 60_000, 3]], { date: D });
  return JSON.stringify(out) === JSON.stringify([[-30, 3]]);
});
check("đơn vị epoch_s và minute", () => {
  const s = normalizeIntradaySeries([[midnight / 1000 + 600, 1]], { date: D, unit: "epoch_s" });
  const m = normalizeIntradaySeries([[10.4, 1], [-0.4, 2]], { date: D, unit: "minute" });
  return s[0]![0] === 10 && JSON.stringify(m) === JSON.stringify([[0, 2], [10, 1]]) && Object.is(m[0]![0], 0);
});
check("date sai dạng ném RangeError", () => {
  try {
    normalizeIntradaySeries([], { date: "01/12/2026" });
    return false;
  } catch (error) {
    return error instanceof RangeError;
  }
});

runtime.console.log("— Builder màn");
check("buildScreenMetrics: NaN, Infinity, nhãn rỗng, khoảng ngược thành no_data", () => {
  const out = buildScreenMetrics("sleep", {
    "sleep.stage_pct.deep": Number.NaN,
    "sleep.hr_avg": Number.POSITIVE_INFINITY,
    "sleep.breathing_disruption": { text: "  " },
    "sleep.vendor_bedtime_window": { range: { low: 1400, high: 1300 } },
  });
  const status = (c: MetricCode) => out.find((m) => m.code === c)?.status;
  return (
    status("sleep.stage_pct.deep") === "no_data" &&
    status("sleep.hr_avg") === "no_data" &&
    status("sleep.breathing_disruption") === "no_data" &&
    status("sleep.vendor_bedtime_window") === "no_data" &&
    out.every((m) => accepts(MetricValueSchema, m))
  );
});
check("buildScreenMetrics: mã unsupported của danh mục có số vẫn là unsupported", () =>
  buildScreenMetrics("recovery", { "recovery.skin_temp": 0.3 }).find((m) => m.code === "recovery.skin_temp")?.status === "unsupported",
);
check("buildScreenMetrics: mã supported ép unsupported (chưa từng có giá trị)", () =>
  buildScreenMetrics("fitness", { "fitness.vo2max": { status: "unsupported" } }).find((m) => m.code === "fitness.vo2max")?.status ===
  "unsupported",
);
check("buildScreenMetrics: nền hỏng bị bỏ, giá trị vẫn ok", () => {
  const m = buildScreenMetrics("recovery", { "hr.resting": { value: 54, baseline: { mean: 56, sd: 2, low: 60, high: 61 } } }).find(
    (x) => x.code === "hr.resting",
  );
  return m?.status === "ok" && m.value === 54 && m.baseline === undefined;
});
check("buildScreenMetrics: đủ mã, đúng thứ tự danh mục, bỏ mã màn khác", () => {
  const out = buildScreenMetrics("strain", { "hr.resting": 54 });
  return JSON.stringify(out.map((m) => m.code)) === JSON.stringify(scalarMetricsForScreen("strain"));
});
check("buildScreenSeries: chuỗi chưa chuẩn hoá (trùng mốc) và chuỗi toàn null thành no_data", () => {
  const out = buildScreenSeries("recovery", {
    "hrv.night_series": [
      [10, 50],
      [10, 52],
    ],
    "spo2.hourly": [[0, null]],
  });
  return out.every((s) => s.status === "no_data" && s.points.length === 0) && out.length === seriesMetricsForScreen("recovery").length;
});
check("màn Stress dựng từ toàn NaN vẫn qua schema (không 500)", () => {
  const values = Object.fromEntries(scalarMetricsForScreen("stress").map((c) => [c, Number.NaN]));
  return accepts(StressScreenResponseSchema, {
    ...stressScreenFullFixture,
    metrics: buildScreenMetrics("stress", values),
    series: buildScreenSeries("stress", { "energy.vendor_series": [[5, Number.NaN]] }),
  });
});
check("màn có mã đảo thứ tự bị từ chối", () => {
  const swapped = clone(recoveryScreenFullFixture);
  [swapped.metrics[0], swapped.metrics[1]] = [swapped.metrics[1]!, swapped.metrics[0]!];
  return rejects(RecoveryScreenResponseSchema, swapped);
});

runtime.console.log("— Chi tiết hoạt động: splitSummaries");
const run = activityRunFixture;
check("dòng tổng INTERVAL_ACTIVE bị từ chối", () =>
  rejects(ActivityDetailSchema, { ...run, splitSummaries: [{ ...run.splitSummaries[0]!, splitType: "INTERVAL_ACTIVE" }] }),
);
check("hai dòng cùng splitType bị từ chối", () =>
  rejects(ActivityDetailSchema, { ...run, splitSummaries: [run.splitSummaries[0]!, run.splitSummaries[0]!] }),
);
check("noOfSplits 0 bị từ chối", () =>
  rejects(ActivityDetailSchema, { ...run, splitSummaries: [{ ...run.splitSummaries[0]!, noOfSplits: 0 }] }),
);
check("khoá toạ độ lat trong splitSummaries bị từ chối", () =>
  rejects(ActivityDetailSchema, { ...run, splitSummaries: [{ ...run.splitSummaries[0]!, lat: 10.7769 }] }),
);
check("startLatitude ở lớp ngoài bị từ chối", () => rejects(ActivityDetailSchema, { ...run, startLatitude: 10.7769 }));
check("averageHR lẻ (151,6) của Garmin được nhận", () =>
  accepts(ActivityDetailSchema, { ...run, splitSummaries: [{ ...run.splitSummaries[0]!, avgHr: 151.6 }] }),
);
check("khoá laps cũ bị từ chối", () => rejects(ActivityDetailSchema, { ...run, laps: [] }));

runtime.console.log("— Ràng buộc chéo khác");
check("TrendQuery metric=foo trả một lời lỗi ngắn, không liệt kê cả danh mục", () => {
  const r = TrendQuerySchema.safeParse({ metric: "foo", range: "7" });
  return !r.success && r.error.issues.every((i) => i.message.length < 80);
});
check("ngủ trưa endAt trước startAt bị từ chối", () =>
  rejects(NapSessionSchema, { startAt: "2026-12-01T13:05:00+07:00", endAt: "2026-12-01T12:40:00+07:00", durationMin: 25, source: null }),
);

runtime.console.log(failed === 0 ? `\nTẤT CẢ ĐẠT (${total} ca)` : `\n${failed}/${total} CA LỆCH`);
runtime.process.exitCode = failed === 0 ? 0 : 1;
