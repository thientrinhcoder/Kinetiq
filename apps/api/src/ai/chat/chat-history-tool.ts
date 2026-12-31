// Lịch sử gộp theo ngày, tuần, tháng, năm. Màn hình chỉ có xu hướng tới 90 ngày nên đây là câu SQL riêng; mỗi ngày lấy
// đúng số mà màn dùng (điểm của phiên bản công thức hiện hành) rồi mới lấy trung bình.
import type { ChatTool } from "@kinetiq/agent";
import { METRIC_CATALOG, type AdviceFigure, type MetricCode, type MetricScreen } from "@kinetiq/contracts";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { UserContextService } from "../../database/user-context.service.js";
import { dayMonth, figure, formatDuration, formatMetric, formatMetricDelta, roundShown } from "./chat-format.js";
import { SCREEN_PATHS } from "./chat-read-tools.js";
import { ChatToolError, defineTool, evidenceCard, readableDate, requireHistory, toolDate, type ChatToolContext } from "./chat-tool.js";

const METRICS = [
  "sleep.asleep",
  "sleep.score",
  "recovery.score",
  "strain.day",
  "hrv.night_avg",
  "hr.resting",
  "stress.self_avg",
  "activity_day.steps",
] as const satisfies readonly MetricCode[];
const ACTIVITIES = "activities";
const BUCKETS_MAX = 62;
const BUCKET_WORDS = { day: "ngày", week: "tuần", month: "tháng", year: "năm" } as const;

/** Một dòng mỗi ngày: `day`, `value`. */
function dailySource(metric: (typeof METRICS)[number], userId: string, from: string, to: string): SQL {
  const daily = (column: SQL) => sql`
    select metric_date as day, avg(${column})::float8 as value from daily_metrics
    where user_id = ${userId} and metric_date between ${from}::date and ${to}::date and ${column} is not null group by 1`;
  const versioned = (table: SQL, date: SQL, kind: string, value: SQL) => sql`
    select day, value from (
      select distinct on (${date}) ${date} as day, ${value} as value from ${table}
      where user_id = ${userId} and kind = ${kind} and ${date} between ${from}::date and ${to}::date
      order by ${date}, (algo_version = ${ALGO_VERSION}) desc, string_to_array(algo_version, '.')::int[] desc
    ) latest where value is not null`;
  const score = (kind: string) => versioned(sql`scores`, sql`score_date`, kind, sql`value::float8`);
  switch (metric) {
    case "sleep.asleep":
      return sql`
        select sleep_date as day, (avg(asleep_seconds) / 60)::float8 as value from sleeps
        where user_id = ${userId} and sleep_date between ${from}::date and ${to}::date group by 1`;
    case "sleep.score":
      return score("sleep");
    case "recovery.score":
      return score("recovery");
    case "strain.day":
      return score("strain");
    case "hrv.night_avg":
      return daily(sql`hrv_night_avg_ms`);
    case "hr.resting":
      return daily(sql`resting_hr_bpm`);
    case "stress.self_avg":
      return versioned(sql`derived_days`, sql`metric_date`, "stress", sql`(summary ->> 'avg')::float8`);
    case "activity_day.steps":
      return daily(sql`steps`);
  }
}

interface Bucket {
  start: string;
  days: number;
  value: number;
}

/** `Ngày 15/12`, `Tuần từ 14/12`, `Tháng 12/2026`, `Năm 2026`. */
function bucketName(start: string, by: keyof typeof BUCKET_WORDS): string {
  if (by === "day") return `Ngày ${dayMonth(start)}`;
  if (by === "week") return `Tuần từ ${dayMonth(start)}`;
  return by === "month" ? `Tháng ${start.slice(5, 7)}/${start.slice(0, 4)}` : `Năm ${start.slice(0, 4)}`;
}

