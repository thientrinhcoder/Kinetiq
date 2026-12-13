"use client";

import {
  ENERGY_BANDS,
  energyBandOf,
  METRIC_CATALOG,
  STRESS_BANDS,
  stressBandOf,
  type EnergyDay,
  type IntradaySeries,
  type MetricCode,
  type MetricSeries,
  type StressDay,
} from "@kinetiq/contracts";
import { CalendarClock, CircleAlert, Hourglass, Moon } from "lucide-react";
import type { ReactNode } from "react";
import { CALIBRATION_MESSAGES } from "@/components/score/score-state";
import { Badge } from "@/components/ui/badge";
import { focusRing } from "@/components/ui/interaction";
import { EMPTY_VALUE, formatClock, formatDuration, formatNumber } from "@/lib/format";
import {
  ENERGY_BAND_LABELS_VI,
  energyBandLabel,
  STRESS_BAND_LABELS_VI,
  STRESS_EXTRA_LABELS_VI,
  stressBandLabel,
} from "@/lib/metrics/labels";
import { cn } from "@/lib/utils";
import { energyCalibrationProgress, spokenMetricValue } from "./chart-a11y";
import {
  ChartChip,
  ChartFigure,
  ChartTitle,
  chartIds,
  HATCH_BACKGROUND,
  HatchPattern,
  LegendSwatch,
  type ChartHeadingLevel,
  type ChartState,
} from "./chart-frame";
import {
  addDaysToKey,
  AXIS_LABEL_OFFSET,
  blockAverages,
  BLOCK_MINUTES,
  DAY_SVG,
  dayTrack,
  dayXTicks,
  formatDayMonth,
  FULL_DAY,
  gapAt,
  intradayDomain,
  lineSegments,
  MINUTES_PER_DAY,
  minuteAtX,
  minuteX,
  plotWidth,
  seriesValueAt,
  styledSegments,
  trackKindAt,
  valueY,
  type DayTrack,
  type MinuteRange,
  type MinuteWindow,
  type ValueDomain,
} from "./chart-geometry";
import { CHART_TONE_CLASSES, energyTone, stressTone, type ChartTone } from "./chart-tones";
import { useChartSelection, useChartWidth } from "./use-chart-interaction";

/*
 * Phần vẽ của đường cong trong ngày (docs/design/charts.md §5). Dải trạng thái (Ngủ, Vận động, Không đo)
 * ở y 0…10, vùng vẽ y 16…144, trục 00:00–24:00. Đường và cột dừng ở mép khoảng ngủ, vận động, không đo và
 * ở mẫu `null`; riêng Năng lượng vẫn vẽ khi ngủ và vẽ nét đứt trong khoảng Không đo (ước tính).
 */

export type DayCurveData =
  | { kind: "stress"; day: StressDay }
  | { kind: "energy"; day: EnergyDay; vendorSeries: IntradaySeries }
  | { kind: "series"; code: MetricCode; series: MetricSeries; window?: MinuteWindow };

const SCORE_DOMAIN: ValueDomain = { min: 0, max: 100, ticks: [0, 50, 100], inverted: false };
const SCORE_TICKS = [0, 25, 50, 75, 100] as const;

const SERIES_TONES: Partial<Record<MetricCode, ChartTone>> = {
  "hr.series": "strain",
  "energy.vendor_series": "subtle",
};

interface Readout {
  text: string;
  unit: string | null;
  band: { label: string; tone: ChartTone } | null;
  sub: string;
  /** Câu cho `aria-valuetext`. */
  spoken: string;
}

const TRACK_WORDS: Record<keyof DayTrack, string> = {
  sleep: "Đang ngủ",
  activity: "Vận động",
  unmeasured: "Không đo: không có nhịp tim",
};

