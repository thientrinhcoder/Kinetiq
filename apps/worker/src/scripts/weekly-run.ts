// Lệnh `pnpm --filter @kinetiq/worker weekly:run -- --user <email hoặc id> --week YYYY-MM-DD`: dựng và lưu tổng kết
// tuần bắt đầu Thứ Hai `--week` ngay trong tiến trình (không qua hàng đợi, không chờ Chủ nhật), upsert theo
// `(user_id, week_start)` nên chạy lại không thêm dòng. In tổng kết và chữ tin. Mã thoát 1 khi lỗi.
import { parseArgs } from "node:util";
import { createDatabase, user } from "@kinetiq/db";
import { eq, or } from "drizzle-orm";
import { assertWeekStart, generateWeeklySummary } from "../weekly/weekly-summary-store.js";
import { requireDatabaseUrl } from "./cli-args.js";

const USAGE = "weekly:run -- --user <email hoặc id> --week YYYY-MM-DD (Thứ Hai)";

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  const args = argv.filter((a, i) => !(a === "--" && i === argv.indexOf("--")));
  const { values } = parseArgs({ args, options: { user: { type: "string" }, week: { type: "string" } }, strict: true });
  if (!values.user?.trim() || !values.week) throw new Error(`Thiếu tham số. Cách dùng: ${USAGE}`);
  assertWeekStart(values.week);
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    // Bảng `user` không bật RLS: tra mã người dùng theo email hoặc id.
    const [found] = await db
      .select({ id: user.id })
      .from(user)
      .where(or(eq(user.email, values.user.trim()), eq(user.id, values.user.trim())));
    if (!found) throw new Error(`Không tìm thấy người dùng "${values.user}".`);
    const summary = await generateWeeklySummary(db, found.id, values.week);
    const { messageText, ...rest } = summary;
    console.log(JSON.stringify(rest, null, 2));
    console.log(`\n--- messageText ---\n${messageText}`);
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
