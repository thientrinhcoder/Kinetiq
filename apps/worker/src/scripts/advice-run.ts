// Lệnh `pnpm --filter @kinetiq/worker advice:run -- --user <email hoặc id> --date YYYY-MM-DD [--print]`: sinh và lưu
// lời khuyên buổi sáng của một ngày ngay trong tiến trình (không qua hàng đợi, không chờ lượt đồng bộ buổi sáng).
// Upsert theo `(user_id, date, 'morning')` và `(user_id, date, code)` nên chạy lại không thêm dòng. Mặc định chỉ in
// nguồn, lý do dùng bản luật và mã cảnh báo; `--print` in thêm lời khuyên và chữ tin Telegram ra màn hình (không ghi
// log). Có `ANTHROPIC_API_KEY` thì gọi Claude. Mã thoát 1 khi lỗi.
import { parseArgs } from "node:util";
import { createAdviceWriter, readAdviceWriterConfig, renderMorningMessage } from "@kinetiq/agent";
import { createDatabase, user, withUserContext } from "@kinetiq/db";
import { eq, or } from "drizzle-orm";
import { readMorningAdvice } from "../advice/advice-store.js";
import { generateMorningAdvice } from "../advice/morning-advice.js";
import { assertGenerateAdviceJob } from "../queues.js";
import { requireDatabaseUrl } from "./cli-args.js";

const USAGE = "advice:run -- --user <email hoặc id> --date YYYY-MM-DD [--print]";

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  const args = argv.filter((a, i) => !(a === "--" && i === argv.indexOf("--")));
  const { values } = parseArgs({
    args,
    options: { user: { type: "string" }, date: { type: "string" }, print: { type: "boolean", default: false } },
    strict: true,
  });
  if (!values.user?.trim() || !values.date) throw new Error(`Thiếu tham số. Cách dùng: ${USAGE}`);
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    // Bảng `user` không bật RLS: tra mã người dùng theo email hoặc id.
    const [found] = await db
      .select({ id: user.id })
      .from(user)
      .where(or(eq(user.email, values.user.trim()), eq(user.id, values.user.trim())));
    if (!found) throw new Error(`Không tìm thấy người dùng "${values.user}".`);
    const job = { userId: found.id, date: values.date };
    assertGenerateAdviceJob(job);
    const result = await generateMorningAdvice(db, job.userId, job.date, {
      writer: createAdviceWriter(readAdviceWriterConfig()),
      log: (message) => console.warn(message),
    });
    console.table({
      ngay: result.date,
      nguon: result.source,
      ly_do_ban_luat: result.fallback ?? "",
      canh_bao: result.alerts.join(", "),
      du_lieu: result.dataStatus,
      bo_ghi: result.skipped ?? "",
    });
    if (values.print) {
      const stored = await withUserContext(db, { userId: job.userId, role: "member" }, (tx) =>
        readMorningAdvice(tx, job.userId, job.date),
      );
      if (stored) console.log(`${JSON.stringify(stored.advice, null, 2)}\n\n--- tin Telegram ---\n${renderMorningMessage(stored.advice)}`);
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
