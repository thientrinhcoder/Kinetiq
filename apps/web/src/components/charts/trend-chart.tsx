import { METRIC_CATALOG, type MetricCode, type ScoreCalibration, type TrendResponse } from "@kinetiq/contracts";
import { CalendarClock, ChartNoAxesColumn, CircleSlash } from "lucide-react";
import { CALIBRATION_MESSAGES, SCORE_LABELS } from "@/components/score/score-state";
import { LoadingState } from "@/components/states";
import { trendRangePhrase } from "@/lib/metrics/trend-range";
import { describeTrend, isTrendLearning } from "./chart-a11y";
import {
  ChartChip,
  ChartErrorBlock,
  ChartFigure,
  ChartSkeletonBlock,
  ChartStateBlock,
  ChartTitle,
  chartIdFromCode,
  chartIds,
  type ChartHeadingLevel,
} from "./chart-frame";
import type { TrendReadoutDefault } from "./trend-figure";
import { TrendFigure } from "./trend-figure";

/*
 * Biểu đồ xu hướng (docs/design/charts.md §4). Thành phần server chọn trạng thái từ dữ liệu:
 * không hỗ trợ, lỗi, đang tải, trống, đang học chưa có số dựng thẳng ở đây; có số thì giao cho `TrendFigure`
 * (client) vẽ SVG theo bề rộng thật và xử lý chạm, kéo, bàn phím. Mọi trạng thái cao bằng trạng thái đầy đủ.
 */

/** Phần thân dưới tiêu đề: dòng đọc số 48 + 12 + SVG 176 + 12 + chú giải 16. */
const BODY_HEIGHT = 264;

export interface TrendChartProps {
  metric: MetricCode;
  /** Phản hồi `GET /api/metrics/trend`; `null` khi đang tải lần đầu. Mã `unsupported` của danh mục không cần dữ liệu. */
  trend: TrendResponse | null;
  /** Tiêu đề thẻ; mặc định tên tiếng Việt của danh mục (`HRV đêm qua`). */
  title?: string;
  /** Tên ngắn trong câu đọc (`HRV`); mặc định bằng tiêu đề. */
  name?: string;
  /** Hiệu chỉnh nền cá nhân của màn, cho chip `Đang học cơ thể bạn (5/14 ngày)`. */
  calibration?: ScoreCalibration | null;
  /** Gọi API lỗi: `ErrorState` cùng chiều cao. */
  error?: boolean;
  /** Ngày hôm nay `YYYY-MM-DD` giờ Việt Nam (`vnNow().date` ở trang server), cho nhãn `Hôm nay`. */
  today: string;
  /** Gốc id của tiêu đề và câu tóm tắt; mặc định từ mã chỉ số. Hai biểu đồ cùng mã trên một trang phải khác nhau. */
  id?: string;
  /** `h2` khi thẻ là đầu mục của màn; mặc định `h3`. */
  headingLevel?: ChartHeadingLevel;
  /**
   * Ngày dòng đọc số hiện khi chưa chọn: `end` (mặc định) là ngày cuối khoảng; `latest` là ngày gần nhất có
   * số, cho chỉ số thưa như VO2 max, cân nặng.
   */
  readoutDefault?: TrendReadoutDefault;
  /** Chọn sẵn một ngày cho ảnh chụp trang mẫu; màn thật không truyền. */
  demoSelected?: string;
  /** Chữ phụ bên phải tiêu đề, ví dụ `Ước tính từ nhịp tim`; hiện ở mọi trạng thái của thẻ. */
  aside?: string;
}

/** Tên điểm dùng trong câu `Kinetiq cần 14 ngày dữ liệu để tính …`. */
function scoreNameFor(metric: MetricCode, fallback: string): string {
  if (metric === "recovery.score") return SCORE_LABELS.recovery;
  if (metric === "sleep.score") return SCORE_LABELS.sleep;
  return fallback;
}

