// Lệnh `pnpm --filter @kinetiq/worker raw-payloads:scrub [-- --dry-run]`: dọn một lần các bản thô buổi tập
// (`activities-search`, `activity-detail:<id>`) đã lưu trước khi adapter lọc vị trí. Bỏ mọi khoá trong
// `LOCATION_KEYS` (toạ độ, `locationName`, đường chạy, `activityImages`) bằng đúng `stripLocationFields` của
// adapter, rồi tính lại `payload_hash` bằng `canonicalHash` như lúc đồng bộ. Chuẩn hoá không đọc các khoá
// này nên bảng chuẩn hoá không đổi. Chạy lại không đổi gì (0 dòng đổi). Chỉ in số dòng, không in nội dung
// payload hay mã người dùng. `--dry-run`: đếm số dòng sẽ đổi, không ghi.
// Bắt buộc chạy trước lần deploy beta có E5; sao lưu database (`pg_dump`) trước khi chạy không `--dry-run`.
import { parseArgs } from "node:util";
import { createDatabase, rawPayloads, withUserContext, type Database } from "@kinetiq/db";
import { ACTIVITY_DETAIL_ENDPOINT_PREFIX, stripLocationFields } from "@kinetiq/sources";
import { and, asc, eq, gt, like, or, sql } from "drizzle-orm";
import { canonicalHash, canonicalJson } from "../sync/canonical-json.js";
import { requireDatabaseUrl } from "./cli-args.js";

const USAGE = "raw-payloads:scrub -- [--dry-run]";
/** Số bản thô đọc mỗi lượt để không nạp hết payload của một người vào bộ nhớ. */
const BATCH_SIZE = 200;
/**
 * Ngữ cảnh chỉ để liệt kê người có bản thô buổi tập: policy SELECT cho `admin` đọc mọi dòng. Không ghi gì
 * trong ngữ cảnh này; ghi đi qua ngữ cảnh `member` của chính chủ dòng (policy UPDATE chỉ cho chính mình).
 */
const LIST_CONTEXT = { userId: "raw-payloads-scrub", role: "admin" } as const;

const activityEndpoints = or(
  eq(rawPayloads.endpoint, "activities-search"),
  like(rawPayloads.endpoint, `${ACTIVITY_DETAIL_ENDPOINT_PREFIX}%`),
);

interface UserOutcome {
  scanned: number;
  changed: number;
}

function parseScrubArgs(argv: readonly string[]): { dryRun: boolean } {
  const args = argv.filter((a, i) => !(a === "--" && i === argv.indexOf("--")));
  try {
    const { values } = parseArgs({ args, options: { "dry-run": { type: "boolean", default: false } }, strict: true });
    return { dryRun: values["dry-run"] };
  } catch {
    throw new Error(`Tham số không hợp lệ. Cách dùng: ${USAGE}`);
  }
}

async function listOwners(db: Database): Promise<string[]> {
  const rows = await withUserContext(db, LIST_CONTEXT, (tx) =>
    tx.selectDistinct({ userId: rawPayloads.userId }).from(rawPayloads).where(activityEndpoints).orderBy(asc(rawPayloads.userId)),
  );
  return rows.map((r) => r.userId);
}

/** Dọn bản thô buổi tập của một người trong một transaction; lỗi giữa chừng huỷ cả phần của người đó. */
async function scrubOwner(db: Database, userId: string, dryRun: boolean): Promise<UserOutcome> {
  return withUserContext(db, { userId, role: "member" }, async (tx) => {
    const outcome: UserOutcome = { scanned: 0, changed: 0 };
    let afterId: string | null = null;
    for (;;) {
      const batch: Array<{ id: string; payload: unknown }> = await tx
        .select({ id: rawPayloads.id, payload: rawPayloads.payload })
        .from(rawPayloads)
        .where(and(eq(rawPayloads.userId, userId), activityEndpoints, afterId === null ? undefined : gt(rawPayloads.id, afterId)))
        .orderBy(asc(rawPayloads.id))
        .limit(BATCH_SIZE);
      if (batch.length === 0) return outcome;
      for (const row of batch) {
        outcome.scanned += 1;
        const scrubbed = stripLocationFields(row.payload);
        if (canonicalJson(scrubbed) === canonicalJson(row.payload)) continue;
        outcome.changed += 1;
        if (dryRun) continue;
        await tx
          .update(rawPayloads)
          .set({ payload: scrubbed, payloadHash: canonicalHash(scrubbed), updatedAt: sql`now()` })
          .where(and(eq(rawPayloads.userId, userId), eq(rawPayloads.id, row.id)));
      }
      afterId = batch[batch.length - 1]!.id;
    }
  });
}

async function main(): Promise<number> {
  const { dryRun } = parseScrubArgs(process.argv.slice(2));
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    console.log(`Dọn toạ độ, địa danh, đường chạy, ảnh trong bản thô buổi tập${dryRun ? " (--dry-run, không ghi)" : ""}…`);
    const owners = await listOwners(db);
    let scanned = 0;
    let changed = 0;
    for (const [i, userId] of owners.entries()) {
      const outcome = await scrubOwner(db, userId, dryRun);
      scanned += outcome.scanned;
      changed += outcome.changed;
      console.log(
        `người ${i + 1}/${owners.length}: ${outcome.scanned} bản thô buổi tập, ${outcome.changed} dòng ${dryRun ? "sẽ đổi" : "đã đổi"}`,
      );
    }
    console.log(
      `Tổng: ${owners.length} người, ${scanned} bản thô buổi tập, ${changed} dòng ${dryRun ? "sẽ đổi" : "đã đổi"}.`,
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
