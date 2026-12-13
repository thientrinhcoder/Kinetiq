import type { KinetiqStress } from "@kinetiq/contracts";
import { formatTime } from "@/lib/format";
import { formatStress, stressBand } from "./stress-bands";

/** Nhãn tiếng Việt của `stressQualifier` Garmin; giá trị lạ không hiện (không để chữ tiếng Anh lọt ra). */
const GARMIN_QUALIFIERS: Record<string, string> = {
  calm: "Bình tĩnh",
  balanced: "Cân bằng",
  stressful: "Căng thẳng",
  very_stressful: "Rất căng thẳng",
};

export function garminQualifierLabel(qualifier: string | null | undefined): string | null {
  if (!qualifier) return null;
  return GARMIN_QUALIFIERS[qualifier.trim().toLowerCase()] ?? null;
}

export function notComputableNote(): string {
  return "Chưa đủ nhịp tim nghỉ nền hoặc nhịp tối đa để ước tính căng thẳng cho ngày này.";
}

/** Lời cho trình đọc màn hình của đường trong ngày: khoảng giờ, trung bình, cao nhất, dải. */
export function buildChartLabel(k: Pick<KinetiqStress, "series" | "value" | "max">): string {
  const first = k.series[0];
  const last = k.series.at(-1);
  const parts = ["Đường căng thẳng trong ngày"];
  if (first && last) parts.push(`từ ${formatTime(new Date(first.ts))} đến ${formatTime(new Date(Date.parse(last.ts) + 10 * 60_000))}`);
  const info = stressBand(k.value);
  if (info) parts.push(`trung bình ${formatStress(k.value)}, mức ${info.label}`);
  if (k.max !== null) parts.push(`cao nhất ${formatStress(k.max)}`);
  parts.push("ước tính từ nhịp tim");
  return parts.join(", ");
}
