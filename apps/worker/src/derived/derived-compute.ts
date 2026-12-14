// Tính Căng thẳng (Spec §16) và Năng lượng (Spec §17) theo ngày từ dữ liệu đã đọc. Hàm thuần, không I/O:
// `derived-store.ts` đọc và ghi, `recompute-user-derived.ts` nối hai phần trong một transaction có khoá.
//
// Cửa sổ ngày D (chung cho Căng thẳng và Năng lượng, quyết định điều phối 12/12/2026): từ `sleep_start` của
// giấc chính ngày D (thiếu thì 04:00 D) tới `sleep_start` của giấc chính D + 1 (thiếu thì 04:00 D + 1),
// cắt ở lần đồng bộ cuối (`dataUntil`) khi ngày chưa hết.
//
// Quy ước của lớp gọi:
// - Ngày không có mẫu nhịp tim nào trong cửa sổ, hoặc không chọn được nhịp nghỉ và HRmax
//   (`resolveDerivedHr` trả `null`), không có dòng: thiếu dữ liệu là không có số, không bịa.
// - Năng lượng tính tuần tự: chuỗi bắt đầu (E = 50) ở ngày đầu có mẫu; ngày không mẫu ở giữa chuỗi vẫn được
//   tính trong bộ nhớ (rút −2/giờ "ước tính", đếm khoảng thiếu 24 giờ) để số dư ngày sau đúng, nhưng không ghi.
//   Ngày như vậy mà không chọn được nhịp nghỉ thì dùng nhịp của ngày tính gần nhất (không có mẫu nên nhịp
//   không ảnh hưởng số, chỉ cần để dựng lưới bước). Ngày có mẫu mà không chọn được nhịp thì bỏ, số dư giữ.
// - Đầu ra qua `normalizeIntradaySeries` rồi `StressDaySchema`/`EnergyDaySchema`; không hợp lệ thì không ghi
//   ngày đó (báo trong `invalid`), các ngày khác vẫn ghi.
import {
  EnergyDaySchema,
  StressDaySchema,
  normalizeIntradaySeries,
  type EnergyDay,
  type StressDay,
} from "@kinetiq/contracts";
import {
  BASELINE,
  VALIDITY,
  computeBaseline,
  energyDay,
  energySeries,
  resolveDerivedHr,
  resolveHrMax,
  sleepNeed,
  stressDay,
  stressSeries,
  type BaselineValue,
  type DerivedHrParams,
  type EnergyCarry,
  type HrSample,
  type TimeInterval,
} from "@kinetiq/scoring";

