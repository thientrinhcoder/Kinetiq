import { METRIC_CATALOG, type EnergyDay, type IntradaySeries, type MetricCode, type MetricSeries, type StressDay } from "@kinetiq/contracts";
import { CircleSlash } from "lucide-react";
import type { ReactNode } from "react";
import { LoadingState } from "@/components/states";
import { describeDaySeries, describeEnergyDay, describeStressDay } from "./chart-a11y";
import {
  ChartErrorBlock,
  ChartFigure,
  ChartSkeletonBlock,
  ChartStateBlock,
  ChartTitle,
  chartIdFromCode,
  chartIds,
  type ChartHeadingLevel,
} from "./chart-frame";
import { DAY_SVG, dayBodyHeight, formatDayMonth, type MinuteRange, type MinuteWindow } from "./chart-geometry";
import { DayCurveFigure, type DayCurveData, type DayCurveEmptyMessage, type DayCurveReadoutStats } from "./day-curve-figure";

/*
 * Đường cong trong ngày 24 giờ (docs/design/charts.md §5): Căng thẳng theo khối 10 phút, Năng lượng theo
 * dải, chuỗi Garmin (`hr.series`, `spo2.hourly`, `energy.vendor_series`, `hrv.night_series` theo khoảng ngủ).
 * Thành phần server chọn trạng thái và câu tóm tắt; không hỗ trợ, lỗi, đang tải dựng thẳng ở đây; có dữ
 * liệu (kể cả ngày trống, vẫn vẽ dải trạng thái) thì `DayCurveFigure` (client) vẽ theo bề rộng thật.
 */

interface DayCurveCommon {
  /** Ngày đang xem `YYYY-MM-DD` giờ Việt Nam. */
  date: string;
  /** Tiêu đề thẻ; mặc định theo loại (`Căng thẳng`, `Năng lượng`, tên danh mục của chuỗi). */
  title?: string;
  /** Giấc ngủ chính (phút từ 00:00 ngày `date`, âm là tối hôm trước) khi API không trả khoảng `sleep`. */
  sleep?: MinuteRange | null;
  /** Khoảng hoạt động trong ngày, hiện là Vận động trên dải trạng thái. */
  activities?: ReadonlyArray<MinuteRange>;
  /** Ngày hôm nay `YYYY-MM-DD` giờ Việt Nam (`vnNow().date` ở trang server). */
  today: string;
  /**
   * Phút hiện tại (`vnNow().minute`) khi `date` là hôm nay: vẽ đường `Bây giờ`, phút trước đó không có mẫu
   * hiện Không đo. Không truyền thì không vẽ hai thứ này.
   */
  nowMinute?: number;
  error?: boolean;
  id?: string;
  /** `h2` khi thẻ là đầu mục của màn (`Căng thẳng`, `Năng lượng` trên màn chi tiết); mặc định `h3`. */
  headingLevel?: ChartHeadingLevel;
  /** Chọn sẵn một khối (phút từ 00:00) cho ảnh chụp trang mẫu; màn thật không truyền. */
  demoSelected?: number;
  /** Chữ cuối thẻ, dưới chú giải, cùng nền và đệm với thẻ (câu giải thích, dòng độ phủ, giờ cập nhật). */
  footer?: ReactNode;
  /** Ghi đè câu thẻ trống; mặc định theo chỉ số (`EMPTY_MESSAGES`, docs/design/charts.md §5.6). */
  emptyMessage?: DayCurveEmptyMessage;
  /** Trung bình và thấp nhất của ngày (chỉ số tổng hợp của màn) cho dòng đọc số mặc định của chuỗi `series`. */
  readoutStats?: DayCurveReadoutStats;
}

export type DayCurveProps = DayCurveCommon &
  (
    | { kind: "stress"; /** `null` khi đang tải. */ day: StressDay | null }
    | {
        kind: "energy";
        day: EnergyDay | null;
        /** Body Battery của Garmin để đối chiếu, vẽ nét đứt sau đường Năng lượng. */
        vendorSeries?: IntradaySeries | null;
      }
    | {
        kind: "series";
        code: MetricCode;
        series: MetricSeries | null;
        /** Trục ngang riêng, ví dụ khoảng ngủ cho `hrv.night_series`; mặc định 00:00–24:00. */
        window?: MinuteWindow;
      }
  );

const GARMIN_HINT = "Đeo đồng hồ và đồng bộ Garmin";

/** Câu thẻ trống riêng từng chuỗi (docs/design/metrics-strain.md, metrics-recovery.md mục 4). */
const EMPTY_MESSAGES: Partial<Record<MetricCode, DayCurveEmptyMessage>> = {
  "hr.series": { title: "Chưa có dữ liệu nhịp tim ngày này", hint: `${GARMIN_HINT} để xem nhịp tim trong ngày.` },
  "hrv.night_series": { title: "Chưa có HRV trong đêm", hint: "Đeo đồng hồ khi ngủ rồi đồng bộ Garmin." },
  "spo2.hourly": { title: "Chưa có SpO2 theo giờ ngày này", hint: "Bật đo SpO2 trên đồng hồ để xem theo giờ." },
};

