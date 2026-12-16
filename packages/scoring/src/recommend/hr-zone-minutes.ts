// Phút theo vùng tim của các buổi tập, từ số giây năm vùng nguồn ghi cho từng buổi (`activities.hr_zone_{1..5}_seconds`).
// Hàm thuần, dùng chung cho phút cường độ tuần (khuyến nghị, tổng kết tuần) và tổng kết tối. Không tự tính lại vùng
// từ chuỗi nhịp tim.
import type { HrZoneMinutes } from "@kinetiq/contracts";

/** Số giây ở vùng 1–5 của một buổi tập; `null` khi nguồn không ghi vùng đó. */
export type ZoneSecondsRow = readonly [number | null, number | null, number | null, number | null, number | null];

export interface HrZoneTotals {
  /** Phút từng vùng: tổng giây của vùng / 60, làm tròn. */
  zones: HrZoneMinutes;
  /** Phút cường độ: tổng giây vùng 2–5 / 60, làm tròn một lần (không cộng các số đã làm tròn). */
  intensityMin: number;
}

const usable = (v: number | null): v is number => v !== null && Number.isFinite(v);

/**
 * Cộng số giây vùng tim của các buổi. Buổi không có số vùng nào (nguồn không ghi) bị bỏ qua, không cộng 0 giả; buổi
 * có một phần vùng thì vùng thiếu (Garmin bỏ vùng 0 giây) và số âm tính là 0, như lúc tính Strain. Trả `null` khi
 * không buổi nào có số vùng tim.
 */
export function sumHrZones(rows: readonly ZoneSecondsRow[]): HrZoneTotals | null {
  const seconds = [0, 0, 0, 0, 0];
  let counted = 0;
  for (const row of rows) {
    if (!row.some(usable)) continue;
    counted += 1;
    row.forEach((v, i) => {
      if (usable(v) && v > 0) seconds[i]! += v;
    });
  }
  if (counted === 0) return null;
  const [s1, s2, s3, s4, s5] = seconds as [number, number, number, number, number];
  const min = (s: number): number => Math.round(s / 60);
  return {
    zones: { z1: min(s1), z2: min(s2), z3: min(s3), z4: min(s4), z5: min(s5) },
    intensityMin: min(s2 + s3 + s4 + s5),
  };
}

/** Phút cả năm vùng bằng 0, cho tuần chưa có buổi tập nào có số vùng tim. */
export const EMPTY_HR_ZONES: HrZoneMinutes = { z1: 0, z2: 0, z3: 0, z4: 0, z5: 0 };
