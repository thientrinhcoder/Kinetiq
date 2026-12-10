import type { DatabaseConnection } from "@kinetiq/db";
import type { PgBoss, WorkHandler, WorkOptions } from "pg-boss";

/** Thứ handler cần lúc chạy: boss để gửi job tiếp (ví dụ lịch gửi `sync-user`), database `kinetiq_app`. */
export interface WorkerDeps {
  boss: PgBoss;
  database: DatabaseConnection;
}

/** Một handler đăng ký với worker: hàng đợi, tuỳ chọn `work`, và hàm dựng handler từ `WorkerDeps`. */
export interface HandlerRegistration {
  queue: string;
  /** Gọi `boss.work` cho hàng đợi này; trả id worker của pg-boss. */
  register(deps: WorkerDeps): Promise<string>;
}

/**
 * Khai báo handler cho một hàng đợi. Mỗi luồng giữ handler trong tệp của mình dưới `src/handlers/`
 * và chỉ thêm một dòng vào `handlers/index.ts`.
 */
export function defineHandler<T extends object>(
  queue: string,
  options: WorkOptions,
  create: (deps: WorkerDeps) => WorkHandler<T>,
): HandlerRegistration {
  return { queue, register: (deps) => deps.boss.work<T>(queue, options, create(deps)) };
}

/** Handler giữ chỗ: ném lỗi để job thành `failed` kèm lý do, không lặng lẽ đánh dấu xong. */
export function notImplemented(queue: string, story: string): WorkHandler<object> {
  return async () => {
    throw new Error(`Hàng đợi ${queue} chưa có handler (${story})`);
  };
}
