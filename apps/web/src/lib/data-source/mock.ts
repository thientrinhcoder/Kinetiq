import {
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

/** Nguồn dữ liệu mẫu: trả fixture của `@kinetiq/contracts`, không gọi mạng. */
export function createMockDataSource({
  scenario = "ready",
  delayMs = 0,
}: MockDataSourceOptions = {}): DataSource {
  async function respond<T>(value: T): Promise<T> {
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    const error = scenarioError(scenario);
    if (error) throw error;
    // Bản sao để màn hình sửa kết quả không làm hỏng fixture dùng chung.
    return structuredClone(value);
  }

  return {
    getHealth: () => respond(healthOkFixture),
    getToday: () => respond(scenario === "learning" ? todayLearningFixture : todayReadyFixture),
    requestSync: () => respond(scenario === "sync-failed" ? syncFailedFixture : syncQueuedFixture),
  };
}
