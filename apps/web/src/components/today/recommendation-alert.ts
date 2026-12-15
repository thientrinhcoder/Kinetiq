import type { Recommendation } from "@kinetiq/contracts";
import { formatNumber } from "@/lib/format";

/*
 * Câu cảnh báo §9 dựng từ `recommendation.facts.alerts` bằng mẫu cố định
 * (docs/design/today-screen.md mục 3.4, advice-card.md mục 8.1). Mức "khuyên đi khám" (`spo2_low`, `rhr_very_high`,
 * Spec §9) đứng đầu, tiêu đề `Nên kiểm tra với bác sĩ`, chỉ nêu chuỗi số, không nêu bệnh.
 */

export type RecommendationAlert = Recommendation["facts"]["alerts"][number];
type AlertCode = RecommendationAlert["code"];

export type AlertLevel = "warning" | "notice";

export interface AlertLine {
  /** Chữ nhìn thấy (`aria-hidden`). */
  visible: string;
  /** Câu đọc cho trình đọc màn hình. */
  spoken: string;
}

export interface AlertBlock {
  level: AlertLevel;
  /** Mức "Nên kiểm tra với bác sĩ" (`spo2_low`, `rhr_very_high` đứng đầu); thẻ dùng biểu tượng ống nghe. */
  seeDoctor: boolean;
  /** `Cảnh báo: …` hoặc `Lưu ý: …`; mức luôn có trong chữ để màu không là tín hiệu duy nhất. */
  title: string;
  lines: AlertLine[];
}

/** Thứ tự ưu tiên: khuyên đi khám (SpO2 trước nhịp tim nghỉ), ốm, HRV, nhịp tim nghỉ, nhịp thở. */
const PRIORITY: readonly AlertCode[] = ["spo2_low", "rhr_very_high", "illness", "hrv_low_streak", "rhr_high_streak", "resp_high"];
const WARNING_CODES: readonly AlertCode[] = ["spo2_low", "rhr_very_high", "illness"];
const SEE_DOCTOR_CODES: readonly AlertCode[] = ["spo2_low", "rhr_very_high"];

const SEE_DOCTOR_TITLE = "Nên kiểm tra với bác sĩ";
const SPO2_WRIST_NOTE = "Đồng hồ đo ở cổ tay có sai số; hôm nay chỉ vận động nhẹ.";
const COUNT_WORDS: Readonly<Record<number, string>> = { 2: "hai", 3: "ba", 4: "bốn", 5: "năm" };
const countWord = (count: number) => COUNT_WORDS[count] ?? String(count);

const SERIES_NAMES: Record<Exclude<AlertCode, "illness">, string> = {
  hrv_low_streak: "HRV",
  rhr_high_streak: "Nhịp tim nghỉ",
  resp_high: "Nhịp thở khi ngủ",
  rhr_very_high: "Nhịp tim nghỉ",
  spo2_low: "SpO2 khi ngủ",
};
const DEFAULT_UNIT: Record<Exclude<AlertCode, "illness">, keyof typeof UNIT_VISIBLE> = {
  hrv_low_streak: "ms",
  rhr_high_streak: "bpm",
  resp_high: "brpm",
  rhr_very_high: "bpm",
  spo2_low: "pct",
};

const ILLNESS_TITLE = "Cảnh báo: có dấu hiệu sắp ốm";
const ILLNESS_DESCRIPTION = "HRV thấp và nhịp tim nghỉ cao cùng sáng nay. Hôm nay nên nghỉ.";

const UNIT_VISIBLE = { ms: "ms", bpm: "bpm", brpm: "lần/phút", pct: "%" } as const;
const UNIT_SPOKEN = { ms: "mi-li-giây", bpm: "nhịp mỗi phút", brpm: "lần mỗi phút", pct: "phần trăm" } as const;

/** Nền cá nhân đi kèm cảnh báo; chỉ thêm đoạn "dưới nền" khi có số. */
export function alertBaseline(alert: RecommendationAlert): number | null {
  return alert.baseline !== null && Number.isFinite(alert.baseline) ? alert.baseline : null;
}

function titleFor(alert: RecommendationAlert): string {
  const count = alert.series.length;
  switch (alert.code) {
    case "illness":
      return ILLNESS_TITLE;
    case "hrv_low_streak":
      return `Lưu ý: HRV thấp ${count} ngày liền`;
    case "rhr_high_streak":
      return `Lưu ý: nhịp tim nghỉ cao ${count} ngày liền`;
    case "resp_high":
      return `Lưu ý: nhịp thở khi ngủ cao ${count} đêm liền`;
    case "rhr_very_high":
    case "spo2_low":
      return SEE_DOCTOR_TITLE;
  }
}

