import type { MetricCode, RecoveryScreenResponse, ScoreCalibration } from "@kinetiq/contracts";
import type { ScoreState } from "@/components/score/score-state";
import { formatDayMonth } from "@/components/charts/chart-geometry";
import { formatDelta, formatNumber } from "@/lib/format";

/*
 * Mô hình thuần của màn Hồi phục (docs/design/metrics-recovery.md): trạng thái vòng điểm, lời cảnh báo lệch
 * nền theo mẫu đã duyệt (chỉ so với nền của chính người dùng, không chẩn đoán; mức "khuyên đi khám" chỉ nói nên
 * kiểm tra với bác sĩ) và
 * bảng mã của các khối.
 */

/** Một cảnh báo lệch nền đang bật của màn Hồi phục (Spec §9). */
export type RecoveryAlert = RecoveryScreenResponse["alerts"][number];

/** Sáu thẻ xu hướng theo thứ tự màn; hai mã cuối thuộc màn khác nhưng xu hướng tra theo mã. */
export const RECOVERY_TREND_METRICS = [
  "hrv.night_avg",
  "hr.resting",
  "sleep.resp_avg",
  "recovery.score",
  "spo2.day_avg",
  "energy.vendor_max",
] as const satisfies readonly MetricCode[];

/** Câu chung dưới thẻ cảnh báo cuối, một lần cho cả mục. */
export const ALERT_DISCLAIMER = "Đây là so sánh với mức nền của bạn, không phải chẩn đoán.";

/**
 * Trạng thái vòng Hồi phục từ giai đoạn hiệu chỉnh và điểm: đang học nền thì `learning` (5/14), nền 7–13
 * ngày thì `provisional`, điểm `null` ngoài giai đoạn học là `unscored` (vòng `—`).
 */
export function recoveryScoreState(calibration: ScoreCalibration, score: number | null): ScoreState {
  const { stage, daysCollected, daysRequired } = calibration;
  if (stage === "learning") return { kind: "learning", daysCollected, daysRequired };
  if (score === null) return { kind: "unscored", reasons: [] };
  return stage === "provisional" ? { kind: "provisional", daysCollected, daysRequired } : { kind: "full" };
}

export type AlertTone = "warning" | "notice";

export interface AlertCardModel {
  code: RecoveryAlert["code"];
  tone: AlertTone;
  /** Chữ ẩn trước tiêu đề để mức không chỉ dựa vào màu và biểu tượng. */
  levelWord: "Cảnh báo:" | "Lưu ý:";
  title: string;
  /** Câu mô tả nhìn thấy (`aria-hidden`). */
  description: string;
  /** Câu mô tả cho trình đọc màn hình (đọc ngày và đơn vị thành lời). */
  spokenDescription: string;
  /** Chuỗi số `53 → 51 → 49 ms · nền 58 ms`; `null` với `illness` hoặc khi `series` rỗng. */
  numbers: { visible: string; spoken: string } | null;
}

const UNIT_VISIBLE = { ms: "ms", bpm: "bpm", brpm: "nhịp thở/phút", pct: "%" } as const;
const UNIT_SPOKEN = { ms: "mili giây", bpm: "nhịp mỗi phút", brpm: "nhịp thở mỗi phút", pct: "phần trăm" } as const;
const SERIES_NAMES = {
  hrv_low_streak: "HRV",
  rhr_high_streak: "Nhịp tim nghỉ",
  resp_high: "Nhịp thở khi ngủ",
  rhr_very_high: "Nhịp tim nghỉ",
  spo2_low: "SpO2 khi ngủ",
} as const;
const DEFAULT_UNIT = { hrv_low_streak: "ms", rhr_high_streak: "bpm", resp_high: "brpm", rhr_very_high: "bpm", spo2_low: "pct" } as const;

const DAY_MS = 86_400_000;

/** Ngày `YYYY-MM-DD` lùi `days` ngày. */
function shiftDateKey(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);
}

function numbersOf(alert: RecoveryAlert): AlertCardModel["numbers"] {
  if (alert.code === "illness" || alert.series.length === 0) return null;
  const unit = alert.unit ?? DEFAULT_UNIT[alert.code];
  const digits = unit === "brpm" ? 1 : 0;
  const values = alert.series.map((value) => formatNumber(value, { fractionDigits: digits }));
  const base = alert.baseline !== null && Number.isFinite(alert.baseline) ? formatNumber(alert.baseline, { fractionDigits: digits }) : null;
  const visible = `${values.join(" → ")} ${UNIT_VISIBLE[unit]}${base ? ` · nền ${base} ${UNIT_VISIBLE[unit]}` : ""}`;
  const days = alert.code === "resp_high" || alert.code === "spo2_low" ? "đêm" : "ngày";
  const spoken = `${SERIES_NAMES[alert.code]} ${alert.series.length} ${days} gần nhất: ${values.join(", rồi ")} ${UNIT_SPOKEN[unit]}${base ? `; nền ${base} ${UNIT_SPOKEN[unit]}` : ""}.`;
  return { visible, spoken };
}

