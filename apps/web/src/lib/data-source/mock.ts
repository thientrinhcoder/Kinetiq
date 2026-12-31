import {
  HISTORY_LOAD_RANGE_DAYS,
  HISTORY_LOAD_RANGES,
  type GarminHistory,
  type HistoryLoad,
  METRIC_CATALOG,
  StressScreenResponseSchema,
  isOutOfReferenceRange,
  LAB_EXTRACT_LIMITS,
  SYNC_COOLDOWN_SEC,
  type ActivityDetail,
  type ConnectionCheckResult,
  type MetricCode,
  type MetricScreen,
  type MetricScreenResponseMap,
  type MetricValue,
  type ErrorCode,
  type ExtractLabResultsResponse,
  type JournalDay,
  type JournalEntry,
  type JournalItem,
  type JournalPrompt,
  type JournalSettings,
  DEFAULT_JOURNAL_SETTINGS,
  JOURNAL_LIMITS,
  type LabExtractStatusResponse,
  type LabResult,
  type ManualBodyMeasurement,
  type Profile,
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
  extractLabResultsFixture,
  garminNotConnectedFixture,
  healthOkFixture,
  metricCatalogFixture,
  metricScreenCirqaFixtures,
  metricScreenFullFixtures,
  metricScreenLearningFixtures,
  metricScreenNoDataFixtures,
  labResultListFixture,
  profileFixture,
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
import { getVnDateParts, toVnDateKey } from "@/lib/format";
import type { MockScenario } from "./config";
import { createMockAi, withMockAdvice } from "./mock-ai";
import type { DataSource } from "./types";

export interface MockDataSourceOptions {
  scenario?: MockScenario;
  /** Độ trễ giả lập mỗi lần gọi, để thấy trạng thái đang tải. Mặc định 0. */
  delayMs?: number;
  /** Thời gian giả lập một lần đọc phiếu khám. Mặc định `MOCK_LAB_EXTRACT_MS`. */
  labExtractMs?: number;
}

/** Một lần đọc phiếu giả lập mất 2,5 giây, đủ để thấy màn "Đang đọc phiếu…" và bấm Huỷ. */
export const MOCK_LAB_EXTRACT_MS = 2500;
/** Lượt đọc phiếu còn lại lúc mở, trên tổng `LAB_EXTRACT_LIMITS.dailyQuota`. */
export const MOCK_LAB_EXTRACT_REMAINING = 8;

// Câu lỗi của API đọc phiếu (`apps/api/src/me/lab-extract*.ts`), chép lại để chế độ mock hiện đúng chữ.
const MOCK_EXTRACT_MESSAGES = {
  disabled: "Tính năng đọc phiếu khám chưa được bật trên Kinetiq này. Bạn vẫn nhập tay được.",
  quota: `Bạn đã dùng hết ${LAB_EXTRACT_LIMITS.dailyQuota} lượt đọc phiếu hôm nay, hãy nhập tay hoặc thử lại ngày mai.`,
  unavailable: "Dịch vụ đọc phiếu đang tạm lỗi. Lượt này không bị trừ. Hãy thử lại sau ít phút hoặc nhập tay.",
  unreadable:
    "Chưa đọc được phiếu này. Ảnh có thể bị mờ, nghiêng hoặc thiếu sáng, hoặc PDF bị khoá. Lượt này không bị trừ. Hãy chụp lại thẳng và rõ hơn, hoặc nhập tay.",
} as const;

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

/** Lần nạp thêm lịch sử giả lập, cùng cách giữ trạng thái với kết nối Garmin; mỗi nhịp nạp một khúc 7 ngày. */
const garminHistoryStores = new Map<MockScenario, { load: HistoryLoad; since: number }>();

const vietnamDay = (ms: number): string => new Date(ms + 7 * 3_600_000).toISOString().slice(0, 10);
const shiftDay = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
/** Ngày đầu của lần nạp 28 ngày. */
const MOCK_HISTORY_FROM = (): string => shiftDay(vietnamDay(Date.now()), -27);

const historyConflict = (serverMessage: string): ApiClientError =>
  new ApiClientError({ kind: "http", status: 409, code: "CONFLICT", serverMessage });

function readGarminHistory(scenario: MockScenario, connection: SourceConnection): GarminHistory {
  const entry = garminHistoryStores.get(scenario);
  let load = entry?.load ?? null;
  if (entry && load?.status === "running") {
    const steps = Math.floor((Date.now() - entry.since) / MOCK_GARMIN_BACKFILL_STEP_MS);
    const daysLoaded = Math.min(load.daysTotal, load.daysLoaded + steps * 7);
    load = { ...load, daysLoaded, ...(daysLoaded === load.daysTotal ? { status: "done" as const, finishedAt: nowIso() } : {}) };
  }
  const connected = connection.status === "active";
  const ready = connected && connection.historyBackfill?.status !== "running" && connection.historyBackfill?.status !== "pending";
  const loadedFrom = ready ? shiftDay(MOCK_HISTORY_FROM(), -(load?.daysLoaded ?? 0)) : null;
  const today = vietnamDay(Date.now());
  return {
    source: "garmin",
    loadedFrom,
    blockedBy: !connected ? "not_connected" : ready ? null : "initial_load",
    options: loadedFrom
      ? HISTORY_LOAD_RANGES.flatMap((range) => {
          const from = shiftDay(today, -(HISTORY_LOAD_RANGE_DAYS[range] - 1));
          const days = (Date.parse(loadedFrom) - Date.parse(from)) / 86_400_000;
          if (days < 1) return [];
          const nights = Math.ceil(Math.max(0, days - 28) / 91);
          return [{ range, from, days, estimatedMinutes: Math.ceil((days * 9) / 28), estimatedNights: nights }];
        })
      : [],
    load,
  };
}

function nowIso(): string {
  return new Date().toISOString();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function abortError(): DOMException {
  return new DOMException("Đã huỷ yêu cầu", "AbortError");
}

/** Như `sleep` nhưng dừng ngay khi `signal` bị huỷ và ném `AbortError`, giống `fetch`. */
function sleepUnlessAborted(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Lượt đọc phiếu còn lại theo kịch bản, giữ ở mức module như kết quả xét nghiệm. */
const labExtractRemaining = new Map<MockScenario, number>();

function extractError(status: 400 | 429 | 503, code: ErrorCode, message: string): ApiClientError {
  return new ApiClientError({
    kind: status === 429 ? "rate_limited" : "http",
    status,
    code,
    serverMessage: message,
    details: status === 400 ? [{ path: "file", message }] : undefined,
  });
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
 * Hồ sơ sức khoẻ giả lập, giữ ở mức module theo kịch bản như kết nối Garmin để `/toi` và `/toi/ho-so`
 * thấy cùng giá trị sau khi lưu.
 */
const profileStores = new Map<MockScenario, Profile>();

/**
 * Kết quả xét nghiệm giả lập theo kịch bản, giữ ở mức module để danh sách, biểu mẫu thêm và trang sửa thấy
 * cùng dữ liệu khi chuyển trang phía client. Tải lại trang thì về `labResultListFixture`.
 */
const labResultStores = new Map<MockScenario, LabResult[]>();
let mockLabCounter = 0;

/** Hai lần khám mẫu (InBody ở phòng khám), mới nhất trước. */
const MOCK_BODY_MEASUREMENTS: readonly ManualBodyMeasurement[] = [
  {
    measureDate: "2026-12-05",
    weightKg: 68.4,
    bodyFatPct: 22.5,
    muscleMassKg: 49.8,
    boneMassKg: 2.9,
    bodyWaterPct: 55.1,
    visceralFat: 7,
    metabolicAge: 34,
    updatedAt: "2026-12-05T03:10:00.000Z",
  },
  {
    measureDate: "2026-09-12",
    weightKg: 70.1,
    bodyFatPct: 24.0,
    muscleMassKg: 49.1,
    boneMassKg: null,
    bodyWaterPct: null,
    visceralFat: null,
    metabolicAge: null,
    updatedAt: "2026-09-12T02:40:00.000Z",
  },
];

/** Lần khám giả lập theo kịch bản, giữ ở mức module như kết quả xét nghiệm. */
const bodyMeasurementStores = new Map<MockScenario, ManualBodyMeasurement[]>();

function bodyNotFound(): ApiClientError {
  return new ApiClientError({ kind: "http", status: 404, code: "NOT_FOUND", serverMessage: "Không tìm thấy lần khám ngày này." });
}

/** UUID v4 hợp lệ, tăng dần, cho dòng xét nghiệm mới. */
function nextMockLabId(): string {
  mockLabCounter += 1;
  return `00000000-0000-4000-9000-${mockLabCounter.toString(16).padStart(12, "0")}`;
}

function labNotFound(): ApiClientError {
  return new ApiClientError({
    kind: "http",
    status: 404,
    code: "NOT_FOUND",
    serverMessage: "Không tìm thấy kết quả xét nghiệm này.",
  });
}

/** Ngày khám mới nhất trước; cùng ngày thì giữ thứ tự lưu (sort ổn định). */
function sortLabResults(results: readonly LabResult[]): LabResult[] {
  return [...results].sort((a, b) => b.measuredOn.localeCompare(a.measuredOn));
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

// ---- Nhật ký hằng ngày -------------------------------------------------------------------------------------------

type PresetSpec = Pick<JournalItem, "key" | "name" | "category" | "kind" | "defaultAmount" | "unit" | "enabled" | "isPrivate">;

/** Bộ mục có sẵn như API tạo lần đầu (plan E6, quyết định PO mục 3). */
const JOURNAL_PRESETS: readonly PresetSpec[] = [
  { key: "zinc", name: "Kẽm", category: "supplement", kind: "dose", defaultAmount: 15, unit: "mg", enabled: false, isPrivate: false },
  { key: "magnesium", name: "Magie", category: "supplement", kind: "dose", defaultAmount: 400, unit: "mg", enabled: false, isPrivate: false },
  { key: "calcium", name: "Canxi", category: "supplement", kind: "dose", defaultAmount: 500, unit: "mg", enabled: false, isPrivate: false },
  { key: "omega3", name: "Omega-3", category: "supplement", kind: "dose", defaultAmount: 1000, unit: "mg", enabled: false, isPrivate: false },
  { key: "vitamin_d", name: "Vitamin D", category: "supplement", kind: "dose", defaultAmount: 1000, unit: "IU", enabled: false, isPrivate: false },
  { key: "tea", name: "Trà", category: "supplement", kind: "dose", defaultAmount: 1, unit: "tach", enabled: false, isPrivate: false },
  { key: "coffee", name: "Cà phê", category: "supplement", kind: "dose", defaultAmount: 1, unit: "tach", enabled: true, isPrivate: false },
  { key: "alcohol", name: "Rượu bia", category: "activity", kind: "check", defaultAmount: null, unit: null, enabled: true, isPrivate: true },
  { key: "stretching", name: "Giãn cơ", category: "activity", kind: "check", defaultAmount: null, unit: null, enabled: true, isPrivate: false },
  { key: "massage", name: "Massage", category: "activity", kind: "check", defaultAmount: null, unit: null, enabled: false, isPrivate: false },
  { key: "meditation", name: "Thiền", category: "activity", kind: "check", defaultAmount: null, unit: null, enabled: false, isPrivate: false },
  { key: "physio", name: "Vật lý trị liệu", category: "activity", kind: "check", defaultAmount: null, unit: null, enabled: false, isPrivate: false },
  { key: "sex", name: "Quan hệ tình dục", category: "activity", kind: "check", defaultAmount: null, unit: null, enabled: false, isPrivate: true },
  { key: "sauna", name: "Xông hơi", category: "activity", kind: "check", defaultAmount: null, unit: null, enabled: false, isPrivate: false },
  { key: "sick", name: "Ốm / mệt", category: "activity", kind: "check", defaultAmount: null, unit: null, enabled: true, isPrivate: false },
  { key: "meal", name: "Bữa ăn", category: "tracking", kind: "quantity", defaultAmount: null, unit: "kcal", enabled: false, isPrivate: false },
  { key: "water", name: "Nước", category: "tracking", kind: "quantity", defaultAmount: null, unit: "ml", enabled: false, isPrivate: false },
  { key: "energy", name: "Năng lượng", category: "tracking", kind: "scale", defaultAmount: null, unit: null, enabled: false, isPrivate: false },
  { key: "mood", name: "Tâm trạng", category: "tracking", kind: "scale", defaultAmount: null, unit: null, enabled: false, isPrivate: false },
  { key: "soreness", name: "Đau cơ", category: "tracking", kind: "scale", defaultAmount: null, unit: null, enabled: false, isPrivate: false },
  { key: "note", name: "Ghi chú", category: "tracking", kind: "note", defaultAmount: null, unit: null, enabled: false, isPrivate: true },
];

/** Tám mục bật trong ảnh thiết kế: Kẽm, Magie, Cà phê, Rượu bia, Giãn cơ, Ốm / mệt, Năng lượng, Nước. */
const MOCK_JOURNAL_ENABLED = ["zinc", "magnesium", "coffee", "alcohol", "stretching", "sick", "energy", "water"];

/** Lịch sử mẫu theo số ngày lùi từ ngày nhật ký hiện tại; ngày không có ở đây là `empty`. */
const MOCK_JOURNAL_HISTORY: Record<number, "skipped" | Array<[key: string, amount?: number]>> = {
  2: [["zinc", 15], ["magnesium", 400], ["coffee", 2], ["stretching"], ["energy", 4], ["water", 1800]],
  3: [["zinc", 15], ["coffee", 1], ["stretching"], ["energy", 3], ["water", 1600]],
  4: "skipped",
  5: [["sick"], ["water", 2100], ["energy", 2], ["zinc", 15]],
  6: [["sick"], ["zinc", 15], ["water", 1900], ["energy", 2], ["coffee", 1]],
  7: [["zinc", 15], ["magnesium", 400], ["alcohol"], ["coffee", 2], ["energy", 3], ["water", 1500]],
  8: [["coffee", 1], ["stretching"], ["energy", 4], ["water", 1500]],
  10: [["zinc", 15], ["magnesium", 400], ["coffee", 2], ["stretching"], ["energy", 4], ["water", 2000]],
  11: [["zinc", 15], ["coffee", 1], ["stretching"], ["energy", 4], ["water", 1700]],
  12: "skipped",
  13: [["zinc", 15], ["magnesium", 400], ["coffee", 1], ["stretching"], ["energy", 4], ["water", 1800]],
};

interface JournalMockStore {
  items: JournalItem[];
  /** Ngày đã ghi hoặc đã bỏ qua; ngày không có là `empty`. */
  days: Map<string, JournalDay>;
  settings: JournalSettings;
  nextId: number;
}

const journalStores = new Map<MockScenario, JournalMockStore>();
const DAY_MS_MOCK = 24 * 60 * 60 * 1000;

function mockJournalId(index: number): string {
  return `00000000-0000-4000-a000-${index.toString(16).padStart(12, "0")}`;
}

/** Ngày nhật ký hiện tại: từ 00:00 tới 03:59 giờ Việt Nam vẫn là hôm qua. */
function mockJournalDate(now = Date.now()): string {
  return getVnDateParts(now).hour < 4 ? toVnDateKey(now - DAY_MS_MOCK) : toVnDateKey(now);
}

function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS_MOCK).toISOString().slice(0, 10);
}

function initialJournalStore(scenario: MockScenario): JournalMockStore {
  const fresh = scenario === "no-data";
  const items = JOURNAL_PRESETS.map((preset, index): JournalItem => ({
    ...preset,
    id: mockJournalId(index + 1),
    enabled: fresh ? preset.enabled : MOCK_JOURNAL_ENABLED.includes(preset.key ?? ""),
    sortOrder: index + 1,
    archived: false,
  }));
  const days = new Map<string, JournalDay>();
  if (!fresh) {
    const today = mockJournalDate();
    const byKey = new Map(items.map((i) => [i.key, i]));
    for (const [back, spec] of Object.entries(MOCK_JOURNAL_HISTORY)) {
      const date = shiftDate(today, -Number(back));
      if (spec === "skipped") {
        days.set(date, { date, status: "skipped", entries: [] });
        continue;
      }
      const entries = spec.flatMap(([key, amount]): JournalEntry[] => {
        const item = byKey.get(key);
        if (!item) return [];
        const isScale = item.kind === "scale";
        return [{ itemId: item.id, amount: isScale ? null : (amount ?? null), unit: isScale || amount === undefined ? null : item.unit, value: isScale ? (amount ?? null) : null, text: null }];
      });
      days.set(date, { date, status: "filled", entries });
    }
  }
  return { items, days, settings: { ...DEFAULT_JOURNAL_SETTINGS }, nextId: items.length + 1 };
}

function journalError(status: number, code: ErrorCode, message: string): ApiClientError {
  return new ApiClientError({ kind: "http", status, code, serverMessage: message });
}

function mockJournalPrompt(store: JournalMockStore, now = Date.now()): JournalPrompt {
  const { hour, minute } = getVnDateParts(now);
  const [remindHour = 22, remindMinute = 0] = store.settings.reminderTime.split(":").map(Number);
  const today = toVnDateKey(now);
  const statusOf = (date: string) => store.days.get(date)?.status ?? "empty";
  if (hour < 4) {
    const date = shiftDate(today, -1);
    return store.settings.autoPrompt && statusOf(date) === "empty" ? { kind: "evening", date } : null;
  }
  if (hour * 60 + minute >= remindHour * 60 + remindMinute) {
    return store.settings.autoPrompt && statusOf(today) === "empty" ? { kind: "evening", date: today } : null;
  }
  const yesterday = shiftDate(today, -1);
  return statusOf(yesterday) === "empty" ? { kind: "backfill", date: yesterday } : null;
}

/** Nguồn dữ liệu mẫu: trả fixture của `@kinetiq/contracts`, không gọi mạng. */
export function createMockDataSource({
  scenario = "ready",
  delayMs = 0,
  labExtractMs = MOCK_LAB_EXTRACT_MS,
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

  const readBodyMeasurements = (): ManualBodyMeasurement[] => {
    let list = bodyMeasurementStores.get(scenario);
    if (!list) {
      list = scenario === "no-data" ? [] : structuredClone([...MOCK_BODY_MEASUREMENTS]);
      bodyMeasurementStores.set(scenario, list);
    }
    return list;
  };
  const readJournal = (): JournalMockStore => {
    let store = journalStores.get(scenario);
    if (!store) {
      store = initialJournalStore(scenario);
      journalStores.set(scenario, store);
    }
    return store;
  };
  const readLabResults = (): LabResult[] => {
    let results = labResultStores.get(scenario);
    if (!results) {
      results = structuredClone(labResultListFixture.results);
      labResultStores.set(scenario, results);
    }
    return results;
  };

  const readExtractRemaining = (): number => {
    if (scenario === "lab-extract-quota") return 0;
    return labExtractRemaining.get(scenario) ?? MOCK_LAB_EXTRACT_REMAINING;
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
    getToday: (options) => respond(withMockAdvice(todayFixtureFor(scenario), scenario, options)),
    ...createMockAi(scenario, respondLater),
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

    getGarminHistory: () => respondLater(() => readGarminHistory(scenario, readGarmin())),
    startGarminHistory: ({ range }) =>
      respondLater(() => {
        const current = readGarminHistory(scenario, readGarmin());
        const option = current.options.find((o) => o.range === range);
        if (!option || (current.load && ["pending", "running", "paused", "failed"].includes(current.load.status))) {
          throw historyConflict("Không bắt đầu được. Hãy xem lại tiến độ đang có.");
        }
        garminHistoryStores.set(scenario, {
          load: {
            status: "running",
            from: option.from,
            to: shiftDay(MOCK_HISTORY_FROM(), -1),
            daysLoaded: 0,
            daysTotal: option.days,
            sourceExhausted: false,
            nextRunAt: null,
            lastError: null,
            startedAt: nowIso(),
            finishedAt: null,
          },
          since: Date.now(),
        });
        return readGarminHistory(scenario, readGarmin());
      }),
    changeGarminHistory: (action) =>
      respondLater(() => {
        const { load } = readGarminHistory(scenario, readGarmin());
        const allowed = { pause: ["pending", "running"], resume: ["paused", "failed"], cancel: ["pending", "running", "paused", "failed"] };
        if (!load || !allowed[action].includes(load.status)) throw historyConflict("Không có lần nạp lịch sử nào để đổi.");
        const status = ({ pause: "paused", resume: "running", cancel: "cancelled" } as const)[action];
        garminHistoryStores.set(scenario, {
          load: { ...load, status, finishedAt: action === "cancel" ? nowIso() : null },
          since: Date.now(),
        });
        return readGarminHistory(scenario, readGarmin());
      }),

    getMetricsCatalog: () => respond(metricCatalogFixture),
    getMetricsScreen: (screen, options) => respondLater(() => mockMetricsScreen(scenario, screen, options?.date)),
    getMetricTrend: ({ metric, range, end }) => respondLater(() => mockTrend(scenario, metric, range, end)),
    getActivityDetail: (activityId) => respondLater(() => findActivity(activityId)),
    getProfile: () => respondLater(() => profileStores.get(scenario) ?? profileFixture),
    updateProfile: (request) =>
      respondLater(() => {
        const next: Profile = { ...(profileStores.get(scenario) ?? profileFixture), ...request };
        profileStores.set(scenario, next);
        return next;
      }),

    getBodyMeasurements: () => respondLater(() => structuredClone(readBodyMeasurements())),
    saveBodyMeasurement: (date, request) =>
      respondLater(() => {
        const saved: ManualBodyMeasurement = {
          measureDate: date,
          weightKg: request.weightKg ?? null,
          bodyFatPct: request.bodyFatPct ?? null,
          muscleMassKg: request.muscleMassKg ?? null,
          boneMassKg: request.boneMassKg ?? null,
          bodyWaterPct: request.bodyWaterPct ?? null,
          visceralFat: request.visceralFat ?? null,
          metabolicAge: request.metabolicAge ?? null,
          updatedAt: nowIso(),
        };
        const rest = readBodyMeasurements().filter((m) => m.measureDate !== date);
        bodyMeasurementStores.set(scenario, [...rest, saved].sort((a, b) => b.measureDate.localeCompare(a.measureDate)));
        return saved;
      }),
    deleteBodyMeasurement: async (date) => {
      await respondLater(() => {
        const list = readBodyMeasurements();
        if (!list.some((m) => m.measureDate === date)) throw bodyNotFound();
        bodyMeasurementStores.set(scenario, list.filter((m) => m.measureDate !== date));
      });
    },
    getJournalItems: () => respondLater(() => readJournal().items.filter((i) => !i.archived).sort((a, b) => a.sortOrder - b.sortOrder)),
    createJournalItem: (request) =>
      respondLater(() => {
        const store = readJournal();
        if (store.items.length >= JOURNAL_LIMITS.itemsMax) {
          throw journalError(409, "CONFLICT", "Đã đủ 60 mục. Lưu trữ mục không dùng để thêm mục mới.");
        }
        const created: JournalItem = {
          id: mockJournalId(store.nextId),
          key: null,
          name: request.name.trim(),
          category: request.category,
          kind: request.kind,
          defaultAmount: request.defaultAmount ?? null,
          unit: request.unit ?? null,
          enabled: request.enabled ?? true,
          isPrivate: request.isPrivate ?? false,
          sortOrder: Math.max(0, ...store.items.map((i) => i.sortOrder)) + 1,
          archived: false,
        };
        store.nextId += 1;
        store.items.push(created);
        return created;
      }),
    updateJournalItem: (id, request) =>
      respondLater(() => {
        const store = readJournal();
        const index = store.items.findIndex((i) => i.id === id && !i.archived);
        const current = store.items[index];
        if (!current) throw journalError(404, "NOT_FOUND", "Không tìm thấy mục nhật ký này.");
        const next: JournalItem = { ...current, ...request, name: current.key === null ? (request.name ?? current.name) : current.name };
        store.items[index] = next;
        return next;
      }),
    reorderJournalItems: async (request) => {
      await respondLater(() => {
        const store = readJournal();
        const order = new Map(request.ids.map((id, index) => [id, index + 1]));
        store.items = store.items.map((i) => ({ ...i, sortOrder: order.get(i.id) ?? i.sortOrder }));
      });
    },
    archiveJournalItem: async (id) => {
      await respondLater(() => {
        const store = readJournal();
        const current = store.items.find((i) => i.id === id && !i.archived);
        if (!current) throw journalError(404, "NOT_FOUND", "Không tìm thấy mục nhật ký này.");
        if (current.key !== null) throw journalError(409, "CONFLICT", "Mục có sẵn không lưu trữ được, chỉ tắt được.");
        current.archived = true;
        current.enabled = false;
      });
    },
    getJournalSettings: () => respondLater(() => readJournal().settings),
    saveJournalSettings: (request) =>
      respondLater(() => {
        const store = readJournal();
        store.settings = { reminderTime: request.reminderTime, autoPrompt: request.autoPrompt };
        return store.settings;
      }),
    getJournalDays: ({ from, to }) =>
      respondLater(() => {
        const store = readJournal();
        const days: JournalDay[] = [];
        for (let date = from; date <= to; date = shiftDate(date, 1)) {
          days.push(store.days.get(date) ?? { date, status: "empty", entries: [] });
        }
        return days;
      }),
    getJournalDay: (date) => respondLater(() => readJournal().days.get(date) ?? { date, status: "empty", entries: [] }),
    saveJournalDay: (date, request) =>
      respondLater(() => {
        const store = readJournal();
        if (date > mockJournalDate()) throw journalError(400, "VALIDATION_FAILED", "Chưa ghi được nhật ký cho ngày trong tương lai.");
        const byId = new Map(store.items.filter((i) => !i.archived).map((i) => [i.id, i]));
        const entries = request.entries.map((input): JournalEntry => {
          const item = byId.get(input.itemId);
          if (!item) throw journalError(400, "VALIDATION_FAILED", "Mục nhật ký không còn trong danh mục.");
          const amount = item.kind === "dose" ? (input.amount ?? item.defaultAmount) : (input.amount ?? null);
          return {
            itemId: item.id,
            amount,
            unit: amount === null ? null : (input.unit ?? item.unit),
            value: input.value ?? null,
            text: input.text ?? null,
          };
        });
        const saved: JournalDay = { date, status: "filled", entries };
        store.days.set(date, saved);
        return saved;
      }),
    skipJournalDay: async (date) => {
      await respondLater(() => {
        const store = readJournal();
        if (store.days.get(date)?.status === "filled") throw journalError(409, "CONFLICT", "Ngày này đã có nhật ký.");
        store.days.set(date, { date, status: "skipped", entries: [] });
      });
    },
    getJournalSuggestion: (date) =>
      respondLater(() => {
        const store = readJournal();
        const enabled = new Set(store.items.filter((i) => i.enabled && !i.archived).map((i) => i.id));
        const latest = [...store.days.values()]
          .filter((d) => d.status === "filled" && d.date < date)
          .sort((a, b) => b.date.localeCompare(a.date))[0];
        return latest ? { ...latest, entries: latest.entries.filter((e) => enabled.has(e.itemId)) } : null;
      }),
    getJournalPrompt: () => respondLater(() => mockJournalPrompt(readJournal())),
    getLabResults: () => respondLater(() => sortLabResults(readLabResults())),
    createLabResults: (request) =>
      respondLater(() => {
        const stamp = nowIso();
        const created = request.items.map((item): LabResult => {
          const refLow = item.refLow ?? null;
          const refHigh = item.refHigh ?? null;
          return {
            id: nextMockLabId(),
            measuredOn: request.measuredOn,
            labName: request.labName ?? null,
            source: request.source,
            analyte: item.analyte,
            name: item.name ?? null,
            value: item.value,
            unit: item.unit,
            refLow,
            refHigh,
            refText: item.refText ?? null,
            outOfRange: isOutOfReferenceRange(item.value, refLow, refHigh),
            createdAt: stamp,
            updatedAt: stamp,
          };
        });
        labResultStores.set(scenario, [...readLabResults(), ...created]);
        return created;
      }),
    updateLabResult: (id, request) =>
      respondLater(() => {
        const results = readLabResults();
        const index = results.findIndex((result) => result.id === id);
        const current = results[index];
        if (!current) throw labNotFound();
        const merged = { ...current, ...request };
        const next: LabResult = {
          ...merged,
          outOfRange: isOutOfReferenceRange(merged.value, merged.refLow, merged.refHigh),
          updatedAt: nowIso(),
        };
        labResultStores.set(scenario, results.map((result, position) => (position === index ? next : result)));
        return next;
      }),
    deleteLabResult: async (id) => {
      await respondLater(() => {
        const results = readLabResults();
        if (!results.some((result) => result.id === id)) throw labNotFound();
        labResultStores.set(scenario, results.filter((result) => result.id !== id));
      });
    },

    getLabExtractStatus: () =>
      respondLater(
        (): LabExtractStatusResponse => ({
          enabled: scenario !== "lab-extract-off",
          dailyLimit: LAB_EXTRACT_LIMITS.dailyQuota,
          remainingToday: readExtractRemaining(),
        }),
      ),
    // Cùng thứ tự kiểm như API: tắt (503), hết lượt (429), tính lượt khi nhận tệp, rồi mới "đọc". Lỗi phía dịch vụ
    // đọc thì hoàn lượt; huỷ giữa chừng thì không.
    extractLabResults: async (_upload, { signal } = {}): Promise<ExtractLabResultsResponse> => {
      const error = scenarioError(scenario);
      if (error) throw error;
      if (scenario === "lab-extract-off") throw extractError(503, "FEATURE_DISABLED", MOCK_EXTRACT_MESSAGES.disabled);
      const before = readExtractRemaining();
      if (before <= 0) throw extractError(429, "RATE_LIMITED", MOCK_EXTRACT_MESSAGES.quota);
      labExtractRemaining.set(scenario, before - 1);
      await sleepUnlessAborted(labExtractMs, signal);
      if (scenario === "lab-extract-down") {
        labExtractRemaining.set(scenario, before);
        throw extractError(503, "SERVICE_UNAVAILABLE", MOCK_EXTRACT_MESSAGES.unavailable);
      }
      if (scenario === "lab-extract-unreadable") {
        labExtractRemaining.set(scenario, before);
        throw extractError(400, "VALIDATION_FAILED", MOCK_EXTRACT_MESSAGES.unreadable);
      }
      const remainingToday = before - 1;
      if (scenario === "lab-extract-empty") return { measuredOn: null, labName: null, items: [], remainingToday };
      return { ...structuredClone(extractLabResultsFixture), remainingToday };
    },
  };
}
