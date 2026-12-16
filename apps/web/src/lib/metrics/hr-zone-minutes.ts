import type { HrZoneMinutes, ZoneTime } from "@kinetiq/contracts";

/*
 * Phút theo vùng tim của tổng kết tối và tổng kết tuần (`HrZoneMinutes` z1–z5) đổi sang năm hàng `ZoneTime` cho
 * thanh vùng, và tổng phút vùng 2 trở lên (cách Kinetiq tính phút vận động tuần). Trường vắng ở dữ liệu cũ hoặc
 * không có phút nào thì trả `null` để giao diện ẩn phần vùng tim.
 */

const ZONE_KEYS = ["z1", "z2", "z3", "z4", "z5"] as const satisfies readonly (keyof HrZoneMinutes)[];

/** Năm hàng theo thứ tự vùng 1–5; `null` khi không có số vùng hoặc tổng bằng 0. */
export function hrZoneTimes(zones: HrZoneMinutes | null | undefined): ZoneTime[] | null {
  if (zones == null) return null;
  const rows = ZONE_KEYS.map((key, index) => ({ zone: index + 1, minutes: zones[key] }));
  return rows.some((row) => row.minutes > 0) ? rows : null;
}

/** Phút ở vùng 2 trở lên; `null` khi không có số vùng. */
export function zone2PlusMinutes(zones: HrZoneMinutes | null | undefined): number | null {
  if (zones == null) return null;
  return zones.z2 + zones.z3 + zones.z4 + zones.z5;
}
