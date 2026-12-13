import { createApiDataSource } from "./api";
import { resolveDataSourceKind, type DataSourceKind, type MockScenario } from "./config";
import { createMockDataSource } from "./mock";
import type { DataSource } from "./types";

// Truy cập trực tiếp `process.env.NEXT_PUBLIC_...` để Next nhúng giá trị lúc build.
// Giá trị lạ ném lỗi ngay khi module được nạp, nên `next build` và trang đầu tiên của `next dev` hỏng rõ ràng.
export const DATA_SOURCE_KIND: DataSourceKind = resolveDataSourceKind(
  process.env.NEXT_PUBLIC_KINETIQ_DATA_SOURCE,
);

export interface GetDataSourceOptions {
  /** Chỉ có tác dụng ở chế độ `mock`. */
  scenario?: MockScenario;
  delayMs?: number;
}

/** Điểm vào duy nhất của màn hình để lấy dữ liệu. */
export function getDataSource(options: GetDataSourceOptions = {}): DataSource {
  return DATA_SOURCE_KIND === "mock" ? createMockDataSource(options) : createApiDataSource();
}

export { buildLabExtractForm, createApiDataSource } from "./api";
export {
  DATA_SOURCE_KINDS,
  MOCK_SCENARIOS,
  resolveDataSourceKind,
  resolveMockScenario,
  type DataSourceKind,
  type MockScenario,
} from "./config";
export {
  createMockDataSource,
  MOCK_GARMIN_BACKFILL_STEP_DAYS,
  MOCK_GARMIN_BACKFILL_STEP_MS,
  MOCK_GARMIN_CHECK_MS,
  MOCK_GARMIN_KEY_PREFIXES,
  MOCK_LAB_EXTRACT_MS,
  MOCK_LAB_EXTRACT_REMAINING,
  MOCK_RETRY_AFTER_SEC,
  MOCK_SYNC_COOLDOWN_ELAPSED_SEC,
  MOCK_SYNC_QUEUED_MS,
  MOCK_SYNC_RUN_MS,
  type MockDataSourceOptions,
} from "./mock";
export type { DataSource, LabExtractUpload, MetricTrendQuery } from "./types";
