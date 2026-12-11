// Lệnh `pnpm --filter @kinetiq/worker scores:show -- --user <id> --date YYYY-MM-DD`: in JSON mọi dòng
// `scores` của người đó trong ngày (mọi kind, mọi `algo_version`), đọc dưới RLS của chính người đó.
// `user_id` được che trong đầu ra để dán vào evidence.
import { createDatabase } from "@kinetiq/db";
import { readScoresForDate } from "../scores/score-store.js";
import { parseStrainInputArgs, requireDatabaseUrl } from "./cli-args.js";

const USAGE = "scores:show -- --user <id> --date YYYY-MM-DD";
const MASKED_USER_ID = "<đã che>";

async function main(): Promise<number> {
  const args = parseStrainInputArgs(process.argv.slice(2), USAGE);
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    const rows = await readScoresForDate(db, args.userId, args.date);
    const shown = rows.map((r) => ({
      user_id: MASKED_USER_ID,
      score_date: r.scoreDate,
      kind: r.kind,
      algo_version: r.algoVersion,
      value: r.value,
      confidence: r.confidence,
      components: r.components,
      created_at: r.createdAt,
      updated_at: r.updatedAt,
    }));
    console.log(JSON.stringify({ date: args.date, rows: shown }, null, 2));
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
