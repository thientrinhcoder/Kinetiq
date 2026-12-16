// Bảng kiểm liều tập tuần theo mục tiêu thể lực (Spec §10.5a), hàm thuần. Tuần Thứ Hai–Chủ nhật chứa ngày xem, tính
// các buổi bắt đầu từ Thứ Hai tới hết ngày xem (giờ Việt Nam). Số giây vùng tim là số Garmin ghi cho từng buổi, không
// tự ước lượng lại vùng 2 sinh lý. VO2 max lấy số Garmin gần nhất trong 28 ngày và xu hướng 28 ngày như trạng thái
// tập luyện (§19.1).
import {
  TRAINING_CHECKLIST_ITEMS,
  trainingChecklistMet,
  trainingChecklistUnit,
  type TrainingChecklist,
  type TrainingChecklistCode,
  type TrainingChecklistItem,
  type TrainingGoal,
} from "@kinetiq/contracts";
import { vo2Trend, type Vo2MaxMeasure } from "../training-status.js";
import type { ZoneSecondsRow } from "./hr-zone-minutes.js";
import { RECOMMEND } from "./params.js";
import { sportKind } from "./prescription.js";

/** Một buổi tập cho bảng kiểm. */
export interface ChecklistSession {
  /** Ngày bắt đầu buổi `YYYY-MM-DD` giờ Việt Nam. */
  date: string;
  /** Mã môn của nguồn, ví dụ `strength_training`; `null` khi nguồn không ghi. */
  activityType: string | null;
  /** Giờ bắt đầu, mili giây epoch. */
  startMs: number;
  /** Thời lượng, giây. */
  durationSec: number;
  /** Số giây vùng 1–5 Garmin ghi cho buổi; vùng thiếu hay âm tính 0. */
  zoneSeconds: ZoneSecondsRow;
}

