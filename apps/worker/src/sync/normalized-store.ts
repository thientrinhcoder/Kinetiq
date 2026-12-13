// Đọc `raw_payloads` đã lưu, chuẩn hoá và ghi sáu bảng chuẩn hoá cho một khoảng ngày. Mọi hàm chạy
// trong transaction của `withUserContext` của chính người đang đồng bộ; RLS chặn mọi dòng của người
// khác. Đồng bộ (`syncUser`) và chuẩn hoá lại (`renormalize`) dùng chung đường này nên cho cùng kết quả.
// Hồ sơ nhịp tim (`source_hr_profiles`) không theo ngày: `replaceHrProfile` ghi, `readHrProfile` đọc.
import {
  activities,
  dailyMetrics,
  dailyFitnessAge,
  dailyVo2max,
  hrSamples,
  rawPayloads,
  sleeps,
  sourceHrProfiles,
  withUserContext,
  type Database,
  type DataSource,
  type UserTransaction,
} from "@kinetiq/db";
import type { ProfileInput } from "@kinetiq/scoring";
import {
  HR_ZONES_ENDPOINT,
  normalizeGarmin,
  normalizeGarminHrProfile,
  vietnamDayBounds,
  type DateRange,
  type GarminRawPayloadRow,
  type NormalizedGarminData,
  type NormalizedHrProfile,
} from "@kinetiq/sources";
import { and, asc, desc, eq, getTableColumns, gte, lt, lte, sql, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { canonicalHash } from "./canonical-json.js";

export interface UserSourceRange extends DateRange {
  userId: string;
  source: DataSource;
}

export interface NormalizedCounts {
  dailyMetrics: number;
  sleeps: number;
  hrSamples: number;
  activities: number;
  vo2Max: number;
  fitnessAge: number;
}

/** Năm bảng chuẩn hoá theo thứ tự in và băm. */
export const NORMALIZED_TABLES = ["daily_metrics", "sleeps", "hr_samples", "activities", "daily_vo2max", "daily_fitness_age"] as const;
export type NormalizedTable = (typeof NORMALIZED_TABLES)[number];

const NORMALIZERS: Record<DataSource, (rows: GarminRawPayloadRow[], range: DateRange) => NormalizedGarminData> = {
  garmin: (rows, range) => normalizeGarmin(rows, { range }),
};

/** Số dòng mỗi câu `insert` (hr_samples khoảng 720 dòng một ngày). */
const INSERT_CHUNK = 1000;

const DAY_MS = 24 * 60 * 60 * 1000;
const shiftDate = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/**
 * Dòng `raw_payloads` có khoảng ngày giao `[from − 1, to + 1]`: nới một ngày mỗi phía để giấc ngủ
 * hay HRV của payload ngày giáp ranh vẫn vào được ngày trong khoảng. Đầu ra chuẩn hoá vẫn lọc đúng
 * `[from, to]`.
 */
export async function readRawPayloads(tx: UserTransaction, scope: UserSourceRange): Promise<GarminRawPayloadRow[]> {
  return tx
    .select({
      id: rawPayloads.id,
      endpoint: rawPayloads.endpoint,
      windowStart: rawPayloads.windowStart,
      windowEnd: rawPayloads.windowEnd,
      payload: rawPayloads.payload,
      fetchedAt: rawPayloads.fetchedAt,
    })
    .from(rawPayloads)
    .where(
      and(
        eq(rawPayloads.userId, scope.userId),
        eq(rawPayloads.source, scope.source),
        lte(rawPayloads.windowStart, shiftDate(scope.to, 1)),
        gte(rawPayloads.windowEnd, shiftDate(scope.from, -1)),
      ),
    )
    .orderBy(asc(rawPayloads.fetchedAt), asc(rawPayloads.endpoint), asc(rawPayloads.windowStart), asc(rawPayloads.id));
}

/** `set` của `on conflict do update`: mọi cột lấy từ `excluded`, trừ khoá, `id`, `created_at`. */
function excludedSet(table: PgTable, skip: readonly string[]): Record<string, SQL> {
  const set: Record<string, SQL> = {};
  for (const [key, column] of Object.entries(getTableColumns(table)) as [string, PgColumn][]) {
    if (skip.includes(key)) continue;
    set[key] = key === "updatedAt" ? sql`now()` : sql.raw(`excluded."${column.name}"`);
  }
  return set;
}

function chunks<T>(rows: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) out.push(rows.slice(i, i + INSERT_CHUNK));
  return out;
}

