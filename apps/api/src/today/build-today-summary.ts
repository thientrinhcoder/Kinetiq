import {
  TodayResponseSchema,
  recoveryZoneOf,
  DEFAULT_TIMEZONE,
  type ScoreDay,
  type TodayResponse,
  type TodayScores,
} from "@kinetiq/contracts";
import { readSickDates, type UserTransaction } from "@kinetiq/db";
import { ALGO_VERSION, recommend } from "@kinetiq/scoring";
import { DATA_WINDOW_DAYS, inScoreDay, pickAlgoVersion, scoreDayFromStoredRows } from "../scores/score-day.js";
import { buildEnergy } from "./energy.js";
import { buildMetricTiles } from "./metric-tiles.js";
import { buildRecommendInput } from "./recommend-input.js";
import { buildSleepScore } from "./sleep-score.js";
import { pickTodayActivities } from "./today-activities.js";
import { readStressEnergy } from "./today-derived.js";
import { shiftDate } from "./today-date.js";
import {
  readBodyBattery,
  readDailyMetrics,
  readLatestFitnessAge,
  readLatestVo2Max,
  readDayActivities,
  readGarminSleepScore,
  readScoreRows,
  readSleeps,
  readStrainByDate,
  readTopSport,
  readUpdatedAt,
  readWeightKg,
} from "./today-reads.js";

/** Số ngày Strain đưa vào luật khuyến nghị (ngày xem và 6 ngày trước). */
const STRAIN_DAYS = 7;
/** Cửa sổ môn tập nhiều nhất: 28 ngày kết thúc ở ngày xem. */
const SPORT_DAYS = 28;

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
 * Tóm tắt một ngày của `userId`: ba điểm Kinetiq, Năng lượng (Body Battery Garmin), Sleep Score Garmin, khuyến nghị, chín
 * ô chỉ số, hoạt động, trạng thái hiệu chỉnh, Năng lượng Kinetiq (`kinetiqEnergy`: hôm nay là số hiện tại, ngày cũ là số cuối
 * ngày), Căng thẳng hôm qua và `updatedAt`. Chạy trong transaction `tx` của `withUserContext` nên mọi truy vấn cùng một ảnh chụp dữ
 * liệu; dùng chung cho `GET /api/today` và tin nhắn Telegram. `date` đã kiểm dạng và không ở tương lai.
 * Kết quả được kiểm lại bằng `TodayResponseSchema`; lệch hợp đồng ném lỗi (500) thay vì trả dữ liệu sai.
 */
export async function buildTodaySummary(
  tx: UserTransaction,
  userId: string,
  date: string,
  now: Date = new Date(),
): Promise<TodayResponse> {
  const rangeFrom = shiftDate(date, -DATA_WINDOW_DAYS);
  const scoreRows = await readScoreRows(tx, userId, date);
  const metrics = await readDailyMetrics(tx, userId, rangeFrom, date);
  const sleeps = await readSleeps(tx, userId, rangeFrom, date);
  const weightKg = await readWeightKg(tx, userId, date);
  const updated = await readUpdatedAt(tx, userId);
  const bodyBattery = await readBodyBattery(tx, userId, date);
  const garminSleepScore = await readGarminSleepScore(tx, userId, date);
  const fitness = {
    vo2Max: await readLatestVo2Max(tx, userId, date),
    fitnessAge: await readLatestFitnessAge(tx, userId, date),
  };

  // Số ngày có dữ liệu trong 28 ngày trước `date`, không tính chính ngày đó.
  const days = new Set<string>();
  for (const row of [...metrics, ...sleeps]) if (row.date >= rangeFrom && row.date < date) days.add(row.date);
  const scoreDay = scoreDayFromStoredRows(date, scoreRows, days.size);

  const version = pickAlgoVersion(
    new Set(scoreRows.filter(inScoreDay).map((row) => row.algoVersion)),
    ALGO_VERSION,
  ) ?? ALGO_VERSION;
  const previousStrain = await readStrainByDate(tx, userId, shiftDate(date, 1 - STRAIN_DAYS), shiftDate(date, -1), version);
  const dayActivities = scoreDay.strain.value === null ? await readDayActivities(tx, userId, date) : [];
  const activities = pickTodayActivities(scoreDay.strain, dayActivities);
  const topSport28d = await readTopSport(tx, userId, shiftDate(date, 1 - SPORT_DAYS), date);
  const stressEnergy = await readStressEnergy(tx, userId, date, now);
  const sickDates = await readSickDates(tx, userId, rangeFrom, date);

  const recommendation = recommend(
    buildRecommendInput({
      date,
      scoreDay,
      metrics,
      sleeps,
      previousStrain,
      weightKg,
      exerciseMinutesToday: activities.reduce((sum, a) => sum + a.durationMin, 0),
      topSport28d,
      stressDays: stressEnergy.stressDays,
      energyToday: stressEnergy.energyDay,
      sickDates,
    }),
  );

  return TodayResponseSchema.parse({
    date,
    timezone: DEFAULT_TIMEZONE,
    algoVersion: scoreDay.algoVersion,
    scores: roundScores(scoreDay),
    energy: buildEnergy(date, bodyBattery),
    sleepScore: buildSleepScore(garminSleepScore),
    metrics: buildMetricTiles(date, metrics, sleeps, fitness, stressEnergy.stressToday),
    calibration: scoreDay.calibration,
    recommendation,
    activities,
    updatedAt: (updated ?? now).toISOString(),
    kinetiqEnergy: stressEnergy.energy,
    stressYesterday: stressEnergy.stressYesterday,
  });
}
