import { ConnectionCheckResultSchema, SourceConnectionSchema } from "../sources.js";

/** Chưa dán key Garmin. */
export const garminNotConnectedFixture = SourceConnectionSchema.parse({
  source: "garmin",
  status: "not_connected",
  lastCheckedAt: null,
  lastSyncedAt: null,
  errorCode: null,
  historyBackfill: null,
});

/** Key vừa kiểm tra xong, đang nạp lịch sử (12/28 ngày). */
export const garminBackfillingFixture = SourceConnectionSchema.parse({
  source: "garmin",
  status: "active",
  lastCheckedAt: "2026-12-08T21:14:05+07:00",
  lastSyncedAt: null,
  errorCode: null,
  historyBackfill: { status: "running", daysLoaded: 12, daysTotal: 28 },
});

/** Đã kết nối và đồng bộ xong. */
export const garminActiveFixture = SourceConnectionSchema.parse({
  source: "garmin",
  status: "active",
  lastCheckedAt: "2026-12-08T21:14:05+07:00",
  lastSyncedAt: "2026-12-08T22:00:41+07:00",
  errorCode: null,
  historyBackfill: { status: "done", daysLoaded: 28, daysTotal: 28 },
});

/** Key từng chạy, nay hết hạn: cần nhập lại. */
export const garminNeedsReauthFixture = SourceConnectionSchema.parse({
  source: "garmin",
  status: "needs_reauth",
  lastCheckedAt: "2026-12-08T06:00:12+07:00",
  lastSyncedAt: "2026-12-07T22:00:38+07:00",
  errorCode: "KEY_EXPIRED",
  historyBackfill: { status: "done", daysLoaded: 28, daysTotal: 28 },
});

/** "Kiểm tra kết nối" thành công. */
export const garminCheckOkFixture = ConnectionCheckResultSchema.parse({
  ok: true,
  errorCode: null,
  message: null,
  checkedAt: "2026-12-08T21:14:05+07:00",
  connection: garminBackfillingFixture,
});

/** Key sai: Garmin từ chối khi đổi key lấy token. */
export const garminCheckInvalidKeyFixture = ConnectionCheckResultSchema.parse({
  ok: false,
  errorCode: "INVALID_KEY",
  message:
    "Garmin không nhận key này. Hãy mở Garmin Connect, tạo key mới ở mục Personal API rồi dán lại toàn bộ key.",
  checkedAt: "2026-12-08T21:12:47+07:00",
  connection: {
    source: "garmin",
    status: "invalid",
    lastCheckedAt: "2026-12-08T21:12:47+07:00",
    lastSyncedAt: null,
    errorCode: "INVALID_KEY",
    historyBackfill: null,
  },
});
