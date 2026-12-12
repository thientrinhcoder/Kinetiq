import type { FitnessScreenResponse, MetricCode } from "@kinetiq/contracts";
import { HR_ZONE_NAMES, spokenUnit } from "@/components/charts/chart-a11y";
import { formatNumber, formatRange } from "@/lib/format";

/*
 * Mô hình thuần của màn Thể lực (docs/design/metrics-fitness.md): hàng vùng nhịp tim từ các mốc dưới và
 * mã của khối `Không có trong gói Garmin Personal`.
 */

/** Năm mã Garmin gói Personal không trả, theo thứ tự danh mục. */
export const FITNESS_UNSUPPORTED_CODES = [
  "fitness.endurance_score",
  "fitness.hill_score",
  "fitness.race_prediction",
  "fitness.heat_acclimation",
  "fitness.altitude_acclimation",
] as const satisfies readonly MetricCode[];

export interface ZoneRowModel {
  zone: number;
  /** `Vùng 2 · Nền hiếu khí`. */
  title: string;
  /** `129–146 nhịp/phút`, vùng 5 `từ 170 nhịp/phút`. */
  range: string;
  /** `Vùng 2, nền hiếu khí, từ 129 tới 146 nhịp mỗi phút.` */
  spoken: string;
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const UNIT = "nhịp/phút";

/**
 * Năm hàng vùng nhịp tim: vùng n đi từ mốc n tới mốc n+1 − 1, vùng 5 từ mốc 5 trở lên. `null` khi Garmin
 * chưa có vùng hoặc số mốc không đủ năm.
 */
export function zoneRows(floors: FitnessScreenResponse["hrZoneFloors"]): ZoneRowModel[] | null {
  if (floors === null || floors.length !== HR_ZONE_NAMES.length) return null;
  return floors.map((floor, index) => {
    const zone = index + 1;
    const name = HR_ZONE_NAMES[index] ?? "";
    const next = floors[index + 1];
    const title = `Vùng ${zone} · ${name}`;
    if (next === undefined) {
      return {
        zone,
        title,
        range: `từ ${formatNumber(floor)} ${UNIT}`,
        spoken: `Vùng ${zone}, ${lowerFirst(name)}, từ ${formatNumber(floor)} ${spokenUnit(UNIT)}.`,
      };
    }
    return {
      zone,
      title,
      range: formatRange(floor, next - 1, UNIT),
      spoken: `Vùng ${zone}, ${lowerFirst(name)}, từ ${formatNumber(floor)} tới ${formatNumber(next - 1)} ${spokenUnit(UNIT)}.`,
    };
  });
}
