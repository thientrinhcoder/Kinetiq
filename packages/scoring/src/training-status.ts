// Trạng thái tập luyện (Spec §19). Hàm thuần, không I/O.
//
// Nhãn theo kiểu Garmin từ ACWR của tải từng buổi (EWMA 7 / EWMA 28, sàn 10), xu hướng VO2 max 28 ngày và HRV Status.
// Chuỗi tải do lớp gọi dựng: mỗi ngày một phần tử, liền nhau, ngày không tập có tải 0, bắt đầu ở ngày có dữ liệu
// đầu tiên nhưng không xa hơn `TRAINING_STATUS.lookbackDays` ngày trước ngày tính. Nhãn hiển thị luôn được phát lại
// từ `replayDays` ngày cuối của chính chuỗi này, nên tính lại một ngày hay cả lịch sử cho cùng kết quả.
import { ewmaSeries } from "./ewma.js";
import { LOAD, TRAINING_STATUS } from "./params/v1.js";
import type { LocalDate, ScoreFlag } from "./types.js";

export type TrainingStatusLabel =
  | "insufficient_data"
  | "overreaching"
  | "unproductive"
  | "detraining"
  | "recovery"
  | "maintaining"
  | "productive";

/** Số thứ tự luật ở Spec §19.2 (1 = chưa đủ dữ liệu … 7 = hiệu quả). */
export type TrainingStatusRule = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type Vo2Trend = "up" | "flat" | "down" | "unknown";

export type SessionLoadSource = "garmin" | "trimp" | "missing";

export interface Vo2MaxMeasure {
  date: LocalDate;
  /** ml/kg/phút. */
  value: number;
}

export interface TrainingSession {
  id: string;
  type: string;
  name: string | null;
  date: LocalDate;
  /** Tải buổi; null khi không có Training Load lẫn TRIMP. */
  load: number | null;
  source: SessionLoadSource;
}

/** Một ngày của chuỗi tải. */
export interface TrainingDay {
  date: LocalDate;
  sessions: readonly TrainingSession[];
  /** HRV Status của nguồn cho đêm kết thúc ở ngày này; chuỗi lạ vẫn nhận, chỉ `LOW`, `POOR` là xấu. */
  hrvStatus: string | null;
}

export interface Vo2TrendResult {
  trend: Vo2Trend;
  /** Lần đo cuối − lần đo đầu của cửa sổ, làm tròn 0,1; null khi không đủ lần đo. */
  delta: number | null;
  first: Vo2MaxMeasure | null;
  last: Vo2MaxMeasure | null;
}

export interface TrainingStatusInput {
  /** Chuỗi ngày liền nhau tăng dần; phần tử cuối là ngày tính. */
  days: readonly TrainingDay[];
  vo2Max: readonly Vo2MaxMeasure[];
}

export interface TrainingStatusResult {
  /** Nhãn hiển thị, đã qua quy tắc ổn định (Spec §19.3). */
  label: TrainingStatusLabel;
  /** Kết quả thô của ngày, chưa ổn định. */
  rawLabel: TrainingStatusLabel;
  /** Luật của kết quả thô. */
  rule: TrainingStatusRule;
  acwr: number;
  acute: number;
  chronic: number;
  /** Số ngày của chuỗi tải (tối đa `lookbackDays + 1`). */
  chainDays: number;
  /** Số buổi hợp lệ (tải ≥ 10) trong 14 ngày tới hết D. */
  validSessions14d: number;
  hrvStatus: string | null;
  hrvBad: boolean;
  vo2: Vo2TrendResult;
  /** Buổi của `listedSessionDays` ngày cuối, mới nhất trước. */
  sessions: TrainingSession[];
  flags: ScoreFlag[];
}

const DAY_MS = 86_400_000;
const dayNumber = (date: LocalDate): number => Date.parse(`${date}T00:00:00Z`) / DAY_MS;