export function buildHistoryTool(userContext: UserContextService, ctx: ChatToolContext): ChatTool {
  const userId = ctx.session.user.id;
  return defineTool({
    name: "get_history",
    label: "Đang xem lịch sử…",
    description:
      `Trung bình theo ngày, tuần, tháng hoặc năm để so các giai đoạn dài. Tối đa ${BUCKETS_MAX} khoảng. ` +
      `Mã: ${METRICS.map((code) => `${code} (${METRIC_CATALOG[code].nameVi})`).join(", ")}, ${ACTIVITIES} (số buổi và tổng thời gian tập). ` +
      "Chênh lệch với khoảng trước đã được tính sẵn.",
    schema: z.strictObject({
      metric: z.enum([...METRICS, ACTIVITIES]),
      by: z.enum(["day", "week", "month", "year"]),
      from: toolDate,
      to: toolDate.optional(),
    }),
    run: async ({ metric, by, from, to: end }) => {
      requireHistory(ctx);
      const to = readableDate(ctx, end);
      if (from > to) throw new ChatToolError("Khoảng ngày phải tăng dần.");
      const word = BUCKET_WORDS[by];

      if (metric === ACTIVITIES) {
        const rows = await userContext.run(ctx.session, async (tx) => {
          const localDate = sql`(start_at at time zone 'Asia/Ho_Chi_Minh')::date`;
          const result = await tx.execute<{ start: string; count: number; minutes: number }>(sql`
            select date_trunc(${by}, ${localDate}::timestamp)::date::text as start, count(*)::int as count, (sum(duration_seconds) / 60)::float8 as minutes
            from activities where user_id = ${userId} and ${localDate} between ${from}::date and ${to}::date
            group by 1 order by 1 limit ${BUCKETS_MAX + 1}`);
          return result.rows;
        });
        assertSize(rows.length);
        return {
          data: {
            chi_so: "Buổi tập",
            theo: word,
            khoang: rows.map((row) => ({ khoang: bucketName(row.start, by), tu_ngay: row.start, so_buoi: `${row.count} buổi`, tong_thoi_luong: formatDuration(row.minutes) })),
          },
          evidence: [
            evidenceCard(
              `Buổi tập theo ${word}`,
              rows.slice(-4).map((row): AdviceFigure => ({ label: bucketName(row.start, by), value: row.count, unit: null, display: `${row.count} buổi` })),
              "/chi-so/tap-luyen",
            ),
          ],
        };
      }

      const rows = await userContext.run(ctx.session, async (tx) => {
        const result = await tx.execute<Bucket & Record<string, unknown>>(sql`
          select date_trunc(${by}, day::timestamp)::date::text as start, count(*)::int as days, avg(value)::float8 as value
          from (${dailySource(metric, userId, from, to)}) d group by 1 order by 1 limit ${BUCKETS_MAX + 1}`);
        return result.rows.map((row) => ({ ...row, value: roundShown(metric, row.value) }));
      });
      assertSize(rows.length);
      const name = METRIC_CATALOG[metric].nameVi;
      return {
        data: {
          chi_so: name,
          theo: word,
          khoang: rows.length
            ? rows.map((row, index) => {
                const previous = rows[index - 1];
                return {
                  khoang: bucketName(row.start, by),
                  tu_ngay: row.start,
                  so_ngay_co_du_lieu: `${row.days} ngày`,
                  [by === "day" ? "gia_tri" : "trung_binh"]: formatMetric(metric, row.value),
                  ...(previous ? { so_voi_khoang_truoc: formatMetricDelta(metric, row.value - previous.value) } : {}),
                };
              })
            : "chưa có dữ liệu",
        },
        evidence: [
          evidenceCard(
            `${name} theo ${word}`,
            rows.slice(-4).map((row) => figure(metric, row.value, bucketName(row.start, by))),
            SCREEN_PATHS[METRIC_CATALOG[metric].screen as MetricScreen],
          ),
        ],
      };
    },
  });
}

function assertSize(count: number): void {
  if (count > BUCKETS_MAX) throw new ChatToolError(`Quá ${BUCKETS_MAX} khoảng. Hãy gộp theo tuần, tháng hoặc năm.`);
}