/** Chuẩn hoá các dòng thô của khoảng trong bộ nhớ (không ghi), lọc đúng `[from, to]`. */
export function normalizeRows(scope: UserSourceRange, rows: GarminRawPayloadRow[]): NormalizedGarminData {
  return NORMALIZERS[scope.source](rows, scope);
}

/** Dòng chuẩn hoá đã bị xoá vì không còn trong kết quả chuẩn hoá của khoảng (chỉ cột cần để tìm ngày). */
export interface RemovedNormalizedRows {
  dailyMetrics: { metricDate: string }[];
  sleeps: { sleepDate: string; sleepEnd: Date }[];
  hrSamples: { ts: Date }[];
  activities: { startAt: Date; durationSeconds: number }[];
  vo2Max: { metricDate: string }[];
  fitnessAge: { metricDate: string }[];
}

export interface ReplacedNormalizedRange {
  /** Số dòng đã ghi mỗi bảng. */
  counts: NormalizedCounts;
  /** Kết quả chuẩn hoá vừa ghi. */
  data: NormalizedGarminData;
  removed: RemovedNormalizedRows;
}

/**
 * Chuẩn hoá các dòng thô đã lưu của khoảng rồi thay đúng các dòng chuẩn hoá của khoảng đó: upsert năm
 * bảng theo khoá chống trùng (kèm `raw_payload_id`, `updated_at = now()`), sau đó xoá dòng trong khoảng
 * không được ghi ở bước này (`updated_at` trước `now()` của transaction), tức dòng đã biến mất khỏi nguồn.
 * Dòng còn nguyên giữ `id` và `created_at`; số dòng không đổi khi nguồn không đổi.
 */
export async function replaceNormalizedRange(
  tx: UserTransaction,
  scope: UserSourceRange,
): Promise<ReplacedNormalizedRange> {
  const data = normalizeRows(scope, await readRawPayloads(tx, scope));
  const counts = await upsertNormalized(tx, scope, data);
  const removed = await deleteStaleNormalized(tx, scope);
  return { counts, data, removed };
}

/** Như `replaceNormalizedRange` nhưng chỉ trả số dòng đã ghi mỗi bảng. */
export async function normalizeStoredRange(tx: UserTransaction, scope: UserSourceRange): Promise<NormalizedCounts> {
  return (await replaceNormalizedRange(tx, scope)).counts;
}

