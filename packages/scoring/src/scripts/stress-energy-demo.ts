// Lệnh `pnpm --filter @kinetiq/scoring stress-energy:demo`: chạy test vector Spec §17.3 và các ca biên của
// Căng thẳng (§16), Năng lượng (§17), dải nền và cảnh báo lệch nền (§2.2, §9). In ĐẠT/LỆCH từng ca, thoát
// mã 1 nếu có ca LỆCH. Thuần tính toán: không đọc DB, không gọi mạng; cùng đầu vào cho cùng kết quả.
import { EnergyDaySchema, StressDaySchema, stressBandOf, energyBandOf } from "@kinetiq/contracts";
import { baselineDeviation, type BaselineDeviationDayInput } from "../baseline-deviation.js";
import { energyDay, energySeries, type EnergyCarry, type EnergySeriesResult } from "../energy/energy.js";
import {
  resolveDerivedHr,
  stressDay,
  stressSeries,
  type StressSeriesInput,
  type StressStep,
  type TimeInterval,
} from "../stress/stress.js";
import type { BaselineStats, HrSample } from "../types.js";
import { validateDay } from "../validate.js";

// ---------- hạ tầng in kết quả ----------

const results: { name: string; ok: boolean; detail: string }[] = [];
const vi = (v: number | null | undefined, digits = 1): string =>
  v === null || v === undefined ? "null" : v.toFixed(digits).replace(".", ",");

function record(name: string, ok: boolean, detail: string): void {
  results.push({ name, ok, detail });
}
/** So số với sai số `tol`; `expected` null thì thực tế phải null. */
function near(name: string, expected: number | null, actual: number | null | undefined, tol = 0.05, digits = 1): void {
  const ok =
    expected === null ? actual === null : actual !== null && actual !== undefined && Math.abs(actual - expected) <= tol;
  record(name, ok, `kỳ vọng ${vi(expected, digits)}, thực tế ${vi(actual, digits)}`);
}
function same(name: string, expected: unknown, actual: unknown): void {
  const e = JSON.stringify(expected);
  const a = JSON.stringify(actual);
  record(name, e === a, `kỳ vọng ${e}, thực tế ${a}`);
}
function throwsRange(name: string, fn: () => unknown): void {
  try {
    fn();
    record(name, false, "kỳ vọng ném RangeError, thực tế không ném");
  } catch (err) {
    record(name, err instanceof RangeError, `ném ${(err as Error).name}: ${(err as Error).message}`);
  }
}

// ---------- dữ liệu mẫu ----------

const D = "2026-12-12";
const D_PREV = "2026-12-11";
const D_NEXT = "2026-12-13";
/** Thời điểm giờ Việt Nam. */
const vn = (date: string, hhmm: string): Date => new Date(`${date}T${hhmm}:00+07:00`);
const STEP_MS = 120_000;
/** Người dùng mẫu §13: nền nhịp nghỉ 54, HRmax 184, dự trữ 130. */
const HR = { restBpm: 54, maxBpm: 184 };
/** Nhịp cho ra đúng điểm S theo §16.1. */
const hrForStress = (s: number): number => HR.restBpm + 130 * (0.04 + (s / 100) * 0.22);
/** Nhịp cho ra đúng x. */
const hrForReserve = (x: number): number => HR.restBpm + 130 * x;
/** S tính tay từ nhịp (kiểm chéo, không qua hàm cần kiểm). */
const sOf = (bpm: number): number => Math.min(100, Math.max(0, (100 * ((bpm - 54) / 130 - 0.04)) / 0.22));

/** Một mẫu mỗi 2 phút trong `[from, from + minutes)`. */
function flat(from: Date, minutes: number, bpm: number): HrSample[] {
  const out: HrSample[] = [];
  for (let k = 0; k < minutes / 2; k += 1) out.push({ ts: new Date(from.getTime() + k * STEP_MS), bpm });
  return out;
}

function stressInput(patch: Partial<StressSeriesInput> & { window: TimeInterval }): StressSeriesInput {
  return { date: D, mainSleep: null, naps: [], activities: [], samples: [], hr: HR, ...patch };
}

const stepAt = <T extends { at: Date }>(steps: readonly T[], t: Date): T => {
  const s = steps.find((x) => x.at.getTime() === t.getTime());
  if (!s) throw new Error(`Không có bước lúc ${t.toISOString()}`);
  return s;
};
/** E ở thời điểm t = mức cuối bước kết thúc tại t. */
const levelAt = (series: EnergySeriesResult, t: Date): number => stepAt(series.steps, new Date(t.getTime() - STEP_MS)).level;

