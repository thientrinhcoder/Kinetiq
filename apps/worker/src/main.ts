// Tiến trình worker: dựng pg-boss và database bằng kinetiq_app, đăng ký mọi handler trong
// `handlers/index.ts`, tắt êm khi nhận SIGTERM/SIGINT (ngừng lấy job mới, chờ job đang chạy tối đa
// STOP_TIMEOUT_MS, đóng pool). Chạy: pnpm --filter @kinetiq/worker start (đọc apps/worker/.env).
import { pathToFileURL } from "node:url";
import { createDatabase, type DatabaseConnection } from "@kinetiq/db";
import type { PgBoss } from "pg-boss";
import { createBoss } from "./boss.js";
import { HANDLERS, type HandlerRegistration } from "./handlers/index.js";
import { assertQueuesExist } from "./queues.js";
import { resolveHistoryAlgoVersion } from "./scores/history-algo-version.js";
import { bossOverridesFor, handlersFor, isScheduleDisabled } from "./schedule/schedule-switch.js";
import { startPendingHistoryRecomputes } from "./scores/history-recompute.js";

/** Thời gian chờ job đang chạy xong khi tắt; hết hạn thì job hết hạn theo `expireInSeconds` và chạy lại. */
export const STOP_TIMEOUT_MS = 30_000;

export interface RunningWorker {
  boss: PgBoss;
  /** Kết nối `kinetiq_app` mà các handler dùng; đóng cùng `stop()`. */
  database: DatabaseConnection;
  /** Tắt êm: ngừng lấy job, chờ job đang chạy, đóng pool pg-boss và pool database. Gọi nhiều lần vẫn an toàn. */
  stop(): Promise<void>;
}

export async function startWorker(
  connectionString: string,
  handlers: readonly HandlerRegistration[] = HANDLERS,
  env: NodeJS.ProcessEnv = process.env,
): Promise<RunningWorker> {
  const scheduleDisabled = isScheduleDisabled(env);
  if (scheduleDisabled) {
    console.log("[worker] lịch đồng bộ đã tắt (KINETIQ_WORKER_DISABLE_SCHEDULE): không đăng ký lịch, không nhận job nhịp");
  }
  const boss = createBoss(connectionString, bossOverridesFor(scheduleDisabled));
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
    for (const handler of handlersFor(handlers, scheduleDisabled)) await handler.register({ boss, database });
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
  return { boss, database, stop: () => (stopping ??= stop()) };
}

async function main(): Promise<void> {
  const url = process.env.KINETIQ_DATABASE_URL;
  if (!url?.trim()) throw new Error("Thiếu KINETIQ_DATABASE_URL (xem apps/worker/.env.example)");
  const worker = await startWorker(url);
  console.log(`[worker] đã chạy, pid ${process.pid}, hàng đợi: ${handlersFor(HANDLERS, isScheduleDisabled()).map((h) => h.queue).join(", ")}`);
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
  await startHistoryRecomputeOnBoot(worker);
}

/**
 * Lúc khởi động, người có ngày dữ liệu mà chưa có điểm ở phiên bản công thức hiện hành thì được xếp
 * tính lại lịch sử (đổi `ALGO_VERSION` rồi khởi động lại worker là đủ). Lỗi chỉ ghi log: worker vẫn
 * phải chạy tiếp để xử lý job khác, và `scores:recompute-all` chạy lại được bằng tay.
 */
async function startHistoryRecomputeOnBoot(worker: RunningWorker): Promise<void> {
  try {
    const algoVersion = resolveHistoryAlgoVersion();
    const outcomes = await startPendingHistoryRecomputes(worker.database.db, worker.boss, { algoVersion });
    const started = outcomes.filter((o) => o.action === "started").length;
    console.log(`[worker] tính lại lịch sử v${algoVersion}: bắt đầu ${started}/${outcomes.length} người`);
    for (const outcome of outcomes) {
      if (outcome.action === "failed") console.error(`[worker] tính lại lịch sử không bắt đầu được: ${outcome.message}`);
    }
  } catch (error) {
    console.error("[worker] tính lại lịch sử không bắt đầu được:", error instanceof Error ? error.message : error);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error("[worker] không khởi động được:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
