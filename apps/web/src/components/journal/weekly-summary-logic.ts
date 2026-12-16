import {
  DEFAULT_WEEKLY_SUMMARY_TIME,
  SEE_DOCTOR_ALERT_CODES,
  type RecommendationAlertCode,
  type TrainingChecklist,
  type TrainingChecklistCode,
  type WeeklyAverage,
  type WeeklyAlert,
  type WeeklySummary,
  type ZoneGuidance,
  type ZoneSharePct,
  type ZoneTime,
} from "@kinetiq/contracts";
import { TRAINING_CHECKLIST_LABELS, VO2_TREND_LABELS, zoneGuidanceNextWeekLine } from "@kinetiq/scoring";
import { hrZoneTimes } from "@/lib/metrics/hr-zone-minutes";
import { EMPTY_VALUE, formatNumber, formatPercent, formatTime, formatWeekday } from "@/lib/format";
import { fullDate, shortDate } from "./journal-logic";

/*
 * Chữ của thẻ Tổng kết tuần (docs/design/weekly-summary.md). Số và cách gọi khớp tin Telegram do API dựng
 * (`messageText`): chênh lệch tính trên hai số đã làm tròn, tên cảnh báo cùng bảng với tin.
 */

export const WEEKLY_SUMMARY_ANCHOR = "tong-ket-tuan";
export const WEEKLY_SUMMARY_TITLE = "Tổng kết tuần";
/** Chưa có tuần nào đã lưu: tổng kết chạy Chủ Nhật theo giờ đặt, mặc định 21:00. */
export const FIRST_WEEKLY_SUMMARY_NOTE = `Tổng kết đầu tiên vào Chủ Nhật ${DEFAULT_WEEKLY_SUMMARY_TIME}`;
const DAYS_PER_WEEK = 7;

/** `07/12–13/12/2026`; tuần vắt qua năm thì ghi năm ở cả hai đầu. */
export function weekRangeLabel(weekStart: string, weekEnd: string): string {
  const sameYear = weekStart.slice(0, 4) === weekEnd.slice(0, 4);
  return `${sameYear ? shortDate(weekStart) : fullDate(weekStart)}–${fullDate(weekEnd)}`;
}

/** `07/12–13/12/2026 · lưu Chủ Nhật 21:00` (thứ và giờ của lần lưu, giờ Việt Nam). */
export function weekSubtitle(summary: Pick<WeeklySummary, "weekStart" | "weekEnd" | "generatedAt">): string {
  const savedAt = new Date(summary.generatedAt);
  return `${weekRangeLabel(summary.weekStart, summary.weekEnd)} · lưu ${formatWeekday(savedAt)} ${formatTime(savedAt)}`;
}

export type Trend = "up" | "down" | "same";

export interface SummaryRow {
  key: string;
  label: string;
  value: string;
  /** Số chiếm màu Strain (chỉ dòng Tổng Strain có số). */
  strain?: boolean;
  /** Dòng phụ dưới số; `trend` chỉ có ở dòng so với tuần trước. */
  note?: { text: string; trend?: Trend };
}

type AverageKind = "recovery" | "sleep" | "hrv";

const AVERAGE_LABELS: Record<AverageKind, string> = {
  recovery: "Hồi phục trung bình",
  sleep: "Giấc ngủ trung bình",
  hrv: "HRV trung bình",
};

/** Cách viết số của từng trung bình: số chính, số tuần trước trong ngoặc, đơn vị sau chênh lệch. */
const AVERAGE_FORMATS: Record<AverageKind, { value: (v: number) => string; last: (v: number) => string; diffUnit: string }> = {
  recovery: { value: (v) => formatPercent(v), last: (v) => formatPercent(v), diffUnit: "" },
  sleep: { value: (v) => `${formatNumber(v)} điểm`, last: (v) => formatNumber(v), diffUnit: "" },
  hrv: { value: (v) => `${formatNumber(v)} ms`, last: (v) => `${formatNumber(v)} ms`, diffUnit: " ms" },
};