// ---------- Căng thẳng §17.3 ----------

function stressVectors(): void {
  const window = { start: vn(D, "10:00"), end: vn(D, "10:30") };
  for (const [bpm, s, band] of [
    [62, 9.8, "rest"],
    [78, 65.7, "medium"],
  ] as const) {
    const step = stepAt(stressSeries(stressInput({ window, samples: flat(window.start, 30, bpm) })), vn(D, "10:10"));
    near(`Căng thẳng §17.3: hr_s ${bpm} → S`, s, step.score);
    same(`Căng thẳng §17.3: hr_s ${bpm} → làm tròn ${Math.round(s)}, dải`, [Math.round(s), band], [
      Math.round(step.score ?? NaN),
      stressBandOf(step.score ?? NaN),
    ]);
  }
  const run = stepAt(stressSeries(stressInput({ window, samples: flat(window.start, 30, 95) })), vn(D, "10:10"));
  near("Căng thẳng §17.3: hr_s 95 → x", 41 / 130, run.x, 0.0005, 4);
  same("Căng thẳng §17.3: hr_s 95 → vận động, không tính stress", ["activity", null], [run.kind, run.score]);
}

// ---------- Căng thẳng: ca biên ----------

function stressEdges(): void {
  const window = { start: vn(D, "10:00"), end: vn(D, "10:30") };
  const at10 = (bpm: number): StressStep =>
    stepAt(stressSeries(stressInput({ window, samples: flat(window.start, 30, bpm) })), vn(D, "10:10"));

  const s25 = at10(hrForStress(25));
  const s26 = at10(hrForStress(26));
  same("Biên S đúng 25 → dải Nghỉ", [25, "rest"], [Math.round(s25.score!), stressBandOf(s25.score!)]);
  same("Biên S đúng 26 → dải Thấp", [26, "low"], [Math.round(s26.score!), stressBandOf(s26.score!)]);

  const x30 = at10(hrForReserve(0.3));
  const x29 = at10(92);
  same("Biên x đúng 0,30 (93 bpm) → vận động", ["activity", null], [x30.kind, x30.score]);
  same("Biên x 0,292 (92 bpm) → được tính, S chặn 100, dải Cao", ["scored", 100, "high"], [x29.kind, x29.score, stressBandOf(x29.score!)]);

  // Hoạt động 07:00–08:00, nhịp 70 suốt 06:00–10:00.
  const act = stressSeries(
    stressInput({
      window: { start: vn(D, "06:00"), end: vn(D, "10:00") },
      activities: [{ start: vn(D, "07:00"), durationSec: 3600 }],
      samples: flat(vn(D, "06:00"), 240, 70),
    }),
  );
  same("Trong hoạt động (07:30) → vận động", ["activity", true], [stepAt(act, vn(D, "07:30")).kind, stepAt(act, vn(D, "07:30")).inActivity]);
  same("Phút 0 sau hoạt động (08:00) → loại", "activity", stepAt(act, vn(D, "08:00")).kind);
  same("Phút 30 sau hoạt động (08:30) → loại", "activity", stepAt(act, vn(D, "08:30")).kind);
  same("Phút 32 sau hoạt động (08:32) → được tính", "scored", stepAt(act, vn(D, "08:32")).kind);

  // Trung vị 5 mẫu bỏ gai nhiễu; mẫu ngoài 30–230 bị bỏ.
  const spikeSamples = flat(window.start, 30, 62).map((s) =>
    s.ts.getTime() === vn(D, "10:10").getTime() ? { ...s, bpm: 200 } : s.ts.getTime() === vn(D, "10:20").getTime() ? { ...s, bpm: 250 } : s,
  );
  const spike = stressSeries(stressInput({ window, samples: spikeSamples }));
  same("Trung vị 5 mẫu: gai 200 bpm lúc 10:10 → hr_s 62", 62, stepAt(spike, vn(D, "10:10")).hr);
  same("Mẫu 250 bpm (ngoài 30–230) bị bỏ → bước 10:20 không đo", ["unmeasured", null], [
    stepAt(spike, vn(D, "10:20")).kind,
    stepAt(spike, vn(D, "10:20")).hr,
  ]);

  // Độ phủ: giờ thức 100 phút (50 bước), có mẫu 60 hoặc 58 phút.
  const cov = (minutes: number) =>
    stressDay({
      date: D,
      steps: stressSeries(stressInput({ window: { start: vn(D, "09:00"), end: vn(D, "10:40") }, samples: flat(vn(D, "09:00"), minutes, 62) })),
      calibration: { stage: "full", daysCollected: 28, daysRequired: 14 },
      updatedAt: vn(D, "10:40"),
    });
  const c60 = cov(60);
  const c58 = cov(58);
  same("Độ phủ đúng 60% → không gắn Thiếu dữ liệu đeo", [60, false], [c60.coveragePct, c60.lowWear]);
  same("Độ phủ 58% → gắn Thiếu dữ liệu đeo", [58, true], [c58.coveragePct, c58.lowWear]);
  same("Độ phủ 60%: 40 phút không đo", 2400, c60.durations.unmeasured);

  // Đồng bộ lúc 06:10 ngay sau giờ dậy 06:08: mọi bước của khoảng tính đều nằm trong giấc ngủ.
  const asleepOnly = stressDay({
    date: D,
    steps: stressSeries(
      stressInput({
        window: { start: vn(D, "05:00"), end: vn(D, "06:08") },
        mainSleep: { start: vn(D_PREV, "23:00"), end: vn(D, "06:08") },
        samples: flat(vn(D, "05:00"), 68, 52),
      }),
    ),
    calibration: { stage: "full", daysCollected: 28, daysRequired: 14 },
    updatedAt: vn(D, "06:10"),
  });
  same("Chưa có bước thức nào → độ phủ 0, không gắn Thiếu dữ liệu đeo, parse được", [0, false, true], [
    asleepOnly.coveragePct,
    asleepOnly.lowWear,
    StressDaySchema.safeParse(asleepOnly).success,
  ]);
}

