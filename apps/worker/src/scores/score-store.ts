// Đọc dữ liệu chuẩn hoá cho `recomputeScores` và ghi bảng `scores`. Mọi truy cập chạy trong
// `withUserContext` của chính người được tính (role `member`); RLS chặn dòng của người khác.
//
// - Mẫu nhịp tim và buổi tập theo cửa sổ Strain: `readStrainInput` (gộp thiết bị, cắt ở giờ đi ngủ).
// - HRmax, vùng nhịp tim: `readHrProfile` (`source_hr_profiles`); năm sinh, giới tính, nền ngủ: `profiles`.
// - Nhịp cao nhất theo ngày lịch từ `hr_samples` (dự phòng HRmax 28 ngày).
// - Cân nặng chưa có nguồn: `null`.
// - Sẵn sàng tập (Spec §20) đọc Căng thẳng (`stress.avg`, độ phủ) của 29 ngày trước ngày nhỏ nhất từ `derived_days`, cho
//   Căng thẳng hôm qua và nền 28 ngày của nó (ưu tiên đúng `algo_version` đang ghi, thiếu thì phiên bản mới nhất có
//   dòng); chuỗi tải và buổi tập lấy từ cửa sổ của Trạng thái tập luyện.
// - Trạng thái tập luyện (Spec §19) đọc xa hơn: cửa sổ Strain từng ngày tới 112 ngày trước, nền nhịp nghỉ và nhịp cao nhất
//   tới 28 ngày trước đó (cho TRIMP dự phòng), HRV Status ở `daily_metrics`, VO2 max ở `fitness_metrics`, Training Load của buổi ở `activity_details.vendor_load`.
// - Ngày ốm: các ngày có mục nhật ký `sick` (`readSickDates`) trên cùng khoảng nền.
import {
  activityDetails,
  dailyMetrics,
  fitnessMetrics,
  hrSamples,
  profiles,
  readSickDates,
  readWeightSeries,
  scores,
  sleeps,
  withUserContext,
  type Database,
  type DataSource,
} from "@kinetiq/db";
import {
  ALGO_VERSION,
  SCORE_DAY_LOOKBACK_DAYS,
  TRAINING_STATUS,
  BASELINE,
  type ProfileInput,
  type SaveScoresScope,
  type ScoreDataset,
  type ScoreDayActivity,
  type ScoreDayHrRow,
  type ScoreRow,
  type Sex,
} from "@kinetiq/scoring";
import { vietnamDayBounds } from "@kinetiq/sources";
import { and, between, eq, gte, inArray, isNotNull, lt, notInArray, or, sql, type SQL } from "drizzle-orm";
import { readHrProfile } from "../sync/normalized-store.js";
import { readStrainInput, type StrainInputReport } from "../sync/strain-input.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const MEMBER = "member" as const;

const shiftDate = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

const minutes = (seconds: number | null): number | null => (seconds === null ? null : seconds / 60);

/** Mẫu nhịp tim hợp lệ cho nhịp cao nhất theo ngày (Spec §3.1). */
const VALID_BPM = { min: 30, max: 230 } as const;

/** Khoảng ngày cần đọc để tính `dates`: `[nhỏ nhất − 31, lớn nhất + 1]`. */
export function scoreDataRange(dates: readonly string[]): { from: string; to: string } {
  if (dates.length === 0) throw new RangeError("Cần ít nhất một ngày để đọc dữ liệu tính điểm.");
  const sorted = [...dates].sort();
  return { from: shiftDate(sorted[0]!, -SCORE_DAY_LOOKBACK_DAYS), to: shiftDate(sorted.at(-1)!, 1) };
}

/**
 * Khoảng ngày đọc điểm `stress` đã lưu cho Sẵn sàng tập của `dates`: nền 28 ngày của hôm qua (ngày nhỏ nhất − 1) đi
 * ngược 28 ngày, tới ngày lớn nhất (các ngày trong `dates` được tính lại nên điểm mới đè điểm cũ khi chạy).
 */
export function stressHistoryRange(dates: readonly string[]): { from: string; to: string } {
  if (dates.length === 0) throw new RangeError("Cần ít nhất một ngày để đọc dữ liệu tính điểm.");
  const sorted = [...dates].sort();
  return { from: shiftDate(sorted[0]!, -(BASELINE.windowDays + 1)), to: sorted.at(-1)! };
}

