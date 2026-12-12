import { METRIC_CATALOG, type MetricCode } from "@kinetiq/contracts";
import { CircleSlash } from "lucide-react";
import { ChartFigure, ChartStateBlock, ChartTitle, chartIdFromCode, chartIds, type ChartHeadingLevel } from "@/components/charts/chart-frame";
import { UNSUPPORTED_TEXT } from "@/lib/metrics/metric-display";

/** Phần thân dưới tiêu đề của thẻ xu hướng (đọc số 48 + 12 + SVG 176 + 12 + chú giải 16), để thẻ không nhảy. */
const BODY_HEIGHT = 264;

export interface NeverHadBlockProps {
  metric: MetricCode;
  /** Tiêu đề thẻ; mặc định tên tiếng Việt của danh mục. */
  title?: string;
  /** Lời giải thích vì sao thiết bị không có số này, ví dụ `Tài khoản Garmin của bạn chưa từng có VO2 max.` */
  description: string;
  headingLevel?: ChartHeadingLevel;
}

/**
 * Chỉ số Garmin mà người dùng chưa từng có giá trị nào (ví dụ VO2 max của tài khoản chỉ đeo Cirqa): khối
 * `Thiết bị không hỗ trợ` cùng chiều cao thẻ xu hướng, kèm lời giải thích. Không gọi xu hướng.
 */
export function NeverHadBlock({ metric, title, description, headingLevel = 3 }: NeverHadBlockProps) {
  const heading = title ?? METRIC_CATALOG[metric].nameVi;
  const idBase = chartIdFromCode(metric);
  return (
    <ChartFigure chart="trend" state="unsupported" idBase={idBase} summary={`${heading}: thiết bị không hỗ trợ. ${description}`}>
      <ChartTitle id={chartIds(idBase).title} level={headingLevel}>
        {heading}
      </ChartTitle>
      <ChartStateBlock height={BODY_HEIGHT} icon={<CircleSlash strokeWidth={1.75} />} title={UNSUPPORTED_TEXT} description={description} />
    </ChartFigure>
  );
}
