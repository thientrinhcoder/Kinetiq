// Tệp kiểm kiểu: không chạy lúc runtime, chỉ để `pnpm typecheck` hỏng khi lớp API mất kiểu.
// Mỗi `@ts-expect-error` phải thật sự gặp lỗi; nếu kiểu bị nới lỏng, chỉ thị thừa làm tsc báo lỗi.
import type { HealthResponse, SyncRun, SyncStatus, TodayResponse } from "@kinetiq/contracts";
import type { ApiClient } from "./client";
import { endpoints } from "./endpoints";

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
function assertType<T extends true>(): T | undefined {
  return undefined;
}

export async function typeChecks(api: ApiClient): Promise<void> {
  // Kết quả suy ra đúng từ schema phản hồi.
  const health = await api.call(endpoints.health);
  assertType<Equal<typeof health, HealthResponse>>();
  const today = await api.call(endpoints.today, { searchParams: { date: "2026-12-01" } });
  assertType<Equal<typeof today, TodayResponse>>();
  const run = await api.call(endpoints.sync, { body: { source: "garmin" } });
  assertType<Equal<typeof run, SyncRun>>();
  void run.cooldownRemainingSec;
  const status = await api.call(endpoints.syncStatus);
  assertType<Equal<typeof status, SyncStatus>>();
  void status.lastSucceededAt;
  const polled = await api.call(endpoints.syncRun(run.runId));
  assertType<Equal<typeof polled, SyncRun>>();
  void polled.status;

  // @ts-expect-error trường không tồn tại trong HealthResponse
  void health.uptimeSeconds;
  // @ts-expect-error trường không tồn tại trong TodayResponse
  void today.scores.readiness;

  // @ts-expect-error thân sai kiểu: source chỉ nhận "garmin"
  await api.call(endpoints.sync, { body: { source: "fitbit" } });
  // @ts-expect-error thiếu thân bắt buộc của POST /api/sync
  await api.call(endpoints.sync);
  // @ts-expect-error GET /api/sync/status không nhận thân
  await api.call(endpoints.syncStatus, { body: { source: "garmin" } });
  // @ts-expect-error GET /api/health không nhận thân
  await api.call(endpoints.health, { body: { source: "garmin" } });
}