async function upsertNormalized(
  tx: UserTransaction,
  scope: UserSourceRange,
  data: NormalizedGarminData,
): Promise<NormalizedCounts> {
  const owner = { userId: scope.userId, source: scope.source };

  for (const part of chunks(data.dailyMetrics)) {
    await tx
      .insert(dailyMetrics)
      .values(part.map((r) => ({ ...owner, ...r })))
      .onConflictDoUpdate({
        target: [dailyMetrics.userId, dailyMetrics.source, dailyMetrics.metricDate],
        set: excludedSet(dailyMetrics, ["id", "userId", "source", "metricDate", "createdAt"]),
      });
  }
  for (const part of chunks(data.sleeps)) {
    await tx
      .insert(sleeps)
      .values(part.map((r) => ({ ...owner, ...r })))
      .onConflictDoUpdate({
        target: [sleeps.userId, sleeps.source, sleeps.sleepDate],
        set: excludedSet(sleeps, ["id", "userId", "source", "sleepDate", "createdAt"]),
      });
  }
  for (const part of chunks(data.hrSamples)) {
    await tx
      .insert(hrSamples)
      .values(part.map((r) => ({ ...owner, ...r })))
      .onConflictDoUpdate({
        target: [hrSamples.userId, hrSamples.source, hrSamples.ts],
        set: excludedSet(hrSamples, ["userId", "source", "ts", "createdAt"]),
      });
  }
  for (const part of chunks(data.activities)) {
    await tx
      .insert(activities)
      .values(part.map((r) => ({ ...owner, ...r })))
      .onConflictDoUpdate({
        target: [activities.userId, activities.source, activities.sourceActivityId],
        set: excludedSet(activities, ["id", "userId", "source", "sourceActivityId", "createdAt"]),
      });
  }
  for (const part of chunks(data.vo2Max)) {
    await tx
      .insert(dailyVo2max)
      .values(part.map((r) => ({ ...owner, ...r })))
      .onConflictDoUpdate({
        target: [dailyVo2max.userId, dailyVo2max.source, dailyVo2max.metricDate],
        set: excludedSet(dailyVo2max, ["id", "userId", "source", "metricDate", "createdAt"]),
      });
  }

  for (const part of chunks(data.fitnessAge)) {
    await tx
      .insert(dailyFitnessAge)
      .values(part.map((r) => ({ ...owner, ...r })))
      .onConflictDoUpdate({
        target: [dailyFitnessAge.userId, dailyFitnessAge.source, dailyFitnessAge.metricDate],
        set: excludedSet(dailyFitnessAge, ["id", "userId", "source", "metricDate", "createdAt"]),
      });
  }

  return {
    dailyMetrics: data.dailyMetrics.length,
    sleeps: data.sleeps.length,
    hrSamples: data.hrSamples.length,
    activities: data.activities.length,
    vo2Max: data.vo2Max.length,
    fitnessAge: data.fitnessAge.length,
  };
}

/** Điều kiện "thuộc khoảng" của từng bảng cho xoá và băm; khớp bộ lọc `range` của `normalizeGarmin`. */
function rangeWhere(scope: UserSourceRange) {
  const { start, end } = vietnamDayBounds(scope);
  return {
    daily_metrics: and(
      eq(dailyMetrics.userId, scope.userId),
      eq(dailyMetrics.source, scope.source),
      gte(dailyMetrics.metricDate, scope.from),
      lte(dailyMetrics.metricDate, scope.to),
    ),
    sleeps: and(
      eq(sleeps.userId, scope.userId),
      eq(sleeps.source, scope.source),
      gte(sleeps.sleepDate, scope.from),
      lte(sleeps.sleepDate, scope.to),
    ),
    hr_samples: and(
      eq(hrSamples.userId, scope.userId),
      eq(hrSamples.source, scope.source),
      gte(hrSamples.ts, start),
      lt(hrSamples.ts, end),
    ),
    activities: and(
      eq(activities.userId, scope.userId),
      eq(activities.source, scope.source),
      gte(activities.startAt, start),
      lt(activities.startAt, end),
    ),
    daily_vo2max: and(
      eq(dailyVo2max.userId, scope.userId),
      eq(dailyVo2max.source, scope.source),
      gte(dailyVo2max.metricDate, scope.from),
      lte(dailyVo2max.metricDate, scope.to),
    ),
    daily_fitness_age: and(
      eq(dailyFitnessAge.userId, scope.userId),
      eq(dailyFitnessAge.source, scope.source),
      gte(dailyFitnessAge.metricDate, scope.from),
      lte(dailyFitnessAge.metricDate, scope.to),
    ),
  } satisfies Record<NormalizedTable, SQL | undefined>;
}

/**
 * Xoá dòng chuẩn hoá trong khoảng mà transaction hiện tại chưa ghi (`updated_at < now()`; mọi dòng vừa
 * upsert có `updated_at = now()`, cố định trong transaction).
 */
