// Chữ tin Telegram của tổng kết tuần (Spec §10.10, mẫu ở `docs/design/weekly-summary.md` mục 6), dựng bằng luật từ
// đúng số đã lưu trong `summary`: chữ thường, không Markdown, không emoji, định dạng số Việt Nam như thẻ trong app.
// Số duy nhất không lưu nguyên văn là chênh lệch với tuần trước, tính trên hai số đã làm tròn trong `summary`
// (69 − 57 = 12) để người đọc tự trừ ra đúng số; mẫu số `/7` là số ngày của tuần. Không có xét nghiệm, ghi chú tự
// do hay mục nhật ký riêng tư; câu thói quen dùng nguyên câu "liên quan tới" của §10.7.
import {
  SEE_DOCTOR_ALERT_CODES,
  type HrZoneMinutes,
  type RecommendationAlertCode,
  type TrainingChecklist,
  type TrainingChecklistCode,
  type WeeklyAverage,
  type WeeklySummary,
} from "@kinetiq/contracts";
import { TRAINING_GOAL_LABELS, VO2_TREND_LABELS, zoneGuidanceNextWeekLine } from "@kinetiq/scoring";

/** Phần tổng kết dùng để dựng tin (không cần `messageText`). */
export type WeeklyMessageInput = Omit<WeeklySummary, "messageText">;

/** Tên cảnh báo §9 trong tin, cùng cách gọi với thẻ cảnh báo của màn Hồi phục. */
export const WEEKLY_ALERT_LABELS: Record<RecommendationAlertCode, string> = {
  illness: "Nhiều chỉ số cùng lệch nền",
  hrv_low_streak: "HRV thấp hơn mức nền",
  rhr_high_streak: "Nhịp tim nghỉ cao hơn mức nền",
  resp_high: "Nhịp thở khi ngủ cao hơn mức nền",
  rhr_very_high: "Nhịp tim nghỉ cao hơn nhiều so với mức nền",
  spo2_low: "SpO2 khi ngủ thấp",
};

const SEE_DOCTOR: ReadonlySet<RecommendationAlertCode> = new Set(SEE_DOCTOR_ALERT_CODES);

/** Dòng cuối của tin, chỉ chỗ xem thẻ trong app. */
export const WEEKLY_MESSAGE_FOOTER = "Xem trong Kinetiq, mục Nhật ký.";

/** Số ngày của một tuần, mẫu số của dòng nhật ký `0/7`. */
const DAYS_PER_WEEK = 7;

/** Dấu trừ U+2212 cho chênh lệch âm. */
const MINUS = "−";

/** Số kiểu Việt Nam, không nhóm hàng nghìn: `72`, `44,1`. */
function formatNumber(v: number, fractionDigits = 0): string {
  return v.toFixed(fractionDigits).replace(".", ",");
}

/** `2026-12-07` → `07/12` (thêm `/2026` khi `withYear`). */
function formatDay(date: string, withYear = false): string {
  const [y, m, d] = date.split("-");
  return withYear ? `${d}/${m}/${y}` : `${d}/${m}`;
}

/** Khoảng tuần `07/12–13/12/2026`; tuần vắt qua năm thì ghi năm ở cả hai đầu: `28/12/2026–03/01/2027`. */
export function formatWeekRange(weekStart: string, weekEnd: string): string {
  const sameYear = weekStart.slice(0, 4) === weekEnd.slice(0, 4);
  return `${formatDay(weekStart, !sameYear)}–${formatDay(weekEnd, true)}`;
}

/** Chênh lệch có dấu trên hai số đã làm tròn: `+12`, `−3`, `bằng` khi như nhau. */
function formatDiff(thisWeek: number, lastWeek: number, unit: string): string {
  const diff = Math.round(thisWeek) - Math.round(lastWeek);
  if (diff === 0) return "bằng";
  return `${diff > 0 ? "+" : MINUS}${formatNumber(Math.abs(diff))}${unit}`;
}

/** `Hồi phục trung bình 69% (tuần trước 57%, +12)`; tuần đầu bỏ phần ngoặc. */
function averageLine(label: string, avg: WeeklyAverage, valueUnit: string, lastUnit: string, diffUnit: string): string {
  if (avg.thisWeek === null) return `${label} trung bình: tuần này chưa có điểm`;
  const head = `${label} trung bình ${formatNumber(avg.thisWeek)}${valueUnit}`;
  if (avg.lastWeek === null) return head;
  return `${head} (tuần trước ${formatNumber(avg.lastWeek)}${lastUnit}, ${formatDiff(avg.thisWeek, avg.lastWeek, diffUnit)})`;
}

/** `Theo vùng tim: Z1 42 · Z2 118 · Z3 35 · Z4 12 · Z5 4 phút`. */
export function zoneLine(z: HrZoneMinutes): string {
  const parts = [z.z1, z.z2, z.z3, z.z4, z.z5].map((v, i) => `Z${i + 1} ${formatNumber(v)}`);
  return `Theo vùng tim: ${parts.join(" · ")} phút`;
}

/**
 * Tên mục bảng kiểm trong tin; vùng viết `Z2` như dòng phút theo vùng (số dính chữ không bị đọc thành số đo).
 * `intensity_minutes` đã có ở dòng `Phút cường độ` nên không lặp.
 */
export const WEEKLY_CHECKLIST_LABELS: Record<Exclude<TrainingChecklistCode, "intensity_minutes">, string> = {
  zone2_minutes: "Z2",
  zone2_long_sessions: "Buổi Z2 dài",
  vo2max_sessions: "Buổi VO2max",
  strength_sessions: "Buổi sức mạnh",
  hard_late_sessions: "Buổi nặng sát giờ ngủ",
};

