import { Injectable, Inject } from "@nestjs/common";
import {
  MetricCatalogResponseSchema,
  metricCatalogItems,
  type MetricCatalogResponse,
  type MetricScreen,
  type MetricScreenResponse,
  type TrendResponse,
} from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { buildBodyScreen, buildFitnessScreen } from "./build-fitness-body.js";
import { buildRecoveryScreen, buildSleepScreen } from "./build-sleep-recovery.js";
import { buildStrainScreen, buildStressScreen } from "./build-strain-stress.js";
import { buildTrend, trendCodesWithoutSource } from "./build-trend.js";
import type { TrendParams } from "./metric-query.pipes.js";
import { readDataDays, readScreenContext, type ScreenContext } from "./screen-context.js";

type ScreenBuilder = (tx: UserTransaction, ctx: ScreenContext) => Promise<MetricScreenResponse>;

const BUILDERS: Record<MetricScreen, ScreenBuilder> = {
  sleep: buildSleepScreen,
  strain: buildStrainScreen,
  recovery: (tx, ctx) => buildRecoveryScreen(tx, ctx),
  stress: buildStressScreen,
  fitness: buildFitnessScreen,
  body: buildBodyScreen,
};

/**
 * Danh mục, màn Chỉ số và xu hướng của chính người gọi. Mọi đọc bảng cá nhân chạy trong một transaction
 * mang ngữ cảnh RLS của phiên (`UserContextService.run`); phản hồi được kiểm bằng schema của
 * `@kinetiq/contracts` trước khi trả (lệch hợp đồng là 500, không trả dữ liệu sai).
 */
@Injectable()
export class MetricsService {
  /** Danh mục tĩnh, cùng phiên bản code: dựng và kiểm một lần. */
  private readonly catalog: MetricCatalogResponse = MetricCatalogResponseSchema.parse({ metrics: metricCatalogItems() });

  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {
    const missing = trendCodesWithoutSource();
    if (missing.length > 0) throw new Error(`MetricsService: mã có xu hướng chưa có nguồn: ${missing.join(", ")}`);
  }

  getCatalog(): MetricCatalogResponse {
    return this.catalog;
  }

  getScreen(session: UserContextSession, screen: MetricScreen, date: string): Promise<MetricScreenResponse> {
    return this.userContext.run(session, async (tx) => BUILDERS[screen](tx, await readScreenContext(tx, session.user.id, date)));
  }

  getTrend(session: UserContextSession, params: TrendParams): Promise<TrendResponse> {
    return this.userContext.run(session, async (tx) => {
      const { first } = await readDataDays(tx, session.user.id, params.end);
      return buildTrend(tx, { userId: session.user.id, ...params, firstDataDate: first });
    });
  }
}
