// Đọc số đo cơ thể từ mọi nguồn theo một quy tắc dùng chung cho màn chỉ số, xu hướng, Hôm nay và công thức:
// với từng chỉ số, lấy lần đo mới nhất có giá trị (không sau ngày đang xét); hai nguồn cùng ngày thì lần khám
// tự nhập (`manual`) thắng. BMI của lần khám tính lúc đọc từ cân nặng của lần đó và chiều cao trong hồ sơ.
// Gọi bên trong `withUserContext` của chính người sở hữu (RLS).
import { and, asc, desc, eq, gte, isNotNull, lte } from "drizzle-orm";
import { bodyMeasurements, profiles, type BodyMeasurementSourceValue } from "./schema/health.js";
import type { UserTransaction } from "./with-user-context.js";

/** Các cột chỉ số của `body_measurements`, theo thứ tự trong bảng. */
export const BODY_MEASUREMENT_COLUMNS = [
  "weightKg",
  "bmi",
  "bodyFatPct",
  "bodyWaterPct",
  "boneMassKg",
  "muscleMassKg",
  "visceralFat",
  "metabolicAge",
  "physiqueRating",
] as const;
export type BodyMeasurementColumn = (typeof BODY_MEASUREMENT_COLUMNS)[number];

export type BodyMeasurementRow = { source: string; measureDate: string } & {
  [K in BodyMeasurementColumn]: number | null;
};

export interface BodyValue {
  value: number;
  source: BodyMeasurementSourceValue;
  measureDate: string;
}

export type MergedBody = Partial<Record<BodyMeasurementColumn, BodyValue>>;

/** Số đo cơ thể đọc được bao xa về trước khi tìm lần đo mới nhất của từng chỉ số. */
export const BODY_LOOKBACK_DAYS = 365;

const DAY_MS = 86_400_000;
const shift = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
const usable = (v: number | null): v is number => v !== null && Number.isFinite(v) && v > 0;

/** BMI = cân nặng / (chiều cao m)², một chữ số thập phân; thiếu một trong hai thì `null`. */
export function bmiOf(weightKg: number | null, heightCm: number | null): number | null {
  if (!usable(weightKg) || !usable(heightCm)) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

/** Lần khám tự nhập không có BMI: tính từ cân nặng của lần đó và chiều cao hiện có trong hồ sơ. */
export function withDerivedBmi<R extends BodyMeasurementRow>(row: R, heightCm: number | null): R {
  if (row.source !== "manual" || row.bmi !== null) return row;
  return { ...row, bmi: bmiOf(row.weightKg, heightCm) };
}

/** Mới trước; cùng ngày thì `manual` trước. */
function newestFirst(a: BodyMeasurementRow, b: BodyMeasurementRow): number {
  if (a.measureDate !== b.measureDate) return a.measureDate < b.measureDate ? 1 : -1;
  return (a.source === "manual" ? 0 : 1) - (b.source === "manual" ? 0 : 1);
}

/** Với từng chỉ số: giá trị của lần đo mới nhất có số, kèm nguồn và ngày đo. */
export function mergeLatestBody(rows: readonly BodyMeasurementRow[]): MergedBody {
  const out: MergedBody = {};
  for (const row of [...rows].sort(newestFirst)) {
    for (const column of BODY_MEASUREMENT_COLUMNS) {
      const value = row[column];
      if (out[column] === undefined && value !== null && Number.isFinite(value)) {
        out[column] = { value, source: row.source as BodyMeasurementSourceValue, measureDate: row.measureDate };
      }
    }
  }
  return out;
}

/** Mỗi ngày một dòng đã gộp hai nguồn (từng chỉ số: `manual` trước), tăng dần theo ngày. */
export function mergeBodyByDate(rows: readonly BodyMeasurementRow[]): Array<{ date: string; merged: MergedBody }> {
  const byDate = new Map<string, BodyMeasurementRow[]>();
  for (const row of rows) byDate.set(row.measureDate, [...(byDate.get(row.measureDate) ?? []), row]);
  return [...byDate.keys()].sort().map((date) => ({ date, merged: mergeLatestBody(byDate.get(date)!) }));
}

const rowColumns = {
  source: bodyMeasurements.source,
  measureDate: bodyMeasurements.measureDate,
  ...Object.fromEntries(BODY_MEASUREMENT_COLUMNS.map((c) => [c, bodyMeasurements[c]])),
} as { source: typeof bodyMeasurements.source; measureDate: typeof bodyMeasurements.measureDate } & {
  [K in BodyMeasurementColumn]: (typeof bodyMeasurements)[K];
};

async function readHeightCm(tx: UserTransaction, userId: string): Promise<number | null> {
  const [row] = await tx.select({ heightCm: profiles.heightCm }).from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return row?.heightCm ?? null;
}

/** Dòng của mọi nguồn trong khoảng ngày (gồm hai đầu), BMI của lần khám đã tính từ chiều cao hồ sơ. */
export async function readBodyRows(tx: UserTransaction, userId: string, from: string, to: string): Promise<BodyMeasurementRow[]> {
  const heightCm = await readHeightCm(tx, userId);
  const rows = (await tx
    .select(rowColumns)
    .from(bodyMeasurements)
    .where(and(eq(bodyMeasurements.userId, userId), gte(bodyMeasurements.measureDate, from), lte(bodyMeasurements.measureDate, to)))
    .orderBy(asc(bodyMeasurements.measureDate))) as BodyMeasurementRow[];
  return rows.map((r) => withDerivedBmi(r, heightCm));
}

/** Số đo cơ thể đã gộp tính tới ngày `date` (lần đo mới nhất của từng chỉ số trong 365 ngày). */
export async function readLatestBody(tx: UserTransaction, userId: string, date: string): Promise<MergedBody> {
  return mergeLatestBody(await readBodyRows(tx, userId, shift(date, -BODY_LOOKBACK_DAYS), date));
}

/**
 * Chuỗi cân nặng dùng cho công thức trong khoảng `from…to`, kèm lần cân mới nhất trước `from` để ngày đầu
 * khoảng cũng có số. Mỗi ngày một số, trùng ngày thì lần khám thắng; tăng dần theo ngày.
 */
export async function readWeightSeries(
  tx: UserTransaction,
  userId: string,
  from: string,
  to: string,
): Promise<Array<{ date: string; kg: number }>> {
  const weight = (r: { weightKg: number | null }) => usable(r.weightKg);
  const [before] = await tx
    .select({ measureDate: bodyMeasurements.measureDate })
    .from(bodyMeasurements)
    .where(and(eq(bodyMeasurements.userId, userId), lte(bodyMeasurements.measureDate, shift(from, -1)), isNotNull(bodyMeasurements.weightKg)))
    .orderBy(desc(bodyMeasurements.measureDate))
    .limit(1);
  const rows = (await readBodyRows(tx, userId, before?.measureDate ?? from, to)).filter(weight);
  return mergeBodyByDate(rows).flatMap(({ date, merged }) => (merged.weightKg ? [{ date, kg: merged.weightKg.value }] : []));
}