export function TrendChart({
  metric,
  trend,
  title,
  name,
  calibration,
  error,
  today,
  id,
  headingLevel = 3,
  readoutDefault = "end",
  demoSelected,
  aside,
}: TrendChartProps) {
  const def = METRIC_CATALOG[metric];
  const heading = title ?? def.nameVi;
  const spokenName = name ?? heading;
  const idBase = id ?? chartIdFromCode(metric);
  const ids = chartIds(idBase);
  const header = (
    <ChartTitle id={ids.title} aside={aside} level={headingLevel}>
      {heading}
    </ChartTitle>
  );

  if (def.support === "unsupported" || trend?.status === "unsupported") {
    return (
      <ChartFigure chart="trend" state="unsupported" idBase={idBase} summary={`${spokenName}: thiết bị không hỗ trợ.`}>
        {header}
        <ChartStateBlock
          height={BODY_HEIGHT}
          icon={<CircleSlash strokeWidth={1.75} />}
          title="Thiết bị không hỗ trợ"
          description="Gói Garmin Personal không trả chỉ số này."
        />
      </ChartFigure>
    );
  }

  if (error) {
    return (
      <ChartFigure chart="trend" state="error" idBase={idBase} summary={`Xu hướng ${spokenName}: không tải được dữ liệu.`}>
        {header}
        <ChartErrorBlock height={BODY_HEIGHT} />
      </ChartFigure>
    );
  }

  if (trend === null) {
    return (
      <ChartFigure chart="trend" state="loading" idBase={idBase} summary={`Đang tải biểu đồ ${spokenName}…`}>
        {header}
        <LoadingState title={`Đang tải biểu đồ ${spokenName}…`} className="flex flex-col gap-3" style={{ height: BODY_HEIGHT }}>
          <span className="flex h-12 flex-col justify-between">
            <ChartSkeletonBlock className="h-8 w-30" />
            <ChartSkeletonBlock className="h-3 w-40" />
          </span>
          <ChartSkeletonBlock className="h-36 w-[calc(100%-48px)]" />
          <ChartSkeletonBlock className="mt-auto h-4 w-48" />
        </LoadingState>
      </ChartFigure>
    );
  }

  const summary = describeTrend({ name: spokenName, code: metric, spec: def, trend, calibration, today: today });
  const learning = isTrendLearning(trend, calibration);
  const daysWithData = trend.points.filter((p) => p.value !== null).length;
  const progress = {
    collected: Math.min(calibration?.daysRequired ?? 14, calibration?.daysCollected ?? daysWithData),
    required: calibration?.daysRequired ?? 14,
  };
  const learningChip = (
    <ChartChip icon={<CalendarClock strokeWidth={2.25} />}>{CALIBRATION_MESSAGES.learning(progress)}</ChartChip>
  );

  if (trend.status === "no_data") {
    return (
      <ChartFigure chart="trend" state={learning ? "learning" : "empty"} idBase={idBase} summary={summary}>
        {header}
        {learning ? (
          <ChartStateBlock
            height={BODY_HEIGHT}
            icon={<ChartNoAxesColumn strokeWidth={1.75} />}
            title={`Kinetiq cần ${progress.required} ngày dữ liệu để tính ${scoreNameFor(metric, heading)}.`}
          >
            <span className="mt-2">{learningChip}</span>
          </ChartStateBlock>
        ) : (
          <ChartStateBlock
            height={BODY_HEIGHT}
            icon={<ChartNoAxesColumn strokeWidth={1.75} />}
            title={trend.range === "all" ? "Chưa có dữ liệu" : `Chưa có dữ liệu trong ${trendRangePhrase(trend.range)}`}
            description="Đồng bộ Garmin để xem xu hướng."
          />
        )}
      </ChartFigure>
    );
  }

  const state = learning ? "learning" : daysWithData < trend.points.length ? "partial" : "full";
  return (
    <TrendFigure
      metric={metric}
      trend={trend}
      title={heading}
      name={spokenName}
      idBase={idBase}
      summary={summary}
      state={state}
      today={today}
      learningLabel={learning ? CALIBRATION_MESSAGES.learning(progress) : null}
      headingLevel={headingLevel}
      readoutDefault={readoutDefault}
      demoSelected={demoSelected}
      aside={aside}
    />
  );
}
