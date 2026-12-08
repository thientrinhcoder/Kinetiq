// Lệnh `pnpm --filter @kinetiq/worker sync:once -- --user <id> --from YYYY-MM-DD --to YYYY-MM-DD`:
// đồng bộ một lần cho một người (trigger `manual`), in số dòng theo bảng. Mã thoát 1 khi thất bại.
// Nguồn Garmin lấy từ GARMIN_PERSONAL_API_BASE_URL (máy chủ giả lập khi phát triển).
import { createDatabase } from "@kinetiq/db";
import { GARMIN_BASE_URL_ENV, GARMIN_DEFAULT_BASE_URL } from "@kinetiq/sources";
import { syncUser } from "../sync/sync-user.js";
import { parseCommonArgs, requireDatabaseUrl } from "./cli-args.js";

const USAGE = "sync:once -- --user <id> --from YYYY-MM-DD --to YYYY-MM-DD [--source garmin]";

async function main(): Promise<number> {
  const args = parseCommonArgs(process.argv.slice(2), USAGE);
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    console.log(`Nguồn ${args.source}: ${process.env[GARMIN_BASE_URL_ENV] || GARMIN_DEFAULT_BASE_URL}`);
    console.log(`Đồng bộ ${args.userId} từ ${args.from} tới ${args.to}…`);
    const result = await syncUser(db, undefined, {
      userId: args.userId,
      source: args.source,
      trigger: "manual",
      from: args.from,
      to: args.to,
    });
    console.log(`sync_runs ${result.runId}: ${result.status}`);
    if (result.status === "failed") {
      console.error(`Lỗi: ${result.errorMessage}${result.errorCode ? ` (${result.errorCode})` : ""}`);
      const cause = result.cause;
      if (cause instanceof Error) console.error(`Chi tiết: ${cause.name}: ${cause.message}`);
      return 1;
    }
    console.table({
      raw_payloads: result.counts.rawPayloads,
      daily_metrics: result.counts.dailyMetrics,
      sleeps: result.counts.sleeps,
      hr_samples: result.counts.hrSamples,
      activities: result.counts.activities,
    });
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
