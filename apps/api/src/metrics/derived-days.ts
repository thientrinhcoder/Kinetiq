import { Logger } from "@nestjs/common";
import { EnergyDaySchema, StressDaySchema, StressDurationsSchema, type EnergyDay, type StressDay } from "@kinetiq/contracts";
import { z } from "zod";
import type { UserTransaction } from "@kinetiq/db";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { sql } from "drizzle-orm";

/** Căng thẳng và Năng lượng tự tính đã lưu của một ngày. */
export interface DerivedDay {
  stress: StressDay | null;
  energy: EnergyDay | null;
}

type DerivedRow = {
  date: string;
  kind: string;
  summary: unknown;
  series: unknown;
  calibration: unknown;
};

const logger = new Logger("DerivedDays");

/**
 * Dựng lại `StressDay`/`EnergyDay` từ ba cột lưu (`{ ...summary, calibration, series }`) và kiểm bằng schema
 * của contracts. Dòng không qua schema trả `null` (màn hiện `no_data`), không làm hỏng cả phản hồi.
 */
export function derivedDayFrom(row: DerivedRow): { kind: "stress"; day: StressDay } | { kind: "energy"; day: EnergyDay } | null {
  const summary = row.summary !== null && typeof row.summary === "object" ? (row.summary as Record<string, unknown>) : null;
  if (summary === null) return null;
  const candidate = { ...summary, calibration: row.calibration, series: row.series };
  if (row.kind === "stress") {
    const parsed = StressDaySchema.safeParse(candidate);
    return parsed.success ? { kind: "stress", day: parsed.data } : null;
  }
  if (row.kind === "energy") {
    const parsed = EnergyDaySchema.safeParse(candidate);
    return parsed.success ? { kind: "energy", day: parsed.data } : null;
  }
  return null;
}

/**
 * Căng thẳng (Spec §16) và Năng lượng (Spec §17) tự tính đã lưu ở `derived_days` theo ngày trong
 * `[from, to]`, khoá theo ngày. Đọc trong transaction mang ngữ cảnh RLS của người gọi và lọc thêm
 * `user_id`. Mỗi (ngày, loại) lấy phiên bản công thức hiện hành nếu có, không thì phiên bản mới nhất (như
 * điểm). Ngày chưa tính không có trong `Map`; dòng hỏng bị bỏ và ghi log (không in dữ liệu sức khoẻ).
 */
export async function readDerivedDays(tx: UserTransaction, userId: string, from: string, to: string): Promise<Map<string, DerivedDay>> {
  const result = await tx.execute<DerivedRow>(sql`
    select distinct on (metric_date, kind)
      to_char(metric_date, 'YYYY-MM-DD') as date, kind, summary, series, calibration
    from derived_days
    where user_id = ${userId} and metric_date between ${from}::date and ${to}::date and kind in ('stress', 'energy')
    order by metric_date, kind, (algo_version = ${ALGO_VERSION}) desc, string_to_array(algo_version, '.')::int[] desc`);

  const out = new Map<string, DerivedDay>();
  let broken = 0;
  for (const row of result.rows) {
    const parsed = derivedDayFrom(row);
    if (parsed === null) {
      broken += 1;
      continue;
    }
    const entry = out.get(row.date) ?? { stress: null, energy: null };
    if (parsed.kind === "stress") entry.stress = parsed.day;
    else entry.energy = parsed.day;
    out.set(row.date, entry);
  }
  if (broken > 0) logger.warn(`Bỏ ${broken} dòng derived_days không qua schema (${from}…${to}).`);
  return out;
}


/** Phần tóm tắt Căng thẳng mà nền 28 ngày cần: Căng thẳng TB và thời gian theo dải (không đọc chuỗi). */
export type StressSummary = Pick<StressDay, "date" | "avg" | "durations">;

const StressSummarySchema = z.object({
  avg: z.number().min(0).max(100).nullable(),
  durations: StressDurationsSchema,
});

/**
 * Tóm tắt Căng thẳng đã lưu trong `[from, to]`, cũ trước, cùng luật chọn phiên bản với `readDerivedDays`
 * nhưng chỉ đọc `summary -> avg`, `summary -> durations` (bỏ chuỗi trong ngày, nhẹ cho nền 28 ngày). Đọc qua
 * RLS và lọc `user_id`; dòng sai dạng bị bỏ.
 */
export async function readStressSummaries(tx: UserTransaction, userId: string, from: string, to: string): Promise<StressSummary[]> {
  const result = await tx.execute<{ date: string; avg: unknown; durations: unknown }>(sql`
    select distinct on (metric_date)
      to_char(metric_date, 'YYYY-MM-DD') as date, summary -> 'avg' as avg, summary -> 'durations' as durations
    from derived_days
    where user_id = ${userId} and kind = 'stress' and metric_date between ${from}::date and ${to}::date
    order by metric_date, (algo_version = ${ALGO_VERSION}) desc, string_to_array(algo_version, '.')::int[] desc`);
  return result.rows.flatMap((row) => {
    const parsed = StressSummarySchema.safeParse({ avg: row.avg, durations: row.durations });
    return parsed.success ? [{ date: row.date, ...parsed.data }] : [];
  });
}
