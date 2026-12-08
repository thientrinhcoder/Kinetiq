import { SyncCooldownErrorSchema, SyncRunSchema, SyncStatusSchema } from "../sync.js";

/** Vừa bấm "Đồng bộ ngay": job đã xếp hàng, phải chờ 5 phút cho lần kế tiếp. */
export const syncQueuedFixture = SyncRunSchema.parse({
  runId: "6f1c2a4e-3b7d-4c9a-8e21-5d0b9f7a1c32",
  source: "garmin",
  status: "queued",
  requestedAt: "2026-12-01T14:02:00+07:00",
  finishedAt: null,
  errorMessage: null,
  cooldownRemainingSec: 300,
  nextAllowedAt: "2026-12-01T14:07:00+07:00",
});

/** Lần đồng bộ xong, còn 2 phút 15 giây chờ. */
export const syncSucceededFixture = SyncRunSchema.parse({
  runId: "a3d9e5b1-7c42-4f08-9b6e-2e8c1d4f6a90",
  source: "garmin",
  status: "succeeded",
  requestedAt: "2026-12-01T14:02:00+07:00",
  finishedAt: "2026-12-01T14:04:45+07:00",
  errorMessage: null,
  cooldownRemainingSec: 135,
  nextAllowedAt: "2026-12-01T14:07:00+07:00",
});

/** Lần đồng bộ thất bại vì Garmin tạm từ chối. */
export const syncFailedFixture = SyncRunSchema.parse({
  runId: "c7b2f810-94ad-4e53-a1c6-0f3e8d2b5a47",
  source: "garmin",
  status: "failed",
  requestedAt: "2026-12-01T06:30:00+07:00",
  finishedAt: "2026-12-01T06:30:41+07:00",
  errorMessage: "Garmin tạm thời từ chối yêu cầu, hệ thống sẽ thử lại sau.",
  cooldownRemainingSec: 0,
  nextAllowedAt: "2026-12-01T06:35:00+07:00",
});

/** Trạng thái đồng bộ sau lần chạy thành công lúc 14:04. */
export const syncStatusIdleFixture = SyncStatusSchema.parse({
  source: "garmin",
  latestRun: syncSucceededFixture,
  lastSucceededAt: "2026-12-01T14:04:45+07:00",
  cooldownRemainingSec: 135,
  nextAllowedAt: "2026-12-01T14:07:00+07:00",
});

/** Bấm lại khi còn 4 phút 12 giây chờ. */
export const syncCooldownErrorFixture = SyncCooldownErrorSchema.parse({
  error: {
    code: "RATE_LIMITED",
    message: "Bạn vừa đồng bộ. Thử lại sau 04:12.",
    retryAfterSec: 252,
    nextAllowedAt: "2026-12-01T14:07:00+07:00",
  },
});
