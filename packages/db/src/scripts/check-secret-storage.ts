// Kiểm key nguồn và khoá AI được lưu mã hoá: tạo hai người dùng tạm A và B, lưu một key giả cho A rồi chứng minh
// bằng SQL rằng bản rõ không nằm trong `encrypted_key` hay bất kỳ cột text/json nào; đổi AAD hoặc chép
// bản mã sang dòng của B thì giải mã hỏng. Cuối cùng xoá hai người dùng tạm (cascade các dòng của họ).
// Chạy bằng role kinetiq_app (KINETIQ_DATABASE_URL) như API. Không in khoá ứng dụng, không in bản rõ.
// Thoát mã 1 khi một bước trượt hoặc lỗi.
// Chạy: pnpm --filter @kinetiq/db secrets:check (đọc `.env` gốc rồi `apps/api/.env`).
// Kịch bản manual test: `-- --keep` giữ lại dữ liệu tạm để đọc cột bằng SQL; biến
// KINETIQ_SECRETS_CHECK_FAKE_KEY (tuỳ chọn) đặt key giả để người kiểm tìm lại được bằng SQL.
import { randomBytes, randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { and, eq, inArray, sql } from "drizzle-orm";
import { createDatabase, type Database } from "../client.js";
import { aiKeyAad, readAiKey, readAiKeyInfo, saveAiKey } from "../ai-store.js";
import { user } from "../schema/auth.js";
import { aiKeys, sourceConnections, type DataSource } from "../schema/health.js";
import { decryptSecret, loadEncryptionKey, sourceKeyAad } from "../secret-cipher.js";
import { readSourceKey, saveSourceKey } from "../source-keys.js";
import { withUserContext, type UserTransaction } from "../with-user-context.js";

const SOURCE: DataSource = "garmin";
const FAKE_KEY_ENV = "KINETIQ_SECRETS_CHECK_FAKE_KEY";
const TEXT_TYPES = ["text", "character varying", "character", "json", "jsonb"];

interface Step {
  name: string;
  passed: boolean;
  evidence: string;
}

function step(name: string, passed: boolean, evidence: string): Step {
  return { name, passed, evidence };
}

function decryptFails(run: () => unknown): boolean {
  try {
    run();
    return false;
  } catch {
    return true;
  }
}

async function failsAsync(run: () => Promise<unknown>): Promise<boolean> {
  try {
    await run();
    return false;
  } catch {
    return true;
  }
}

/** Bản rõ ở ba dạng có thể bị lưu nhầm: UTF-8, base64, hex. */
function plainNeedles(plain: string): Buffer[] {
  const bytes = Buffer.from(plain, "utf8");
  return [bytes, Buffer.from(bytes.toString("base64"), "utf8"), Buffer.from(bytes.toString("hex"), "utf8")];
}

/** Số lần một trong `needles` xuất hiện trong `encrypted_key` hoặc `key_iv` của dòng của `userId`. */
async function countInKeyColumns(
  tx: UserTransaction,
  userId: string,
  needles: readonly Buffer[],
  table: "source_connections" | "ai_keys" = "source_connections",
) {
  let hits = 0;
  for (const needle of needles) {
    const result = await tx.execute<{ hits: number }>(sql`
      select count(*)::int as hits from ${sql.identifier(table)}
      where user_id = ${userId}
        and (position(${needle}::bytea in encrypted_key) > 0 or position(${needle}::bytea in key_iv) > 0)`);
    hits += result.rows[0]?.hits ?? 0;
  }
  return hits;
}

/** Quét mọi cột text, varchar, json, jsonb của schema `public` (dòng nhìn thấy dưới ngữ cảnh A). */
async function countPlainInTextColumns(tx: UserTransaction, plain: string) {
  const columns = await tx.execute<{ table_name: string; column_name: string }>(sql`
    select table_name, column_name from information_schema.columns
    where table_schema = 'public' and data_type in ${TEXT_TYPES}
    order by table_name, column_name`);
  const tables = new Set<string>();
  let hits = 0;
  for (const { table_name: table, column_name: column } of columns.rows) {
    tables.add(table);
    const result = await tx.execute<{ hits: number }>(sql`
      select count(*)::int as hits from ${sql.identifier(table)}
      where strpos(${sql.identifier(column)}::text, ${plain}) > 0`);
    hits += result.rows[0]?.hits ?? 0;
  }
  // Cả dòng của bảng giữ khoá ở dạng chữ (bytea thành hex `\x…`) cũng không được chứa bản rõ.
  for (const table of ["source_connections", "ai_keys"]) {
    const whole = await tx.execute<{ hits: number }>(sql`
      select count(*)::int as hits from ${sql.identifier(table)} t where strpos(t::text, ${plain}) > 0`);
    hits += whole.rows[0]?.hits ?? 0;
  }
  return { hits, columns: columns.rows.length, tables: tables.size };
}

async function createTempUsers(db: Database, ids: readonly string[]) {
  await db.insert(user).values(
    ids.map((id, index) => ({
      id,
      name: `Người kiểm tra mã hoá ${index === 0 ? "A" : "B"}`,
      email: `${id}@secrets-check.kinetiq.local`,
    })),
  );
}

async function runSteps(
  db: Database,
  key: Buffer,
  plain: string,
  userA: string,
  userB: string,
): Promise<Step[]> {
  const ctxA = { userId: userA, role: "member" as const };
  const ctxB = { userId: userB, role: "member" as const };
  const steps: Step[] = [];

  const first = await withUserContext(db, ctxA, async (tx) => {
    await saveSourceKey(tx, { userId: userA, source: SOURCE, apiKey: plain }, key);
    const [row] = await tx
      .select()
      .from(sourceConnections)
      .where(and(eq(sourceConnections.userId, userA), eq(sourceConnections.source, SOURCE)));
    if (!row) throw new Error("Không đọc được dòng source_connections vừa lưu của A");
    const keyHits = await countInKeyColumns(tx, userA, plainNeedles(plain));
    const text = await countPlainInTextColumns(tx, plain);
    // Đối chứng độ nhạy: cùng phép tìm phải thấy chuỗi chắc chắn có mặt.
    const controlKeyHits = await countInKeyColumns(tx, userA, [row.encryptedKey.subarray(4, 20)]);
    const controlText = await countPlainInTextColumns(tx, userA);
    const stored = await readSourceKey(tx, { userId: userA, source: SOURCE }, key);
    return { row, keyHits, text, stored, controlKeyHits, controlText };
  });
  const { row } = first;
  const expectedLength = Buffer.byteLength(plain, "utf8") + 16;
  steps.push(
    step(
      "Lưu key giả cho A: một dòng status 'unverified', last_checked_at null",
      row.status === "unverified" && row.lastCheckedAt === null,
      `status=${row.status}, last_checked_at=${row.lastCheckedAt === null ? "null" : "có giá trị"}`,
    ),
    step(
      "encrypted_key = bản mã ‖ tag 16 byte, key_iv 12 byte",
      row.encryptedKey.length === expectedLength && row.keyIv.length === 12,
      `length(encrypted_key)=${row.encryptedKey.length} (bản rõ ${expectedLength - 16} byte + 16), length(key_iv)=${row.keyIv.length}`,
    ),
    step(
      "encrypted_key, key_iv không chứa bản rõ (UTF-8, base64, hex)",
      first.keyHits === 0,
      `số lần khớp=${first.keyHits}`,
    ),
    step(
      "Không cột text/varchar/json/jsonb nào của schema public chứa bản rõ",
      first.text.hits === 0 && first.text.columns > 0,
      `đã quét ${first.text.columns} cột ở ${first.text.tables} bảng, số dòng khớp=${first.text.hits}`,
    ),
    step(
      "Đối chứng độ nhạy: phép tìm thấy 16 byte lấy từ chính bản mã và thấy user_id của A ở cột text",
      first.controlKeyHits > 0 && first.controlText.hits > 0,
      `khớp trong cột key=${first.controlKeyHits}, dòng khớp user_id=${first.controlText.hits}`,
    ),
    step(
      "readSourceKey của A giải mã ra đúng key đã lưu",
      first.stored?.apiKey === plain && first.stored.status === "unverified",
      first.stored ? `khớp=${first.stored.apiKey === plain}, độ dài=${first.stored.apiKey.length}` : "không có dòng",
    ),
  );

  const secret = { ciphertext: row.encryptedKey, iv: row.keyIv };
  steps.push(
    step(
      "Giải mã với AAD đổi nguồn hỏng",
      decryptFails(() => decryptSecret(secret, sourceKeyAad(userA, "apple-health"), key)),
      `AAD ${userA}:apple-health`,
    ),
    step(
      "Giải mã với AAD của người B hỏng",
      decryptFails(() => decryptSecret(secret, sourceKeyAad(userB, SOURCE), key)),
      `AAD ${userB}:${SOURCE}`,
    ),
    step(
      "Giải mã bằng khoá ứng dụng khác hỏng",
      decryptFails(() => decryptSecret(secret, sourceKeyAad(userA, SOURCE), randomBytes(32))),
      "khoá ngẫu nhiên 32 byte khác",
    ),
  );

  const copied = await withUserContext(db, ctxB, async (tx) => {
    const visible = await tx.select({ id: sourceConnections.id }).from(sourceConnections);
    await tx.insert(sourceConnections).values({
      userId: userB,
      source: SOURCE,
      encryptedKey: row.encryptedKey,
      keyIv: row.keyIv,
    });
    const failed = await failsAsync(() => readSourceKey(tx, { userId: userB, source: SOURCE }, key));
    return { visibleBeforeCopy: visible.length, failed };
  });
  steps.push(
    step(
      "B không thấy dòng của A (RLS)",
      copied.visibleBeforeCopy === 0,
      `số dòng B thấy trước khi chép=${copied.visibleBeforeCopy}`,
    ),
    step(
      "Bản mã của A chép sang dòng của B: readSourceKey của B hỏng",
      copied.failed,
      "AAD gắn user_id nên tag không khớp",
    ),
  );

  const resaved = await withUserContext(db, ctxA, async (tx) => {
    await saveSourceKey(tx, { userId: userA, source: SOURCE, apiKey: plain }, key);
    return tx
      .select({ keyIv: sourceConnections.keyIv })
      .from(sourceConnections)
      .where(eq(sourceConnections.userId, userA));
  });
  steps.push(
    step(
      "Lưu lại cùng nguồn: vẫn một dòng, IV mới",
      resaved.length === 1 && resaved[0] !== undefined && !resaved[0].keyIv.equals(row.keyIv),
      `số dòng=${resaved.length}, IV đổi=${resaved[0] ? !resaved[0].keyIv.equals(row.keyIv) : "không rõ"}`,
    ),
  );
  return steps;
}

/** Khoá AI riêng (`ai_keys`): cùng cách mã hoá, AAD gắn người và hãng, và vai trò admin cũng không đọc được dòng. */
async function runAiKeySteps(db: Database, key: Buffer, userA: string, userB: string): Promise<Step[]> {
  const plain = `fake-ai-key-${randomBytes(24).toString("base64url")}`;
  const stored = await withUserContext(db, { userId: userA, role: "member" }, async (tx) => {
    await saveAiKey(tx, { userId: userA, provider: "anthropic", model: "claude-sonnet-5-6", apiKey: plain }, key);
    const [row] = await tx.select().from(aiKeys).where(eq(aiKeys.userId, userA));
    if (!row) throw new Error("Không đọc được dòng ai_keys vừa lưu của A");
    return {
      row,
      keyHits: await countInKeyColumns(tx, userA, plainNeedles(plain), "ai_keys"),
      controlHits: await countInKeyColumns(tx, userA, [row.encryptedKey.subarray(4, 20)], "ai_keys"),
      text: await countPlainInTextColumns(tx, plain),
      info: await readAiKeyInfo(tx, userA),
      read: await readAiKey(tx, userA, key),
    };
  });
  const secret = { ciphertext: stored.row.encryptedKey, iv: stored.row.keyIv };
  const adminRows = await withUserContext(db, { userId: userB, role: "admin" }, (tx) =>
    tx.select({ userId: aiKeys.userId }).from(aiKeys).where(eq(aiKeys.userId, userA)),
  );
  const copyFails = await withUserContext(db, { userId: userB, role: "member" }, async (tx) => {
    await tx.insert(aiKeys).values({ ...stored.row, userId: userB });
    return failsAsync(() => readAiKey(tx, userB, key));
  });
  return [
    step(
      "Khoá AI: ai_keys không chứa bản rõ ở cột mã hoá, cột chữ hay cả dòng",
      stored.keyHits === 0 && stored.text.hits === 0 && stored.controlHits > 0,
      `cột key=${stored.keyHits}, cột chữ=${stored.text.hits} (đã quét ${stored.text.columns} cột), đối chứng bản mã=${stored.controlHits}`,
    ),
    step(
      "Khoá AI: phần được hiện chỉ có bốn ký tự cuối, đọc lại ra đúng khoá",
      stored.info?.last4 === plain.slice(-4) && !JSON.stringify(stored.info).includes(plain) && stored.read?.apiKey === plain,
      `độ dài last4=${stored.info?.last4.length}, khớp=${stored.read?.apiKey === plain}`,
    ),
    step(
      "Khoá AI: giải mã với AAD của hãng khác hoặc người khác đều hỏng",
      decryptFails(() => decryptSecret(secret, aiKeyAad(userA, "openai"), key)) &&
        decryptFails(() => decryptSecret(secret, aiKeyAad(userB, "anthropic"), key)),
      "AAD gắn user_id và provider",
    ),
    step("Khoá AI: bản mã của A chép sang dòng của B thì B không đọc được", copyFails, "tag không khớp"),
    step("Khoá AI: vai trò admin không thấy dòng ai_keys của A", adminRows.length === 0, `số dòng=${adminRows.length}`),
  ];
}

async function cleanup(db: Database, ids: string[]): Promise<Step> {
  await db.delete(user).where(inArray(user.id, ids));
  let remaining = 0;
  for (const userId of ids) {
    const rows = await withUserContext(db, { userId, role: "member" }, (tx) =>
      tx.select({ id: sourceConnections.id }).from(sourceConnections),
    );
    const aiRows = await withUserContext(db, { userId, role: "member" }, (tx) => tx.select({ id: aiKeys.userId }).from(aiKeys));
    remaining += rows.length + aiRows.length;
  }
  const users = await db.select({ id: user.id }).from(user).where(inArray(user.id, ids));
  return step(
    "Dọn dữ liệu tạm: xoá hai người dùng, cascade dòng source_connections và ai_keys",
    remaining === 0 && users.length === 0,
    `user còn lại=${users.length}, dòng khoá còn lại=${remaining}`,
  );
}

/** Chạy toàn bộ kiểm tra, in từng bước; trả `true` khi mọi bước đạt. */
export async function runSecretStorageCheck(
  env: NodeJS.ProcessEnv = process.env,
  options: { keep?: boolean } = {},
): Promise<boolean> {
  const url = env.KINETIQ_DATABASE_URL?.trim();
  if (!url) throw new Error("Thiếu KINETIQ_DATABASE_URL (xem apps/api/.env.example)");
  const key = loadEncryptionKey(env);
  // Key giả (mặc định ngẫu nhiên mỗi lần chạy), không phải key Garmin thật và không được in.
  const plain = env[FAKE_KEY_ENV]?.trim() || `fake-garmin-key-${randomBytes(24).toString("base64url")}`;

  const run = randomUUID();
  const userA = `secrets-check-a-${run}`;
  const userB = `secrets-check-b-${run}`;
  const { db, pool } = createDatabase(url);
  const steps: Step[] = [];
  try {
    await createTempUsers(db, [userA, userB]);
    try {
      steps.push(...(await runSteps(db, key, plain, userA, userB)));
      steps.push(...(await runAiKeySteps(db, key, userA, userB)));
    } catch (error) {
      steps.push(step("Chạy các bước kiểm tra", false, error instanceof Error ? error.message : String(error)));
    } finally {
      if (!options.keep) steps.push(await cleanup(db, [userA, userB]));
    }
  } finally {
    await pool.end();
  }

  console.log(`Người dùng tạm: A=${userA}, B=${userB}; nguồn=${SOURCE}`);
  for (const { name, passed, evidence } of steps) {
    console.log(`${passed ? "ĐẠT  " : "TRƯỢT"} ${name} | ${evidence}`);
  }
  if (options.keep) {
    console.log(
      `--keep: giữ dữ liệu tạm. Xoá sau khi kiểm: delete from "user" where id in ('${userA}', '${userB}');`,
    );
  }
  const failed = steps.filter((item) => !item.passed).length;
  console.log(
    failed === 0
      ? `secrets:check ĐẠT ${steps.length}/${steps.length} bước; khoá ứng dụng và bản rõ không được in`
      : `secrets:check TRƯỢT ${failed}/${steps.length} bước`,
  );
  return failed === 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = (await runSecretStorageCheck(process.env, { keep: process.argv.includes("--keep") })) ? 0 : 1;
  } catch (error) {
    console.error(`secrets:check lỗi: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
