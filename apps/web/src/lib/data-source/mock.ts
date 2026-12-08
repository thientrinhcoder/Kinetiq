import type { ConnectionCheckResult, SourceConnection, SourceErrorCode } from "@kinetiq/contracts";
import {
  garminActiveFixture,
  garminBackfillingFixture,
  garminCheckInvalidKeyFixture,
  garminNeedsReauthFixture,
  garminNotConnectedFixture,
  healthOkFixture,
  rateLimitedErrorFixture,
  syncFailedFixture,
  syncQueuedFixture,
  todayLearningFixture,
  todayReadyFixture,
} from "@kinetiq/contracts/fixtures";
import { ApiClientError } from "@/lib/api";
import type { MockScenario } from "./config";
import type { DataSource } from "./types";

export interface MockDataSourceOptions {
  scenario?: MockScenario;
  /** Độ trễ giả lập mỗi lần gọi, để thấy trạng thái đang tải. Mặc định 0. */
  delayMs?: number;
}

/** Số giây chờ giả lập cho kịch bản 429. */
export const MOCK_RETRY_AFTER_SEC = 120;

/**
 * Tiền tố key mẫu (không phân biệt hoa thường) quyết định kết quả của `connectGarmin` ở chế độ mock.
 * Key khác (đủ 20 ký tự) được coi là đúng và bắt đầu nạp lịch sử 0/28 ngày.
 */
export const MOCK_GARMIN_KEY_PREFIXES = {
  invalidKey: "sai",
  upstreamUnavailable: "ban",
  rateLimited: "gioi-han",
  serverError: "loi",
} as const;

/** Thời gian giả lập một lần Kinetiq hỏi Garmin, để thấy màn "Đang kiểm tra". */
export const MOCK_GARMIN_CHECK_MS = 1200;
/** Trong lúc nạp lịch sử, mock nạp thêm `MOCK_GARMIN_BACKFILL_STEP_DAYS` ngày sau mỗi `MOCK_GARMIN_BACKFILL_STEP_MS`. */
export const MOCK_GARMIN_BACKFILL_STEP_DAYS = 4;
export const MOCK_GARMIN_BACKFILL_STEP_MS = 3000;

const MOCK_CHECK_MESSAGES: Record<SourceErrorCode, string> = {
  INVALID_KEY: garminCheckInvalidKeyFixture.message ?? "Garmin không nhận key này.",
  KEY_EXPIRED: "Key Garmin đã hết hạn. Hãy tạo key mới trên Garmin Connect rồi dán vào Kinetiq.",
  RATE_LIMITED: "Garmin đang tạm giới hạn lượt kiểm tra. Hãy đợi vài phút rồi kiểm tra lại.",
  UPSTREAM_UNAVAILABLE: "Chưa kết nối được tới Garmin. Hãy thử lại sau ít phút.",
};

function scenarioError(scenario: MockScenario): ApiClientError | undefined {
  switch (scenario) {
    case "rate-limited":
      return new ApiClientError({
        kind: "rate_limited",
        status: 429,
        code: rateLimitedErrorFixture.error.code,
        serverMessage: rateLimitedErrorFixture.error.message,
        retryAfterSec: MOCK_RETRY_AFTER_SEC,
      });
    case "unauthorized":
      return new ApiClientError({ kind: "unauthorized", status: 401, code: "UNAUTHORIZED" });
    case "offline":
      return new ApiClientError({ kind: "network", offline: true });
    default:
      return undefined;
  }
}

function initialGarminConnection(scenario: MockScenario): SourceConnection {
  switch (scenario) {
    case "garmin-not-connected":
      return garminNotConnectedFixture;
    case "garmin-backfilling":
      return garminBackfillingFixture;
    case "garmin-needs-reauth":
      return garminNeedsReauthFixture;
    case "garmin-invalid":
      return garminCheckInvalidKeyFixture.connection;
    default:
      return garminActiveFixture;
  }
}

/**
 * Kết nối Garmin giả lập theo kịch bản, giữ ở mức module để `/toi` và `/toi/garmin` thấy cùng trạng
 * thái khi chuyển trang phía client. Tải lại trang thì về trạng thái đầu của kịch bản. Chỉ màn phía
 * client gọi các hàm Garmin, nên trạng thái này không dùng chung giữa các request trên máy chủ.
 */
type GarminMockEntry = {
  connection: SourceConnection;
  /** Mốc bắt đầu đếm thời gian nạp lịch sử; tiến độ tính theo thời gian, không theo số lần đọc. */
  since: number;
};
const garminStores = new Map<MockScenario, GarminMockEntry>();

