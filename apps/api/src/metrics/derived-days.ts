import { StressDurationsSchema, type StressDay } from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { sql } from "drizzle-orm";
import { z } from "zod";

// Đọc Căng thẳng, Năng lượng tự tính đã lưu: mã dùng chung với worker (lời khuyên buổi sáng) sống ở `@kinetiq/worker`.
export { derivedDayFrom, readDerivedDays, type DerivedDay } from "@kinetiq/worker";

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