// ---------- Căng thẳng theo ngày ----------

function stressDayCases(): void {
  // Ngủ 23:00–06:00 nhịp 62; thức 06:00–08:00: 60 phút nhịp 62, 30 phút nhịp 78, 30 phút nhịp 62;
  // ngủ trưa 08:00–08:30 nhịp 60; hoạt động 08:30–09:00 nhịp 132.
  const samples = [
    ...flat(vn(D_PREV, "23:00"), 420, 62),
    ...flat(vn(D, "06:00"), 60, 62),
    ...flat(vn(D, "07:00"), 30, 78),
    ...flat(vn(D, "07:30"), 30, 62),
    ...flat(vn(D, "08:00"), 30, 60),
    ...flat(vn(D, "08:30"), 30, 132),
  ];
  const steps = stressSeries(
    stressInput({
      window: { start: vn(D_PREV, "23:00"), end: vn(D, "09:00") },
      mainSleep: { start: vn(D_PREV, "23:00"), end: vn(D, "06:00") },
      naps: [{ start: vn(D, "08:00"), end: vn(D, "08:30") }],
      activities: [{ start: vn(D, "08:30"), durationSec: 1800 }],
      samples,
    }),
  );
  const hr = resolveDerivedHr({ restingHr: { n: 28, stage: "full", mu: 54, sigma: 2 }, profileHrRestBpm: 56, hrMaxBpm: 184 });
  const day = stressDay({ date: D, steps, calibration: hr.calibration, updatedAt: vn(D, "09:00") });

  const s62 = sOf(62);
  const s78 = sOf(78);
  near("stressDay: avg = trung bình S lúc thức (90 phút 62, 30 phút 78)", (90 * s62 + 30 * s78) / 120, day.avg);
  near("stressDay: max = trung bình trượt 30 phút lớn nhất (30 phút nhịp 78)", s78, day.max);
  near("stressDay: sleepAvg riêng, chỉ giấc ngủ chính (nhịp 62)", s62, day.sleepAvg);
  same("stressDay: dải theo avg", stressBandOf(day.avg!), day.band);
  same("stressDay: thời gian theo dải (giây): Nghỉ 90 phút, Vừa 30 phút, vận động 30 phút", {
    rest: 5400,
    low: 0,
    medium: 1800,
    high: 0,
    activity: 1800,
    unmeasured: 0,
  }, day.durations);
  same("stressDay: khoảng trống sleep (ngủ chính, ngủ trưa) và activity", [
    { kind: "sleep", startMin: -60, endMin: 360 },
    { kind: "sleep", startMin: 480, endMin: 510 },
    { kind: "activity", startMin: 510, endMin: 540 },
  ], day.gaps);
  same("stressDay: chuỗi null trong giấc ngủ, có số lúc thức", [null, Number(s62.toFixed(6))], [
    day.series[0]![1],
    Number(day.series.find((p) => p[0] === 360)![1]!.toFixed(6)),
  ]);
  const parsed = StressDaySchema.safeParse(day);
  record("stressDay: parse được bằng StressDaySchema", parsed.success, parsed.success ? "hợp lệ" : parsed.error.message);

  const empty = stressDay({
    date: D,
    steps: stressSeries(stressInput({ window: { start: vn(D, "06:00"), end: vn(D, "07:00") } })),
    calibration: hr.calibration,
    updatedAt: vn(D, "07:00"),
  });
  same("stressDay: không có mẫu → avg, max, band null; độ phủ 0; Thiếu dữ liệu đeo", [null, null, null, 0, true, 3600], [
    empty.avg,
    empty.max,
    empty.band,
    empty.coveragePct,
    empty.lowWear,
    empty.durations.unmeasured,
  ]);
  record("stressDay rỗng: parse được bằng StressDaySchema", StressDaySchema.safeParse(empty).success, "");

  // Nhịp nghỉ theo giai đoạn hiệu chỉnh.
  const stats = (n: number, stage: BaselineStats["stage"]): BaselineStats => ({ n, stage, mu: 55, sigma: 2 });
  const learning = resolveDerivedHr({ restingHr: stats(5, "learning"), profileHrRestBpm: 52, hrMaxBpm: 184 });
  same("μ_rhr chưa có (n = 5) → dùng hr_rest_used 52, Tạm tính", [52, "learning", 5, true], [
    learning.hr?.restBpm,
    learning.calibration.stage,
    learning.calibration.daysCollected,
    learning.provisional,
  ]);
  const prov = resolveDerivedHr({ restingHr: stats(10, "provisional"), profileHrRestBpm: 52, hrMaxBpm: 184 });
  same("n = 10 → dùng μ_rhr 55, Tạm tính", [55, "provisional", true], [prov.hr?.restBpm, prov.calibration.stage, prov.provisional]);
  const full = resolveDerivedHr({ restingHr: stats(20, "full"), profileHrRestBpm: 52, hrMaxBpm: 184 });
  same("n = 20 → dùng μ_rhr 55, đầy đủ", [55, "full", false], [full.hr?.restBpm, full.calibration.stage, full.provisional]);
  const none = resolveDerivedHr({ restingHr: stats(20, "full"), profileHrRestBpm: null, hrMaxBpm: null });
  same("Thiếu HRmax → không tính (hr null)", null, none.hr);

  throwsRange("Lỗi: HRmax không lớn hơn nhịp nghỉ", () =>
    stressSeries(stressInput({ window: { start: vn(D, "06:00"), end: vn(D, "07:00") }, hr: { restBpm: 60, maxBpm: 60 } })),
  );
  throwsRange("Lỗi: khoảng tính end trước start", () => stressSeries(stressInput({ window: { start: vn(D, "07:00"), end: vn(D, "06:00") } })));
  throwsRange("Lỗi: ngày sai dạng", () => stressSeries(stressInput({ date: "12/12/2026", window: { start: vn(D, "06:00"), end: vn(D, "07:00") } })));
}