const MIN_MS = 60_000;
const DAY_MS = 24 * 60 * MIN_MS;
const VN_OFFSET_MS = 7 * 60 * MIN_MS;
const DEFAULT_BOUNDARY_MS = 4 * 60 * MIN_MS;
/** `stressSeries` lấy trung vị 5 bước quanh mỗi bước: cần thêm 4 phút mẫu ở hai đầu cửa sổ. */
const SAMPLE_PAD_MS = 4 * MIN_MS;
/** Hoạt động kết thúc trong 30 phút trước cửa sổ vẫn loại mẫu đầu cửa sổ (Spec §16.1). */
const POST_ACTIVITY_MS = 30 * MIN_MS;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Ngày `YYYY-MM-DD` cộng `days`; ném `RangeError` khi sai dạng. */
export function shiftDate(date: string, days: number): string {
  const ms = ISO_DATE.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Ngày "${date}" phải có dạng YYYY-MM-DD và là ngày có thật.`);
  }
  return new Date(ms + days * DAY_MS).toISOString().slice(0, 10);
}

/** 00:00 giờ Việt Nam của ngày, ms. */
export const vnMidnight = (date: string): number => Date.parse(`${shiftDate(date, 0)}T00:00:00Z`) - VN_OFFSET_MS;

/** Ngày lịch giờ Việt Nam của một thời điểm. */
export const vnDateOf = (at: Date): string => new Date(at.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);

/** Các ngày `[from, to]` tăng dần; rỗng khi `from > to`. */
export function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = shiftDate(from, 0); d <= to; d = shiftDate(d, 1)) out.push(d);
  return out;
}

/**
 * Ngày cần tính lại Căng thẳng cho các ngày sinh lý có dữ liệu đổi: mỗi ngày P và P + 1 (phần đêm từ
 * `sleep_start` P + 1 tới giờ dậy P + 1 thuộc ngày sinh lý P nhưng nằm trong cửa sổ Căng thẳng của P + 1),
 * bỏ ngày sau `today`; tăng dần, không trùng.
 */
export function stressDatesFor(changed: readonly string[], today: string): string[] {
  const set = new Set<string>();
  for (const d of changed) {
    for (const x of [d, shiftDate(d, 1)]) if (x <= today) set.add(x);
  }
  return [...set].sort();
}

export interface DerivedSleep {
  start: Date;
  end: Date;
}

export interface DerivedActivity {
  start: Date;
  durationSec: number;
}

/** Dữ liệu một người, phủ `[begin − 28, today + 1]` (xem `derived-store.ts`). */
export interface DerivedDataset {
  /** Lần đồng bộ thành công gần nhất: cửa sổ của ngày chưa hết cắt ở đây; là `updatedAt` của mọi dòng. */
  dataUntil: Date;
  profile: {
    birthYear: number | null;
    sleepNeedBaseMin: number | null;
    /** `source_hr_profiles.hr_max_used_bpm`. */
    hrMaxBpm: number | null;
    /** `source_hr_profiles.hr_rest_used_bpm`. */
    hrRestBpm: number | null;
  };
  /** Giấc ngủ chính theo `sleep_date`. */
  sleeps: ReadonlyMap<string, DerivedSleep>;
  /** Giấc ngủ trưa (giờ tuyệt đối), mọi ngày trong khoảng đọc. */
  naps: readonly TimeInterval[];
  activities: readonly DerivedActivity[];
  /** Mẫu nhịp tim tăng dần theo `ts`. */
  samples: readonly HrSample[];
  /** Nhịp tim nghỉ theo ngày (`daily_metrics.resting_hr_bpm`) cho nền μ_rhr, đã bỏ ngày ốm (`restingHrBaseline`). */
  restingHr: readonly BaselineValue[];
  /** Nhịp cao nhất (30–230) theo ngày lịch, cho HRmax dự phòng 28 ngày. */
  dailyMaxHr: ReadonlyMap<string, number>;
  /** Hồi phục ngày D (`scores`, phiên bản hiện hành); vắng hoặc `null` thì công thức dùng 50. */
  recovery: ReadonlyMap<string, number | null>;
  /** Nhu cầu ngủ đêm kết thúc sáng D (`scores` kind `sleep`, `components.need.totalMin`). */
  sleepNeedMin: ReadonlyMap<string, number>;
}

export interface DerivedPlan {
  /** Ngày đầu tính (Năng lượng bắt đầu từ đây với `startCarry`). */
  begin: string;
  /** Ngày cuối (hôm nay giờ Việt Nam). */
  today: string;
  /** Số dư của ngày `begin − 1` đã lưu; `null` thì chuỗi bắt đầu ở ngày đầu có mẫu. */
  startCarry: EnergyCarry | null;
  /** Ngày ghi lại Căng thẳng, trong `[begin, today]`. */
  stressDates: ReadonlySet<string>;
  /**
   * Chỉ tính Căng thẳng của `stressDates`, bỏ qua Năng lượng và chuỗi số dư (Căng thẳng không đọc điểm nên tính được
   * trước `recompute-scores`; Năng lượng đọc Hồi phục nên phải tính sau).
   */
  stressOnly?: boolean;
}

export interface EnergyResult {
  day: EnergyDay;
  carry: EnergyCarry;
}

export interface DerivedComputation {
  /** `null`: ngày không có số, xoá dòng cũ nếu có. */
  stress: Map<string, StressDay | null>;
  /** Mọi ngày `[begin, today]`; `null`: không có số. */
  energy: Map<string, EnergyResult | null>;
  /** Ngày bị bỏ vì đầu ra không qua schema, kèm lỗi đầu tiên. */
  invalid: { date: string; kind: "stress" | "energy"; message: string }[];
}

/** Cửa sổ ngày D, cắt ở `dataUntil`, và cờ đã tới giờ đi ngủ đêm D. */
export function derivedWindow(
  date: string,
  sleeps: ReadonlyMap<string, DerivedSleep>,
  dataUntil: Date,
): { window: TimeInterval; closed: boolean } {
  const midnight = vnMidnight(date);
  const start = sleeps.get(date)?.start.getTime() ?? midnight + DEFAULT_BOUNDARY_MS;
  let boundary = sleeps.get(shiftDate(date, 1))?.start.getTime() ?? midnight + DAY_MS + DEFAULT_BOUNDARY_MS;
  if (boundary < start) boundary = start;
  const end = Math.max(start, Math.min(boundary, dataUntil.getTime()));
  return { window: { start: new Date(start), end: new Date(end) }, closed: boundary <= dataUntil.getTime() };
}

/** Chỉ số đầu tiên có `ts ≥ at` trong mảng đã sắp. */
function lowerBound(samples: readonly HrSample[], at: number): number {
  let lo = 0;
  let hi = samples.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid]!.ts.getTime() < at) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Chuỗi nhịp nghỉ cho nền μ_rhr (Spec 2.2, 16.1): giữ giá trị trong khoảng hợp lệ, bỏ ngày ốm (ngày có mục nhật ký
 * "Ốm / mệt") như mọi nền 28 ngày khác. Không có nhật ký thì `sickDates` rỗng và chuỗi y hệt trước khi có nhật ký.
 */
export function restingHrBaseline(
  rows: readonly { date: string; bpm: number | null }[],
  sickDates: ReadonlySet<string>,
): BaselineValue[] {
  const { min, max } = VALIDITY.restingHrBpm;
  return rows
    .filter((r): r is { date: string; bpm: number } => r.bpm !== null && r.bpm >= min && r.bpm <= max && !sickDates.has(r.date))
    .map((r) => ({ date: r.date, value: r.bpm }));
}

const validBpm = (bpm: number): boolean => bpm >= VALIDITY.hrSampleBpm.min && bpm <= VALIDITY.hrSampleBpm.max;

function maxHr28d(date: string, dailyMax: ReadonlyMap<string, number>): number | null {
  let best: number | null = null;
  for (let k = 1; k <= BASELINE.windowDays; k += 1) {
    const bpm = dailyMax.get(shiftDate(date, -k));
    if (bpm !== undefined && Number.isFinite(bpm) && (best === null || bpm > best)) best = bpm;
  }
  return best;
}

function firstIssue(error: { issues: { path: PropertyKey[]; message: string }[] }): string {
  const issue = error.issues[0];
  return issue ? `${issue.path.map(String).join(".")}: ${issue.message}` : "không rõ";
}

/** Tính Căng thẳng các ngày `plan.stressDates` và Năng lượng tuần tự `[begin, today]`. */
export function computeDerived(data: DerivedDataset, plan: DerivedPlan): DerivedComputation {
  const out: DerivedComputation = { stress: new Map(), energy: new Map(), invalid: [] };
  const updatedAt = data.dataUntil;
  let carry = plan.startCarry;
  let lastHr: DerivedHrParams | null = null;

  for (const date of datesBetween(plan.begin, plan.today)) {
    if (plan.stressOnly && !plan.stressDates.has(date)) continue;
    const { window, closed } = derivedWindow(date, data.sleeps, data.dataUntil);
    const from = lowerBound(data.samples, window.start.getTime() - SAMPLE_PAD_MS);
    const to = lowerBound(data.samples, window.end.getTime() + SAMPLE_PAD_MS);
    const samples = data.samples.slice(from, to);
    const hasSamples = samples.some(
      (s) => s.ts.getTime() >= window.start.getTime() && s.ts.getTime() < window.end.getTime() && validBpm(s.bpm),
    );

    const restingHr = computeBaseline(data.restingHr, date, BASELINE.sigmaFloor.restingHr);
    const hrMax = resolveHrMax({
      profile: { hrMaxBpm: data.profile.hrMaxBpm, birthYear: data.profile.birthYear },
      date,
      maxHr28dBpm: maxHr28d(date, data.dailyMaxHr),
    });
    const derived = resolveDerivedHr({ restingHr, profileHrRestBpm: data.profile.hrRestBpm, hrMaxBpm: hrMax.bpm });
    if (derived.hr) lastHr = derived.hr;
    const hr = derived.hr ?? (hasSamples ? null : lastHr);
    const wantStress = plan.stressDates.has(date);
    const chainOpen = carry !== null || hasSamples;
    if (hr === null || (!wantStress && !chainOpen)) {
      if (wantStress) out.stress.set(date, null);
      out.energy.set(date, null);
      continue;
    }

    const mainSleep = data.sleeps.get(date) ?? null;
    let steps: ReturnType<typeof stressSeries>;
    try {
      steps = stressSeries({
      date,
      window,
      mainSleep,
      naps: data.naps.filter((n) => n.start.getTime() < window.end.getTime() && n.end.getTime() > window.start.getTime()),
      activities: data.activities.filter(
        (a) =>
          a.start.getTime() < window.end.getTime() &&
          a.start.getTime() + a.durationSec * 1000 + POST_ACTIVITY_MS >= window.start.getTime(),
      ),
      samples,
      hr,
    });
    } catch (error) {
      // Dữ liệu ngủ lệch (cửa sổ vượt phạm vi chuỗi trong ngày): bỏ ngày đó, không dừng cả lượt tính.
      const message = error instanceof Error ? error.message : String(error);
      if (wantStress) out.stress.set(date, null);
      out.energy.set(date, null);
      out.invalid.push({ date, kind: wantStress ? "stress" : "energy", message });
      continue;
    }

    if (wantStress) {
      if (!hasSamples || derived.hr === null) {
        out.stress.set(date, null);
      } else {
        const day = stressDay({ date, steps, calibration: derived.calibration, updatedAt });
        const parsed = StressDaySchema.safeParse({
          ...day,
          series: normalizeIntradaySeries(day.series, { date, unit: "minute" }),
        });
        if (parsed.success) out.stress.set(date, parsed.data);
        else {
          out.stress.set(date, null);
          out.invalid.push({ date, kind: "stress", message: firstIssue(parsed.error) });
        }
      }
    }

    if (plan.stressOnly) continue;
    if (!chainOpen) {
      out.energy.set(date, null);
      continue;
    }
    const sleepNeedMin =
      data.sleepNeedMin.get(date) ??
      sleepNeed({ date, profile: data.profile, strainYesterday: null, previousNights: [], napMin: 0 }).needMin;
    const series = energySeries({ steps, recovery: data.recovery.get(date) ?? null, sleepNeedMin }, carry);
    carry = series.carry;
    if (!hasSamples) {
      out.energy.set(date, null);
      continue;
    }
    const day = energyDay({ date, series, mainSleep, closed, updatedAt });
    const parsed = EnergyDaySchema.safeParse({ ...day, series: normalizeIntradaySeries(day.series, { date, unit: "minute" }) });
    if (parsed.success) out.energy.set(date, { day: parsed.data, carry: series.carry });
    else {
      out.energy.set(date, null);
      out.invalid.push({ date, kind: "energy", message: firstIssue(parsed.error) });
    }
  }
  return out;
}