/** Mức vượt nền nhỏ nhất của chuỗi nhịp tim nghỉ, đúng với cả các ngày của chuỗi; `null` khi thiếu nền. */
function restingExcess(alert: RecoveryAlert): number | null {
  if (alert.baseline === null || !Number.isFinite(alert.baseline) || alert.series.length === 0) return null;
  return Math.round(Math.min(...alert.series) - alert.baseline);
}

/** Một thẻ cảnh báo theo mẫu đã duyệt; `date` là ngày đang xem, `today` để chọn câu `Hôm nay` hay `Ngày dd/mm`. */
export function buildAlertCard(alert: RecoveryAlert, date: string, today: string): AlertCardModel {
  const numbers = numbersOf(alert);
  switch (alert.code) {
    case "hrv_low_streak": {
      const count = alert.series.length || 3;
      const span = `${formatDayMonth(shiftDateKey(date, count - 1))}–${formatDayMonth(date)}`;
      return {
        code: alert.code,
        tone: "notice",
        levelWord: "Lưu ý:",
        title: "HRV thấp hơn mức nền",
        description: `HRV của bạn thấp hơn mức nền ${count} ngày liên tiếp (${span}).`,
        spokenDescription: `HRV của bạn thấp hơn mức nền ${count} ngày liên tiếp, từ ${formatDayMonth(shiftDateKey(date, count - 1))} tới ${formatDayMonth(date)}.`,
        numbers,
      };
    }
    case "rhr_high_streak": {
      const count = alert.series.length || 3;
      const excess = restingExcess(alert);
      const amount = excess === null ? "" : ` ${formatDelta(excess, "bpm")}`;
      return {
        code: alert.code,
        tone: "notice",
        levelWord: "Lưu ý:",
        title: "Nhịp tim nghỉ cao hơn mức nền",
        description: `Nhịp tim nghỉ cao hơn mức nền${amount} trong ${count} ngày liên tiếp.`,
        spokenDescription: `Nhịp tim nghỉ cao hơn mức nền${excess === null ? "" : ` tăng ${Math.abs(excess)} nhịp mỗi phút`} trong ${count} ngày liên tiếp.`,
        numbers,
      };
    }
    case "resp_high": {
      const count = alert.series.length || 2;
      const sentence = `Nhịp thở khi ngủ cao hơn mức nền ${count} đêm liên tiếp.`;
      return {
        code: alert.code,
        tone: "notice",
        levelWord: "Lưu ý:",
        title: "Nhịp thở khi ngủ cao hơn mức nền",
        description: sentence,
        spokenDescription: sentence,
        numbers,
      };
    }
    // Mức "khuyên đi khám" (Spec §9): chỉ nói nên kiểm tra với bác sĩ, không nêu bệnh.
    case "rhr_very_high": {
      const sentence = `Nhịp tim nghỉ cao hơn mức nền từ 10 bpm trở lên trong ${alert.series.length || 3} ngày liên tiếp. Nên kiểm tra với bác sĩ.`;
      return {
        code: alert.code,
        tone: "warning",
        levelWord: "Cảnh báo:",
        title: "Nhịp tim nghỉ cao hơn nhiều so với mức nền",
        description: sentence,
        spokenDescription: sentence,
        numbers,
      };
    }
    case "spo2_low": {
      const sentence = `SpO2 khi ngủ dưới 90% trong ${alert.series.length || 2} đêm liên tiếp. Nên kiểm tra với bác sĩ.`;
      return {
        code: alert.code,
        tone: "warning",
        levelWord: "Cảnh báo:",
        title: "SpO2 khi ngủ thấp",
        description: sentence,
        spokenDescription: sentence,
        numbers,
      };
    }
    case "illness": {
      const subject = date === today ? "Hôm nay" : `Ngày ${formatDayMonth(date)}`;
      const count = alert.signCount === undefined ? "nhiều" : String(alert.signCount);
      const rest = date === today ? " Nên ưu tiên nghỉ ngơi." : "";
      const sentence = `${subject} có ${count} chỉ số cùng lệch khỏi mức nền.${rest}`;
      return {
        code: alert.code,
        tone: "warning",
        levelWord: "Cảnh báo:",
        title: "Nhiều chỉ số cùng lệch nền",
        description: sentence,
        spokenDescription: sentence,
        numbers: null,
      };
    }
  }
}

/** Mọi thẻ cảnh báo của ngày, giữ thứ tự API. */
export function buildAlertCards(alerts: ReadonlyArray<RecoveryAlert>, date: string, today: string): AlertCardModel[] {
  return alerts.map((alert) => buildAlertCard(alert, date, today));
}

/** Cửa sổ trục ngang cho HRV trong đêm: từ mẫu đầu tới mẫu cuối; `null` khi không có mẫu. */
export function nightWindow(points: ReadonlyArray<readonly [number, number | null]>): { from: number; to: number } | null {
  const minutes = points.flatMap(([minute, value]) => (value === null ? [] : [minute]));
  if (minutes.length === 0) return null;
  const from = Math.min(...minutes);
  const to = Math.max(...minutes);
  return to > from ? { from, to } : null;
}