// ---------- Năng lượng §17.3 ----------

/** Ngày mẫu §17.3: ngủ 22:48–06:00 (7,2 giờ), thức 10 giờ S 40, chạy 1 giờ x 0,60, 5 giờ S 30, nghỉ 0,8 giờ S 20. */
function vectorDay(): { series: EnergySeriesResult; mainSleep: TimeInterval; steps: StressStep[] } {
  const mainSleep = { start: vn(D_PREV, "22:48"), end: vn(D, "06:00") };
  const steps = stressSeries(
    stressInput({
      window: { start: mainSleep.start, end: vn(D, "22:48") },
      mainSleep,
      activities: [{ start: vn(D, "16:00"), durationSec: 3600 }],
      samples: [
        ...flat(mainSleep.start, 432, 50),
        ...flat(vn(D, "06:00"), 600, hrForStress(40)),
        ...flat(vn(D, "16:00"), 60, hrForReserve(0.6)),
        ...flat(vn(D, "17:00"), 300, hrForStress(30)),
        ...flat(vn(D, "22:00"), 48, hrForStress(20)),
      ],
    }),
  );
  const series = energySeries({ steps, recovery: 72, sleepNeedMin: 465 }, { level: 30, gapMin: 0, daysCollected: 10 });
  return { series, mainSleep, steps };
}

