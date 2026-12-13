// Lệnh `pnpm --filter @kinetiq/worker scores:recompute -- --user <id> --from YYYY-MM-DD --to YYYY-MM-DD`:
// tính lại điểm một người cho mọi ngày trong `[from, to]` ngay trong tiến trình (không qua hàng đợi), ghi
// bảng `scores` với `algo_version` hiện hành, in số ngày, số dòng ghi và xoá. Căng thẳng của các ngày đó được
// tính lại trước (Sẵn sàng tập đọc Căng thẳng hôm qua). Mã thoát 1 khi lỗi.
import { createDatabase } from "@kinetiq/db";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { recomputeUserStress } from "../derived/recompute-user-derived.js";
import { recomputeUserScores } from "../scores/recompute-user-scores.js";
import { parseCommonArgs, requireDatabaseUrl } from "./cli-args.js";

const USAGE = "scores:recompute -- --user <id> --from YYYY-MM-DD --to YYYY-MM-DD [--source garmin]";
const DAY_MS = 24 * 60 * 60 * 1000;

/** Các ngày `[from, to]`, tăng dần; ném lỗi tiếng Việt khi sai dạng hoặc `from > to`. */
function datesBetween(from: string, to: string): string[] {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  const valid = (d: string, ms: number) =>
    /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === d;
  if (!valid(from, start) || !valid(to, end)) throw new Error(`Ngày phải có dạng YYYY-MM-DD. Cách dùng: ${USAGE}`);
  if (start > end) throw new Error(`--from ${from} sau --to ${to}.`);
  const out: string[] = [];
  for (let ms = start; ms <= end; ms += DAY_MS) out.push(new Date(ms).toISOString().slice(0, 10));
  return out;
}

async function main(): Promise<number> {
  const args = parseCommonArgs(process.argv.slice(2), USAGE);
  const dates = datesBetween(args.from, args.to);
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    console.log(`Tính lại điểm ${args.userId} từ ${args.from} tới ${args.to} (${dates.length} ngày), algo_version ${ALGO_VERSION}…`);
    await recomputeUserStress(db, { userId: args.userId, dates }, { source: args.source });
    const result = await recomputeUserScores(db, { userId: args.userId, dates }, { source: args.source, log: () => undefined });
    console.table({
      ngay_tinh_lai: result.recomputedDays,
      dong_ghi: result.savedRows,
      dong_xoa: result.deletedRows,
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
