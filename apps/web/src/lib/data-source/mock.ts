import {
  METRIC_CATALOG,
  StressScreenResponseSchema,
  SYNC_COOLDOWN_SEC,
  type ActivityDetail,
  type ConnectionCheckResult,
  type MetricCode,
  type MetricScreen,
  type MetricScreenResponseMap,
  type MetricValue,
  type SourceConnection,
  type SourceErrorCode,
  type SyncRun,
  type SyncRunStatus,
  type SyncStatus,
  type TodayResponse,
  type TrendResponse,
} from "@kinetiq/contracts";
import {
  activityDetailFixtures,
  emptyTrend,
  garminActiveFixture,
  garminBackfillingFixture,
  garminCheckInvalidKeyFixture,
  garminNeedsReauthFixture,
  garminNotConnectedFixture,
  healthOkFixture,
  metricCatalogFixture,
  metricScreenCirqaFixtures,
  metricScreenFullFixtures,
  metricScreenLearningFixtures,
  metricScreenNoDataFixtures,
  rateLimitedErrorFixture,
  recoveryScreenAlertFixture,
  stressDayLowWearFixture,
  syncFailedFixture,
  todayAlertFixture,
  todayEnergyCalibratingFixture,
  todayEnergyFixture,
  todayProvisionalFixture,
  todayReadyFixture,
  trendFixtures,
  trendRecoveryLearning90Fixture,
  trendVo2maxCirqaFixture,
  trendWeightNoDataFixture,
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

/** Một lần đồng bộ giả lập ở `queued` trong `MOCK_SYNC_QUEUED_MS` đầu, rồi `running` tới `MOCK_SYNC_RUN_MS` thì xong. */
export const MOCK_SYNC_QUEUED_MS = 1000;
export const MOCK_SYNC_RUN_MS = 4000;
/** Kịch bản `sync-cooldown`: lần bấm trước cách đây 48 giây, nên bấm lại phải chờ 252 giây (04:12). */
export const MOCK_SYNC_COOLDOWN_ELAPSED_SEC = 48;

const MOCK_COOLDOWN_MESSAGE = "Bạn vừa đồng bộ. Đồng bộ thủ công cách nhau 5 phút.";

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

/**
 * Đồng bộ giả lập, giữ ở mức module theo kịch bản như kết nối Garmin: màn Hôm nay gọi từ phía client,
 * tải lại trang thì về trạng thái đầu của kịch bản (kể cả thời gian chờ 5 phút).
 * `outcome` là kết cục khi hết `MOCK_SYNC_RUN_MS`; `never` là lần chạy không bao giờ xong.
 */
type MockSyncRun = { runId: string; requestedAt: number; outcome: "succeeded" | "failed" | "never" };
type SyncMockEntry = {
  runs: MockSyncRun[];
  /** Lần bấm "Đồng bộ ngay" gần nhất (ms); lần chạy theo lịch không tính vào thời gian chờ. */
  lastManualAt: number | null;
  initialLastSucceededAt: string | null;
  /**
   * `sync-cooldown`: lần bấm đầu tiên dời mốc bấm trước về đúng 48 giây trước đó, để nút luôn hiện
   * "Thử lại sau 04:12" dù người thử mở màn bao lâu rồi mới bấm.
   */
  anchorOnFirstPress?: boolean;
};
const syncStores = new Map<MockScenario, SyncMockEntry>();
let mockRunCounter = 0;

/** UUID v4 hợp lệ, tăng dần; không dùng `crypto.randomUUID` vì không có khi mở qua http bằng IP LAN. */
function nextMockRunId(): string {
  mockRunCounter += 1;
  return `00000000-0000-4000-8000-${mockRunCounter.toString(16).padStart(12, "0")}`;
}

function initialSync(scenario: MockScenario, now: number): SyncMockEntry {
  // Mốc đồng bộ gần nhất khớp `updatedAt` của màn Hôm nay cùng kịch bản.
  const base = { runs: [], lastManualAt: null, initialLastSucceededAt: todayFixtureFor(scenario).updatedAt };
  switch (scenario) {
    case "sync-running":
      // Lần chạy theo lịch vừa bắt đầu: màn mở ra phải thấy "Đang đồng bộ…" rồi tự xong.
      return { ...base, runs: [{ runId: nextMockRunId(), requestedAt: now - 500, outcome: "succeeded" }] };
    case "sync-cooldown": {
      const pressedAt = now - MOCK_SYNC_COOLDOWN_ELAPSED_SEC * 1000;
      return {
        ...base,
        runs: [{ runId: nextMockRunId(), requestedAt: pressedAt, outcome: "succeeded" }],
        lastManualAt: pressedAt,
        anchorOnFirstPress: true,
      };
    }
    default:
      return base;
  }
}

function outcomeFor(scenario: MockScenario): MockSyncRun["outcome"] {
  if (scenario === "sync-failed") return "failed";
  if (scenario === "sync-stuck") return "never";
  return "succeeded";
}

function cooldownSec(entry: SyncMockEntry, now: number): number {
  if (entry.lastManualAt === null) return 0;
  return Math.max(0, Math.ceil((entry.lastManualAt + SYNC_COOLDOWN_SEC * 1000 - now) / 1000));
}

function runStatus(run: MockSyncRun, now: number): SyncRunStatus {
  const elapsed = now - run.requestedAt;
  if (run.outcome !== "never" && elapsed >= MOCK_SYNC_RUN_MS) return run.outcome;
  return elapsed < MOCK_SYNC_QUEUED_MS ? "queued" : "running";
}

function toSyncRun(run: MockSyncRun, entry: SyncMockEntry, now: number): SyncRun {
  const status = runStatus(run, now);
  const finished = status === "succeeded" || status === "failed";
  return {
    runId: run.runId,
    source: "garmin",
    status,
    requestedAt: new Date(run.requestedAt).toISOString(),
    finishedAt: finished ? new Date(run.requestedAt + MOCK_SYNC_RUN_MS).toISOString() : null,
    errorMessage: status === "failed" ? syncFailedFixture.errorMessage : null,
    retryNotice: null,
    cooldownRemainingSec: cooldownSec(entry, now),
    nextAllowedAt: new Date(entry.lastManualAt === null ? now : entry.lastManualAt + SYNC_COOLDOWN_SEC * 1000).toISOString(),
  };
}

function toSyncStatus(entry: SyncMockEntry, now: number): SyncStatus {
  const runs = entry.runs.map((run) => toSyncRun(run, entry, now));
  const lastSucceeded = runs.filter((run) => run.status === "succeeded").at(-1);
  return {
    source: "garmin",
    latestRun: runs.at(-1) ?? null,
    lastSucceededAt: lastSucceeded?.finishedAt ?? entry.initialLastSucceededAt,
    cooldownRemainingSec: cooldownSec(entry, now),
    nextAllowedAt:
      entry.lastManualAt === null ? null : new Date(entry.lastManualAt + SYNC_COOLDOWN_SEC * 1000).toISOString(),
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
    historyBackfill: { status: "pending", daysLoaded: 0, daysTotal: 28, lastError: null },
  };
}

function failedNow(previous: SourceConnection, status: SourceConnection["status"], errorCode: SourceErrorCode): SourceConnection {
  return { ...previous, status, errorCode, lastCheckedAt: nowIso() };
}

/**
 * Fixture màn Hôm nay theo kịch bản; kịch bản không có ở đây dùng `todayReadyFixture`. `ready` và `learning`
 * mang thẻ Năng lượng (đầy đủ 16:12, đang hiệu chỉnh ngày đầu) để thẻ Năng lượng chụp được trên bản mock.
 */
const TODAY_FIXTURES: Partial<Record<MockScenario, TodayResponse>> = {
  ready: todayEnergyFixture,
  learning: todayEnergyCalibratingFixture,
  provisional: todayProvisionalFixture,
  alert: todayAlertFixture,
};

function todayFixtureFor(scenario: MockScenario): TodayResponse {
  return TODAY_FIXTURES[scenario] ?? todayReadyFixture;
}

/** Đổi số của một mã theo ngày Căng thẳng khác; `null` thành `no_data` (không mang nền sang). */
function withValue(metric: MetricValue, value: number | null): MetricValue {
  if (value === null) return { code: metric.code, status: "no_data", value: null };
  return { ...metric, status: "ok", value };
}

/**
 * Màn Stress của ngày thiếu dữ liệu đeo: như ca đầy đủ, nhưng ngày Căng thẳng là `stressDayLowWearFixture`
 * (phủ 48% giờ thức) và các số `stress.self_*` lấy từ chính ngày đó; nền cá nhân giữ nguyên.
 */
function stressScreenLowWear(): MetricScreenResponseMap["stress"] {
  const day = stressDayLowWearFixture;
  const values: Partial<Record<MetricCode, number | null>> = {
    "stress.self_avg": day.avg,
    "stress.self_max": day.max,
    "stress.self_sleep_avg": day.sleepAvg,
    "stress.self_duration.rest": day.durations.rest,
    "stress.self_duration.low": day.durations.low,
    "stress.self_duration.medium": day.durations.medium,
    "stress.self_duration.high": day.durations.high,
    "stress.self_duration.activity": day.durations.activity,
    "stress.self_duration.unmeasured": day.durations.unmeasured,
    "stress.self_coverage": day.coveragePct,
  };
  const full = metricScreenFullFixtures.stress;
  return StressScreenResponseSchema.parse({
    ...full,
    metrics: full.metrics.map((m) => (Object.hasOwn(values, m.code) ? withValue(m, values[m.code] ?? null) : m)),
    stressDay: day,
  });
}

/** Phản hồi màn Chỉ số theo kịch bản; kịch bản không có ở đây dùng ca đầy đủ. */
const METRIC_SCREEN_FIXTURES: Partial<Record<MockScenario, MetricScreenResponseMap>> = {
  "stress-low-wear": { ...metricScreenFullFixtures, stress: stressScreenLowWear() },
  // Cảnh báo lệch nền: màn Hồi phục mang thẻ cảnh báo HRV thấp 3 ngày liên tiếp, các màn khác như ca đầy đủ.
  alert: { ...metricScreenFullFixtures, recovery: recoveryScreenAlertFixture },
  learning: metricScreenLearningFixtures,
  "no-data": metricScreenNoDataFixtures,
  "cirqa-only": metricScreenCirqaFixtures,
};

/** Xu hướng riêng của kịch bản, ưu tiên trước `trendFixtures` chung. */
const SCENARIO_TREND_FIXTURES: Partial<Record<MockScenario, ReadonlyArray<TrendResponse>>> = {
  learning: [trendRecoveryLearning90Fixture],
  "cirqa-only": [trendVo2maxCirqaFixture, trendWeightNoDataFixture],
};

/** Ngày của fixture Chỉ số; xu hướng không có fixture kết thúc ở ngày này khi không truyền `end`. */
const MOCK_METRICS_DATE = metricScreenFullFixtures.sleep.date;

/**
 * Xu hướng mẫu: fixture khớp mã, cửa sổ và `end` (bỏ trống thì khớp mọi ngày cuối); không có fixture
 * hoặc kịch bản `no-data` thì trả xu hướng `no_data` đúng mã và cửa sổ được hỏi, không bịa số.
 */
function mockTrend(scenario: MockScenario, metric: TrendResponse["metric"], range: TrendResponse["range"], end?: string): TrendResponse {
  if (!METRIC_CATALOG[metric].trend) {
    // API trả 400 cho chỉ số không có xu hướng; mock làm giống để màn hình xử lý cùng một lỗi.
    throw new ApiClientError({
      kind: "http",
      status: 400,
      code: "VALIDATION_FAILED",
      serverMessage: "Chỉ số này không có xu hướng.",
    });
  }
  if (scenario !== "no-data") {
    const candidates = [...(SCENARIO_TREND_FIXTURES[scenario] ?? []), ...trendFixtures];
    const match = candidates.find((t) => t.metric === metric && t.range === range && (end === undefined || t.end === end));
    if (match) return match;
  }
  return emptyTrend(metric, range, end ?? MOCK_METRICS_DATE);
}

/**
 * Màn Chỉ số theo kịch bản và ngày được hỏi: fixture chỉ có ngày 01/12/2026 (`MOCK_METRICS_DATE`), ngày khác
 * trả ca không có dữ liệu mang đúng ngày được hỏi, không đem số của ngày khác sang (không bịa số).
 */
function mockMetricsScreen<S extends MetricScreen>(scenario: MockScenario, screen: S, date?: string): MetricScreenResponseMap[S] {
  if (date === undefined || date === MOCK_METRICS_DATE) return (METRIC_SCREEN_FIXTURES[scenario] ?? metricScreenFullFixtures)[screen];
  return { ...metricScreenNoDataFixtures[screen], date, updatedAt: null };
}

function findActivity(activityId: string): ActivityDetail {
  const activity = activityDetailFixtures.find((candidate) => candidate.activityId === activityId);
  if (!activity) {
    throw new ApiClientError({
      kind: "http",
      status: 404,
      code: "NOT_FOUND",
      serverMessage: "Không tìm thấy hoạt động này.",
    });
  }
  return activity;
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

  const readSync = (): SyncMockEntry => {
    let entry = syncStores.get(scenario);
    if (!entry) {
      entry = initialSync(scenario, Date.now());
      syncStores.set(scenario, entry);
    }
    return entry;
  };

  /** Như `respond` nhưng tính kết quả sau độ trễ, để trạng thái đồng bộ theo đúng lúc trả. */
  async function respondLater<T>(compute: () => T): Promise<T> {
    if (delayMs > 0) await sleep(delayMs);
    const error = scenarioError(scenario);
    if (error) throw error;
    return structuredClone(compute());
  }

  /** Thời gian Kinetiq hỏi Garmin, rồi lỗi theo kịch bản (429, 401, ngoại tuyến) như mọi hàm khác. */
  async function askGarmin<T>(compute: () => T): Promise<T> {
    await sleep(Math.max(delayMs, MOCK_GARMIN_CHECK_MS));
    const error = scenarioError(scenario);
    if (error) throw error;
    return structuredClone(compute());
  }

  return {
    getHealth: () => respond(healthOkFixture),
    getToday: () => respond(todayFixtureFor(scenario)),
    requestSync: () =>
      respondLater(() => {
        const entry = readSync();
        const now = Date.now();
        if (entry.anchorOnFirstPress) {
          const pressedAt = now - MOCK_SYNC_COOLDOWN_ELAPSED_SEC * 1000;
          entry.anchorOnFirstPress = false;
          entry.lastManualAt = pressedAt;
          entry.runs = entry.runs.map((run) => ({ ...run, requestedAt: pressedAt }));
        }
        const wait = cooldownSec(entry, now);
        if (wait > 0) {
          throw new ApiClientError({
            kind: "rate_limited",
            status: 429,
            code: "RATE_LIMITED",
            serverMessage: MOCK_COOLDOWN_MESSAGE,
            retryAfterSec: wait,
          });
        }
        const run: MockSyncRun = { runId: nextMockRunId(), requestedAt: now, outcome: outcomeFor(scenario) };
        entry.runs.push(run);
        entry.lastManualAt = now;
        return toSyncRun(run, entry, now);
      }),
    getSyncStatus: () => respondLater(() => toSyncStatus(readSync(), Date.now())),
    getSyncRun: (runId) =>
      respondLater(() => {
        const entry = readSync();
        const run = entry.runs.find((candidate) => candidate.runId === runId);
        if (!run) {
          throw new ApiClientError({
            kind: "http",
            status: 404,
            code: "NOT_FOUND",
            serverMessage: "Không tìm thấy lần đồng bộ này.",
          });
        }
        return toSyncRun(run, entry, Date.now());
      }),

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

    getMetricsCatalog: () => respond(metricCatalogFixture),
    getMetricsScreen: (screen, options) => respondLater(() => mockMetricsScreen(scenario, screen, options?.date)),
    getMetricTrend: ({ metric, range, end }) => respondLater(() => mockTrend(scenario, metric, range, end)),
    getActivityDetail: (activityId) => respondLater(() => findActivity(activityId)),
  };
}