export interface DayCurveFigureProps {
  data: DayCurveData;
  title: string;
  name: string;
  aside?: string;
  headingLevel: ChartHeadingLevel;
  idBase: string;
  summary: string;
  state: Extract<ChartState, "full" | "empty" | "learning" | "partial">;
  date: string;
  nowMinute: number | null;
  sleep: MinuteRange | null;
  activities: MinuteRange[];
  demoSelected?: number;
  footer?: ReactNode;
  /** Câu của thẻ trống: dòng đậm và dòng hướng dẫn, riêng từng chỉ số. */
  emptyMessage: DayCurveEmptyMessage;
  /** Trung bình và thấp nhất của ngày từ chỉ số tổng hợp; thiếu thì tính từ chuỗi. */
  readoutStats?: DayCurveReadoutStats;
}

export interface DayCurveEmptyMessage {
  title: string;
  hint: string;
}

export interface DayCurveReadoutStats {
  avg: number | null;
  min: number | null;
}

function seriesOf(data: DayCurveData): IntradaySeries {
  return data.kind === "series" ? data.series.points : data.day.series;
}

/** Chuỗi trong cửa sổ trục ngang (bỏ phần tối hôm trước, sáng hôm sau). */
function withinWindow(series: IntradaySeries, window: MinuteWindow): IntradaySeries {
  return series.filter(([m]) => m >= window.from && m <= window.to);
}

/** Bỏ mẫu sau "bây giờ" của hôm nay: bên phải đường `Bây giờ` luôn trống. */
function clipToNow(data: DayCurveData, now: number | null): DayCurveData {
  if (now === null) return data;
  const before = (series: IntradaySeries) => series.filter(([m]) => m <= now);
  if (data.kind === "series") return { ...data, series: { ...data.series, points: before(data.series.points) } };
  if (data.kind === "energy") return { ...data, day: { ...data.day, series: before(data.day.series) }, vendorSeries: before(data.vendorSeries) };
  return { ...data, day: { ...data.day, series: before(data.day.series) } };
}