/** Dòng trung bình: `69%` và `Cao hơn 12 so với tuần trước (57%)`. */
export function averageRow(kind: AverageKind, average: WeeklyAverage): SummaryRow {
  const label = AVERAGE_LABELS[kind];
  if (average.thisWeek === null) return { key: kind, label, value: EMPTY_VALUE, note: { text: "Tuần này chưa có điểm." } };
  const fmt = AVERAGE_FORMATS[kind];
  const thisWeek = Math.round(average.thisWeek);
  const row: SummaryRow = { key: kind, label, value: fmt.value(thisWeek) };
  if (average.lastWeek === null) return row;
  const lastWeek = Math.round(average.lastWeek);
  const diff = thisWeek - lastWeek;
  const last = fmt.last(lastWeek);
  if (diff === 0) return { ...row, note: { text: `Bằng tuần trước (${last})`, trend: "same" } };
  return {
    ...row,
    note: {
      text: `${diff > 0 ? "Cao hơn" : "Thấp hơn"} ${formatNumber(Math.abs(diff))}${fmt.diffUnit} so với tuần trước (${last})`,
      trend: diff > 0 ? "up" : "down",
    },
  };
}

/** Sáu dòng số của thẻ, theo thứ tự thiết kế. */
export function summaryRows(summary: WeeklySummary): SummaryRow[] {
  const { averages, strainTotal, intensityWeek } = summary;
  const intensity: SummaryRow =
    intensityWeek === null
      ? { key: "intensity", label: "Phút cường độ", value: EMPTY_VALUE, note: { text: "Chưa đủ số ngày để tính tổng tuần." } }
      : {
          key: "intensity",
          label: "Phút cường độ",
          value: `${formatNumber(intensityWeek.doneMin)}/${formatNumber(intensityWeek.goalMin)} phút`,
          note: {
            text:
              intensityWeek.remainingMin === 0
                ? "đã đạt mục tiêu tuần"
                : `còn ${formatNumber(intensityWeek.remainingMin)} phút`,
          },
        };
  return [
    averageRow("recovery", averages.recovery),
    averageRow("sleep", averages.sleep),
    averageRow("hrv", averages.hrv),
    {
      key: "strain",
      label: "Tổng Strain",
      value: strainTotal === null ? EMPTY_VALUE : formatNumber(strainTotal, { fractionDigits: 1 }),
      strain: strainTotal !== null,
    },
    intensity,
    {
      key: "journal",
      label: "Ngày đã ghi nhật ký",
      value: `${formatNumber(summary.journalDaysFilled)}/${DAYS_PER_WEEK}`,
    },
  ];
}

/** Phút Z1–Z5 của tuần cho thanh vùng tim; `null` khi tuần không có số vùng (tổng kết cũ hoặc chưa tập). */
export function weeklyZoneTimes(summary: Pick<WeeklySummary, "intensityWeek">): ZoneTime[] | null {
  return hrZoneTimes(summary.intensityWeek?.zones);
}

export const NEXT_WEEK_TITLE = "Tuần sau nên tập";

/** Ba nhóm vùng, cùng cách gọi `Z1–Z2` với dòng phút theo vùng của tin Telegram. */
const ZONE_GROUP_LABELS: Record<keyof ZoneSharePct, string> = {
  easy: "Z1–Z2 · nền hiếu khí",
  tempo: "Z3 · tempo",
  hard: "Z4–Z5 · cường độ cao",
};
const ZONE_GROUPS = ["easy", "tempo", "hard"] as const satisfies readonly (keyof ZoneSharePct)[];

/** Nhóm thiếu nhiều nhất ứng với lý do; các lý do khác không đánh dấu nhóm nào. */
const DEFICIT_GROUP: Partial<Record<ZoneGuidance["reason"], keyof ZoneSharePct>> = {
  base_deficit: "easy",
  tempo_deficit: "tempo",
  hard_deficit: "hard",
};