function energyVector(): void {
  const { series, mainSleep } = vectorDay();
  const day = energyDay({ date: D, series, mainSleep, closed: true, updatedAt: vn(D, "22:48") });

  near("Năng lượng §17.3: nạp_ngủ (điểm/giờ)", 8.877, series.sleepChargePerHour, 0.0005, 3);
  near("Năng lượng §17.3: ngủ 7,2 giờ → at_wake 93,9", 93.9, day.atWake);
  same("Năng lượng §17.3: at_wake hiển thị 94", 94, Math.round(day.atWake!));
  near("Năng lượng §17.3: thức 10 giờ S 40 → 57,9", 57.9, levelAt(series, vn(D, "16:00")));
  near("Năng lượng §17.3: chạy 1 giờ x 0,60 → 43,9", 43.9, levelAt(series, vn(D, "17:00")));
  near("Năng lượng §17.3: thức 5 giờ S 30 → 27,9", 27.9, levelAt(series, vn(D, "22:00")));
  near("Năng lượng §17.3: nghỉ 0,8 giờ S 20 → 29,1", 29.1, levelAt(series, vn(D, "22:48")));
  near("Năng lượng §17.3: at_bed 29,1", 29.1, day.atBed);
  same("Năng lượng §17.3: at_bed hiển thị 29", 29, Math.round(day.atBed!));
  near("Năng lượng §17.3: charged 65,1", 65.1, day.charged);
  near("Năng lượng §17.3: drained 66,0", 66.0, day.drained);
  near("Năng lượng §17.3: min 27,9", 27.9, day.min);
  same("Năng lượng §17.3: 30 phút sau buổi chạy rút theo S (luật stress)", "stress", stepAt(series.steps, vn(D, "17:10")).rule);
  same("Năng lượng §17.3: dải của current 29 → Đang cạn", ["low", "low"], [day.band, energyBandOf(29.1)]);
  same("Năng lượng §17.3: series mỗi 10 phút từ 22:50 hôm trước (−70) tới 22:40 (1360)", [-70, 1360], [
    day.series[0]![0],
    day.series[day.series.length - 1]![0],
  ]);
  const parsed = EnergyDaySchema.safeParse(day);
  record("energyDay: parse được bằng EnergyDaySchema", parsed.success, parsed.success ? "hợp lệ" : parsed.error.message);

  const again = vectorDay();
  const first = JSON.stringify(day);
  const second = JSON.stringify(energyDay({ date: D, series: again.series, mainSleep: again.mainSleep, closed: true, updatedAt: vn(D, "22:48") }));
  record("Cùng đầu vào cho cùng kết quả (EnergyDay hai lần chạy)", first === second, `${first.length} ký tự, ${first === second ? "giống hệt" : "khác nhau"}`);
}

// ---------- Năng lượng: ca biên ----------

const awake = (date: string, from: string, minutes: number, samples: HrSample[], patch: Partial<StressSeriesInput> = {}) => {
  const start = vn(date, from);
  return stressSeries(stressInput({ date, window: { start, end: new Date(start.getTime() + minutes * 60_000) }, samples, ...patch }));
};
const carry = (level: number, gapMin = 0, daysCollected = 10): EnergyCarry => ({ level, gapMin, daysCollected });

