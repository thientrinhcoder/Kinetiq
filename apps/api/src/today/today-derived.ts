import {
  energyBandOf,
  type EnergyDay,
  type StressDay,
  type TodayEnergy,
  type TodayStressYesterday,
} from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";
import type { RecommendEnergyDay, RecommendStressDay } from "@kinetiq/scoring";
import { readDerivedDays } from "../metrics/derived-days.js";
import { shiftDate, todayInVietnam } from "./today-date.js";
import { readBodyBatteryLatest } from "./today-reads.js";

/**
 * Số ngày Căng thẳng trước `date` đưa vào luật thở chậm (Spec §10.6): nền 28 ngày của hôm qua cộng
 * hôm qua, và 7 ngày gần nhất cho khung giờ; 35 ngày phủ cả hai.
 */
export const STRESS_HISTORY_DAYS = 35;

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
 * Đọc `derived_days` (đã kiểm schema, RLS của `tx`) và `daily_metrics` của `date`, dựng phần Căng thẳng,
 * Năng lượng cho tóm tắt ngày. Dòng chưa tính hoặc hỏng cho `null`/vắng, không bao giờ 0.
 */
export async function readStressEnergy(
  tx: UserTransaction,
  userId: string,
  date: string,
  now: Date = new Date(),
): Promise<StressEnergySummary> {
  const derived = await readDerivedDays(tx, userId, shiftDate(date, -STRESS_HISTORY_DAYS), date);
  const stressDays: RecommendStressDay[] = [];
  for (const [day, entry] of derived) {
    if (day >= date || entry.stress === null || entry.stress.avg === null) continue;
    stressDays.push({ date: day, avg: entry.stress.avg, durations: entry.stress.durations, series: entry.stress.series });
  }
  const energyDay = derived.get(date)?.energy ?? null;
  const vendorBodyBattery = energyDay === null ? null : await readBodyBatteryLatest(tx, userId, date);
  return {
    stressDays,
    energyDay: energyDay === null ? null : { date: energyDay.date, series: energyDay.series },
    energy: buildTodayEnergy(date, todayInVietnam(now), energyDay, vendorBodyBattery),
    stressYesterday: buildStressYesterday(derived.get(shiftDate(date, -1))?.stress ?? null),
    stressToday: derived.get(date)?.stress ?? null,
  };
}
