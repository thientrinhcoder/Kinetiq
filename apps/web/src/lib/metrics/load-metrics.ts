import type { MetricCode, MetricScreen, MetricScreenResponseMap, TrendRange, TrendResponse } from "@kinetiq/contracts";
import { headers } from "next/headers";
import { createApiClient } from "@/lib/api";
import { createApiDataSource, DATA_SOURCE_KIND, getDataSource, type DataSource, type MockScenario } from "@/lib/data-source";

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
  const cookie = (await headers()).get("cookie");
  return createApiDataSource(createApiClient({ headers: cookie ? { cookie } : undefined }));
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
  /** Ngày cuối cửa sổ `YYYY-MM-DD`; bỏ trống là hôm nay giờ Việt Nam. */
  end?: string;
}

/**
 * Xu hướng cùng một khoảng cho nhiều chỉ số của một màn (`GET /api/metrics/trend`), gọi song song, kết quả
 * theo đúng thứ tự `metrics`. Một chỉ số lỗi thì chỉ ô đó lỗi: phần tử là `{ ok: false, error }`, các biểu
 * đồ khác vẫn vẽ.
 */
export async function loadMetricTrends(
  { metrics, range, end }: LoadTrendsQuery,
  options: LoadMetricsOptions = {},
): Promise<Array<{ metric: MetricCode; ok: true; trend: TrendResponse } | { metric: MetricCode; ok: false; error: unknown }>> {
  const source = await metricsDataSource(options);
  const settled = await Promise.allSettled(metrics.map((metric) => source.getMetricTrend({ metric, range, end })));
  return settled.map((result, index) => {
    const metric = metrics[index] as MetricCode;
    return result.status === "fulfilled"
      ? { metric, ok: true as const, trend: result.value }
      : { metric, ok: false as const, error: result.reason };
  });
}

/** Xu hướng của một chỉ số; lỗi ném `ApiClientError`. */
export async function loadMetricTrend(
  metric: MetricCode,
  range: TrendRange,
  end?: string,
  options: LoadMetricsOptions = {},
): Promise<TrendResponse> {
  return (await metricsDataSource(options)).getMetricTrend({ metric, range, end });
}
