import {
  TodayResponseSchema,
  recoveryZoneOf,
  DEFAULT_TIMEZONE,
  type ScoreDay,
  type TodayResponse,
  type TodayScores,
} from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";
import { readDayFacts } from "@kinetiq/worker";
import { getDayAdvice } from "../advice/advice.service.js";
import { resolveWindow, type ResolvedWindow } from "../advice/advice-window.js";
import { buildEnergy } from "./energy.js";
import { buildMetricTiles } from "./metric-tiles.js";
import { buildSleepScore } from "./sleep-score.js";
import { stressEnergyFrom } from "./today-derived.js";
import { readBodyBattery, readGarminSleepScore, readLatestFitnessAge, readLatestVo2Max, readUpdatedAt } from "./today-reads.js";

const round1 = (value: number): number => Math.round(value * 10) / 10;

/** Điểm làm tròn rồi mới xếp dải (Hồi phục, Giấc ngủ số nguyên; Strain một chữ số), kèm cờ lý do. */
export function roundScores(day: ScoreDay): TodayScores {
  const recovery = day.recovery.value === null ? null : Math.round(day.recovery.value);
  return {
    recovery: {
      value: recovery,
      zone: recovery === null ? null : recoveryZoneOf(recovery),
      flags: day.recovery.flags,
    },
    sleep: { value: day.sleep.value === null ? null : Math.round(day.sleep.value), flags: day.sleep.flags },
    strain: { value: day.strain.value === null ? null : round1(day.strain.value), flags: day.strain.flags },
  };
}

/**
 * Tóm tắt một ngày của `userId`: ba điểm Kinetiq, Năng lượng (Body Battery Garmin), Sleep Score Garmin, khuyến nghị, lời
 * khuyên theo khung giờ (`advice`), chín ô chỉ số, hoạt động, trạng thái hiệu chỉnh, Năng lượng Kinetiq
 * (`kinetiqEnergy`: hôm nay là số hiện tại, ngày cũ là số cuối ngày), Căng thẳng hôm qua và `updatedAt`. Chạy trong
 * transaction `tx` của `withUserContext` nên mọi truy vấn cùng một ảnh chụp dữ liệu. Dữ kiện khuyến nghị đọc qua
 * `readDayFacts` của `@kinetiq/worker`, cùng chỗ với lời khuyên buổi sáng của worker. `date` đã kiểm dạng và không ở
 * tương lai; `resolved` bỏ trống thì lấy khung hiện tại của `now`. Kết quả được kiểm lại bằng `TodayResponseSchema`;
 * lệch hợp đồng ném lỗi (500) thay vì trả dữ liệu sai.
 */
export async function buildTodaySummary(
  tx: UserTransaction,
  userId: string,
  date: string,
  now: Date = new Date(),
  resolved: ResolvedWindow = resolveWindow(now, date),
): Promise<TodayResponse> {
  const facts = await readDayFacts(tx, userId, date);
  const updated = await readUpdatedAt(tx, userId);
  const bodyBattery = await readBodyBattery(tx, userId, date);
  const garminSleepScore = await readGarminSleepScore(tx, userId, date);
  const fitness = {
    vo2Max: await readLatestVo2Max(tx, userId, date),
    fitnessAge: await readLatestFitnessAge(tx, userId, date),
  };
  const stressEnergy = await stressEnergyFrom(tx, userId, date, facts.stressEnergy, now);
  const advice = await getDayAdvice(tx, userId, resolved, now, facts);
  const { scoreDay } = facts;

  return TodayResponseSchema.parse({
    date,
    timezone: DEFAULT_TIMEZONE,
    algoVersion: scoreDay.algoVersion,
    scores: roundScores(scoreDay),
    energy: buildEnergy(date, bodyBattery),
    sleepScore: buildSleepScore(garminSleepScore),
    metrics: buildMetricTiles(date, facts.metrics, facts.sleeps, fitness, stressEnergy.stressToday),
    calibration: scoreDay.calibration,
    recommendation: facts.recommendation,
    activities: facts.activities,
    updatedAt: (updated ?? now).toISOString(),
    kinetiqEnergy: stressEnergy.energy,
    stressYesterday: stressEnergy.stressYesterday,
    advice,
  });
}