/** Tải một buổi: Training Load của nguồn nếu có, không thì TRIMP buổi, không có cả hai thì thiếu. */
export function resolveSessionLoad(
  sourceLoad: number | null | undefined,
  trimp: number | null,
): { load: number | null; source: SessionLoadSource } {
  if (sourceLoad !== null && sourceLoad !== undefined && Number.isFinite(sourceLoad) && sourceLoad >= 0) {
    return { load: sourceLoad, source: "garmin" };
  }
  if (trimp !== null && Number.isFinite(trimp) && trimp >= 0) return { load: trimp, source: "trimp" };
  return { load: null, source: "missing" };
}

/** Tải của một ngày: tổng mọi buổi có tải, buổi thiếu tải bị bỏ (Spec §19.1). */
export function dayLoad(day: Pick<TrainingDay, "sessions">): number {
  return day.sessions.reduce((sum, s) => sum + (s.load ?? 0), 0);
}

/** ACWR = cấp tính / max(mãn tính, 10). */
export function trainingAcwr(acute: number, chronic: number): number {
  return acute / Math.max(chronic, LOAD.chronicFloor);
}

/**
 * Xu hướng VO2 max trong `windowDays` ngày tới hết `date` (Spec §19.1): cần từ hai lần đo cách nhau ít nhất
 * `minSpanDays` ngày giữa lần đầu và lần cuối của cửa sổ. Δ làm tròn 0,1 trước khi so ngưỡng ±0,5.
 */
export function vo2Trend(measures: readonly Vo2MaxMeasure[], date: LocalDate): Vo2TrendResult {
  const { windowDays, changeThreshold, minSpanDays } = TRAINING_STATUS.vo2;
  const today = dayNumber(date);
  const inWindow = measures
    .filter((m) => Number.isFinite(m.value) && m.value > 0 && dayNumber(m.date) > today - windowDays && dayNumber(m.date) <= today)
    .sort((a, b) => dayNumber(a.date) - dayNumber(b.date));
  const first = inWindow[0] ?? null;
  const last = inWindow.at(-1) ?? null;
  if (!first || !last || inWindow.length < 2 || dayNumber(last.date) - dayNumber(first.date) < minSpanDays) {
    return { trend: "unknown", delta: null, first, last };
  }
  const delta = Math.round((last.value - first.value) * 10) / 10;
  const trend: Vo2Trend = delta >= changeThreshold ? "up" : delta <= -changeThreshold ? "down" : "flat";
  return { trend, delta, first, last };
}

export const isHrvBad = (status: string | null): boolean => status !== null && TRAINING_STATUS.hrvBad.some((s) => s === status);

/** Bộ luật Spec §19.2: xét từ trên xuống, dừng ở dòng đầu đúng. */
export function classifyTrainingStatus(args: {
  acwr: number;
  hrvStatus: string | null;
  vo2Trend: Vo2Trend;
  chainDays: number;
  validSessions14d: number;
}): { label: TrainingStatusLabel; rule: TrainingStatusRule } {
  const { acwr, hrvStatus, vo2Trend: vo2, chainDays, validSessions14d } = args;
  const t = TRAINING_STATUS.acwr;
  const hrvBad = isHrvBad(hrvStatus);
  if (chainDays < TRAINING_STATUS.minChainDays || validSessions14d < TRAINING_STATUS.minValidSessions) {
    return { label: "insufficient_data", rule: 1 };
  }
  if (acwr > t.overreachingAbove || (acwr > t.highAbove && hrvBad)) return { label: "overreaching", rule: 2 };
  if (acwr >= t.lowBelow && (vo2 === "down" || hrvBad)) return { label: "unproductive", rule: 3 };
  if (acwr < t.detrainingBelow || (acwr < t.lowBelow && vo2 === "down")) return { label: "detraining", rule: 4 };
  if (acwr < t.lowBelow) return { label: "recovery", rule: 5 };
  if (acwr < t.maintainingBelow) return { label: "maintaining", rule: 6 };
  return { label: "productive", rule: 7 };
}

