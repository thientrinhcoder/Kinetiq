// PgBoss chỉ gửi job (không `work`, không lịch, không bảo trì) cho lệnh dev chạy `syncUser` trong
// tiến trình: ngày có dữ liệu đổi được xếp `recompute-scores` như khi chạy qua worker.
import type { PgBoss } from "pg-boss";
import { createBoss } from "../boss.js";

export async function withSenderBoss<T>(url: string, label: string, run: (boss: PgBoss) => Promise<T>): Promise<T> {
  const boss = createBoss(url, { schedule: false, supervise: false });
  boss.on("error", (error) => console.error(`[${label}] pg-boss lỗi:`, error.message));
  try {
    await boss.start().catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`${message}. Chạy pnpm --filter @kinetiq/worker queue:migrate (kinetiq_owner)`, { cause: error });
    });
    return await run(boss);
  } finally {
    await boss.stop({ graceful: false }).catch(() => undefined);
  }
}
