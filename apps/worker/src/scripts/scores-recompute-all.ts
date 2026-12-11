// Lệnh `pnpm --filter @kinetiq/worker scores:recompute-all [-- --user <id>] [--force]`: xếp job
// `recompute-history` cho người có ngày dữ liệu mà chưa có điểm ở phiên bản công thức hiện hành, giống
// lượt quét lúc worker khởi động. Chỉ xếp job: cần worker đang chạy để tính. `--user` giới hạn một người;
// `--force` xếp cả người đã có điểm ở phiên bản này (tính lại toàn bộ, an toàn vì upsert). Phiên bản lấy
// từ `ALGO_VERSION`, hoặc `KINETIQ_DEV_ALGO_VERSION` khi thử. Mã thoát 1 khi có người không xếp được.
import { parseArgs } from "node:util";
import { createDatabase } from "@kinetiq/db";
import { resolveHistoryAlgoVersion } from "../scores/history-algo-version.js";
import { startPendingHistoryRecomputes } from "../scores/history-recompute.js";
import { requireDatabaseUrl } from "./cli-args.js";
import { withSenderBoss } from "./sender-boss.js";

const USAGE = "scores:recompute-all -- [--user <id>] [--force]";

function parseRecomputeAllArgs(argv: readonly string[]): { userId?: string; force: boolean } {
  const args = argv.filter((a, i) => !(a === "--" && i === argv.indexOf("--")));
  const { values } = parseArgs({
    args,
    options: { user: { type: "string" }, force: { type: "boolean", default: false } },
    strict: true,
  });
  if (values.user !== undefined && !values.user.trim()) throw new Error(`--user không được rỗng. Cách dùng: ${USAGE}`);
  return { ...(values.user ? { userId: values.user } : {}), force: values.force };
}

async function main(): Promise<number> {
  const args = parseRecomputeAllArgs(process.argv.slice(2));
  const algoVersion = resolveHistoryAlgoVersion();
  const url = requireDatabaseUrl();
  const { db, pool } = createDatabase(url);
  try {
    console.log(`Tính lại lịch sử, algo_version ${algoVersion}${args.force ? " (--force)" : ""}…`);
    const outcomes = await withSenderBoss(url, "scores:recompute-all", (boss) =>
      startPendingHistoryRecomputes(db, boss, { algoVersion, ...args }),
    );
    if (outcomes.length === 0) {
      console.error(
        args.userId
          ? "Người dùng này không có kết nối nguồn đang hoạt động (hoặc không tồn tại), không xếp được gì."
          : "Không có người dùng nào có kết nối nguồn đang hoạt động.",
      );
      return args.userId ? 1 : 0;
    }
    outcomes.forEach((o, i) => {
      const who = `người ${i + 1}/${outcomes.length}`;
      switch (o.action) {
        case "started":
          console.log(`${who}: bắt đầu ${o.from}…${o.to}, ${o.batches} lô, job đầu ${o.jobId}`);
          break;
        case "exists":
          console.log(`${who}: lượt ${o.from}…${o.to} đã được xếp trước đó, không xếp lại`);
          break;
        case "skipped":
          console.log(`${who}: bỏ qua (${o.reason === "has-scores" ? `đã có điểm ở ${algoVersion}, dùng --force để tính lại` : "chưa có ngày dữ liệu"})`);
          break;
        case "failed":
          console.error(`${who}: không bắt đầu được: ${o.message}`);
          break;
      }
    });
    return outcomes.some((o) => o.action === "failed") ? 1 : 0;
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
