// Lệnh `pnpm --filter @kinetiq/worker renormalize -- --user <id> --from YYYY-MM-DD --to YYYY-MM-DD [--compare]`:
// xoá dòng chuẩn hoá của khoảng rồi chuẩn hoá lại từ `raw_payloads`, không gọi nguồn. `--compare` in
// băm nội dung sáu bảng (bỏ id, created_at, updated_at) trước và sau; khác nhau thì mã thoát 1.
import { createDatabase } from "@kinetiq/db";
import { renormalize } from "../sync/renormalize.js";
import { NORMALIZED_TABLES } from "../sync/normalized-store.js";
import { parseCommonArgs, requireDatabaseUrl } from "./cli-args.js";

const USAGE = "renormalize -- --user <id> --from YYYY-MM-DD --to YYYY-MM-DD [--source garmin] [--compare]";

async function main(): Promise<number> {
  const args = parseCommonArgs(process.argv.slice(2), USAGE);
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    console.log(`Chuẩn hoá lại ${args.userId} (${args.source}) từ ${args.from} tới ${args.to}…`);
    const result = await renormalize(db, { ...args });
    const counts = (c: typeof result.deleted) => ({
      daily_metrics: c.dailyMetrics,
      sleeps: c.sleeps,
      hr_samples: c.hrSamples,
      activities: c.activities,
      daily_vo2max: c.vo2Max,
      daily_fitness_age: c.fitnessAge,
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
      console.log("Giống hệt: chuẩn hoá lại cho cùng nội dung ở cả sáu bảng.");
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
