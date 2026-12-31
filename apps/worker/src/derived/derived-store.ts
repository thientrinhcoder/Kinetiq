// Đọc dữ liệu cho `computeDerived` và ghi bảng `derived_days`. Mọi hàm nhận `tx` của `withUserContext`
// (role `member` của chính người được tính): RLS chặn dòng của người khác.
import {
  activities,
  dailyMetrics,
  daySeries,
  derivedDays,
  hrSamples,
  profiles,
  readSickDates,
  scores,
  sleeps,
  sourceHrProfiles,
  syncRuns,
  type DataSource,
  type DerivedEnergyCarry,
  type DerivedKind,
  type UserTransaction,
} from "@kinetiq/db";
import type { EnergyDay, StressDay } from "@kinetiq/contracts";
import { ALGO_VERSION, VALIDITY, type EnergyCarry, type TimeInterval } from "@kinetiq/scoring";
import { and, asc, between, desc, eq, gte, inArray, lt, max, min, ne, sql } from "drizzle-orm";
import { restingHrBaseline, shiftDate, vnMidnight, type DerivedDataset, type DerivedSleep, type EnergyResult } from "./derived-compute.js";

const MIN_MS = 60_000;
const DAY_MS = 24 * 60 * MIN_MS;
/** Số ngày nền trước ngày đầu tính (μ_rhr và HRmax dự phòng 28 ngày). */
const LOOKBACK_DAYS = 28;

const finiteOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Khoá giao dịch theo người dùng: hai lượt tính của cùng người chạy nối tiếp, không chồng nhau. */
export async function lockUserDerived(tx: UserTransaction, userId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`recompute-derived:${userId}`}, 0))`);
}

/**
 * Dòng Năng lượng đã đóng (`atBed` khác null) gần nhất trước `date` (phiên bản hiện hành), kèm số dư.
 * Dòng chưa đóng (cửa sổ bị cắt ở lần đồng bộ trước giờ đi ngủ) không dùng được: số dư của nó thiếu phần
 * còn lại của ngày, nên lượt tính phải bắt đầu lại từ ngày đó (ngày sau dòng đã đóng trả về ở đây).
 */
export async function readCarryBefore(
  tx: UserTransaction,
  userId: string,
  date: string,
): Promise<{ date: string; carry: EnergyCarry } | null> {
  const [row] = await tx
    .select({ date: derivedDays.metricDate, carry: derivedDays.carry })
    .from(derivedDays)
    .where(
      and(
        eq(derivedDays.userId, userId),
        eq(derivedDays.kind, "energy"),
        eq(derivedDays.algoVersion, ALGO_VERSION),
        lt(derivedDays.metricDate, date),
        sql`${derivedDays.summary} ->> 'atBed' is not null`,
      ),
    )
    .orderBy(desc(derivedDays.metricDate))
    .limit(1);
  const c = row?.carry;
  if (!row || !c) return null;
  const level = finiteOrNull(c.level);
  const gapMin = finiteOrNull(c.gapMin);
  const days = finiteOrNull(c.daysCollected);
  if (level === null || gapMin === null || days === null) return null;
  return { date: row.date, carry: { level, gapMin, daysCollected: days } };
}

/** Ngày lịch giờ Việt Nam của mẫu nhịp tim đầu tiên; `null` khi chưa có mẫu. */
export async function readFirstSampleDate(tx: UserTransaction, userId: string, source: DataSource): Promise<string | null> {
  const [row] = await tx
    .select({ first: min(hrSamples.ts) })
    .from(hrSamples)
    .where(and(eq(hrSamples.userId, userId), eq(hrSamples.source, source)));
  return row?.first ? new Date(row.first.getTime() + 7 * 60 * MIN_MS).toISOString().slice(0, 10) : null;
}

/** Giấc trưa từ `day_series` loại `nap`: điểm `[phút bắt đầu, phút kết thúc]` từ 00:00 giờ Việt Nam của ngày. */
export function napIntervals(rows: readonly { metricDate: string; points: unknown }[]): TimeInterval[] {
  const out: TimeInterval[] = [];
  for (const row of rows) {
    if (!Array.isArray(row.points)) continue;
    const midnight = vnMidnight(row.metricDate);
    for (const p of row.points as unknown[]) {
      if (!Array.isArray(p)) continue;
      const startMin = finiteOrNull(p[0]);
      const endMin = finiteOrNull(p[1]);
      if (startMin === null || endMin === null || endMin <= startMin) continue;
      out.push({ start: new Date(midnight + startMin * MIN_MS), end: new Date(midnight + endMin * MIN_MS) });
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** Đọc mọi dữ liệu để tính các ngày `[begin, today]`. */
export async function loadDerivedDataset(
  tx: UserTransaction,
  query: { userId: string; source: DataSource; begin: string; today: string; now: Date },
): Promise<DerivedDataset> {
  const { userId, source, begin, today, now } = query;
  const lookFrom = shiftDate(begin, -LOOKBACK_DAYS);
  const sleepFrom = shiftDate(begin, -1);
  const sleepTo = shiftDate(today, 1);
  // Cửa sổ ngày `begin` bắt đầu sớm nhất ở tối `begin − 1`; cửa sổ ngày `today` kết thúc muộn nhất ở D + 2.
  const tsFrom = new Date(vnMidnight(begin) - DAY_MS);
  const tsTo = new Date(vnMidnight(today) + 2 * DAY_MS);
  type Owned = typeof sleeps | typeof daySeries | typeof activities | typeof hrSamples | typeof dailyMetrics | typeof sourceHrProfiles;
  const own = (t: Owned) => and(eq(t.userId, userId), eq(t.source, source));

  const [profile] = await tx
    .select({ birthYear: profiles.birthYear, sleepNeedBaseMin: profiles.sleepNeedBaseMin })
    .from(profiles)
    .where(eq(profiles.userId, userId));
  const [hrProfile] = await tx
    .select({ hrMax: sourceHrProfiles.hrMaxUsedBpm, hrRest: sourceHrProfiles.hrRestUsedBpm })
    .from(sourceHrProfiles)
    .where(own(sourceHrProfiles));

  const sleepRows = await tx
    .select({ date: sleeps.sleepDate, start: sleeps.sleepStart, end: sleeps.sleepEnd })
    .from(sleeps)
    .where(and(own(sleeps), between(sleeps.sleepDate, sleepFrom, sleepTo)));
  const napRows = await tx
    .select({ metricDate: daySeries.metricDate, points: daySeries.points })
    .from(daySeries)
    .where(and(own(daySeries), eq(daySeries.kind, "nap"), between(daySeries.metricDate, sleepFrom, sleepTo)));
  const activityRows = await tx
    .select({ start: activities.startAt, durationSec: activities.durationSeconds })
    .from(activities)
    .where(and(own(activities), gte(activities.startAt, new Date(tsFrom.getTime() - DAY_MS)), lt(activities.startAt, tsTo)));
  const sampleRows = await tx
    .select({ ts: hrSamples.ts, bpm: hrSamples.bpm })
    .from(hrSamples)
    .where(and(own(hrSamples), gte(hrSamples.ts, tsFrom), lt(hrSamples.ts, tsTo)))
    .orderBy(asc(hrSamples.ts));
  const restingRows = await tx
    .select({ date: dailyMetrics.metricDate, bpm: dailyMetrics.restingHrBpm })
    .from(dailyMetrics)
    .where(and(own(dailyMetrics), between(dailyMetrics.metricDate, lookFrom, today)));
  // Ngày ốm theo nhật ký không vào nền nhịp nghỉ, cùng khoảng đọc với nhịp nghỉ.
  const sickDates = await readSickDates(tx, userId, lookFrom, today);
  const localDate = sql<string>`to_char((${hrSamples.ts} at time zone 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD')`;
  const maxRows = await tx
    .select({ date: localDate, bpm: sql<number>`max(${hrSamples.bpm})`.mapWith(Number) })
    .from(hrSamples)
    .where(
      and(
        own(hrSamples),
        gte(hrSamples.ts, new Date(vnMidnight(lookFrom))),
        lt(hrSamples.ts, new Date(vnMidnight(today) + DAY_MS)),
        between(hrSamples.bpm, VALIDITY.hrSampleBpm.min, VALIDITY.hrSampleBpm.max),
      ),
    )
    .groupBy(localDate);
  const scoreRows = await tx
    .select({ date: scores.scoreDate, kind: scores.kind, value: scores.value, components: scores.components })
    .from(scores)
    .where(
      and(
        eq(scores.userId, userId),
        eq(scores.algoVersion, ALGO_VERSION),
        inArray(scores.kind, ["recovery", "sleep"]),
        between(scores.scoreDate, begin, today),
      ),
    );
  const [lastSync] = await tx
    .select({ at: max(syncRuns.finishedAt) })
    .from(syncRuns)
    // Khúc nạp lịch sử cũ không kéo hôm nay nên không cho biết dữ liệu hôm nay có tới lúc nào.
    .where(
      and(
        eq(syncRuns.userId, userId),
        eq(syncRuns.source, source),
        eq(syncRuns.status, "succeeded"),
        ne(syncRuns.trigger, "history"),
      ),
    );

  const lastSample = sampleRows.at(-1)?.ts ?? null;
  const candidate = lastSync?.at ?? lastSample ?? now;
  const dataUntil = candidate.getTime() > now.getTime() ? now : candidate;

  const recovery = new Map<string, number | null>();
  const sleepNeedMin = new Map<string, number>();
  for (const r of scoreRows) {
    if (r.kind === "recovery") recovery.set(r.date, finiteOrNull(r.value));
    else {
      const need = (r.components as { need?: { totalMin?: unknown } }).need?.totalMin;
      const value = finiteOrNull(need);
      if (value !== null && value > 0) sleepNeedMin.set(r.date, value);
    }
  }
  return {
    dataUntil,
    profile: {
      birthYear: profile?.birthYear ?? null,
      sleepNeedBaseMin: profile?.sleepNeedBaseMin ?? null,
      hrMaxBpm: hrProfile?.hrMax ?? null,
      hrRestBpm: hrProfile?.hrRest ?? null,
    },
    sleeps: new Map<string, DerivedSleep>(sleepRows.map((s) => [s.date, { start: s.start, end: s.end }])),
    naps: napIntervals(napRows),
    activities: activityRows,
    samples: sampleRows,
    restingHr: restingHrBaseline(restingRows, sickDates),
    dailyMaxHr: new Map(maxRows.map((r) => [r.date, r.bpm])),
    recovery,
    sleepNeedMin,
  };
}

/** Tách đối tượng ngày thành ba cột lưu: `summary` (bỏ `series`, `calibration`), `series`, `calibration`. */
function columnsOf(day: StressDay | EnergyDay) {
  const { series, calibration, ...summary } = day;
  return { summary: summary as Record<string, unknown>, series, calibration: calibration as Record<string, unknown> };
}

export interface SaveDerivedResult {
  /** Số dòng chèn mới hoặc đổi nội dung (đổi `computed_at`). */
  written: number;
  deleted: number;
}

async function deleteDays(tx: UserTransaction, userId: string, kind: DerivedKind, dates: string[]): Promise<number> {
  if (dates.length === 0) return 0;
  const rows = await tx
    .delete(derivedDays)
    .where(
      and(
        eq(derivedDays.userId, userId),
        eq(derivedDays.kind, kind),
        eq(derivedDays.algoVersion, ALGO_VERSION),
        inArray(derivedDays.metricDate, dates),
      ),
    )
    .returning({ id: derivedDays.id });
  return rows.length;
}

/**
 * Ghi Căng thẳng: upsert theo `(user_id, metric_date, kind, algo_version)`, chỉ cập nhật (và đổi
 * `computed_at`) khi nội dung khác bản đã lưu, bỏ qua `updatedAt`. Ngày `null` bị xoá dòng cũ.
 */
export async function saveStressDays(
  tx: UserTransaction,
  userId: string,
  days: ReadonlyMap<string, StressDay | null>,
): Promise<SaveDerivedResult> {
  const rows = [...days.values()].filter((d): d is StressDay => d !== null);
  const deleted = await deleteDays(tx, userId, "stress", [...days].filter(([, d]) => d === null).map(([date]) => date));
  if (rows.length === 0) return { written: 0, deleted };
  const written = await tx
    .insert(derivedDays)
    .values(rows.map((d) => ({ userId, metricDate: d.date, kind: "stress", algoVersion: d.algoVersion, ...columnsOf(d), carry: null })))
    .onConflictDoUpdate({
      target: [derivedDays.userId, derivedDays.metricDate, derivedDays.kind, derivedDays.algoVersion],
      set: {
        summary: sql`excluded.summary`,
        series: sql`excluded.series`,
        calibration: sql`excluded.calibration`,
        computedAt: sql`now()`,
      },
      setWhere: sql`(${derivedDays.summary} - 'updatedAt') is distinct from (excluded.summary - 'updatedAt')
        or ${derivedDays.series} is distinct from excluded.series
        or ${derivedDays.calibration} is distinct from excluded.calibration`,
    })
    .returning({ id: derivedDays.id });
  return { written: written.length, deleted };
}

/** Ghi Năng lượng: upsert mọi ngày đã tính (số dư tuần tự nên luôn đổi `computed_at`); ngày `null` bị xoá. */
export async function saveEnergyDays(
  tx: UserTransaction,
  userId: string,
  days: ReadonlyMap<string, EnergyResult | null>,
): Promise<SaveDerivedResult> {
  const rows = [...days.values()].filter((d): d is EnergyResult => d !== null);
  const deleted = await deleteDays(tx, userId, "energy", [...days].filter(([, d]) => d === null).map(([date]) => date));
  if (rows.length === 0) return { written: 0, deleted };
  const written = await tx
    .insert(derivedDays)
    .values(
      rows.map(({ day, carry }) => ({
        userId,
        metricDate: day.date,
        kind: "energy",
        algoVersion: day.algoVersion,
        ...columnsOf(day),
        carry: carry satisfies DerivedEnergyCarry,
      })),
    )
    .onConflictDoUpdate({
      target: [derivedDays.userId, derivedDays.metricDate, derivedDays.kind, derivedDays.algoVersion],
      set: {
        summary: sql`excluded.summary`,
        series: sql`excluded.series`,
        calibration: sql`excluded.calibration`,
        carry: sql`excluded.carry`,
        computedAt: sql`now()`,
      },
    })
    .returning({ id: derivedDays.id });
  return { written: written.length, deleted };
}