export interface TrainingChecklistInput {
  goal: TrainingGoal;
  /** Ngày xem `YYYY-MM-DD` (tổng kết tuần: Chủ nhật). */
  date: string;
  /** Phút cường độ tuần đã tính (`IntensityWeek`), cho mục `intensity_minutes` của Duy trì và Tăng cường. */
  intensityWeek: { goalMin: number; doneMin: number };
  /** Buổi tập, mọi thứ tự; buổi ngoài tuần hoặc sau ngày xem bị bỏ qua. */
  sessions: readonly ChecklistSession[];
  /** Giờ bắt đầu các giấc ngủ chính đã ghi, mili giây epoch, mọi thứ tự. */
  sleepStartsMs: readonly number[];
  /** Các lần đo VO2 max của Garmin, mọi thứ tự; nên phủ 28 ngày tới ngày xem. */
  vo2Max: readonly Vo2MaxMeasure[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/** Thứ Hai đầu tuần chứa `date`. */
export function checklistWeekStart(date: string): string {
  const ms = Date.parse(`${date}T00:00:00Z`);
  const weekday = new Date(ms).getUTCDay(); // 0 = Chủ nhật
  return new Date(ms - ((weekday + 6) % 7) * DAY_MS).toISOString().slice(0, 10);
}

/** Số giây của vùng `zone` (1–5); thiếu hay âm tính 0. */
function zoneSec(row: ZoneSecondsRow, zone: 1 | 2 | 3 | 4 | 5): number {
  const v = row[zone - 1];
  return v !== null && v !== undefined && Number.isFinite(v) && v > 0 ? v : 0;
}

/** Buổi nặng: ≥ 10 phút ở vùng 4–5. */
export const isHardSession = (s: Pick<ChecklistSession, "zoneSeconds">): boolean =>
  zoneSec(s.zoneSeconds, 4) + zoneSec(s.zoneSeconds, 5) >= RECOMMEND.checklist.hardLate.minHardMin * 60;

/** Có buổi nặng (≥ 10 phút vùng 4–5) bắt đầu trong ngày `date` không; dùng để chưa kê 4 × 4 sau một ngày nặng. */
export const hadHardSessionOn = (sessions: readonly Pick<ChecklistSession, "date" | "zoneSeconds">[], date: string): boolean =>
  sessions.some((s) => s.date === date && isHardSession(s));

/** Buổi vùng 2 dài: ≥ 45 phút và ≥ 50% thời lượng ở vùng 2. */
function isLongZone2(s: ChecklistSession): boolean {
  const { minDurationMin, minZone2Share } = RECOMMEND.checklist.longSession;
  return s.durationSec >= minDurationMin * 60 && zoneSec(s.zoneSeconds, 2) >= minZone2Share * s.durationSec;
}

/** Buổi VO2max: ≥ 10 phút ở vùng 5. */
const isVo2maxSession = (s: ChecklistSession): boolean => zoneSec(s.zoneSeconds, 5) >= RECOMMEND.checklist.vo2maxSession.minZone5Min * 60;

/** Buổi môn sức mạnh (nhóm `strength` của bảng môn kê bài). */
const isStrength = (s: ChecklistSession): boolean => sportKind(s.activityType) === "strength";

/**
 * Buổi nặng kết thúc chưa tới 3 giờ trước giấc ngủ chính đêm đó: giấc ngủ chính đầu tiên bắt đầu từ lúc buổi kết thúc
 * trở đi, trong vòng 24 giờ. Chưa có giấc ngủ đó thì không đếm.
 */
function isHardLate(s: ChecklistSession, sleepStartsMs: readonly number[]): boolean {
  if (!isHardSession(s)) return false;
  const endMs = s.startMs + s.durationSec * 1000;
  const { maxSleepGapHours, hardLate } = RECOMMEND.checklist;
  let next: number | null = null;
  for (const start of sleepStartsMs) {
    if (start >= endMs && start - endMs <= maxSleepGapHours * HOUR_MS && (next === null || start < next)) next = start;
  }
  return next !== null && next - endMs < hardLate.beforeSleepHours * HOUR_MS;
}

function validate(input: TrainingChecklistInput): void {
  const bad = (msg: string): never => {
    throw new RangeError(msg);
  };
  if (!DATE.test(input.date) || Number.isNaN(Date.parse(`${input.date}T00:00:00Z`))) bad(`Ngày phải có dạng YYYY-MM-DD, nhận ${input.date}.`);
  const { goalMin, doneMin } = input.intensityWeek;
  if (!(Number.isInteger(goalMin) && goalMin > 0)) bad(`Mục tiêu phút cường độ phải là số nguyên dương, nhận ${goalMin}.`);
  if (!(Number.isInteger(doneMin) && doneMin >= 0)) bad(`Phút cường độ đã đạt phải là số nguyên không âm, nhận ${doneMin}.`);
  for (const s of input.sessions) {
    if (!DATE.test(s.date)) bad(`Ngày của buổi tập phải có dạng YYYY-MM-DD, nhận ${s.date}.`);
    if (!Number.isFinite(s.startMs)) bad(`Giờ bắt đầu buổi tập không hợp lệ: ${s.startMs}.`);
    if (!(Number.isFinite(s.durationSec) && s.durationSec >= 0)) bad(`Thời lượng buổi tập phải là số không âm, nhận ${s.durationSec}.`);
  }
  for (const start of input.sleepStartsMs) if (!Number.isFinite(start)) bad(`Giờ bắt đầu giấc ngủ không hợp lệ: ${start}.`);
}

/**
 * Bảng kiểm liều tập của tuần chứa `input.date`, tính tới hết ngày đó. Ném `RangeError` khi ngày, phút cường độ, giờ
 * hay thời lượng không hợp lệ.
 */
export function trainingChecklist(input: TrainingChecklistInput): TrainingChecklist {
  validate(input);
  const weekStart = checklistWeekStart(input.date);
  const week = input.sessions.filter((s) => s.date >= weekStart && s.date <= input.date);
  const c = RECOMMEND.checklist;
  const count = (pred: (s: ChecklistSession) => boolean): number => week.filter(pred).length;

  const measure = (code: TrainingChecklistCode): { done: number; target: number } => {
    switch (code) {
      case "intensity_minutes":
        return { done: input.intensityWeek.doneMin, target: input.intensityWeek.goalMin };
      case "zone2_minutes":
        // Cộng giây rồi làm tròn một lần, như phút theo vùng của tuần.
        return { done: Math.round(week.reduce((sum, s) => sum + zoneSec(s.zoneSeconds, 2), 0) / 60), target: c.zone2Min };
      case "zone2_long_sessions":
        return { done: count(isLongZone2), target: c.longSession.target };
      case "vo2max_sessions":
        return { done: count(isVo2maxSession), target: c.vo2maxSession.target };
      case "strength_sessions":
        return { done: count(isStrength), target: c.strengthSessions };
      case "hard_late_sessions":
        return { done: count((s) => isHardLate(s, input.sleepStartsMs)), target: c.hardLate.target };
    }
  };
  const items = TRAINING_CHECKLIST_ITEMS[input.goal].map((code): TrainingChecklistItem => {
    const { done, target } = measure(code);
    return { code, done, target, unit: trainingChecklistUnit(code), met: trainingChecklistMet(code, done, target) };
  });

  const vo2 = vo2Trend(input.vo2Max, input.date);
  // Garmin ghi VO2 max một chữ số thập phân; làm tròn để số hiển thị (`54,5`) có nguyên văn trong bảng kiểm.
  const value = vo2.last === null ? null : Math.round(vo2.last.value * 10) / 10;
  return { goal: input.goal, weekStart, items, vo2max: { value, trend: vo2.trend } };
}

/** Mục `code` của bảng kiểm; `undefined` khi mục tiêu thể lực không có mục đó. */
export const checklistItem = (checklist: TrainingChecklist, code: TrainingChecklistCode): TrainingChecklistItem | undefined =>
  checklist.items.find((item) => item.code === code);
