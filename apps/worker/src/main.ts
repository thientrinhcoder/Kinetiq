// Tiến trình worker: dựng pg-boss và database bằng kinetiq_app, đăng ký mọi handler trong
// `handlers/index.ts`, tắt êm khi nhận SIGTERM/SIGINT (ngừng lấy job mới, chờ job đang chạy tối đa
// STOP_TIMEOUT_MS, đóng pool). Chạy: pnpm --filter @kinetiq/worker start (đọc apps/worker/.env).
import { pathToFileURL } from "node:url";
import { createDatabase } from "@kinetiq/db";
import type { PgBoss } from "pg-boss";
import { createBoss } from "./boss.js";
import { HANDLERS, type HandlerRegistration } from "./handlers/index.js";
import { assertQueuesExist } from "./queues.js";

/** Thời gian chờ job đang chạy xong khi tắt; hết hạn thì job hết hạn theo `expireInSeconds` và chạy lại. */
export const STOP_TIMEOUT_MS = 30_000;

export interface RunningWorker {
  boss: PgBoss;
  /** Tắt êm: ngừng lấy job, chờ job đang chạy, đóng pool pg-boss và pool database. Gọi nhiều lần vẫn an toàn. */
  stop(): Promise<void>;
}

export async function startWorker(
  connectionString: string,
  handlers: readonly HandlerRegistration[] = HANDLERS,
): Promise<RunningWorker> {
  const boss = createBoss(connectionString);
  boss.on("error", (error) => console.error("[worker] pg-boss lỗi:", error.message));
  const database = createDatabase(connectionString);
  try {
    await boss.start().catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      // migrate: false nên pg-boss chỉ kiểm schema: chưa cài hoặc cũ hơn bản đang dùng thì báo cách sửa.
      if (/pg-boss|schema/i.test(message)) {
        throw new Error(`${message}. Chạy pnpm --filter @kinetiq/worker queue:migrate (kinetiq_owner)`, { cause: error });
      }
      throw error;
    });
    await assertQueuesExist(boss, handlers.map((h) => h.queue));
    for (const handler of handlers) await handler.register({ boss, database });
  } catch (error) {
    await boss.stop({ graceful: false }).catch(() => undefined);
    await database.pool.end().catch(() => undefined);
    throw error;
  }

  let stopping: Promise<void> | undefined;
  const stop = async () => {
    await boss.stop({ graceful: true, timeout: STOP_TIMEOUT_MS });
    await database.pool.end();
  };
  return { boss, stop: () => (stopping ??= stop()) };
}

async function main(): Promise<void> {
  const url = process.env.KINETIQ_DATABASE_URL;
  if (!url?.trim()) throw new Error("Thiếu KINETIQ_DATABASE_URL (xem apps/worker/.env.example)");
  const worker = await startWorker(url);
  console.log(`[worker] đã chạy, pid ${process.pid}, hàng đợi: ${HANDLERS.map((h) => h.queue).join(", ")}`);
  for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.once(signal, () => {
      console.log(`[worker] nhận ${signal}, đang tắt êm`);
      worker.stop().then(
        () => process.exit(0),
        (error: unknown) => {
          console.error("[worker] tắt lỗi:", error);
          process.exit(1);
        },
      );
    });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error("[worker] không khởi động được:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