function emptyMessageOf(props: DayCurveProps, title: string): DayCurveEmptyMessage {
  if (props.emptyMessage) return props.emptyMessage;
  const isToday = props.date === props.today;
  const when = isToday ? "hôm nay" : `ngày ${formatDayMonth(props.date)}`;
  if (props.kind === "energy") {
    return {
      title: `Chưa có Năng lượng ${when}`,
      hint: `Kinetiq cần nhịp tim từ đồng hồ để tính Năng lượng. ${GARMIN_HINT}.`,
    };
  }
  if (props.kind === "series") {
    return EMPTY_MESSAGES[props.code] ?? { title: `Chưa có dữ liệu ${when}`, hint: `${GARMIN_HINT} để xem ${title.toLowerCase()}.` };
  }
  return { title: `Chưa có dữ liệu ${when}`, hint: `${GARMIN_HINT} để xem ${title} trong ngày.` };
}

const DEFAULT_TITLES = { stress: "Căng thẳng", energy: "Năng lượng" } as const;

function codeOf(props: DayCurveProps): MetricCode {
  if (props.kind === "series") return props.code;
  return props.kind === "stress" ? "stress.self_avg" : "energy.self_wake";
}

export function DayCurve(props: DayCurveProps) {
  const code = codeOf(props);
  const title = props.title ?? (props.kind === "series" ? METRIC_CATALOG[props.code].nameVi : DEFAULT_TITLES[props.kind]);
  const idBase = props.id ?? `${chartIdFromCode(code)}-trong-ngay`;
  const ids = chartIds(idBase);
  const aside = props.kind === "stress" ? "Ước tính từ nhịp tim" : undefined;
  const headingLevel = props.headingLevel ?? 3;
  const header = (
    <ChartTitle id={ids.title} aside={aside} level={headingLevel}>
      {title}
    </ChartTitle>
  );
  const vendor = props.kind === "energy" && (props.vendorSeries?.length ?? 0) > 0;
  const bodyHeight = dayBodyHeight(props.kind, vendor);

  const unsupported =
    props.kind === "series" && (METRIC_CATALOG[props.code].support === "unsupported" || props.series?.status === "unsupported");
  if (unsupported) {
    return (
      <ChartFigure chart="intraday" state="unsupported" idBase={idBase} summary={`${title}: thiết bị không hỗ trợ.`}>
        {header}
        <ChartStateBlock
          height={bodyHeight}
          icon={<CircleSlash strokeWidth={1.75} />}
          title="Thiết bị không hỗ trợ"
          description="Gói Garmin Personal không trả chỉ số này."
        />
      </ChartFigure>
    );
  }

  if (props.error) {
    return (
      <ChartFigure chart="intraday" state="error" idBase={idBase} summary={`${title} trong ngày: không tải được dữ liệu.`}>
        {header}
        <ChartErrorBlock height={bodyHeight} />
      </ChartFigure>
    );
  }

  const data: DayCurveData | null =
    props.kind === "stress"
      ? props.day && { kind: "stress", day: props.day }
      : props.kind === "energy"
        ? props.day && { kind: "energy", day: props.day, vendorSeries: props.vendorSeries ?? [] }
        : props.series && { kind: "series", code: props.code, series: props.series, window: props.window };

  if (data === null) {
    const loadingTitle = props.kind === "stress" ? "Đang tải Căng thẳng trong ngày…" : `Đang tải ${title.toLowerCase()} trong ngày…`;
    return (
      <ChartFigure chart="intraday" state="loading" idBase={idBase} summary={loadingTitle}>
        {header}
        <LoadingState title={loadingTitle} className="flex flex-col gap-3" style={{ height: bodyHeight }}>
          <span className="flex h-12 flex-col justify-between">
            <ChartSkeletonBlock className="h-8 w-24" />
            <ChartSkeletonBlock className="h-3 w-36" />
          </span>
          <ChartSkeletonBlock className="w-[calc(100%-48px)]" style={{ height: DAY_SVG.trackHeight }} />
          <ChartSkeletonBlock className="w-[calc(100%-48px)]" style={{ height: DAY_SVG.plotBottom - DAY_SVG.plotTop }} />
          <ChartSkeletonBlock className="h-4 w-[calc(100%-48px)]" />
        </LoadingState>
      </ChartFigure>
    );
  }

  let summary: string;
  let state: "full" | "empty" | "learning" | "partial";
  if (data.kind === "stress") {
    summary = describeStressDay(data.day);
    const empty = data.day.avg === null || data.day.series.length === 0;
    state = empty ? "empty" : data.day.calibration.stage === "learning" ? "learning" : data.day.lowWear ? "partial" : "full";
  } else if (data.kind === "energy") {
    summary = describeEnergyDay(data.day);
    const empty = data.day.current === null || data.day.series.length === 0;
    state = empty ? "empty" : data.day.calibration.stage === "calibrating" ? "learning" : data.day.gaps.length > 0 ? "partial" : "full";
  } else {
    const def = METRIC_CATALOG[data.code];
    summary = describeDaySeries(title, def, props.date, data.series.points);
    state = data.series.status === "ok" ? (data.series.points.some(([, v]) => v === null) ? "partial" : "full") : "empty";
  }

  return (
    <DayCurveFigure
      data={data}
      title={title}
      name={title}
      aside={aside}
      headingLevel={headingLevel}
      idBase={idBase}
      summary={summary}
      state={state}
      date={props.date}
      nowMinute={props.date === props.today && props.nowMinute !== undefined ? props.nowMinute : null}
      sleep={props.sleep ?? null}
      activities={props.activities ? [...props.activities] : []}
      demoSelected={props.demoSelected}
      footer={props.footer}
      emptyMessage={emptyMessageOf(props, title)}
      readoutStats={props.readoutStats}
    />
  );
}
