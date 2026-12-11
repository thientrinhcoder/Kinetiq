import type { Recommendation } from "@kinetiq/contracts";
import { formatNumber } from "@/lib/format";

/*
 * Câu cảnh báo §9 dựng từ `recommendation.facts.alerts` bằng mẫu cố định
 * (docs/design/today-screen.md mục 3.4). Không có câu "nên đi khám".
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
  /** `Cảnh báo: …` hoặc `Lưu ý: …`; mức luôn có trong chữ để màu không là tín hiệu duy nhất. */
  title: string;
  lines: AlertLine[];
}

/** Thứ tự ưu tiên: ốm, HRV, nhịp tim nghỉ, nhịp thở. */
const PRIORITY: readonly AlertCode[] = ["illness", "hrv_low_streak", "rhr_high_streak", "resp_high"];

const SERIES_NAMES: Record<Exclude<AlertCode, "illness">, string> = {
  hrv_low_streak: "HRV",
  rhr_high_streak: "Nhịp tim nghỉ",
  resp_high: "Nhịp thở khi ngủ",
};

const ILLNESS_TITLE = "Cảnh báo: có dấu hiệu sắp ốm";
const ILLNESS_DESCRIPTION = "HRV thấp và nhịp tim nghỉ cao cùng sáng nay. Hôm nay nên nghỉ.";

const UNIT_VISIBLE = { ms: "ms", bpm: "bpm", brpm: "lần/phút" } as const;
const UNIT_SPOKEN = { ms: "mi-li-giây", bpm: "nhịp mỗi phút", brpm: "lần mỗi phút" } as const;

/**
 * Nền cá nhân đi kèm cảnh báo. Trường `baseline` được hợp đồng thêm sau; đọc hẹp để mã dựng được
 * cả trước lẫn sau khi có trường, và chỉ thêm đoạn "dưới nền" khi có số.
 */
export function alertBaseline(alert: RecommendationAlert): number | null {
  if ("baseline" in alert && typeof alert.baseline === "number" && Number.isFinite(alert.baseline)) {
    return alert.baseline;
  }
  return null;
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
  }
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
  const unit = alert.unit ?? (alert.code === "hrv_low_streak" ? "ms" : alert.code === "rhr_high_streak" ? "bpm" : "brpm");
  const digits = unit === "brpm" ? 1 : 0;
  const numbers = alert.series.map((value) => formatNumber(value, { fractionDigits: digits }));
  const baseline = alertBaseline(alert);
  const phrase = baseline === null ? null : baselinePhrase(alert, baseline, digits);

  const visibleSeries = `${numbers.join(" → ")} ${UNIT_VISIBLE[unit]}`;
  const visible = `${withName ? `${name}: ` : ""}${visibleSeries}${phrase ? `, ${phrase.visible}` : ""}.`;
  const spoken = `${name} ${alert.series.length} ${alert.code === "resp_high" ? "đêm" : "ngày"} gần nhất: ${numbers.join(", rồi ")} ${UNIT_SPOKEN[unit]}${phrase ? `, ${phrase.spoken}` : ""}.`;
  return { visible, spoken };
}

/** Một khối cho mọi cảnh báo đang bật; `null` khi không có cảnh báo nào. */
export function buildAlertBlock(alerts: readonly RecommendationAlert[]): AlertBlock | null {
  const ordered = PRIORITY.flatMap((code) => alerts.filter((alert) => alert.code === code).slice(0, 1));
  const [first, ...rest] = ordered;
  if (!first) return null;

  const lines: AlertLine[] = [];
  if (first.code === "illness") {
    lines.push({ visible: ILLNESS_DESCRIPTION, spoken: ILLNESS_DESCRIPTION });
    for (const alert of rest) {
      const line = seriesLine(alert, true);
      if (line) lines.push(line);
    }
  } else {
    const head = seriesLine(first, false);
    if (head) lines.push(head);
    for (const alert of rest) {
      const line = seriesLine(alert, true);
      if (line) lines.push(line);
    }
  }
  return { level: first.code === "illness" ? "warning" : "notice", title: titleFor(first), lines };
}