export function DayCurveFigure(props: DayCurveFigureProps) {
  const data = clipToNow(props.data, props.nowMinute);
  const { title, name, aside, headingLevel, idBase, summary, state, date, nowMinute, sleep, activities, demoSelected, footer, emptyMessage, readoutStats } = props;
  const ids = chartIds(idBase);
  const window = data.kind === "series" && data.window ? data.window : FULL_DAY;
  const [plotRef, width] = useChartWidth();
  const plot = plotWidth(width);
  const series = seriesOf(data);
  const empty = state === "empty";
  const track = dayTrack({
    gaps: data.kind === "series" ? [] : data.day.gaps,
    // Chuỗi gốc (chưa cắt ở "bây giờ") để biết mẫu cuối thật cho khoảng ngủ sau giờ đi ngủ.
    series: seriesOf(props.data),
    sleep,
    activities,
    now: nowMinute,
    window,
    sleepAfterSeries: data.kind === "energy" && data.day.atBed !== null,
  });
  const domain = data.kind === "series" ? intradayDomain(data.code, data.series.points) : SCORE_DOMAIN;
  const y = (value: number) => valueY(value, domain, DAY_SVG.plotTop, DAY_SVG.plotBottom);
  const x = (minute: number) => minuteX(minute, plot, window);

  const blockCount = Math.max(1, Math.round((window.to - window.from) / BLOCK_MINUTES));
  const blockOf = (minute: number) => Math.min(blockCount - 1, Math.max(0, Math.floor((minute - window.from) / BLOCK_MINUTES)));
  const blockStart = (block: number) => window.from + block * BLOCK_MINUTES;
  const lastSample = [...series].reverse().find(([, v]) => v !== null)?.[0];
  const defaultBlock = blockOf(nowMinute ?? lastSample ?? window.to - 1);

  const { selected, current, handlers } = useChartSelection({
    count: blockCount,
    defaultIndex: defaultBlock,
    pageStep: 60 / BLOCK_MINUTES,
    indexAtX: (px) => blockOf(minuteAtX(px, plot, window)),
    initial: demoSelected === undefined ? null : blockOf(demoSelected),
  });

  const stressBlocks = data.kind === "stress" ? blockAverages(data.day.series) : null;
  const readout = readoutFor(data, { selected, blockStart, track, stressBlocks, isToday: nowMinute !== null, date, stats: readoutStats });
  const currentReadout = selected === null ? readoutFor(data, { selected: current, blockStart, track, stressBlocks, isToday: nowMinute !== null, date, stats: readoutStats }) : readout;
  const chips = chipsFor(data);

  return (
    <ChartFigure chart="intraday" state={state} idBase={idBase} summary={summary}>
      <figcaption className="flex min-w-0 flex-col gap-3">
        <ChartTitle id={ids.title} aside={aside} level={headingLevel}>
          {title}
        </ChartTitle>
        <div data-part="readout" className="flex h-12 min-w-0 flex-col">
          <div className="flex h-8 min-w-0 items-center justify-between gap-2">
            <p className="flex min-w-0 items-baseline gap-1.5">
              <span className={cn("font-numeric text-title-2 tabular-nums", readout.text === EMPTY_VALUE ? "text-text-subtle" : "text-text")}>
                {readout.text}
              </span>
              {readout.unit ? <span className="text-footnote text-text-muted">{readout.unit}</span> : null}
              {readout.band ? (
                <Badge tone="neutral" size="sm" className={cn("self-center", CHART_TONE_CLASSES[readout.band.tone].text)}>
                  {readout.band.label}
                </Badge>
              ) : null}
            </p>
            {chips.length > 0 ? <span className="flex min-w-0 flex-wrap justify-end gap-1">{chips}</span> : null}
          </div>
          <p className="h-4 truncate text-caption text-text-muted">{readout.sub}</p>
        </div>
      </figcaption>

      <div ref={plotRef} className="relative min-w-0" style={{ height: DAY_SVG.height }}>
        <svg aria-hidden="true" viewBox={`0 0 ${width} ${DAY_SVG.height}`} width="100%" height={DAY_SVG.height} className="block animate-fade-in overflow-visible">
          <HatchPattern id={`${idBase}-gach-van-dong`} kind="activity" />
          <HatchPattern id={`${idBase}-gach-khong-do`} kind="unmeasured" />
          <TrackLayer track={track} x={x} idBase={idBase} plotFill={!empty} />
          <ScoreOrSeriesGrid data={data} domain={domain} plot={plot} y={y} />
          {empty ? null : <Marks data={data} x={x} y={y} track={track} stressBlocks={stressBlocks} plot={plot} window={window} />}
          {nowMinute !== null && nowMinute > window.from && nowMinute < window.to ? (
            <line
              x1={x(nowMinute)}
              x2={x(nowMinute)}
              y1={DAY_SVG.plotTop}
              y2={DAY_SVG.plotBottom}
              strokeWidth={1}
              strokeDasharray="2 3"
              className="stroke-text-muted"
            />
          ) : null}
          {selected !== null ? (
            <line
              x1={x(blockStart(selected) + BLOCK_MINUTES / 2)}
              x2={x(blockStart(selected) + BLOCK_MINUTES / 2)}
              y1={DAY_SVG.plotTop}
              y2={DAY_SVG.plotBottom}
              strokeWidth={1}
              className="stroke-text-subtle"
            />
          ) : null}
          {dayXTicks(plot, window).map((tick) => (
            <g key={tick.minute}>
              <line x1={tick.x} x2={tick.x} y1={DAY_SVG.plotBottom} y2={DAY_SVG.plotBottom + 4} strokeWidth={1} className="stroke-border" />
              <text
                x={tick.x}
                y={DAY_SVG.axisTop + 12}
                textAnchor={tick.x < 20 ? "start" : "middle"}
                className="fill-text-subtle font-numeric text-caption tabular-nums"
              >
                {tick.minute === MINUTES_PER_DAY ? "24:00" : formatClock(tick.minute)}
              </text>
            </g>
          ))}
        </svg>
        {empty ? (
          <div
            className="absolute left-0 flex flex-col items-center justify-center gap-1 px-4 text-center"
            style={{ top: DAY_SVG.plotTop, width: plot, height: DAY_SVG.plotBottom - DAY_SVG.plotTop }}
          >
            <p className="text-footnote font-semibold text-text">{emptyMessage.title}</p>
            <p className="text-caption text-text-subtle">{emptyMessage.hint}</p>
          </div>
        ) : (
          <div
            role="slider"
            tabIndex={0}
            aria-label={`Chọn giờ trên biểu đồ ${name}`}
            aria-valuemin={1}
            aria-valuemax={blockCount}
            aria-valuenow={current + 1}
            aria-valuetext={currentReadout.spoken}
            className={cn("absolute left-0 cursor-pointer rounded-xs select-none", focusRing)}
            style={{ top: DAY_SVG.plotTop, width: plot, height: DAY_SVG.plotBottom - DAY_SVG.plotTop, touchAction: "pan-y" }}
            {...handlers}
          />
        )}
      </div>

      {data.kind === "stress" ? <StressLegend day={data.day} hidden={empty} /> : null}
      {data.kind === "energy" ? <EnergyLegend withVendor={data.vendorSeries.length > 0} hidden={empty} /> : null}
      {footer}
    </ChartFigure>
  );
}