export interface ZoneShareRow {
  key: keyof ZoneSharePct;
  label: string;
  /** `66%`; tuần chưa có phút nào thì `—`. */
  actual: string;
  target: string;
  /** Nhóm tuần sau nên bù. */
  focus: boolean;
}

export interface NextWeekGuidance {
  /** Cùng câu với tin Telegram: `Tuần sau (mục tiêu Duy trì): thêm buổi Z2; Z1–Z2 tuần này 66%, cần 75%`. */
  sentence: string;
  /** Bảng tỷ lệ ba nhóm vùng; rỗng khi Biohacking có bảng kiểm (liều tập thay cho tỷ lệ). */
  rows: ZoneShareRow[];
}

/** Bảng kiểm của tổng kết, chỉ khi có (tổng kết lưu trước khi có trường này thì `null`). */
const summaryChecklist = (summary: Pick<WeeklySummary, "checklist">): TrainingChecklist | null =>
  summary.checklist ?? null;

/**
 * Khối `Tuần sau nên tập`; `null` khi tổng kết không có `zoneGuidance` (dựng trước khi có trường này). Câu truyền kèm
 * bảng kiểm để Biohacking nói theo liều tập, giống tin Telegram.
 */
export function nextWeekGuidance(summary: Pick<WeeklySummary, "zoneGuidance" | "checklist">): NextWeekGuidance | null {
  const g = summary.zoneGuidance;
  if (g == null) return null;
  const checklist = summaryChecklist(summary);
  const sentence = zoneGuidanceNextWeekLine(g, checklist);
  if (g.goal === "biohack" && checklist?.goal === "biohack") return { sentence, rows: [] };
  const focusGroup = DEFICIT_GROUP[g.reason];
  return {
    sentence,
    rows: ZONE_GROUPS.map((key) => ({
      key,
      label: ZONE_GROUP_LABELS[key],
      actual: g.actualPct === null ? EMPTY_VALUE : formatPercent(g.actualPct[key]),
      target: formatPercent(g.targetPct[key]),
      focus: key === focusGroup,
    })),
  };
}

export const CHECKLIST_TITLE = "Liều tập tuần này";

export interface ChecklistRow {
  code: TrainingChecklistCode;
  /** `Vùng 2`, cùng nhãn với tin Telegram và bản sáng. */
  label: string;
  /** `54/180 phút`, `0/3`; mục giới hạn trên (`hard_late_sessions`, mục tiêu 0) chỉ ghi số đã làm: `0`. */
  value: string;
  met: boolean;
  /** `đạt` / `chưa đạt`: trạng thái nằm trong chữ, không chỉ ở màu hay biểu tượng. */
  status: string;
}

export interface WeeklyChecklist {
  rows: ChecklistRow[];
  /** `54,5 · đang tăng`; xu hướng chưa rõ thì chỉ số; chưa có số đo trong 28 ngày thì `—`. */
  vo2max: string;
}

function checklistValue(item: TrainingChecklist["items"][number]): string {
  if (item.target === 0) return formatNumber(item.done);
  const count = `${formatNumber(item.done)}/${formatNumber(item.target)}`;
  return item.unit === "min" ? `${count} phút` : count;
}

/**
 * Khối `Liều tập tuần này`; `null` khi tổng kết không có bảng kiểm (lưu trước khi có trường này). Bỏ mục
 * `intensity_minutes` vì dòng `Phút cường độ` phía trên đã có cùng số, như tin Telegram.
 */
export function weeklyChecklist(summary: Pick<WeeklySummary, "checklist">): WeeklyChecklist | null {
  const checklist = summaryChecklist(summary);
  if (checklist === null) return null;
  const { value, trend } = checklist.vo2max;
  const trendLabel = VO2_TREND_LABELS[trend];
  return {
    rows: checklist.items.filter((item) => item.code !== "intensity_minutes").map((item) => ({
      code: item.code,
      label: TRAINING_CHECKLIST_LABELS[item.code],
      value: checklistValue(item),
      met: item.met,
      status: item.met ? "đạt" : "chưa đạt",
    })),
    vo2max:
      value === null
        ? EMPTY_VALUE
        : `${formatNumber(value, { fractionDigits: 1 })}${trendLabel === null ? "" : ` · ${trendLabel}`}`,
  };
}