function nowIso(): string {
  return new Date().toISOString();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Tiến độ nạp lịch sử sau `elapsedMs`; đủ ngày thì xong và ghi lần đồng bộ cuối. */
function advanceBackfill(connection: SourceConnection, elapsedMs: number): SourceConnection {
  const backfill = connection.historyBackfill;
  if (connection.status !== "active" || !backfill) return connection;
  if (backfill.status !== "pending" && backfill.status !== "running") return connection;
  const steps = Math.floor(elapsedMs / MOCK_GARMIN_BACKFILL_STEP_MS);
  if (steps === 0) return connection;
  const daysLoaded = Math.min(backfill.daysTotal, backfill.daysLoaded + steps * MOCK_GARMIN_BACKFILL_STEP_DAYS);
  const done = daysLoaded >= backfill.daysTotal;
  return {
    ...connection,
    lastSyncedAt: done ? nowIso() : connection.lastSyncedAt,
    historyBackfill: { ...backfill, daysLoaded, status: done ? "done" : "running" },
  };
}

function checkResult(
  connection: SourceConnection,
  errorCode: SourceErrorCode | null,
  retryAfterSec: number | null = null,
): ConnectionCheckResult {
  return {
    ok: errorCode === null,
    errorCode,
    message: errorCode ? MOCK_CHECK_MESSAGES[errorCode] : null,
    retryAfterSec,
    checkedAt: connection.lastCheckedAt ?? nowIso(),
    connection,
  };
}

/** Key vừa được Garmin nhận: bắt đầu nạp lịch sử 28 ngày, giữ lần đồng bộ cũ nếu có. */
function connectedNow(previous: SourceConnection): SourceConnection {
  return {
    source: "garmin",
    status: "active",
    lastCheckedAt: nowIso(),
    lastSyncedAt: previous.lastSyncedAt,
    errorCode: null,
    historyBackfill: { status: "pending", daysLoaded: 0, daysTotal: 28 },
  };
}

function failedNow(previous: SourceConnection, status: SourceConnection["status"], errorCode: SourceErrorCode): SourceConnection {
  return { ...previous, status, errorCode, lastCheckedAt: nowIso() };
}

/** Nguồn dữ liệu mẫu: trả fixture của `@kinetiq/contracts`, không gọi mạng. */
export function createMockDataSource({
  scenario = "ready",
  delayMs = 0,
}: MockDataSourceOptions = {}): DataSource {
  async function respond<T>(value: T): Promise<T> {
    if (delayMs > 0) await sleep(delayMs);
    const error = scenarioError(scenario);
    if (error) throw error;
    // Bản sao để màn hình sửa kết quả không làm hỏng fixture dùng chung.
    return structuredClone(value);
  }

  const readGarmin = (): SourceConnection => {
    const entry = garminStores.get(scenario);
    if (!entry) {
      // Lần đọc đầu của kịch bản: bắt đầu đồng hồ nạp lịch sử từ đây.
      const connection = initialGarminConnection(scenario);
      garminStores.set(scenario, { connection, since: Date.now() });
      return connection;
    }
    const next = advanceBackfill(entry.connection, Date.now() - entry.since);
    // Nạp xong thì chốt lại, để lần đồng bộ cuối không đổi theo mỗi lần đọc.
    if (next.historyBackfill?.status === "done" && entry.connection.historyBackfill?.status !== "done") {
      garminStores.set(scenario, { connection: next, since: Date.now() });
    }
    return next;
  };
  const writeGarmin = (connection: SourceConnection) => {
    garminStores.set(scenario, { connection, since: Date.now() });
    return connection;
  };

  /** Thời gian Kinetiq hỏi Garmin, rồi lỗi theo kịch bản (429, 401, ngoại tuyến) như mọi hàm khác. */
  async function askGarmin<T>(compute: () => T): Promise<T> {
    await sleep(Math.max(delayMs, MOCK_GARMIN_CHECK_MS));
    const error = scenarioError(scenario);
    if (error) throw error;
    return structuredClone(compute());
  }

  return {
    getHealth: () => respond(healthOkFixture),
    getToday: () => respond(scenario === "learning" ? todayLearningFixture : todayReadyFixture),
    requestSync: () => respond(scenario === "sync-failed" ? syncFailedFixture : syncQueuedFixture),

    getGarminConnection: () => respond(readGarmin()),

    connectGarmin: ({ apiKey }) =>
      askGarmin(() => {
        const key = apiKey.trim().toLowerCase();
        const previous = readGarmin();
        if (key.startsWith(MOCK_GARMIN_KEY_PREFIXES.serverError)) {
          throw new ApiClientError({ kind: "http", status: 500, code: "INTERNAL" });
        }
        if (key.startsWith(MOCK_GARMIN_KEY_PREFIXES.invalidKey)) {
          return checkResult(writeGarmin(failedNow(previous, "invalid", "INVALID_KEY")), "INVALID_KEY");
        }
        if (key.startsWith(MOCK_GARMIN_KEY_PREFIXES.upstreamUnavailable)) {
          const connection = writeGarmin(failedNow(previous, "unverified", "UPSTREAM_UNAVAILABLE"));
          return checkResult(connection, "UPSTREAM_UNAVAILABLE");
        }
        if (key.startsWith(MOCK_GARMIN_KEY_PREFIXES.rateLimited)) {
          const connection = writeGarmin(failedNow(previous, "unverified", "RATE_LIMITED"));
          return checkResult(connection, "RATE_LIMITED", MOCK_RETRY_AFTER_SEC);
        }
        return checkResult(writeGarmin(connectedNow(previous)), null);
      }),

    checkGarminConnection: () =>
      askGarmin(() => {
        const current = readGarmin();
        switch (current.status) {
          case "not_connected":
            throw new ApiClientError({
              kind: "http",
              status: 404,
              code: "NOT_FOUND",
              serverMessage: "Bạn chưa kết nối Garmin.",
            });
          case "invalid":
            return checkResult(writeGarmin(failedNow(current, "invalid", "INVALID_KEY")), "INVALID_KEY");
          case "needs_reauth":
            return checkResult(writeGarmin(failedNow(current, "needs_reauth", "KEY_EXPIRED")), "KEY_EXPIRED");
          case "unverified":
            // Garmin hết bận hoặc hết giới hạn: lần kiểm tra lại thành công.
            return checkResult(writeGarmin(connectedNow(current)), null);
          case "active":
            return checkResult(writeGarmin({ ...current, lastCheckedAt: nowIso() }), null);
        }
      }),

    disconnectGarmin: async () => {
      await respond(undefined);
      writeGarmin(garminNotConnectedFixture);
    },
  };
}
