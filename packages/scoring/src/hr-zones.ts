// Vùng nhịp tim cho khuyến nghị (Spec §8). Ưu tiên vùng người dùng đặt trên Garmin
// (`ProfileInput.hrZoneFloorsBpm`, ngưỡng dưới vùng 1–5, đồng bộ từ `heart-rate-zones`): vùng i đi từ
// ngưỡng i tới ngưỡng i + 1, vùng 5 tới HRmax. Không có hoặc không hợp lệ thì dùng Karvonen:
//   Nhịp mục tiêu = HRrest + % × (HRmax − HRrest), làm tròn tới nhịp/phút gần nhất.
import { HR_ZONES } from "./params/v1.js";
import type { HrZoneRange, ProfileInput } from "./types.js";

export type HrZoneSource = "garmin" | "karvonen";

export interface HrZonesInput {
  /** HRrest (nền nhịp nghỉ, Spec §6.1); null khi chưa có. */
  restingHrBpm: number | null;
  /** HRmax đã chọn theo Spec §6.1. */
  hrMaxBpm: number;
  zoneFloorsBpm: ProfileInput["hrZoneFloorsBpm"];
}

export interface HrZonesResult {
  source: HrZoneSource;
  zones: HrZoneRange[];
}

const zoneNumber = (i: number) => (i + 1) as HrZoneRange["zone"];

/** Ngưỡng Garmin dùng được khi tăng dần ngặt, dương và ngưỡng vùng 5 nhỏ hơn HRmax. */
function validFloors(floors: readonly number[], hrMax: number): boolean {
  return floors.every((f, i) => Number.isFinite(f) && f > 0 && (i === 0 || f > floors[i - 1]!)) && floors.at(-1)! < hrMax;
}

/**
 * Năm vùng nhịp tim và nguồn. `null` khi không có vùng Garmin hợp lệ và thiếu nhịp nghỉ.
 * Ném `RangeError` khi HRmax không hữu hạn hoặc không lớn hơn nhịp nghỉ.
 */
export function hrZones(input: HrZonesInput): HrZonesResult | null {
  const { restingHrBpm: rest, hrMaxBpm: max, zoneFloorsBpm: floors } = input;
  if (!Number.isFinite(max) || max <= 0) throw new RangeError(`HRmax phải là số dương hữu hạn, nhận ${max}.`);

  if (floors !== null && validFloors(floors, max)) {
    return {
      source: "garmin",
      zones: floors.map((from, i) => ({ zone: zoneNumber(i), fromBpm: from, toBpm: floors[i + 1] ?? max })),
    };
  }

  if (rest === null) return null;
  if (!Number.isFinite(rest) || rest >= max) {
    throw new RangeError(`Nhịp nghỉ phải là số hữu hạn nhỏ hơn HRmax ${max}, nhận ${rest}.`);
  }
  const reserve = max - rest;
  const bpm = (pct: number) => Math.round(rest + pct * reserve);
  return {
    source: "karvonen",
    zones: HR_ZONES.map((z) => ({ zone: z.zone, fromBpm: bpm(z.from), toBpm: bpm(z.to) })),
  };
}
