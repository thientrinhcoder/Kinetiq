import {
  energyBandOf,
  type EnergyDay,
  type StressDay,
  type TodayEnergy,
  type TodayStressYesterday,
} from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";
import type { RecommendEnergyDay, RecommendStressDay } from "@kinetiq/scoring";
import { readStressEnergyDays, type StressEnergyDays } from "@kinetiq/worker";
import { shiftDate, todayInVietnam } from "./today-date.js";
import { readBodyBatteryLatest } from "./today-reads.js";

/** Số ngày Căng thẳng trước `date` đưa vào luật thở chậm (Spec §10.6); xem `@kinetiq/worker`. */
export { STRESS_HISTORY_DAYS } from "@kinetiq/worker";

/** Căng thẳng và Năng lượng tự tính của một ngày xem, dạng dùng chung cho `GET /api/today`, khuyến nghị và công cụ trợ lý. */
export interface StressEnergySummary {
  /** Căng thẳng các ngày `[date − 35, date − 1]` có số (`avg` khác null), cho `recommend()`. */
  stressDays: RecommendStressDay[];
  /** Năng lượng của `date` cho luật 14:00 của `recommend()`; `null` khi chưa tính. */
  energyDay: RecommendEnergyDay | null;
  energy: TodayEnergy | null;
  stressYesterday: TodayStressYesterday | null;
  /** Căng thẳng của chính ngày xem (ô chỉ số Căng thẳng); `null` khi chưa tính. */
  stressToday: StressDay | null;
}

/** Căng thẳng trung bình của ngày hôm trước; `null` khi hôm trước không có mẫu nào được tính. */
export function buildStressYesterday(stress: StressDay | null): TodayStressYesterday | null {
  if (stress === null || stress.avg === null || stress.band === null) return null;
  return { avg: stress.avg, band: stress.band, lowWear: stress.lowWear };
}

/**
 * Thẻ Năng lượng. Ngày hôm nay lấy số hiện tại (`current`, mẫu gần nhất tới lần đồng bộ cuối); ngày đã
 * qua lấy số cuối ngày (`atBed`; thiếu thì số mẫu cuối cùng), để màn xem lại không hiện số "hiện tại" của
 * một ngày đã đóng. `null` khi ngày không có số nào hoặc thiếu tổng nạp, rút.
 */
export function buildTodayEnergy(
  date: string,
  today: string,
  energy: EnergyDay | null,
  vendorBodyBattery: number | null,
): TodayEnergy | null {
  if (energy === null || energy.charged === null || energy.drained === null) return null;
  const current = date === today ? energy.current : (energy.atBed ?? energy.current);
  if (current === null) return null;
  return {
    atWake: energy.atWake,
    current,
    band: energyBandOf(current),
    charged: energy.charged,
    drained: energy.drained,
    calibration: energy.calibration,
    vendorBodyBattery,
    updatedAt: energy.updatedAt,
  };
}

/**
 * Dựng phần Căng thẳng, Năng lượng cho tóm tắt ngày từ `derived_days` đã đọc (`readStressEnergyDays` của
 * `@kinetiq/worker`, đã kiểm schema, RLS của `tx`) cộng Body Battery Garmin của `date`. Dòng chưa tính hoặc hỏng cho
 * `null`/vắng, không bao giờ 0.
 */
export async function stressEnergyFrom(
  tx: UserTransaction,
  userId: string,
  date: string,
  days: StressEnergyDays,
  now: Date = new Date(),
): Promise<StressEnergySummary> {
  const energyDay = days.derived.get(date)?.energy ?? null;
  const vendorBodyBattery = energyDay === null ? null : await readBodyBatteryLatest(tx, userId, date);
  return {
    stressDays: days.stressDays,
    energyDay: days.energyDay,
    energy: buildTodayEnergy(date, todayInVietnam(now), energyDay, vendorBodyBattery),
    stressYesterday: buildStressYesterday(days.derived.get(shiftDate(date, -1))?.stress ?? null),
    stressToday: days.derived.get(date)?.stress ?? null,
  };
}

/** Đọc `derived_days` quanh `date` rồi dựng phần Căng thẳng, Năng lượng (công cụ trợ lý, tóm tắt ngày). */
export async function readStressEnergy(
  tx: UserTransaction,
  userId: string,
  date: string,
  now: Date = new Date(),
): Promise<StressEnergySummary> {
  return stressEnergyFrom(tx, userId, date, await readStressEnergyDays(tx, userId, date), now);
}
