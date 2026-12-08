// Lệnh `pnpm --filter @kinetiq/worker backfill:run -- --user <id> [--end-date YYYY-MM-DD]`: chạy (hoặc
// tiếp tục) nạp lịch sử 28 ngày của một người ngay trong tiến trình này, không qua pg-boss, cùng hàm
// với handler `history-backfill`. `--end-date` chỉ có tác dụng khi chưa có tiến độ (QA dùng
// 2026-11-14 vì dữ liệu của máy chủ giả lập chỉ tới ngày đó). Không chạy song song với worker cho cùng
// người. Mã thoát 1 khi một khúc lỗi; chạy lại để tiếp tục từ khúc đó.
import { createDatabase } from "@kinetiq/db";
import { GARMIN_BASE_URL_ENV, GARMIN_DEFAULT_BASE_URL } from "@kinetiq/sources";
import { runHistoryBackfill } from "../sync/history-backfill.js";
import { parseBackfillArgs, requireDatabaseUrl } from "./cli-args.js";

const USAGE = "backfill:run -- --user <id> [--end-date YYYY-MM-DD] [--source garmin]";

async function main(): Promise<number> {
  const args = parseBackfillArgs(process.argv.slice(2), USAGE);
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    console.log(`Nguồn ${args.source}: ${process.env[GARMIN_BASE_URL_ENV] || GARMIN_DEFAULT_BASE_URL}`);
    const result = await runHistoryBackfill(db, undefined, args, {}, {
      onChunkStart: (chunk, state) =>
        console.log(
          `Cửa sổ ${state.windowFrom}…${state.windowTo}, đã nạp ${state.daysLoaded}/${state.daysTotal} ngày; ` +
            `kéo khúc ${chunk.from}…${chunk.to}`,
        ),
      onChunkDone: (c) =>
        console.log(
          `  xong khúc ${c.from}…${c.to}: ${c.daysLoaded}/${c.daysTotal} ngày; sync_runs ${c.runId}; ` +
            `raw ${c.counts.rawPayloads}, daily_metrics ${c.counts.dailyMetrics}, sleeps ${c.counts.sleeps}, ` +
            `hr_samples ${c.counts.hrSamples}, activities ${c.counts.activities}`,
        ),
    });
    const { state } = result;
    if (result.status === "failed") {
      console.error(
        `Dừng ở khúc ${result.failedChunk.from}…${result.failedChunk.to} (sync_runs ${result.failedChunk.runId}); ` +
          `đã lưu ${state.daysLoaded}/${state.daysTotal} ngày, khúc tiếp theo ${state.nextChunkFrom}.`,
      );
      console.error(`Lỗi: ${result.errorMessage}${result.errorCode ? ` (${result.errorCode})` : ""}`);
      return 1;
    }
    console.log(
      result.chunks.length === 0
        ? `Đã nạp đủ ${state.daysLoaded}/${state.daysTotal} ngày (${state.windowFrom}…${state.windowTo}) từ trước, không kéo gì.`
        : `Xong: ${state.daysLoaded}/${state.daysTotal} ngày (${state.windowFrom}…${state.windowTo}), lần này ${result.chunks.length} khúc, tổng ${state.attempts} lần chạy.`,
    );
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
