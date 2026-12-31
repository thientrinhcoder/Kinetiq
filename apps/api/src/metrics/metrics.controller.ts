import { Controller, Get, Inject, Param, Query } from "@nestjs/common";
import type { MetricCatalogResponse, MetricScreen, MetricScreenResponse, TrendResponse } from "@kinetiq/contracts";
import { Throttle } from "@nestjs/throttler";
import { readRateLimitPerMin } from "../config.js";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { MetricDatePipe, MetricScreenPipe, TrendQueryPipe, type TrendParams } from "./metric-query.pipes.js";
import { MetricsService } from "./metrics.service.js";

/** Một màn vẽ tới 12 biểu đồ, mỗi biểu đồ một yêu cầu; hạn mức chung chỉ đủ đổi khoảng năm lần một phút. */
const TREND_RATE_LIMIT = readRateLimitPerMin() * 5;

/**
 * Tab Chỉ số của chính người đang đăng nhập; không nhận mã người dùng từ ngoài. Bị chặn khi đang dùng mật
 * khẩu tạm hoặc thành viên chưa có passkey như các route dữ liệu khác. `catalog` và `trend` khai báo trước
 * `:screen` để không bị nhận nhầm là tên màn.
 */
@Controller("metrics")
export class MetricsController {
  constructor(@Inject(MetricsService) private readonly metrics: MetricsService) {}

  /** Danh mục chỉ số: nguồn tên, đơn vị, nguồn, mức hỗ trợ chung cho giao diện và trợ lý. */
  @Get("catalog")
  catalog(): MetricCatalogResponse {
    return this.metrics.getCatalog();
  }

  /** Xu hướng 7/30/90 ngày kết thúc ở `end` (bỏ trống là hôm nay), ngày thiếu là `null`. */
  @Throttle({ default: { limit: TREND_RATE_LIMIT } })
  @Get("trend")
  trend(@CurrentSession() session: AuthSession, @Query(new TrendQueryPipe()) query: TrendParams): Promise<TrendResponse> {
    return this.metrics.getTrend(session, query);
  }

  /** Một màn của ngày `date` (bỏ trống là hôm nay giờ Việt Nam); mọi mã của màn có mặt kèm `status`. */
  @Get(":screen")
  screen(
    @CurrentSession() session: AuthSession,
    @Param("screen", new MetricScreenPipe()) screen: MetricScreen,
    @Query("date", new MetricDatePipe()) date: string,
  ): Promise<MetricScreenResponse> {
    return this.metrics.getScreen(session, screen, date);
  }
}
