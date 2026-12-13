// Lệnh `pnpm --filter @kinetiq/worker derived:recompute -- --user <email hoặc id> --from YYYY-MM-DD [--source garmin]`:
// tính lại Căng thẳng mọi ngày `[from, hôm nay]` và Năng lượng tuần tự từ `from` tới hôm nay ngay trong tiến
// trình (không qua hàng đợi), ghi `derived_days` với `algo_version` hiện hành, in số dòng ghi, xoá và ngày
// không qua schema. Cần điểm (`scores:recompute`) của khoảng đó trước để Năng lượng đọc được Hồi phục.
// Mã thoát 1 khi lỗi hoặc có ngày không qua schema.
import { parseArgs } from "node:util";
import { createDatabase, dataSources, user, type DataSource } from "@kinetiq/db";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { eq, or } from "drizzle-orm";
import { shiftDate } from "../derived/derived-compute.js";
import { fullRangeInput, recomputeUserDerived } from "../derived/recompute-user-derived.js";
import { requireDatabaseUrl } from "./cli-args.js";

const USAGE = "derived:recompute -- --user <email hoặc id> --from YYYY-MM-DD [--source garmin]";

async function main(): Promise<number> {
  const argv = process.argv.slice(2);
  const args = argv.filter((a, i) => !(a === "--" && i === argv.indexOf("--")));
  const { values } = parseArgs({
    args,
    options: { user: { type: "string" }, from: { type: "string" }, source: { type: "string", default: "garmin" } },
    strict: true,
  });
  if (!values.user?.trim() || !values.from) throw new Error(`Thiếu tham số. Cách dùng: ${USAGE}`);
  shiftDate(values.from, 0);
  if (!dataSources.includes(values.source as DataSource)) {
    throw new Error(`Nguồn "${values.source}" chưa được hỗ trợ (chỉ: ${dataSources.join(", ")}).`);
  }
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    // Bảng `user` không bật RLS: tra mã người dùng theo email hoặc id.
    const [found] = await db
      .select({ id: user.id })
      .from(user)
      .where(or(eq(user.email, values.user.trim()), eq(user.id, values.user.trim())));
    if (!found) throw new Error(`Không tìm thấy người dùng "${values.user}".`);
    const input = fullRangeInput(found.id, values.from);
    console.log(`Tính lại Căng thẳng và Năng lượng ${found.id} từ ${values.from} tới hôm nay, algo_version ${ALGO_VERSION}…`);
    const started = Date.now();
    const r = await recomputeUserDerived(db, input, { source: values.source as DataSource });
    if (!r.range) {
      console.log("Chưa có mẫu nhịp tim nào: không ghi gì.");
      return 0;
    }
    console.log(`Khoảng tính ${r.range.begin} … ${r.range.today} trong ${Date.now() - started} ms`);
    console.table({
      stress: { ngay_co_so: r.stress.days, dong_ghi: r.stress.written, dong_xoa: r.stress.deleted },
      energy: { ngay_co_so: r.energy.days, dong_ghi: r.energy.written, dong_xoa: r.energy.deleted },
    });
    for (const bad of r.invalid) console.error(`Không qua schema: ${bad.kind} ${bad.date}: ${bad.message}`);
    return r.invalid.length > 0 ? 1 : 0;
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