/**
 * Dòng của mức khuyên đi khám, không nêu bệnh: `SpO2 khi ngủ 89% → 88% hai đêm liền, dưới mức 90%.` và
 * `Nhịp tim nghỉ 63 → 64 → 66 bpm ba ngày liền, cao hơn nền 52 bpm từ 10 trở lên.`
 */
function seeDoctorLines(alert: RecommendationAlert & { code: "spo2_low" | "rhr_very_high" }): AlertLine[] {
  const numbers = alert.series.map((value) => formatNumber(value));
  const count = countWord(alert.series.length);
  if (alert.code === "spo2_low") {
    return [
      {
        visible: `SpO2 khi ngủ ${numbers.map((n) => `${n}%`).join(" → ")} ${count} đêm liền, dưới mức 90%.`,
        spoken: `SpO2 khi ngủ ${count} đêm gần nhất: ${numbers.map((n) => `${n} phần trăm`).join(", rồi ")}, dưới mức 90.`,
      },
      { visible: SPO2_WRIST_NOTE, spoken: SPO2_WRIST_NOTE },
    ];
  }
  const baseline = alertBaseline(alert);
  const base = baseline === null ? "" : `, cao hơn nền ${formatNumber(baseline)} bpm từ 10 trở lên`;
  const spokenBase = baseline === null ? "" : `, cao hơn nền ${formatNumber(baseline)} từ 10 trở lên`;
  return [
    {
      visible: `Nhịp tim nghỉ ${numbers.join(" → ")} bpm ${count} ngày liền${base}.`,
      spoken: `Nhịp tim nghỉ ${count} ngày gần nhất: ${numbers.join(", rồi ")} nhịp mỗi phút${spokenBase}.`,
    },
  ];
}

/** Phần "dưới nền 61 ms của bạn" / "nền 52 bpm" / "nền 15,1"; chỉ có khi có `baseline`. */
function baselinePhrase(alert: RecommendationAlert, baseline: number, digits: number): { visible: string; spoken: string } {
  const number = formatNumber(baseline, { fractionDigits: digits });
  switch (alert.code) {
    case "hrv_low_streak":
      return { visible: `dưới nền ${number} ${UNIT_VISIBLE[alert.unit ?? "ms"]} của bạn`, spoken: `dưới nền ${number}` };
    case "resp_high":
      return { visible: `nền ${number}`, spoken: `nền ${number}` };
    default:
      return { visible: `nền ${number} ${UNIT_VISIBLE[alert.unit ?? "bpm"]}`, spoken: `nền ${number}` };
  }
}

function seriesLine(alert: RecommendationAlert, withName: boolean): AlertLine | null {
  if (alert.code === "illness" || alert.series.length === 0) return null;
  const name = SERIES_NAMES[alert.code];
  const unit = alert.unit ?? DEFAULT_UNIT[alert.code];
  const digits = unit === "brpm" ? 1 : 0;
  const numbers = alert.series.map((value) => formatNumber(value, { fractionDigits: digits }));
  const baseline = alertBaseline(alert);
  const phrase = baseline === null ? null : baselinePhrase(alert, baseline, digits);

  const visibleSeries = `${numbers.join(" → ")} ${UNIT_VISIBLE[unit]}`;
  const visible = `${withName ? `${name}: ` : ""}${visibleSeries}${phrase ? `, ${phrase.visible}` : ""}.`;
  const spoken = `${name} ${alert.series.length} ${alert.code === "resp_high" || alert.code === "spo2_low" ? "đêm" : "ngày"} gần nhất: ${numbers.join(", rồi ")} ${UNIT_SPOKEN[unit]}${phrase ? `, ${phrase.spoken}` : ""}.`;
  return { visible, spoken };
}

/** Một khối cho mọi cảnh báo đang bật; `null` khi không có cảnh báo nào. */
export function buildAlertBlock(alerts: readonly RecommendationAlert[]): AlertBlock | null {
  const ordered = PRIORITY.flatMap((code) => alerts.filter((alert) => alert.code === code).slice(0, 1));
  const [first, ...rest] = ordered;
  if (!first) return null;

  const lines: AlertLine[] = [];
  for (const alert of [first, ...rest]) {
    if (alert.code === "illness") {
      lines.push({ visible: ILLNESS_DESCRIPTION, spoken: ILLNESS_DESCRIPTION });
      continue;
    }
    if (alert.code === "spo2_low" || alert.code === "rhr_very_high") {
      if (alert.series.length > 0) lines.push(...seeDoctorLines({ ...alert, code: alert.code }));
      continue;
    }
    const line = seriesLine(alert, alert !== first);
    if (line) lines.push(line);
  }
  return {
    level: WARNING_CODES.includes(first.code) ? "warning" : "notice",
    seeDoctor: SEE_DOCTOR_CODES.includes(first.code),
    title: titleFor(first),
    lines,
  };
}
