import type { StressPoint } from "@kinetiq/contracts";
import { buildStressChart, segmentPath, type ChartBox } from "@/lib/stress/stress-chart";
import { STRESS_BAND_INFO, STRESS_COLOR_CLASSES } from "./stress-bands";

/** Kích thước theo hệ toạ độ SVG; ở 402px nội dung thẻ rộng 338px nên tỉ lệ gần 1:1. */
const BOX: ChartBox = { width: 338, height: 188, padding: { top: 8, right: 8, bottom: 40, left: 28 } };

/** Dải điểm theo cận dưới, để tô nền từng dải của thang 0–100. */
const BAND_SPANS = [
  { band: "rest", from: 0, to: 25 },
  { band: "low", from: 25, to: 50 },
  { band: "medium", from: 50, to: 75 },
  { band: "high", from: 75, to: 100 },
] as const;

export interface StressChartProps {
  series: readonly StressPoint[];
  /** Lời đọc cho trình đọc màn hình. */
  label: string;
}

/**
 * Đường S(t) trong ngày: nền bốn dải, một nét liền cho các ô 10 phút liên tiếp, chấm cho ô lẻ, và vạch
 * "vận động" dưới trục cho các ô không tính stress. Tài liệu: docs/design/stress-screen.md.
 */
export function StressChart({ series, label }: StressChartProps) {
  const chart = buildStressChart(series, BOX);
  if (!chart) return null;
  const { plot } = chart;
  const hasMotion = chart.motion.length > 0;
  return (
    <svg
      viewBox={`0 0 ${BOX.width} ${BOX.height}`}
      role="img"
      aria-label={label}
      data-slot="stress-chart"
      className="block h-auto w-full"
    >
      {BAND_SPANS.map(({ band, from, to }) => (
        <rect
          key={band}
          x={plot.left}
          y={chart.yFor(to)}
          width={plot.right - plot.left}
          height={chart.yFor(from) - chart.yFor(to)}
          className={STRESS_COLOR_CLASSES[STRESS_BAND_INFO[band].colorToken].fill}
          fillOpacity={0.1}
        />
      ))}
      {[0, 25, 50, 75, 100].map((value) => (
        <g key={value}>
          <line x1={plot.left} x2={plot.right} y1={chart.yFor(value)} y2={chart.yFor(value)} className="stroke-border" strokeWidth={1} />
          <text x={plot.left - 6} y={chart.yFor(value) + 4} textAnchor="end" className="fill-text-subtle" fontSize={11}>
            {value}
          </text>
        </g>
      ))}
      {chart.ticks.map((tick) => (
        <g key={tick.label}>
          <line x1={tick.x} x2={tick.x} y1={plot.bottom} y2={plot.bottom + 4} className="stroke-border-strong" strokeWidth={1} />
          <text x={tick.x} y={plot.bottom + 18} textAnchor={tick.x > plot.right - 16 ? "end" : "middle"} className="fill-text-subtle" fontSize={11}>
            {tick.label}
          </text>
        </g>
      ))}
      {hasMotion && (
        <g data-slot="stress-motion">
          {chart.motion.map((m) => (
            <rect key={m.x} x={m.x} y={plot.bottom + 24} width={Math.max(1, m.width - 0.5)} height={6} rx={1.5} className="fill-text-subtle" />
          ))}
        </g>
      )}
      {chart.segments.map((segment) => {
        const d = segmentPath(segment);
        const first = segment[0]!;
        return d ? (
          <path
            key={first.x}
            d={d}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            className="stroke-text"
          />
        ) : (
          <circle key={first.x} cx={first.x} cy={first.y} r={2} className="fill-text" />
        );
      })}
    </svg>
  );
}