async function deleteStaleNormalized(tx: UserTransaction, scope: UserSourceRange): Promise<RemovedNormalizedRows> {
  const where = rangeWhere(scope);
  const stale = (column: PgColumn, cond: SQL | undefined) => and(cond, lt(column, sql`now()`));
  return {
    dailyMetrics: await tx
      .delete(dailyMetrics)
      .where(stale(dailyMetrics.updatedAt, where.daily_metrics))
      .returning({ metricDate: dailyMetrics.metricDate }),
    sleeps: await tx
      .delete(sleeps)
      .where(stale(sleeps.updatedAt, where.sleeps))
      .returning({ sleepDate: sleeps.sleepDate, sleepEnd: sleeps.sleepEnd }),
    hrSamples: await tx
      .delete(hrSamples)
      .where(stale(hrSamples.updatedAt, where.hr_samples))
      .returning({ ts: hrSamples.ts }),
    activities: await tx
      .delete(activities)
      .where(stale(activities.updatedAt, where.activities))
      .returning({ startAt: activities.startAt, durationSeconds: activities.durationSeconds }),
    vo2Max: await tx
      .delete(dailyVo2max)
      .where(stale(dailyVo2max.updatedAt, where.daily_vo2max))
      .returning({ metricDate: dailyVo2max.metricDate }),
    fitnessAge: await tx
      .delete(dailyFitnessAge)
      .where(stale(dailyFitnessAge.updatedAt, where.daily_fitness_age))
      .returning({ metricDate: dailyFitnessAge.metricDate }),
  };
}

/** Xoá dòng chuẩn hoá của khoảng ở sáu bảng (bản thô giữ nguyên). */
export async function deleteNormalizedRange(tx: UserTransaction, scope: UserSourceRange): Promise<NormalizedCounts> {
  const where = rangeWhere(scope);
  const count = async (table: PgTable, cond: SQL | undefined) => (await tx.delete(table).where(cond)).rowCount ?? 0;
  return {
    dailyMetrics: await count(dailyMetrics, where.daily_metrics),
    sleeps: await count(sleeps, where.sleeps),
    hrSamples: await count(hrSamples, where.hr_samples),
    activities: await count(activities, where.activities),
    vo2Max: await count(dailyVo2max, where.daily_vo2max),
    fitnessAge: await count(dailyFitnessAge, where.daily_fitness_age),
  };
}

export interface TableDigest {
  rows: number;
  /** SHA-256 hex của JSON chuẩn hoá mọi dòng (bỏ `id`, `created_at`, `updated_at`), sắp theo khoá. */
  hash: string;
}

const HASH_SKIP = new Set(["id", "createdAt", "updatedAt"]);

function contentColumns(table: PgTable): Record<string, PgColumn> {
  return Object.fromEntries(
    (Object.entries(getTableColumns(table)) as [string, PgColumn][]).filter(([key]) => !HASH_SKIP.has(key)),
  );
}

/** Băm nội dung sáu bảng trong khoảng; giống nhau nghĩa là dữ liệu chuẩn hoá giống hệt. */
export async function digestNormalizedRange(
  tx: UserTransaction,
  scope: UserSourceRange,
): Promise<Record<NormalizedTable, TableDigest>> {
  const where = rangeWhere(scope);
  const digest = (rows: unknown[]): TableDigest => ({ rows: rows.length, hash: canonicalHash(rows) });
  return {
    daily_metrics: digest(
      await tx.select(contentColumns(dailyMetrics)).from(dailyMetrics).where(where.daily_metrics).orderBy(asc(dailyMetrics.metricDate)),
    ),
    sleeps: digest(
      await tx.select(contentColumns(sleeps)).from(sleeps).where(where.sleeps).orderBy(asc(sleeps.sleepDate)),
    ),
    hr_samples: digest(
      await tx.select(contentColumns(hrSamples)).from(hrSamples).where(where.hr_samples).orderBy(asc(hrSamples.ts)),
    ),
    activities: digest(
      await tx
        .select(contentColumns(activities))
        .from(activities)
        .where(where.activities)
        .orderBy(asc(activities.sourceActivityId)),
    ),
    daily_vo2max: digest(
      await tx
        .select(contentColumns(dailyVo2max))
        .from(dailyVo2max)
        .where(where.daily_vo2max)
        .orderBy(asc(dailyVo2max.metricDate)),
    ),
    daily_fitness_age: digest(
      await tx
        .select(contentColumns(dailyFitnessAge))
        .from(dailyFitnessAge)
        .where(where.daily_fitness_age)
        .orderBy(asc(dailyFitnessAge.metricDate)),
    ),
  };
}