// ---------------------------------------------------------------------------------------------------
// Dòng đọc số
// ---------------------------------------------------------------------------------------------------

interface ReadoutContext {
  selected: number | null;
  blockStart: (block: number) => number;
  track: DayTrack;
  stressBlocks: Array<number | null> | null;
  isToday: boolean;
  /** Ngày đang xem `YYYY-MM-DD`, cho `Trung bình ngày 01/12`. */
  date: string;
  stats?: DayCurveReadoutStats;
}

function noValue(sub: string): Readout {
  return { text: EMPTY_VALUE, unit: null, band: null, sub, spoken: `${sub.replace(" · ", ": ").toLowerCase()}` };
}

function readoutFor(data: DayCurveData, { selected, blockStart, track, stressBlocks, isToday, date, stats }: ReadoutContext): Readout {
  if (data.kind === "stress") {
    const { day } = data;
    if (selected === null) {
      if (day.avg === null) return noValue("Không có dữ liệu");
      const band = stressBandOf(day.avg);
      const label = stressBandLabel(band);
      const sub = [
        isToday ? "Trung bình hôm nay" : `Trung bình ngày ${formatDayMonth(date)}`,
        day.max === null ? null : `cao nhất ${formatNumber(day.max)}`,
        day.sleepAvg === null ? null : `khi ngủ ${formatNumber(day.sleepAvg)}`,
      ]
        .filter(Boolean)
        .join(" · ");
      return { text: formatNumber(day.avg), unit: null, band: { label, tone: stressTone(band) }, sub, spoken: `${sub}: ${formatNumber(day.avg)}, mức ${label}` };
    }
    const minute = blockStart(selected);
    const kind = trackKindAt(track, minute);
    if (kind) return noValue(`${formatClock(minute)} · ${TRACK_WORDS[kind]}`);
    const value = stressBlocks?.[selected] ?? null;
    if (value === null) return noValue(`${formatClock(minute)} · Không có dữ liệu`);
    const band = stressBandOf(value);
    const label = stressBandLabel(band);
    const sub = `${formatClock(minute)}–${formatClock(minute + BLOCK_MINUTES)}`;
    return {
      text: formatNumber(value),
      unit: null,
      band: { label, tone: stressTone(band) },
      sub,
      spoken: `${formatClock(minute)} tới ${formatClock(minute + BLOCK_MINUTES)}: ${formatNumber(value)}, mức ${label}`,
    };
  }

  if (data.kind === "energy") {
    const { day } = data;
    if (selected === null) {
      if (day.current === null) return noValue("Không có dữ liệu");
      const band = energyBandOf(day.current);
      const label = energyBandLabel(band);
      const sub = [
        day.atWake === null ? null : `Lúc dậy ${formatNumber(day.atWake)}`,
        day.charged === null ? null : `nạp ${formatNumber(day.charged)}`,
        day.drained === null ? null : `tiêu ${formatNumber(day.drained)}`,
      ]
        .filter(Boolean)
        .join(" · ");
      return { text: formatNumber(day.current), unit: null, band: { label, tone: energyTone(band) }, sub, spoken: `Hiện tại ${formatNumber(day.current)}, mức ${label}. ${sub}` };
    }
    const minute = blockStart(selected);
    const point = seriesValueAt(day.series, minute);
    if (!point || point.value === null) return noValue(`${formatClock(minute)} · Không có dữ liệu`);
    const band = energyBandOf(point.value);
    const label = energyBandLabel(band);
    const estimated = gapAt(track.unmeasured, point.minute) !== undefined;
    const sub = `${formatClock(point.minute)}${estimated ? " · ước tính" : ""}`;
    return {
      text: formatNumber(point.value),
      unit: null,
      band: { label, tone: energyTone(band) },
      sub,
      spoken: `${formatClock(point.minute)}: ${formatNumber(point.value)}, mức ${label}${estimated ? ", ước tính" : ""}`,
    };
  }

  const def = METRIC_CATALOG[data.code];
  const values = data.series.points.flatMap(([, v]) => (v === null ? [] : [v]));
  if (selected === null) {
    if (values.length === 0) return noValue("Không có dữ liệu");
    const low = Math.min(...values);
    const high = Math.max(...values);
    const averaged = AVERAGE_SUBTITLES[data.code];
    if (averaged) {
      const avg = stats?.avg ?? values.reduce((a, b) => a + b, 0) / values.length;
      const min = stats?.min ?? low;
      const sub = averaged({ date, min: seriesNumber(min) });
      return {
        text: seriesNumber(avg),
        unit: def.unit,
        band: null,
        sub,
        spoken: `Trung bình ${spokenMetricValue(def, Math.round(avg))}, thấp nhất ${spokenMetricValue(def, min)}, cao nhất ${spokenMetricValue(def, high)}`,
      };
    }
    return {
      text: `${seriesNumber(low)}–${seriesNumber(high)}`,
      unit: def.unit,
      band: null,
      sub: "Thấp nhất và cao nhất trong ngày",
      spoken: `Thấp nhất ${spokenMetricValue(def, low)}, cao nhất ${spokenMetricValue(def, high)}`,
    };
  }
  const minute = blockStart(selected);
  const point = seriesValueAt(data.series.points, minute + BLOCK_MINUTES / 2);
  const activity = gapAt(track.activity, minute) !== undefined;
  if (!point || point.value === null) return noValue(`${formatClock(minute)} · Không có dữ liệu`);
  const sub = `${formatClock(point.minute)}${activity ? " · Vận động" : ""}`;
  return { text: seriesNumber(point.value), unit: def.unit, band: null, sub, spoken: `${formatClock(point.minute)}: ${spokenMetricValue(def, point.value)}` };
}