/**
 * Nhãn hiển thị theo ngày từ kết quả thô (Spec §19.3). Ngày đầu, "Chưa đủ dữ liệu" (cả hai chiều) và ngày có kết
 * quả thô trùng hôm trước lấy luôn kết quả thô; còn lại giữ nhãn hiển thị hôm trước. Chỉ hỗ trợ `confirmDays` = 2.
 */
export function stabilizeLabels(raw: readonly TrainingStatusLabel[]): TrainingStatusLabel[] {
  const shown: TrainingStatusLabel[] = [];
  raw.forEach((label, i) => {
    const before = shown[i - 1];
    if (i === 0 || before === undefined || label === "insufficient_data" || before === "insufficient_data" || label === raw[i - 1]) {
      shown.push(label);
    } else {
      shown.push(before);
    }
  });
  return shown;
}

/**
 * Trạng thái tập luyện của ngày cuối `input.days`. Ném `RangeError` khi chuỗi rỗng, ngày không liền nhau hoặc tải âm.
 */
export function computeTrainingStatus(input: TrainingStatusInput): TrainingStatusResult {
  const { days } = input;
  if (days.length === 0) throw new RangeError("Chuỗi tải của Trạng thái tập luyện không được rỗng.");
  days.forEach((day, i) => {
    if (i > 0 && dayNumber(day.date) - dayNumber(days[i - 1]!.date) !== 1) {
      throw new RangeError(`Chuỗi tải phải liền nhau: ${days[i - 1]!.date} rồi ${day.date}.`);
    }
  });
  const loads = days.map(dayLoad);
  const acute = ewmaSeries(loads, LOAD.acuteDays);
  const chronic = ewmaSeries(loads, LOAD.chronicDays);

  const valid = (s: TrainingSession) => s.load !== null && s.load >= TRAINING_STATUS.validSessionMinLoad;
  const validPerDay = days.map((d) => d.sessions.filter(valid).length);

  const first = Math.max(0, days.length - TRAINING_STATUS.replayDays);
  const rawAt = days.map((day, i) => {
    if (i < first) return null;
    const windowStart = Math.max(0, i - TRAINING_STATUS.sessionWindowDays + 1);
    const validSessions = validPerDay.slice(windowStart, i + 1).reduce((a, b) => a + b, 0);
    const vo2 = vo2Trend(input.vo2Max, day.date);
    const acwr = trainingAcwr(acute[i]!, chronic[i]!);
    return { ...classifyTrainingStatus({ acwr, hrvStatus: day.hrvStatus, vo2Trend: vo2.trend, chainDays: i + 1, validSessions14d: validSessions }), validSessions, vo2, acwr };
  });
  const replay = rawAt.slice(first) as NonNullable<(typeof rawAt)[number]>[];
  const shown = stabilizeLabels(replay.map((r) => r.label));

  const last = days.length - 1;
  const today = replay.at(-1)!;
  const listedFrom = Math.max(0, days.length - TRAINING_STATUS.listedSessionDays);
  const listed = days
    .slice(listedFrom)
    .flatMap((d) => d.sessions)
    .reverse();
  const flags: ScoreFlag[] = [];
  if (days.slice(Math.max(0, days.length - LOAD.chronicDays)).some((d) => d.sessions.some((s) => s.source === "missing"))) {
    flags.push("session_load_missing");
  }
  if (listed.some((s) => s.source === "trimp")) flags.push("trimp_fallback_used");

  return {
    label: shown.at(-1)!,
    rawLabel: today.label,
    rule: today.rule,
    acwr: today.acwr,
    acute: acute[last]!,
    chronic: chronic[last]!,
    chainDays: days.length,
    validSessions14d: today.validSessions,
    hrvStatus: days[last]!.hrvStatus,
    hrvBad: isHrvBad(days[last]!.hrvStatus),
    vo2: today.vo2,
    sessions: listed,
    flags,
  };
}
