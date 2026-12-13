// Lệnh `pnpm --filter @kinetiq/worker renormalize -- --user <id> --from YYYY-MM-DD --to YYYY-MM-DD [--compare]`:
// xoá dòng chuẩn hoá của khoảng rồi chuẩn hoá lại từ `raw_payloads`, không gọi nguồn (lấp lịch sử cho bảng,
// cột mới). `--compare` in băm nội dung chín bảng (bỏ id, created_at, updated_at) trước và sau; khác nhau
// thì mã thoát 1.
// Chuẩn hoá lại đổi dữ liệu nền của điểm (tải buổi, HRV Status, VO2 max, calo, stress…), nên xong thì xếp
// tính lại điểm lịch sử từ `--from` tới ngày dữ liệu muộn nhất (cần worker đang chạy để tính); `--no-recompute`
// bỏ bước này khi muốn chuẩn hoá nhiều khoảng rồi tự chạy `scores:recompute-all -- --force` một lần.
import { createDatabase } from "@kinetiq/db";
import { resolveHistoryAlgoVersion } from "../scores/history-algo-version.js";
import { startHistoryRecompute } from "../scores/history-recompute.js";
import { renormalize } from "../sync/renormalize.js";
import { NORMALIZED_TABLES, type NormalizedCounts, type NormalizedTable } from "../sync/normalized-store.js";
import { parseCommonArgs, requireDatabaseUrl } from "./cli-args.js";
import { withSenderBoss } from "./sender-boss.js";

const USAGE =
  "renormalize -- --user <id> --from YYYY-MM-DD --to YYYY-MM-DD [--source garmin] [--compare] [--no-recompute]";

async function main(): Promise<number> {
  const args = parseCommonArgs(process.argv.slice(2), USAGE);
  const url = requireDatabaseUrl();
  const { db, pool } = createDatabase(url);
  try {
    console.log(`Chuẩn hoá lại ${args.userId} (${args.source}) từ ${args.from} tới ${args.to}…`);
    const result = await renormalize(db, { ...args });
    const counts = (c: NormalizedCounts): Record<NormalizedTable, number> => ({
      daily_metrics: c.dailyMetrics,
      sleeps: c.sleeps,
      hr_samples: c.hrSamples,
      activities: c.activities,
      day_series: c.daySeries,
      activity_details: c.activityDetails,
      fitness_metrics: c.fitnessMetrics,
      body_measurements: c.bodyMeasurements,
      cycle_days: c.cycleDays,
    });
    const deleted = counts(result.deleted);
    const written = counts(result.written);
    console.table(
      Object.fromEntries(
        NORMALIZED_TABLES.map((t) => [
          t,
          {
            "đã xoá": deleted[t],
            "đã ghi": written[t],
            ...(result.before && result.after
              ? {
                  "băm trước": result.before[t].hash.slice(0, 16),
                  "băm sau": result.after[t].hash.slice(0, 16),
                  "giống": result.before[t].hash === result.after[t].hash ? "có" : "KHÁC",
                }
              : {}),
          },
        ]),
      ),
    );
    if (result.before && result.after) {
      for (const t of NORMALIZED_TABLES) {
        console.log(`${t}: trước ${result.before[t].rows} dòng ${result.before[t].hash}`);
        console.log(`${t}: sau   ${result.after[t].rows} dòng ${result.after[t].hash}`);
      }
      if (result.differences && result.differences.length > 0) {
        console.error(`KHÁC ở: ${result.differences.join(", ")}`);
        return 1;
      }
      console.log(`Giống hệt: chuẩn hoá lại cho cùng nội dung ở cả ${NORMALIZED_TABLES.length} bảng.`);
    }
    if (!args.recompute) {
      console.log("Bỏ qua tính lại điểm (--no-recompute): chạy scores:recompute-all -- --force sau khi chuẩn hoá xong.");
      return 0;
    }
    const algoVersion = resolveHistoryAlgoVersion();
    const outcome = await withSenderBoss(url, "renormalize", (boss) =>
      startHistoryRecompute(db, boss, { userId: args.userId, algoVersion, force: true, from: args.from }),
    );
    if (outcome.action === "started") {
      console.log(`Xếp tính lại điểm ${algoVersion} từ ${outcome.from} tới ${outcome.to}: ${outcome.batches} lô, job đầu ${outcome.jobId}`);
    } else if (outcome.action === "exists") {
      console.log(`Lượt tính lại ${outcome.from}…${outcome.to} đã được xếp trước đó, không xếp lại.`);
    } else if (outcome.action === "skipped") {
      console.log("Không có ngày dữ liệu từ khoảng này trở đi: không xếp tính lại điểm.");
    }
    return 0;
  } finally {
    await pool.end();
  }
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  },
);