/** Dòng phụ mặc định của chuỗi đọc theo trung bình: HRV theo đêm (`30/11 → 01/12`), SpO2 theo ngày. */
const AVERAGE_SUBTITLES: Partial<Record<MetricCode, (input: { date: string; min: string }) => string>> = {
  "hrv.night_series": ({ date }) => `Trung bình đêm ${formatDayMonth(addDaysToKey(date, -1))} → ${formatDayMonth(date)}`,
  "spo2.hourly": ({ min }) => `Trung bình ngày · thấp nhất ${min}%`,
};

/** Số của một mẫu chuỗi Garmin (nhịp tim, SpO2, Body Battery đều là số nguyên); đơn vị lấy từ danh mục. */
function seriesNumber(value: number): string {
  return formatNumber(value, { fractionDigits: 0 });
}

function chipsFor(data: DayCurveData): ReactNode[] {
  if (data.kind === "stress") {
    const { calibration, lowWear } = data.day;
    const chips: ReactNode[] = [];
    if (calibration.stage === "learning") {
      chips.push(
        <ChartChip key="hoc" icon={<CalendarClock strokeWidth={2.25} />}>
          {CALIBRATION_MESSAGES.learning({ collected: calibration.daysCollected, required: calibration.daysRequired })}
        </ChartChip>,
      );
    }
    if (calibration.stage === "provisional") {
      chips.push(
        <ChartChip key="tam-tinh" icon={<Hourglass strokeWidth={2.25} />}>
          {CALIBRATION_MESSAGES.provisional}
        </ChartChip>,
      );
    }
    if (lowWear && data.day.avg !== null) {
      chips.push(
        <ChartChip key="thieu-deo" emphasis icon={<CircleAlert strokeWidth={2.25} />}>
          Thiếu dữ liệu đeo
        </ChartChip>,
      );
    }
    return chips;
  }
  if (data.kind === "energy" && data.day.calibration.stage === "calibrating" && data.day.current !== null) {
    const { day, required } = energyCalibrationProgress(data.day.calibration);
    return [
      <ChartChip key="hieu-chinh" icon={<Hourglass strokeWidth={2.25} />}>
        {`Đang hiệu chỉnh (${day}/${required} ngày)`}
      </ChartChip>,
    ];
  }
  return [];
}