/**
 * Khoảng đọc thêm cho Trạng thái tập luyện của `dates`: cửa sổ Strain từ `hrFrom`, số đo ngày và nhịp cao nhất từ
 * `baselineFrom` (28 ngày trước `hrFrom`, đủ nền nhịp nghỉ), VO2 max từ `vo2From` (cửa sổ 28 ngày của ngày xa nhất
 * trong 14 ngày phát lại nhãn).
 */
export function trainingDataRange(dates: readonly string[]): { hrFrom: string; baselineFrom: string; vo2From: string } {
  if (dates.length === 0) throw new RangeError("Cần ít nhất một ngày để đọc dữ liệu tính điểm.");
  const first = [...dates].sort()[0]!;
  return {
    hrFrom: shiftDate(first, -TRAINING_STATUS.lookbackDays),
    baselineFrom: shiftDate(first, -TRAINING_STATUS.lookbackDays - BASELINE.windowDays),
    vo2From: shiftDate(first, -(TRAINING_STATUS.replayDays - 1 + TRAINING_STATUS.vo2.windowDays - 1)),
  };
}

type ActivityRow = StrainInputReport["input"]["activities"][number]["activity"];

/** Training Load của Garmin theo mã buổi tập (`activity_details.vendor_load`); buổi không có thì vắng. */
export type ActivityLoads = ReadonlyMap<string, number>;

function toActivity(row: ActivityRow, loads: ActivityLoads): ScoreDayActivity {
  const zones = [row.hrZone1Seconds, row.hrZone2Seconds, row.hrZone3Seconds, row.hrZone4Seconds, row.hrZone5Seconds];
  return {
    // Mã phía nguồn ổn định qua các lần đồng bộ (id dòng có thể đổi khi chuẩn hoá lại).
    id: row.sourceActivityId,
    type: row.activityType,
    name: row.name,
    start: row.startAt,
    durationSec: row.durationSeconds,
    avgHrBpm: row.avgHrBpm,
    hrZoneSec: zones.every((z) => z === null) ? null : [zones[0] ?? 0, zones[1] ?? 0, zones[2] ?? 0, zones[3] ?? 0, zones[4] ?? 0],
    // Chưa chuẩn hoá hiệp tập sức mạnh: tải cơ bắp 0.
    strengthSets: [],
    trainingLoad: loads.get(row.sourceActivityId) ?? null,
  };
}

/** Cửa sổ Strain, mẫu đã gộp và buổi tập chính của một ngày từ `readStrainInput`. */
export function toHrDay(report: StrainInputReport, loads: ActivityLoads = new Map()): ScoreDayHrRow {
  const { input } = report;
  return {
    date: report.date,
    window: report.window,
    samples: input.source === "hr_samples" ? input.samples.map((s) => ({ ts: s.ts, bpm: s.bpm })) : [],
    activities: input.activities.filter((a) => a.isPrimary).map((a) => toActivity(a.activity, loads)),
    otherActivities: input.activities.filter((a) => !a.isPrimary).map((a) => toActivity(a.activity, loads)),
  };
}

/** Training Load Garmin tính cho từng buổi (`activity_details.vendor_load`) trong khoảng `bounds`, theo mã buổi tập. */
async function readActivityLoads(
  db: Database,
  userId: string,
  source: DataSource,
  bounds: { start: Date; end: Date },
): Promise<ActivityLoads> {
  const rows = await withUserContext(db, { userId, role: MEMBER }, (tx) =>
    tx
      .select({ id: activityDetails.sourceActivityId, load: activityDetails.vendorLoad })
      .from(activityDetails)
      .where(
        and(
          eq(activityDetails.userId, userId),
          eq(activityDetails.source, source),
          gte(activityDetails.startAt, bounds.start),
          lt(activityDetails.startAt, bounds.end),
          isNotNull(activityDetails.vendorLoad),
        ),
      ),
  );
  return new Map(rows.flatMap((r) => (r.load !== null && r.load >= 0 ? [[r.id, r.load] as const] : [])));
}

/**
 * Đọc dữ liệu một người cho `recomputeScores`: phủ `[ngày nhỏ nhất − 31, ngày lớn nhất + 1]` của `dates` cho bốn điểm đầu,
 * và rộng hơn (xem `trainingDataRange`) cho Trạng thái tập luyện.
 * Cửa sổ Strain đọc cho từng ngày tới ngày lớn nhất.
 */