/**
 * Các dòng bảng kiểm liều tập, ví dụ Biohacking:
 * ```
 * Liều tập tuần này (Biohacking):
 * Z2 54/180 phút: chưa đạt
 * Buổi Z2 dài 0/3: chưa đạt
 * Buổi VO2max 0/1: chưa đạt
 * Buổi sức mạnh 1/2: chưa đạt
 * Buổi nặng sát giờ ngủ 0: đạt
 * VO2max 54,5 (đang tăng)
 * ```
 * Mục giới hạn (`hard_late_sessions`, mục tiêu 0) chỉ ghi số đã có. Không có số VO2 max trong 28 ngày thì bỏ dòng VO2max.
 */
export function checklistLines(c: TrainingChecklist): string[] {
  const lines = [`Liều tập tuần này (${TRAINING_GOAL_LABELS[c.goal]}):`];
  for (const item of c.items) {
    if (item.code === "intensity_minutes") continue;
    const count = item.code === "hard_late_sessions" ? formatNumber(item.done) : `${formatNumber(item.done)}/${formatNumber(item.target)}`;
    const unit = item.unit === "min" ? " phút" : "";
    lines.push(`${WEEKLY_CHECKLIST_LABELS[item.code]} ${count}${unit}: ${item.met ? "đạt" : "chưa đạt"}`);
  }
  if (c.vo2max.value !== null) {
    const trend = VO2_TREND_LABELS[c.vo2max.trend];
    lines.push(`VO2max ${formatNumber(c.vo2max.value, 1)}${trend === null ? "" : ` (${trend})`}`);
  }
  return lines;
}

/**
 * Chữ tin tổng kết tuần, ví dụ tuần đủ dữ liệu:
 * ```
 * Tổng kết tuần 07/12–13/12/2026
 *
 * Hồi phục trung bình 69% (tuần trước 57%, +12)
 * Giấc ngủ trung bình 84 điểm (tuần trước 87, −3)
 * HRV trung bình 55 ms (tuần trước 53 ms, +2 ms)
 * Tổng Strain 44,1
 * Phút cường độ 171/150 (đã đạt mục tiêu tuần)
 * Theo vùng tim: Z1 42 · Z2 118 · Z3 35 · Z4 12 · Z5 4 phút
 * Liều tập tuần này (Duy trì):
 * Buổi sức mạnh 2/2: đạt
 * VO2max 54,5 (ổn định)
 * Tuần sau (mục tiêu Duy trì): thêm buổi Z3; Z3 tuần này 17%, cần 20%
 * Ngày đã ghi nhật ký: 5/7
 * Thói quen: Bia liên quan tới HRV sáng hôm sau thấp hơn trung bình 9 ms (7 lần có, 21 lần không).
 * Cảnh báo: Lưu ý HRV thấp hơn mức nền (09/12, 10/12, 11/12)
 *
 * Xem trong Kinetiq, mục Nhật ký.
 * ```
 */
export function renderWeeklySummary(summary: WeeklyMessageInput): string {
  const { averages } = summary;
  const lines: string[] = [`Tổng kết tuần ${formatWeekRange(summary.weekStart, summary.weekEnd)}`, ""];
  lines.push(averageLine("Hồi phục", averages.recovery, "%", "%", ""));
  lines.push(averageLine("Giấc ngủ", averages.sleep, " điểm", "", ""));
  lines.push(averageLine("HRV", averages.hrv, " ms", " ms", " ms"));
  lines.push(summary.strainTotal === null ? "Tổng Strain: tuần này chưa có số" : `Tổng Strain ${formatNumber(summary.strainTotal, 1)}`);

  const w = summary.intensityWeek;
  if (w === null) lines.push("Phút cường độ: tuần này chưa có số");
  else {
    const status = w.remainingMin === 0 ? "đã đạt mục tiêu tuần" : `còn ${formatNumber(w.remainingMin)}`;
    lines.push(`Phút cường độ ${formatNumber(w.doneMin)}/${formatNumber(w.goalMin)} (${status})`);
    if (w.zones !== undefined) lines.push(zoneLine(w.zones));
  }
  if (summary.checklist) lines.push(...checklistLines(summary.checklist));
  if (summary.zoneGuidance) lines.push(zoneGuidanceNextWeekLine(summary.zoneGuidance, summary.checklist));
  lines.push(`Ngày đã ghi nhật ký: ${formatNumber(summary.journalDaysFilled)}/${DAYS_PER_WEEK}`);

  const habitSentences = summary.habits.flatMap((h) => (h.sentence === null ? [] : [h.sentence]));
  lines.push(habitSentences.length === 0 ? "Thói quen: chưa có thói quen nào liên quan rõ" : `Thói quen: ${habitSentences.join(" ")}`);

  if (summary.alerts.length === 0) lines.push("Cảnh báo: không có");
  else {
    const parts = summary.alerts.map((alert) => {
      const level = SEE_DOCTOR.has(alert.code) ? "Nên kiểm tra với bác sĩ:" : "Lưu ý";
      return `${level} ${WEEKLY_ALERT_LABELS[alert.code]} (${alert.dates.map((d) => formatDay(d)).join(", ")})`;
    });
    lines.push(`Cảnh báo: ${parts.join("; ")}`);
  }
  lines.push("", WEEKLY_MESSAGE_FOOTER);
  return lines.join("\n");
}