// ---------------------------------------------------------------------------------------------------
// Lớp SVG
// ---------------------------------------------------------------------------------------------------

/** `plotFill` tắt khi trống: chỉ còn dải trạng thái, vùng vẽ để chỗ cho câu trạng thái. */
function TrackLayer({ track, x, idBase, plotFill }: { track: DayTrack; x: (minute: number) => number; idBase: string; plotFill: boolean }) {
  const plotHeight = DAY_SVG.plotBottom - DAY_SVG.plotTop;
  const fills = {
    activity: `url(#${idBase}-gach-van-dong)`,
    unmeasured: `url(#${idBase}-gach-khong-do)`,
  } as const;
  const rangeLabel = (range: MinuteRange, text: string, minWidth: number, icon?: boolean) => {
    const left = x(range.startMin);
    const w = x(range.endMin) - left;
    if (w < minWidth) return null;
    const cx = left + w / 2;
    const cy = DAY_SVG.plotTop + plotHeight / 2;
    return (
      <g key={`nhan-${text}-${range.startMin}`}>
        {icon ? <Moon x={cx - 8} y={cy - 20} width={16} height={16} strokeWidth={2} className="text-text-muted" /> : null}
        <rect x={cx - (text.length * 6.6) / 2 - 3} y={cy + 0} width={text.length * 6.6 + 6} height={16} rx={3} className="fill-surface" />
        <text x={cx} y={cy + 8} dominantBaseline="central" textAnchor="middle" className="fill-text-muted text-caption">
          {text}
        </text>
      </g>
    );
  };
  return (
    <g>
      {track.sleep.map((r) => (
        <rect key={`ngu-${r.startMin}`} x={x(r.startMin)} y={DAY_SVG.trackTop} width={x(r.endMin) - x(r.startMin)} height={DAY_SVG.trackHeight} rx={2} className="fill-sleep" />
      ))}
      {(["activity", "unmeasured"] as const).flatMap((kind) =>
        track[kind].map((r) => (
          <g key={`${kind}-${r.startMin}`}>
            <rect x={x(r.startMin)} y={DAY_SVG.trackTop} width={x(r.endMin) - x(r.startMin)} height={DAY_SVG.trackHeight} rx={2} fill={fills[kind]} />
            {plotFill ? (
              <rect x={x(r.startMin)} y={DAY_SVG.plotTop} width={x(r.endMin) - x(r.startMin)} height={plotHeight} fill={fills[kind]} />
            ) : null}
          </g>
        )),
      )}
      {plotFill ? track.sleep.map((r) => rangeLabel(r, "Ngủ", 40, true)) : null}
      {plotFill ? track.activity.map((r) => rangeLabel(r, STRESS_EXTRA_LABELS_VI.activity, 56)) : null}
      {plotFill ? track.unmeasured.map((r) => rangeLabel(r, STRESS_EXTRA_LABELS_VI.unmeasured, 56)) : null}
    </g>
  );
}