export async function loadScoreDataset(
  db: Database,
  userId: string,
  dates: readonly string[],
  source: DataSource = "garmin",
  algoVersion: string = ALGO_VERSION,
): Promise<ScoreDataset> {
  const { to } = scoreDataRange(dates);
  const stressRange = stressHistoryRange(dates);
  const { hrFrom, baselineFrom, vo2From } = trainingDataRange(dates);
  const from = baselineFrom;
  const bounds = vietnamDayBounds({ from, to });
  const base = await withUserContext(db, { userId, role: MEMBER }, async (tx) => {
    const owner = (t: typeof sleeps | typeof dailyMetrics | typeof hrSamples | typeof fitnessMetrics) =>
      and(eq(t.userId, userId), eq(t.source, source));
    const [profile] = await tx
      .select({ birthYear: profiles.birthYear, sex: profiles.sex, sleepNeedBaseMin: profiles.sleepNeedBaseMin })
      .from(profiles)
      .where(eq(profiles.userId, userId));
    const sleepRows = await tx
      .select()
      .from(sleeps)
      .where(and(owner(sleeps), between(sleeps.sleepDate, from, to)))
      .orderBy(sleeps.sleepDate);
    const metricRows = await tx
      .select({
        date: dailyMetrics.metricDate,
        hrvNightMs: dailyMetrics.hrvNightAvgMs,
        restingHrBpm: dailyMetrics.restingHrBpm,
        napSeconds: dailyMetrics.napSeconds,
        hrvStatus: dailyMetrics.hrvStatus,
      })
      .from(dailyMetrics)
      .where(and(owner(dailyMetrics), between(dailyMetrics.metricDate, from, to)))
      .orderBy(dailyMetrics.metricDate);
    const localDate = sql<string>`to_char((${hrSamples.ts} at time zone 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD')`;
    const maxRows = await tx
      .select({ date: localDate, bpm: sql<number>`max(${hrSamples.bpm})`.mapWith(Number) })
      .from(hrSamples)
      .where(
        and(
          owner(hrSamples),
          gte(hrSamples.ts, bounds.start),
          lt(hrSamples.ts, bounds.end),
          between(hrSamples.bpm, VALID_BPM.min, VALID_BPM.max),
        ),
      )
      .groupBy(localDate)
      .orderBy(localDate);
    const vo2Rows = await tx
      .select({ date: fitnessMetrics.metricDate, value: fitnessMetrics.vo2max })
      .from(fitnessMetrics)
      .where(and(owner(fitnessMetrics), between(fitnessMetrics.metricDate, vo2From, to), isNotNull(fitnessMetrics.vo2max)))
      .orderBy(fitnessMetrics.metricDate);
    // Căng thẳng do luồng `derived` tính: mỗi ngày lấy dòng đúng `algoVersion`, thiếu thì phiên bản mới nhất có dòng.
    const stressResult = await tx.execute<{ date: string; avg: number | null; coveragePct: number | null }>(sql`
      select distinct on (metric_date)
        to_char(metric_date, 'YYYY-MM-DD') as date,
        (summary ->> 'avg')::float8 as avg,
        (summary ->> 'coveragePct')::float8 as "coveragePct"
      from derived_days
      where user_id = ${userId} and kind = 'stress'
        and metric_date between ${stressRange.from}::date and ${stressRange.to}::date
      order by metric_date, (algo_version = ${algoVersion}) desc, string_to_array(algo_version, '.')::int[] desc`);
    const stressRows = stressResult.rows.map((r) => ({
      date: r.date,
      avg: r.avg === null ? null : Number(r.avg),
      coverage: r.coveragePct === null ? 0 : Number(r.coveragePct) / 100,
    }));
    // Cân nặng (Garmin hoặc lần khám tự nhập) cho bài không tạ từ ngày sớm nhất cần Strain.
    const bodyWeights = await readWeightSeries(tx, userId, hrFrom < from ? hrFrom : from, to);
    // Ngày ốm theo nhật ký (mục "Ốm / mệt") trên cả khoảng nền rộng: không vào nền, trần Hồi phục và Strain mục tiêu.
    const sickDates = await readSickDates(tx, userId, from, to);
    return { profile, sleepRows, metricRows, maxRows, vo2Rows, stressRows, bodyWeights, sickDates };
  });
  const hrProfile = await readHrProfile(db, userId, source);

  const loads = await readActivityLoads(db, userId, source, vietnamDayBounds({ from: hrFrom, to }));
  const hrDays: ScoreDayHrRow[] = [];
  const last = [...dates].sort().at(-1)!;
  for (let date = hrFrom; date <= last; date = shiftDate(date, 1)) {
    hrDays.push(toHrDay(await readStrainInput(db, { userId, source, date }), loads));
  }
  const profile: ProfileInput = {
    birthYear: base.profile?.birthYear ?? null,
    sex: (base.profile?.sex as Sex | undefined) ?? "unspecified",
    sleepNeedBaseMin: base.profile?.sleepNeedBaseMin ?? null,
    ...hrProfile,
  };
  return {
    profile,
    bodyWeights: base.bodyWeights,
    sleeps: base.sleepRows.map((s) => ({
      date: s.sleepDate,
      sleepStart: s.sleepStart,
      sleepEnd: s.sleepEnd,
      asleepMin: s.asleepSeconds / 60,
      stageMin: {
        deep: minutes(s.deepSeconds),
        light: minutes(s.lightSeconds),
        rem: minutes(s.remSeconds),
        awake: minutes(s.awakeSeconds),
      },
      awakeCount: s.awakeCount,
      respirationBrpm: s.avgRespirationBrpm,
      spo2SleepAvgPct: s.avgSpo2Pct,
      vendorSleepScore: s.vendorScore,
      napMin: minutes(s.napSeconds),
    })),
    metrics: base.metricRows.map((m) => ({
      date: m.date,
      hrvNightMs: m.hrvNightMs,
      restingHrBpm: m.restingHrBpm,
      napMin: minutes(m.napSeconds),
      hrvStatus: m.hrvStatus,
    })),
    hrDays,
    dailyMaxHr: base.maxRows,
    stressHistory: base.stressRows,
    vo2Max: base.vo2Rows.flatMap((r) => (r.value === null ? [] : [{ date: r.date, value: r.value }])),
    sickDates: base.sickDates,
  };
}