// --- hồ sơ nhịp tim nguồn -----------------------------------------------------------------------

export interface UserSource {
  userId: string;
  source: DataSource;
}

const HR_PROFILE_NORMALIZERS: Record<DataSource, (rows: GarminRawPayloadRow[]) => NormalizedHrProfile | null> = {
  garmin: normalizeGarminHrProfile,
};

/**
 * Chuẩn hoá bản thô `heart-rate-zones` mới nhất (theo `fetched_at`) của người đó rồi upsert
 * `source_hr_profiles` theo `(user_id, source)`: chạy lại không thêm dòng, giữ `created_at`. Không có bản
 * thô, hoặc bản mới nhất không có bộ `DEFAULT` hay bộ chung, thì không ghi gì (dòng cũ giữ nguyên) và trả
 * `null`. Chạy trong `withUserContext` của chính người đó.
 */
export async function replaceHrProfile(tx: UserTransaction, owner: UserSource): Promise<NormalizedHrProfile | null> {
  const rows = await tx
    .select({
      id: rawPayloads.id,
      endpoint: rawPayloads.endpoint,
      windowStart: rawPayloads.windowStart,
      windowEnd: rawPayloads.windowEnd,
      payload: rawPayloads.payload,
      fetchedAt: rawPayloads.fetchedAt,
    })
    .from(rawPayloads)
    .where(
      and(
        eq(rawPayloads.userId, owner.userId),
        eq(rawPayloads.source, owner.source),
        eq(rawPayloads.endpoint, HR_ZONES_ENDPOINT),
      ),
    )
    .orderBy(desc(rawPayloads.fetchedAt), desc(rawPayloads.windowStart), desc(rawPayloads.id))
    .limit(1);
  const profile = HR_PROFILE_NORMALIZERS[owner.source](rows);
  if (!profile) return null;
  await tx
    .insert(sourceHrProfiles)
    .values({ userId: owner.userId, source: owner.source, ...profile })
    .onConflictDoUpdate({
      target: [sourceHrProfiles.userId, sourceHrProfiles.source],
      set: excludedSet(sourceHrProfiles, ["userId", "source", "createdAt"]),
    });
  return profile;
}

/** Phần hồ sơ tính điểm lấy từ nguồn: HRmax và mốc dưới năm vùng (`ProfileInput` của `@kinetiq/scoring`). */
export type SourceHrProfileInput = Pick<ProfileInput, "hrMaxBpm" | "hrZoneFloorsBpm">;

/**
 * Đọc hồ sơ nhịp tim nguồn của một người cho luồng tính điểm, trong `withUserContext` của chính người
 * đó (RLS chặn dòng người khác). Chưa có dòng thì cả hai trường null; thiếu một trong năm mốc vùng thì
 * `hrZoneFloorsBpm` null (công thức dùng Karvonen), `hrMaxBpm` vẫn trả nếu có (thiếu thì Tanaka).
 */
export async function readHrProfile(db: Database, userId: string, source: DataSource): Promise<SourceHrProfileInput> {
  const [row] = await withUserContext(db, { userId, role: "member" }, (tx) =>
    tx
      .select({
        hrMax: sourceHrProfiles.hrMaxUsedBpm,
        z1: sourceHrProfiles.zone1FloorBpm,
        z2: sourceHrProfiles.zone2FloorBpm,
        z3: sourceHrProfiles.zone3FloorBpm,
        z4: sourceHrProfiles.zone4FloorBpm,
        z5: sourceHrProfiles.zone5FloorBpm,
      })
      .from(sourceHrProfiles)
      .where(and(eq(sourceHrProfiles.userId, userId), eq(sourceHrProfiles.source, source))),
  );
  if (!row) return { hrMaxBpm: null, hrZoneFloorsBpm: null };
  const { z1, z2, z3, z4, z5 } = row;
  return {
    hrMaxBpm: row.hrMax,
    hrZoneFloorsBpm:
      z1 !== null && z2 !== null && z3 !== null && z4 !== null && z5 !== null ? [z1, z2, z3, z4, z5] : null,
  };
}