function ScoreOrSeriesGrid({ data, domain, plot, y }: { data: DayCurveData; domain: ValueDomain; plot: number; y: (v: number) => number }) {
  const scored = data.kind !== "series";
  const ticks: readonly number[] = scored ? SCORE_TICKS : domain.ticks;
  const label = (tick: number) => (data.kind === "series" && data.code === "spo2.hourly" ? `${formatNumber(tick)}%` : formatNumber(tick));
  return (
    <g>
      {ticks.map((tick) => {
        const lineY = y(tick);
        const dashed = scored && tick > 0 && tick < 100;
        return (
          <g key={tick}>
            {!scored || dashed ? (
              <line x1={0} x2={plot} y1={lineY} y2={lineY} strokeWidth={1} strokeDasharray={dashed ? "4 3" : undefined} shapeRendering="crispEdges" className="stroke-border" />
            ) : null}
            <text x={plot + AXIS_LABEL_OFFSET} y={lineY} dominantBaseline="middle" className="fill-text-subtle font-numeric text-caption tabular-nums">
              {label(tick)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

interface MarksProps {
  data: DayCurveData;
  x: (minute: number) => number;
  y: (value: number) => number;
  track: DayTrack;
  stressBlocks: Array<number | null> | null;
  plot: number;
  window: MinuteWindow;
}

function Marks({ data, x, y, track, stressBlocks, plot, window }: MarksProps) {
  if (data.kind === "stress" && stressBlocks) {
    const blockWidth = plot / stressBlocks.length;
    return (
      <g>
        {stressBlocks.map((value, block) => {
          if (value === null) return null;
          const top = y(value);
          return (
            <rect
              key={block}
              x={block * blockWidth}
              y={top}
              width={blockWidth + 0.05}
              height={Math.max(0, DAY_SVG.plotBottom - top)}
              className={CHART_TONE_CLASSES[stressTone(stressBandOf(value))].fill}
            />
          );
        })}
      </g>
    );
  }
  if (data.kind === "energy") {
    const toPoint = (minute: number, value: number) => ({ x: x(minute), y: y(value) });
    const segments = styledSegments(withinWindow(data.day.series, window), toPoint, (v) => energyBandOf(v), {
      estimatedRanges: track.unmeasured,
    });
    const vendor = lineSegments(withinWindow(data.vendorSeries, window).map(([m, v]) => (v === null ? null : toPoint(m, v))));
    return (
      <g>
        {segments.map((segment, i) => (
          <path
            key={`${segment.key}-${i}`}
            d={segment.d}
            fill="none"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={segment.estimated ? "4 3" : undefined}
            className={CHART_TONE_CLASSES[energyTone(segment.key)].stroke}
          />
        ))}
        {vendor.paths.map((d) => (
          <path key={d} d={d} fill="none" strokeWidth={1.5} strokeDasharray="2 3" className="stroke-text-subtle" />
        ))}
      </g>
    );
  }
  if (data.kind !== "series") return null;
  const tone = CHART_TONE_CLASSES[SERIES_TONES[data.code] ?? "text"];
  const points = withinWindow(data.series.points, window);
  const breaks = data.code === "hr.series" ? [] : track.activity;
  const plotted = points.map(([m, v]) => (v === null || gapAt(breaks, m) ? null : { x: x(m), y: y(v) }));
  const { paths, isolated } = lineSegments(plotted);
  const strokeWidth = data.code === "hr.series" || data.code === "spo2.hourly" ? 1.5 : 2;
  const dots = data.code === "spo2.hourly" ? plotted : isolated;
  return (
    <g>
      {paths.map((d) => (
        <path key={d} d={d} fill="none" strokeWidth={strokeWidth} strokeLinejoin="round" strokeLinecap="round" className={tone.stroke} />
      ))}
      {dots.map((p) => (p ? <circle key={`${p.x}-${p.y}`} cx={p.x} cy={p.y} r={2.5} className={tone.fill} /> : null))}
    </g>
  );
}

// ---------------------------------------------------------------------------------------------------
// Thanh thời gian và chú giải
// ---------------------------------------------------------------------------------------------------

const STRESS_ROWS = [...STRESS_BANDS, "activity", "unmeasured"] as const;

function StressLegend({ day, hidden }: { day: StressDay; hidden: boolean }) {
  const total = STRESS_ROWS.reduce((sum, key) => sum + day.durations[key], 0);
  const labelOf = (key: (typeof STRESS_ROWS)[number]) =>
    key === "activity" || key === "unmeasured" ? STRESS_EXTRA_LABELS_VI[key] : STRESS_BAND_LABELS_VI[key].label;
  const swatch = (key: (typeof STRESS_ROWS)[number]) =>
    key === "activity" || key === "unmeasured" ? HATCH_BACKGROUND[key] : CHART_TONE_CLASSES[stressTone(key)].bg;
  return (
    <div data-part="legend" aria-hidden={hidden || undefined} className={cn("flex min-w-0 flex-col gap-3", hidden && "invisible")}>
      <div className="flex h-2 min-w-0 gap-0.5 overflow-hidden rounded-full">
        {total > 0
          ? STRESS_ROWS.filter((key) => day.durations[key] > 0).map((key) => (
              <span key={key} className={cn("h-full min-w-0.5", swatch(key))} style={{ flexGrow: day.durations[key], flexBasis: 0 }} />
            ))
          : null}
      </div>
      <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-1">
        {STRESS_ROWS.map((key) => (
          <div key={key} className="flex h-5 min-w-0 items-center gap-1.5">
            <LegendSwatch pattern={key === "activity" || key === "unmeasured" ? key : undefined} className={swatch(key)} />
            <dt className="min-w-0 flex-1 truncate text-caption text-text-muted">{labelOf(key)}</dt>
            <dd className="font-numeric text-caption text-text tabular-nums">{formatDuration(day.durations[key] / 60)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function EnergyLegend({ withVendor, hidden }: { withVendor: boolean; hidden: boolean }) {
  return (
    <div data-part="legend" aria-hidden={hidden || undefined} className={cn("grid min-w-0 grid-cols-2 gap-x-4 gap-y-1", hidden && "invisible")}>
      {ENERGY_BANDS.map((band) => (
        <div key={band} className="flex h-5 min-w-0 items-center gap-1.5 text-caption text-text-muted">
          <LegendSwatch className={CHART_TONE_CLASSES[energyTone(band)].bg} />
          <span className="min-w-0 truncate">{`${ENERGY_BAND_LABELS_VI[band].label} ${ENERGY_BAND_LABELS_VI[band].range}`}</span>
        </div>
      ))}
      {withVendor ? (
        <div className="col-span-2 mt-1 flex h-5 min-w-0 items-center gap-1.5 text-caption text-text-muted">
          <span aria-hidden="true" className="w-4 shrink-0 border-t-2 border-dashed border-text-subtle" />
          <span className="min-w-0 truncate">Body Battery (Garmin), để đối chiếu</span>
        </div>
      ) : null}
    </div>
  );
}
