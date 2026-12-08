// Đọc `raw_payloads` đã lưu, chuẩn hoá và ghi bốn bảng chuẩn hoá cho một khoảng ngày. Mọi hàm chạy
// trong transaction của `withUserContext` của chính người đang đồng bộ; RLS chặn mọi dòng của người
// khác. Đồng bộ (`syncUser`) và chuẩn hoá lại (`renormalize`) dùng chung đường này nên cho cùng kết quả.
import {
  activities,
  dailyMetrics,
  hrSamples,
  rawPayloads,
  sleeps,
  type DataSource,
  type UserTransaction,
} from "@kinetiq/db";
import {
  normalizeGarmin,
  vietnamDayBounds,
  type DateRange,
  type GarminRawPayloadRow,
  type NormalizedGarminData,
} from "@kinetiq/sources";
import { and, asc, eq, getTableColumns, gte, lt, lte, sql, type SQL } from "drizzle-orm";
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
}

/** Bốn bảng chuẩn hoá theo thứ tự in và băm. */
export const NORMALIZED_TABLES = ["daily_metrics", "sleeps", "hr_samples", "activities"] as const;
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

/**
 * Chuẩn hoá các dòng thô đã lưu của khoảng rồi upsert bốn bảng theo khoá chống trùng, kèm
 * `raw_payload_id`. Trả số dòng đã ghi mỗi bảng.
 */
export async function normalizeStoredRange(tx: UserTransaction, scope: UserSourceRange): Promise<NormalizedCounts> {
  const raw = await readRawPayloads(tx, scope);
  const data = NORMALIZERS[scope.source](raw, scope);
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

  return {
    dailyMetrics: data.dailyMetrics.length,
    sleeps: data.sleeps.length,
    hrSamples: data.hrSamples.length,
    activities: data.activities.length,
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
  } satisfies Record<NormalizedTable, SQL | undefined>;
}

/** Xoá dòng chuẩn hoá của khoảng ở bốn bảng (bản thô giữ nguyên). */
export async function deleteNormalizedRange(tx: UserTransaction, scope: UserSourceRange): Promise<NormalizedCounts> {
  const where = rangeWhere(scope);
  const count = async (table: PgTable, cond: SQL | undefined) => (await tx.delete(table).where(cond)).rowCount ?? 0;
  return {
    dailyMetrics: await count(dailyMetrics, where.daily_metrics),
    sleeps: await count(sleeps, where.sleeps),
    hrSamples: await count(hrSamples, where.hr_samples),
    activities: await count(activities, where.activities),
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

/** Băm nội dung bốn bảng trong khoảng; giống nhau nghĩa là dữ liệu chuẩn hoá giống hệt. */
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
  };
}