/** Câu thói quen rõ của tuần (tối đa hai), dùng nguyên câu "liên quan tới" của API. */
export function habitSentences(summary: Pick<WeeklySummary, "habits">): string[] {
  return summary.habits.flatMap((habit) => (habit.sentence === null ? [] : [habit.sentence]));
}
export const NO_HABITS_TEXT = "Chưa có thói quen nào liên quan rõ.";
export const NO_ALERTS_TEXT = "Không có cảnh báo nào.";

/** Tên cảnh báo, cùng cách gọi với tin Telegram của tổng kết tuần. */
export const WEEKLY_ALERT_LABELS: Record<RecommendationAlertCode, string> = {
  illness: "Nhiều chỉ số cùng lệch nền",
  hrv_low_streak: "HRV thấp hơn mức nền",
  rhr_high_streak: "Nhịp tim nghỉ cao hơn mức nền",
  resp_high: "Nhịp thở khi ngủ cao hơn mức nền",
  rhr_very_high: "Nhịp tim nghỉ cao hơn nhiều so với mức nền",
  spo2_low: "SpO2 khi ngủ thấp",
};

/** `doctor`: khuyên đi khám; `warning`: dấu hiệu ốm; `notice`: lệch nền một chỉ số. */
export type WeeklyAlertLevel = "doctor" | "warning" | "notice";

const SEE_DOCTOR: ReadonlySet<RecommendationAlertCode> = new Set(SEE_DOCTOR_ALERT_CODES);

export interface WeeklyAlertLine {
  code: RecommendationAlertCode;
  level: WeeklyAlertLevel;
  /** `Lưu ý: HRV thấp hơn mức nền · 09/12, 10/12, 11/12`; mức luôn nằm trong chữ để màu không là tín hiệu duy nhất. */
  text: string;
}

export function weeklyAlertLines(alerts: readonly WeeklyAlert[]): WeeklyAlertLine[] {
  return alerts.map((alert) => {
    const doctor = SEE_DOCTOR.has(alert.code);
    const level: WeeklyAlertLevel = doctor ? "doctor" : alert.code === "illness" ? "warning" : "notice";
    const prefix = doctor ? "Nên kiểm tra với bác sĩ" : "Lưu ý";
    return {
      code: alert.code,
      level,
      text: `${prefix}: ${WEEKLY_ALERT_LABELS[alert.code]} · ${alert.dates.map(shortDate).join(", ")}`,
    };
  });
}

/** Nhãn hai nút đổi tuần; `summaries` xếp tuần mới nhất trước, `index` là tuần đang xem. */
export function weekNavigation(summaries: readonly Pick<WeeklySummary, "weekStart" | "weekEnd">[], index: number) {
  const older = summaries[index + 1];
  const newer = summaries[index - 1];
  return {
    older: older
      ? { disabled: false, label: `Tuần trước, ${weekRangeLabel(older.weekStart, older.weekEnd)}` }
      : { disabled: true, label: "Không có tuần trước" },
    newer: newer
      ? { disabled: false, label: `Tuần sau, ${weekRangeLabel(newer.weekStart, newer.weekEnd)}` }
      : { disabled: true, label: "Không có tuần sau" },
  };
}

/** Câu vùng `aria-live` khi đổi tuần: `Tổng kết tuần 30/11–06/12/2026`. */
export function weekAnnouncement(summary: Pick<WeeklySummary, "weekStart" | "weekEnd">): string {
  return `${WEEKLY_SUMMARY_TITLE} ${weekRangeLabel(summary.weekStart, summary.weekEnd)}`;
}