function energyEdges(): void {
  // Nghỉ: S 25 liên tục 20 phút nạp, 18 phút rút; S 26 liên tục 20 phút rút. Bao quanh bằng S 40.
  const restRun = (s: number, minutes: number) => {
    const samples = [
      ...flat(vn(D, "09:00"), 10, hrForStress(40)),
      ...flat(vn(D, "09:10"), minutes, hrForStress(s)),
      ...flat(new Date(vn(D, "09:10").getTime() + minutes * 60_000), 10, hrForStress(40)),
    ];
    const steps = awake(D, "09:00", 20 + minutes, samples);
    return energySeries({ steps, recovery: 72, sleepNeedMin: 465 }, carry(60)).steps.filter((x) => x.at >= vn(D, "09:10")).slice(0, minutes / 2);
  };
  const r25 = restRun(25, 20);
  same("Nghỉ: S 25 liên tục 20 phút → nạp +1,5/giờ cả chuỗi", ["rest", 0.5], [r25[0]!.rule, Number(r25.reduce((a, b) => a + b.delta, 0).toFixed(4))]);
  const r25short = restRun(25, 18);
  same("Nghỉ: S 25 liên tục 18 phút → rút theo S", "stress", r25short[0]!.rule);
  const r26 = restRun(26, 20);
  same("Nghỉ: S 26 liên tục 20 phút → rút theo S", "stress", r26[0]!.rule);

  // Vận động theo x không cần hoạt động ghi: x 0,30 → −(2 + 6) = −8/giờ.
  const xs = energySeries({ steps: awake(D, "09:00", 60, flat(vn(D, "09:00"), 60, hrForReserve(0.3))), recovery: 72, sleepNeedMin: 465 }, carry(60));
  near("Vận động x đúng 0,30 trong 1 giờ → −8,0", 52, xs.carry.level);

  // Không có mẫu: −2/giờ, đánh dấu ước tính.
  const miss = energySeries({ steps: awake(D, "09:00", 60, []), recovery: 72, sleepNeedMin: 465 }, carry(60));
  const missDay = energyDay({ date: D, series: miss, mainSleep: null, closed: false, updatedAt: vn(D, "10:00") });
  same("Không có mẫu 1 giờ → −2,0, ước tính, khoảng unmeasured", [58, true, [{ kind: "unmeasured", startMin: 540, endMin: 600 }]], [
    Number(miss.carry.level.toFixed(4)),
    miss.steps.every((s) => s.estimated),
    missDay.gaps,
  ]);
  same("Chưa tới giờ ngủ, không có giấc ngủ chính → atBed, atWake null", [null, null], [missDay.atBed, missDay.atWake]);

  // Chặn 5–100.
  const full = energySeries(
    {
      steps: stressSeries(
        stressInput({ window: { start: vn(D_PREV, "23:00"), end: vn(D, "06:00") }, mainSleep: { start: vn(D_PREV, "23:00"), end: vn(D, "06:00") }, samples: flat(vn(D_PREV, "23:00"), 420, 50) }),
      ),
      recovery: 90,
      sleepNeedMin: 450,
    },
    carry(95),
  );
  same("Chặn trên 100 khi ngủ đầy; charged chỉ cộng phần thật", [100, 5], [full.carry.level, Number(full.steps.reduce((a, s) => a + s.delta, 0).toFixed(4))]);
  const floor = energySeries({ steps: awake(D, "09:00", 120, []), recovery: 72, sleepNeedMin: 465 }, carry(6));
  same("Chặn dưới 5", 5, floor.carry.level);

  // R thiếu dùng 50; ngủ trưa nạp 0,5×.
  near("R thiếu → nạp_ngủ = 80/7,5 × 0,75 = 8,0", 8, energySeries({ steps: [], recovery: null, sleepNeedMin: 450 }, null).sleepChargePerHour, 0.0005, 3);
  const nap = energySeries(
    { steps: awake(D, "13:00", 60, flat(vn(D, "13:00"), 60, 60), { naps: [{ start: vn(D, "13:00"), end: vn(D, "14:00") }] }), recovery: null, sleepNeedMin: 450 },
    carry(40),
  );
  near("Ngủ trưa 1 giờ, R thiếu → +0,5 × 8,0 = +4,0", 44, nap.carry.level);

  // Khoảng trống đúng 24 giờ và 24 giờ 2 phút trong một khoảng tính 04:00 D → 05:00 D + 1.
  const gap = (resume: string) => {
    const steps = stressSeries(
      stressInput({
        window: { start: vn(D, "04:00"), end: vn(D_NEXT, "05:00") },
        samples: flat(vn(D_NEXT, resume), 30, hrForStress(40)),
      }),
    );
    return energySeries({ steps, recovery: 72, sleepNeedMin: 465 }, carry(80, 0, 10));
  };
  const g24 = gap("04:00");
  same("Khoảng trống đúng 24 giờ → không đặt lại, vẫn đã hiệu chỉnh", [null, "ready", 10], [g24.resetAt, g24.calibration.stage, g24.calibration.daysCollected]);
  near("Khoảng trống đúng 24 giờ: E = 80 − 48 = 32 trước khi có mẫu", 32, levelAt(g24, vn(D_NEXT, "04:00")));
  const g2402 = gap("04:02");
  same("Khoảng trống 24 giờ 2 phút → đặt lại lúc có mẫu, hiệu chỉnh lại", [vn(D_NEXT, "04:02").toISOString(), "calibrating", 0, 1], [
    g2402.resetAt?.toISOString(),
    g2402.calibration.stage,
    g2402.calibration.daysCollected,
    g2402.carry.daysCollected,
  ]);
  near("Khoảng trống 24 giờ 2 phút: E đặt lại 50 rồi rút bước đầu (−3,6/30)", 50 - 3.6 / 30, stepAt(g2402.steps, vn(D_NEXT, "04:02")).level, 0.0005, 3);

  // Khoảng trống nối qua hai ngày: 600 phút cuối ngày trước + 842 phút đầu ngày này = 1.442 phút.
  const cross = energySeries(
    { steps: awake(D, "04:00", 870, flat(vn(D, "18:02"), 28, hrForStress(40))), recovery: 72, sleepNeedMin: 465 },
    carry(40, 600, 10),
  );
  same("Khoảng trống nối qua ngày (600 + 842 phút) → đặt lại", vn(D, "18:02").toISOString(), cross.resetAt?.toISOString());

  // Ba ngày hiệu chỉnh: ngày đầu E = 50, rồi mang số dư.
  let c: EnergyCarry | null = null;
  const stages: string[] = [];
  for (const date of ["2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"]) {
    const s = energySeries({ steps: awake(date, "09:00", 60, flat(vn(date, "09:00"), 60, hrForStress(40))), recovery: 72, sleepNeedMin: 465 }, c);
    const day = energyDay({ date, series: s, mainSleep: null, closed: true, updatedAt: vn(date, "10:00") });
    record(`Hiệu chỉnh ${date}: EnergyDay hợp lệ`, EnergyDaySchema.safeParse(day).success, "");
    stages.push(`${day.calibration.stage}:${day.calibration.daysCollected}`);
    if (date === "2026-12-09") near("Ngày đầu có dữ liệu: E bắt đầu 50, rút 3,6 sau 1 giờ S 40", 46.4, s.carry.level);
    c = s.carry;
  }
  same("Ba ngày đầu Đang hiệu chỉnh, ngày thứ tư sẵn sàng", ["calibrating:0", "calibrating:1", "calibrating:2", "ready:3"], stages);

  throwsRange("Lỗi: nhu cầu ngủ 0", () => energySeries({ steps: [], recovery: 72, sleepNeedMin: 0 }, null));
  throwsRange("Lỗi: Hồi phục 120", () => energySeries({ steps: [], recovery: 120, sleepNeedMin: 450 }, null));
  throwsRange("Lỗi: số dư 3 (dưới sàn 5)", () => energySeries({ steps: [], recovery: 72, sleepNeedMin: 450 }, carry(3)));
}

