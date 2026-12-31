"use client";

import { METRIC_CATALOG, type MetricCode, type MetricDefinition, type TrendResponse } from "@kinetiq/contracts";
import { CalendarClock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";
import { focusRing } from "@/components/ui/interaction";
import {
  EMPTY_VALUE,
  formatClock,
  formatMetricDelta,
  formatMetricParts,
  formatMetricRange,
  formatNumber,
  formatPercent,
  metricMinutes,
} from "@/lib/format";
import { translateLabel } from "@/lib/metrics/labels";
import { TREND_BUCKET_NOUNS } from "@/lib/metrics/trend-range";
import { cn } from "@/lib/utils";
import { trendPointValueText } from "./chart-a11y";
import { ChartChip, ChartFigure, ChartTitle, chartIds, type ChartHeadingLevel, type ChartState } from "./chart-frame";
import {
  AXIS_LABEL_OFFSET,
  barRadius,
  barWidth,
  captionTextWidth,
  cycleBands,
  cyclePhaseOn,
  formatTrendPeriod,
  indexAtX,
  lineSegments,
  plotWidth,
  slotCenter,
  slotWidth,
  topRoundedBarPath,
  TREND_SVG,
  trendDomain,
  trendMarkFor,
  trendXTicks,
  valueY,
  type ValueDomain,
} from "./chart-geometry";
import { CHART_TONE_CLASSES, trendBandFor, trendToneFor } from "./chart-tones";
import { usePendingTrend, useReportPeriod } from "./range-switch";
import { useChartSelection, useChartWidth } from "./use-chart-interaction";

/*
 * Phần vẽ của biểu đồ xu hướng khi có số (docs/design/charts.md §4): dòng đọc số, SVG theo bề rộng thật,
 * lớp phủ `role="slider"` cho chạm, kéo, bàn phím, chú giải. Thứ tự lớp: lưới → dải nền → cột hoặc đường
 * → vạch ngày thiếu → điểm hôm nay → đường chọn (§4.4). Không cột mọc, không đường tự vẽ; nội dung SVG chỉ
 * mờ dần khi hiện lần đầu hoặc đổi khoảng.
 */

const SLOW_PENDING_MS = 400;

/** Nhãn trục dọc rút gọn (§4.3): thời lượng theo giờ `6g`, bước chân không chữ `bước`, phần trăm có `%`. */
function axisLabel(def: Pick<MetricDefinition, "format" | "unit">, tick: number): string {
  const digits = Number.isInteger(tick) ? 0 : 1;
  switch (def.format) {
    case "duration": {
      const hours = metricMinutes(def, tick) / 60;
      return `${formatNumber(hours, { fractionDigits: Number.isInteger(hours) ? 0 : 1 })}g`;
    }
    case "clock":
      return formatClock(tick);
    case "percent":
      return formatPercent(tick, { fractionDigits: digits });
    case "distance":
      return formatNumber(tick / 1000, { fractionDigits: 1 });
    default:
      return formatNumber(tick, { fractionDigits: digits });
  }
}

/** Ngày dòng đọc số hiện khi chưa chọn: cuối khoảng, hay ngày gần nhất có số. */
export type TrendReadoutDefault = "end" | "latest";

/** Chỉ số ngày mặc định của dòng đọc số. */
function defaultPointIndex(points: TrendResponse["points"], mode: TrendReadoutDefault): number {
  const last = points.length - 1;
  if (mode === "end") return last;
  for (let i = last; i >= 0; i -= 1) if (points[i]?.value !== null) return i;
  return last;
}

export interface TrendFigureProps {
  metric: MetricCode;
  trend: TrendResponse;
  title: string;
  /** Tên ngắn trong nhãn lớp phủ: `Chọn ngày trên biểu đồ HRV`. */
  name: string;
  idBase: string;
  summary: string;
  state: Extract<ChartState, "full" | "partial" | "learning">;
  today: string;
  /** Chữ chip khi đang học nền (`Đang học cơ thể bạn (5/14 ngày)`); `null` khi có nền. */
  learningLabel: string | null;
  headingLevel: ChartHeadingLevel;
  readoutDefault: TrendReadoutDefault;
  demoSelected?: string;
  aside?: string;
}

export function TrendFigure(props: TrendFigureProps) {
  const { metric, trend, title, name, idBase, summary, state, today, learningLabel, headingLevel, readoutDefault, demoSelected, aside } = props;
  const def = METRIC_CATALOG[metric];
  const ids = chartIds(idBase);
  const [plotRef, width] = useChartWidth();
  const plot = plotWidth(width);
  const count = trend.points.length;
  const slot = slotWidth(plot, count);
  const mark = trendMarkFor(metric, def);
  const domain = trendDomain(metric, def, trend.points.map((p) => p.value), trend.baseline);
  const cycle = trend.cycle ?? [];
  const svgHeight = cycle.length > 0 ? TREND_SVG.heightWithCycle : TREND_SVG.height;
  const demoIndex = demoSelected ? trend.points.findIndex((p) => p.date === demoSelected) : -1;

  const { selected, current, handlers } = useChartSelection({
    count,
    defaultIndex: defaultPointIndex(trend.points, readoutDefault),
    pageStep: trend.bucket === undefined || trend.bucket === "day" ? 7 : 4,
    indexAtX: (x) => indexAtX(x, slot, count),
    initial: demoIndex >= 0 ? demoIndex : null,
  });

  const bucket = trend.bucket ?? "day";
  const grouped = bucket !== "day";
  const noun = TREND_BUCKET_NOUNS[bucket];
  const spanDays = trend.from ? Math.round((Date.parse(trend.end) - Date.parse(trend.from)) / 86_400_000) + 1 : count;
  useReportPeriod(idBase, trend.bucket, spanDays);

  const pendingRange = usePendingTrend();
  const [slowFor, setSlowFor] = useState<string | null>(null);
  useEffect(() => {
    if (pendingRange === null) return;
    const timer = setTimeout(() => setSlowFor(pendingRange), SLOW_PENDING_MS);
    return () => clearTimeout(timer);
  }, [pendingRange]);
  const slow = pendingRange !== null && slowFor === pendingRange;

  const point = trend.points[current] ?? trend.points[count - 1];
  const parts = formatMetricParts(def, point?.value);
  const band = trendBandFor(metric, point?.value ?? null);
  const missingDays = trend.points.filter((p) => p.value === null).length;

  let subline = "";
  if (point) {
    const dayLabel = point.date === today ? "Hôm nay" : formatTrendPeriod(point.date, bucket);
    const delta =
      point.value !== null && trend.baseline
        ? `${formatMetricDelta(def, point.value - trend.baseline.mean)} so với nền`
        : null;
    const phase = cyclePhaseOn(cycle, point.date);
    const spread =
      grouped && point.min != null && point.max != null
        ? `${point.daysWithData ?? 0} ngày · ${formatMetricRange(def, point.min, point.max)}`
        : null;
    subline = [
      dayLabel,
      point.value === null ? "Không có dữ liệu" : (spread ?? delta),
      phase ? translateLabel("cycle.phase", phase.phase) : null,
    ]
      .filter(Boolean)
      .join(" · ");
  }

  const sumParts = point?.sum != null ? formatMetricParts(def, point.sum) : null;
  const sumText = sumParts ? [sumParts.text, sumParts.unit].filter(Boolean).join(" ") : null;

  return (
    <ChartFigure chart="trend" state={state} idBase={idBase} summary={summary} busy={pendingRange !== null}>
      <figcaption className="flex min-w-0 flex-col gap-3">
        <ChartTitle id={ids.title} aside={aside} level={headingLevel}>
          {title}
        </ChartTitle>
        <div data-part="readout" className="flex h-12 min-w-0 flex-col">
          <p className="flex h-8 min-w-0 items-baseline gap-1.5">
            <span className={cn("font-numeric text-title-2 tabular-nums", parts.text === EMPTY_VALUE ? "text-text-subtle" : "text-text")}>
              {parts.text}
            </span>
            {parts.unit && parts.text !== EMPTY_VALUE ? (
              <span className="text-footnote text-text-muted">{parts.unit}</span>
            ) : null}
            {band ? (
              <Badge tone="neutral" size="sm" className={cn("self-center", CHART_TONE_CLASSES[band.tone].text)}>
                {band.label}
              </Badge>
            ) : null}
          </p>
          <p className="h-4 truncate text-caption text-text-muted">
            {slow && pendingRange !== null ? `Đang tải ${pendingRange}…` : subline}
          </p>
        </div>
      </figcaption>

      <div ref={plotRef} className="relative min-w-0" style={{ height: svgHeight }}>
        <svg
          key={`${trend.range}-${bucket}-${trend.end}`}
          aria-hidden="true"
          viewBox={`0 0 ${width} ${svgHeight}`}
          width="100%"
          height={svgHeight}
          className="block animate-fade-in overflow-visible"
        >
          <TrendGrid def={def} domain={domain} plot={plot} />
          {trend.baseline ? <BaselineBand domain={domain} plot={plot} low={trend.baseline.low} high={trend.baseline.high} /> : null}
          {mark === "bar" ? (
            <TrendBars metric={metric} trend={trend} domain={domain} slot={slot} selected={selected} />
          ) : (
            <TrendLine metric={metric} trend={trend} domain={domain} slot={slot} selected={selected} />
          )}
          {trend.points.map((p, i) => {
            if (p.value !== null) return null;
            const w = Math.max(2, barWidth(count, slot));
            return (
              <rect
                key={p.date}
                x={slotCenter(i, slot) - w / 2}
                y={TREND_SVG.plotBottom - 2}
                width={w}
                height={2}
                className="fill-unmeasured"
              />
            );
          })}
          {selected !== null ? (
            <line
              x1={slotCenter(selected, slot)}
              x2={slotCenter(selected, slot)}
              y1={TREND_SVG.plotTop}
              y2={TREND_SVG.plotBottom}
              strokeWidth={1}
              className="stroke-text-subtle"
            />
          ) : null}
          {cycle.length > 0 ? <CycleLayer dates={trend.points.map((p) => p.date)} plot={plot} cycle={cycle} /> : null}
          {trendXTicks(trend.points.map((p) => p.date), plot, width, today, bucket).map((tick) => (
            <text
              key={`${tick.label}-${tick.x}`}
              x={tick.x}
              y={svgHeight - 4}
              textAnchor="middle"
              className={cn(
                "font-numeric text-caption tabular-nums",
                tick.emphasis ? "fill-text font-semibold" : "fill-text-subtle",
              )}
            >
              {tick.label}
            </text>
          ))}
        </svg>
        <div
          role="slider"
          tabIndex={0}
          aria-label={`Chọn ${noun} trên biểu đồ ${name}`}
          aria-valuemin={1}
          aria-valuemax={count}
          aria-valuenow={current + 1}
          aria-valuetext={point ? trendPointValueText(def, point, trend) : undefined}
          className={cn("absolute left-0 cursor-pointer rounded-xs select-none", focusRing)}
          style={{ top: TREND_SVG.plotTop, width: plot, height: TREND_SVG.plotBottom - TREND_SVG.plotTop, touchAction: "pan-y" }}
          {...handlers}
        />
      </div>

      <div data-part="legend" className="flex min-h-4 min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-caption text-text-muted">
        {learningLabel ? <ChartChip icon={<CalendarClock strokeWidth={2.25} />}>{learningLabel}</ChartChip> : null}
        {trend.baseline ? (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-4 shrink-0 rounded-xs border border-dashed border-text-subtle bg-chart-baseline" />
            {`Nền của bạn ${formatMetricRange(def, trend.baseline.low, trend.baseline.high)}`}
          </span>
        ) : null}
        {grouped ? <span>{`Trung bình mỗi ngày, theo ${noun}`}</span> : null}
        {grouped && sumText !== null ? <span>{`Tổng ${sumText}`}</span> : null}
        {missingDays > 0 && !learningLabel ? <span>{`${missingDays} ${noun} không có dữ liệu`}</span> : null}
      </div>
    </ChartFigure>
  );
}

function TrendGrid({ def, domain, plot }: { def: MetricDefinition; domain: ValueDomain; plot: number }) {
  return (
    <g>
      {domain.ticks.map((tick) => {
        const y = valueY(tick, domain, TREND_SVG.plotTop, TREND_SVG.plotBottom);
        return (
          <g key={tick}>
            <line x1={0} x2={plot} y1={y} y2={y} strokeWidth={1} shapeRendering="crispEdges" className="stroke-border" />
            <text
              x={plot + AXIS_LABEL_OFFSET}
              y={y}
              dominantBaseline="middle"
              className="fill-text-subtle font-numeric text-caption tabular-nums"
            >
              {axisLabel(def, tick)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function BaselineBand({ domain, plot, low, high }: { domain: ValueDomain; plot: number; low: number; high: number }) {
  const yHigh = valueY(high, domain, TREND_SVG.plotTop, TREND_SVG.plotBottom);
  const yLow = valueY(low, domain, TREND_SVG.plotTop, TREND_SVG.plotBottom);
  const top = Math.min(yHigh, yLow);
  const bottom = Math.max(yHigh, yLow);
  return (
    <g>
      <rect x={0} y={top} width={plot} height={Math.max(0, bottom - top)} className="fill-chart-baseline" />
      {[top, bottom].map((y) => (
        <line key={y} x1={0} x2={plot} y1={y} y2={y} strokeWidth={1} strokeDasharray="4 3" className="stroke-text-subtle" />
      ))}
    </g>
  );
}

interface MarkProps {
  metric: MetricCode;
  trend: TrendResponse;
  domain: ValueDomain;
  slot: number;
  selected: number | null;
}

function TrendBars({ metric, trend, domain, slot, selected }: MarkProps) {
  const count = trend.points.length;
  const w = barWidth(count, slot);
  const r = barRadius(count);
  return (
    <g>
      {trend.points.map((p, i) => {
        if (p.value === null) return null;
        const y = valueY(p.value, domain, TREND_SVG.plotTop, TREND_SVG.plotBottom);
        const h = TREND_SVG.plotBottom - y;
        if (h <= 0) return null;
        const x = slotCenter(i, slot) - w / 2;
        const tone = CHART_TONE_CLASSES[trendToneFor(metric, p.value)];
        return (
          <g key={p.date}>
            <path d={topRoundedBarPath(x, y, w, h, r)} className={tone.fill} />
            {selected === i ? (
              <rect
                x={x - 2}
                y={y - 2}
                width={w + 4}
                height={h + 2}
                rx={r > 0 ? r + 2 : 0}
                fill="none"
                strokeWidth={2}
                className="stroke-text"
              />
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

function TrendLine({ metric, trend, domain, slot, selected }: MarkProps) {
  const count = trend.points.length;
  const tone = CHART_TONE_CLASSES[trendToneFor(metric, null)];
  const points = trend.points.map((p, i) =>
    p.value === null ? null : { x: slotCenter(i, slot), y: valueY(p.value, domain, TREND_SVG.plotTop, TREND_SVG.plotBottom) },
  );
  const { paths, isolated } = lineSegments(points);
  const lastIndex = count - 1;
  const emphasised = new Set([lastIndex, ...(selected === null ? [] : [selected])]);
  const smallDots = count <= 7 ? points.filter((p, i) => p !== null && !emphasised.has(i)) : isolated;
  return (
    <g>
      {paths.map((d) => (
        <path key={d} d={d} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className={tone.stroke} />
      ))}
      {smallDots.map((p) => (p ? <circle key={`${p.x}-${p.y}`} cx={p.x} cy={p.y} r={3} className={tone.fill} /> : null))}
      {[...emphasised].map((i) => {
        const p = points[i];
        if (!p) return null;
        return <circle key={`chon-${i}`} cx={p.x} cy={p.y} r={5} strokeWidth={2} className={cn(tone.fill, "stroke-surface")} />;
      })}
    </g>
  );
}

function CycleLayer({ dates, plot, cycle }: { dates: string[]; plot: number; cycle: NonNullable<TrendResponse["cycle"]> }) {
  return (
    <g>
      {cycleBands(dates, plot, cycle).map((band) => {
        const label = translateLabel("cycle.phase", band.phase);
        const showLabel = band.width >= captionTextWidth(label) + 8;
        return (
          <g key={`${band.start}-${band.phase}`}>
            <rect
              x={band.x}
              y={TREND_SVG.cycleTop}
              width={band.width}
              height={TREND_SVG.cycleHeight}
              rx={2}
              className={band.alternate ? "fill-surface-pressed" : "fill-surface-raised"}
            />
            {showLabel ? (
              <text
                x={band.x + band.width / 2}
                y={TREND_SVG.cycleTop + TREND_SVG.cycleHeight / 2}
                dominantBaseline="central"
                textAnchor="middle"
                className="fill-text-muted text-caption"
              >
                {label}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}