export interface SaveScoresResult {
  upserted: number;
  deleted: number;
}

/**
 * Ghi điểm của các ngày `scope.dates` trong một transaction: upsert `rows` theo khoá
 * `(user_id, score_date, kind, algo_version)`, rồi xoá dòng cùng `algo_version` của các ngày đó có kind
 * không còn trong `rows` (ví dụ ngày mất HRV thì dòng `recovery` cũ bị xoá). Dòng phiên bản khác giữ nguyên.
 */
export async function saveScores(
  db: Database,
  rows: readonly ScoreRow[],
  scope: SaveScoresScope,
): Promise<SaveScoresResult> {
  const stray = rows.find((r) => r.userId !== scope.userId || r.algoVersion !== scope.algoVersion || !scope.dates.includes(r.scoreDate));
  if (stray) {
    throw new RangeError(`Dòng điểm ngày ${stray.scoreDate} (${stray.kind}) nằm ngoài phạm vi ghi của lần tính lại.`);
  }
  return withUserContext(db, { userId: scope.userId, role: MEMBER }, async (tx) => {
    for (const r of rows) {
      await tx
        .insert(scores)
        .values({
          userId: r.userId,
          scoreDate: r.scoreDate,
          kind: r.kind,
          algoVersion: r.algoVersion,
          value: r.value,
          confidence: r.confidence,
          components: r.components as unknown as Record<string, unknown>,
        })
        .onConflictDoUpdate({
          target: [scores.userId, scores.scoreDate, scores.kind, scores.algoVersion],
          set: {
            value: sql`excluded.value`,
            confidence: sql`excluded.confidence`,
            components: sql`excluded.components`,
            updatedAt: sql`now()`,
          },
        });
    }
    if (scope.dates.length === 0) return { upserted: rows.length, deleted: 0 };
    const keptKinds = (date: string) => rows.filter((r) => r.scoreDate === date).map((r) => r.kind);
    const stale: SQL[] = scope.dates.map((date) => {
      const kept = keptKinds(date);
      return kept.length === 0
        ? eq(scores.scoreDate, date)
        : and(eq(scores.scoreDate, date), notInArray(scores.kind, kept))!;
    });
    const deleted = await tx
      .delete(scores)
      .where(
        and(
          eq(scores.userId, scope.userId),
          eq(scores.algoVersion, scope.algoVersion),
          inArray(scores.scoreDate, [...scope.dates]),
          or(...stale),
        ),
      )
      .returning({ id: scores.id });
    return { upserted: rows.length, deleted: deleted.length };
  });
}

/** Mọi dòng `scores` của người đó cho một ngày (mọi kind, mọi `algo_version`), cho lệnh dev `scores:show`. */
export async function readScoresForDate(db: Database, userId: string, date: string) {
  return withUserContext(db, { userId, role: MEMBER }, (tx) =>
    tx
      .select()
      .from(scores)
      .where(and(eq(scores.userId, userId), eq(scores.scoreDate, date)))
      .orderBy(scores.kind, scores.algoVersion),
  );
}