// ---------- Dải nền và cảnh báo lệch nền ----------

/** 40 ngày tới `D`: HRV 56/58/60 ms, nhịp nghỉ 53/54/55, nhịp thở 14,4/14,6/14,8; `override` đổi số đo vài ngày. */
function deviationDays(override: Record<string, Partial<{ hrv: number; rhr: number; resp: number }>>, count = 40): BaselineDeviationDayInput[] {
  const out: BaselineDeviationDayInput[] = [];
  const end = Date.parse(`${D}T00:00:00Z`);
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date(end - i * 86_400_000).toISOString().slice(0, 10);
    const o = override[date] ?? {};
    const v = validateDay({
      mainSleep: { asleepMin: 420 },
      hrvNightMs: o.hrv ?? [56, 58, 60][i % 3]!,
      restingHrBpm: o.rhr ?? [53, 54, 55][i % 3]!,
      respirationBrpm: o.resp ?? [14.4, 14.6, 14.8][i % 3]!,
    });
    out.push({ date, hrvNightMs: v.hrvNightMs, restingHrBpm: v.restingHrBpm, respirationBrpm: v.respirationBrpm, baseline: v.baseline });
  }
  return out;
}

function deviationCases(): void {
  const low = { hrv: 45 };
  const streak = baselineDeviation({
    from: "2026-12-09",
    to: D,
    days: deviationDays({ "2026-12-10": low, "2026-12-11": low, "2026-12-12": low }),
  });
  same("HRV thấp 3 đêm: chỉ bật ở đêm thứ ba, đêm 1 và 2 không cảnh báo", [[], [], [], ["hrv_low_streak"]], streak.map((d) => d.alerts.map((a) => a.code)));
  same("hrv_low_streak: chuỗi 3 ngày theo ms và nền 58 ms", [[45, 45, 45], 58], [streak[3]!.alerts[0]!.series, streak[3]!.alerts[0]!.baseline]);

  const oneNight = baselineDeviation({ from: D, to: D, days: deviationDays({ [D]: { hrv: 40, rhr: 66, resp: 17 } }) });
  same("Một đêm lệch cả ba chỉ số: không có cảnh báo chuỗi", [], oneNight[0]!.alerts.filter((a) => a.code !== "illness").map((a) => a.code));
  same("Một đêm lệch ≥ 2 dấu hiệu: alerts.ts bật illness (luật sẵn có, xem câu hỏi mở)", ["illness"], oneNight[0]!.alerts.map((a) => a.code));

  const rhr = baselineDeviation({ from: D, to: D, days: deviationDays({ "2026-12-10": { rhr: 59 }, "2026-12-11": { rhr: 59 }, [D]: { rhr: 59 } }) });
  same("Nhịp nghỉ đúng μ + 5 (59) 3 ngày → rhr_high_streak", ["rhr_high_streak"], rhr[0]!.alerts.map((a) => a.code));
  const rhr58 = baselineDeviation({ from: D, to: D, days: deviationDays({ "2026-12-10": { rhr: 59 }, "2026-12-11": { rhr: 58 }, [D]: { rhr: 59 } }) });
  same("Nhịp nghỉ 58 một ngày trong chuỗi → không bật", [], rhr58[0]!.alerts.map((a) => a.code));
  const resp = baselineDeviation({ from: D, to: D, days: deviationDays({ "2026-12-11": { resp: 16.1 }, [D]: { resp: 16.1 } }) });
  same("Nhịp thở μ + 1,5 (16,1) 2 đêm → resp_high", ["resp_high"], resp[0]!.alerts.map((a) => a.code));

  const b = streak[0]!.bands;
  near("Dải nền HRV: tâm e^μ = 58 ms", 58, b.hrv?.mean ?? null, 0.01, 2);
  near("Dải nền HRV: σ ln = 0,08 → thấp e^(μ−σ)", 58 * Math.exp(-0.08), b.hrv?.low ?? null, 0.01, 2);
  near("Dải nền HRV: cao e^(μ+σ)", 58 * Math.exp(0.08), b.hrv?.high ?? null, 0.01, 2);
  same("Dải nền nhịp nghỉ 54 ± 1,5 (sàn σ), nhịp thở 14,6 ± 0,3", [54, 1.5, 14.6, 0.3], [
    b.restingHr?.mean,
    b.restingHr?.sd,
    Number(b.respiration?.mean.toFixed(4)),
    Number(b.respiration?.sd.toFixed(4)),
  ]);

  const learning = baselineDeviation({ from: D, to: D, days: deviationDays({}, 6) });
  same("Dưới 7 ngày: không có dải, ghi lý do bỏ qua", [null, null, null, ["hrv_low_streak", "rhr_high_streak", "resp_high"]], [
    learning[0]!.bands.hrv,
    learning[0]!.bands.restingHr,
    learning[0]!.bands.respiration,
    learning[0]!.skipped.map((s) => s.rule),
  ]);
  const missing = baselineDeviation({ from: D, to: D, days: deviationDays({}).filter((d) => d.date !== "2026-12-11") });
  same("Thiếu số đo một ngày trong chuỗi → bỏ qua kèm lý do", ["hrv_low_streak", "rhr_high_streak", "resp_high"], missing[0]!.skipped.map((s) => s.rule));

  same("Khoảng 90 ngày → 90 phần tử", 90, baselineDeviation({ from: "2026-09-14", to: D, days: [] }).length);
  throwsRange("Lỗi: khoảng 91 ngày", () => baselineDeviation({ from: "2026-09-13", to: D, days: [] }));
  throwsRange("Lỗi: ngày đầu sau ngày cuối", () => baselineDeviation({ from: D, to: "2026-12-11", days: [] }));
}

// ---------- chạy ----------

stressVectors();
stressEdges();
stressDayCases();
energyVector();
energyEdges();
deviationCases();

let failed = 0;
for (const r of results) {
  if (!r.ok) failed += 1;
  console.log(`${r.ok ? "ĐẠT " : "LỆCH"}  ${r.name}${r.detail ? ` — ${r.detail}` : ""}`);
}
console.log(`\n${results.length - failed}/${results.length} ca ĐẠT${failed ? `, ${failed} ca LỆCH` : ""}.`);
if (failed > 0) process.exit(1);
