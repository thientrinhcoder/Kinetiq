import type { MetricCode, MetricScreen, MetricScreenResponseMap, TrendBucket, TrendRange, TrendResponse } from "@kinetiq/contracts";
import { forwardedHeaders } from "@/lib/forwarded-headers";
import { createApiClient } from "@/lib/api";
import { createApiDataSource, DATA_SOURCE_KIND, getDataSource, type DataSource, type MetricTrendQuery, type MockScenario } from "@/lib/data-source";
import { trendTooDense } from "./trend-range";

/*
 * Lối lấy dữ liệu dùng chung của tab Chỉ số, gọi từ server component. Chế độ `mock` đọc fixture qua
 * `@/lib/data-source`; chế độ api gọi API từ server và chuyển tiếp cookie phiên của yêu cầu hiện tại (Next
 * không tự gửi cookie của trình duyệt khi server component gọi API), như `lib/today/load-today.ts`.
 * Lỗi là `ApiClientError` (401, mạng, lệch hợp đồng, 400 ngày sai); trang tự hiện trạng thái lỗi.
 */

export interface LoadMetricsOptions {
  /** Kịch bản dữ liệu mẫu (`?kich-ban=`); chế độ api bỏ qua. */
  scenario?: MockScenario;
}

/** Nguồn dữ liệu của yêu cầu hiện tại: mock đọc fixture, api chuyển tiếp cookie phiên. Dùng chung cho mọi lối nạp của tab Chỉ số. */
export async function metricsDataSource({ scenario }: LoadMetricsOptions): Promise<DataSource> {
  if (DATA_SOURCE_KIND === "mock") return getDataSource({ scenario });
  return createApiDataSource(createApiClient({ headers: await forwardedHeaders() }));
}

/** Một màn của tab Chỉ số (`GET /api/metrics/:screen?date=`); `date` dạng `YYYY-MM-DD`, bỏ trống là hôm nay. */
export async function loadMetricsScreen<S extends MetricScreen>(
  screen: S,
  date?: string,
  options: LoadMetricsOptions = {},
): Promise<MetricScreenResponseMap[S]> {
  return (await metricsDataSource(options)).getMetricsScreen(screen, { date });
}

export interface LoadTrendsQuery {
  metrics: ReadonlyArray<MetricCode>;
  range: TrendRange;
  /** Kỳ gộp; bỏ trống là API tự chọn theo khoảng. */
  bucket?: TrendBucket;
  /** Ngày cuối cửa sổ `YYYY-MM-DD`; bỏ trống là hôm nay giờ Việt Nam. */
  end?: string;
}

/**
 * Xu hướng cùng một khoảng cho nhiều chỉ số của một màn (`GET /api/metrics/trend`), gọi song song, kết quả
 * theo đúng thứ tự `metrics`. Một chỉ số lỗi thì chỉ ô đó lỗi: phần tử là `{ ok: false, error }`, các biểu
 * đồ khác vẫn vẽ.
 */
export async function loadMetricTrends(
  { metrics, range, bucket, end }: LoadTrendsQuery,
  options: LoadMetricsOptions = {},
): Promise<Array<{ metric: MetricCode; ok: true; trend: TrendResponse } | { metric: MetricCode; ok: false; error: unknown }>> {
  const source = await metricsDataSource(options);
  const settled = await Promise.allSettled(metrics.map((metric) => fetchTrend(source, { metric, range, bucket, end })));
  return settled.map((result, index) => {
    const metric = metrics[index] as MetricCode;
    return result.status === "fulfilled"
      ? { metric, ok: true as const, trend: result.value }
      : { metric, ok: false as const, error: result.reason };
  });
}

/** Một xu hướng; kỳ xin cho quá nhiều cột ở `Tất cả` thì bỏ và tải lại theo kỳ API tự chọn. */
export async function fetchTrend(source: Pick<DataSource, "getMetricTrend">, query: MetricTrendQuery): Promise<TrendResponse> {
  const trend = await source.getMetricTrend(query);
  return query.bucket && trendTooDense(trend) ? source.getMetricTrend({ ...query, bucket: undefined }) : trend;
}

/** Xu hướng của một chỉ số; lỗi ném `ApiClientError`. */
export async function loadMetricTrend(
  query: MetricTrendQuery,
  options: LoadMetricsOptions = {},
): Promise<TrendResponse> {
  return fetchTrend(await metricsDataSource(options), query);
}
