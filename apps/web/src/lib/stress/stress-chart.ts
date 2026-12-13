import type { StressPoint } from "@kinetiq/contracts";
import { getVnDateParts } from "@/lib/format";

/*
 * Hình học thuần của đường S(t) trong ngày: đổi chuỗi 10 phút của API sang toạ độ SVG. Không phụ thuộc React.
 * Giờ Việt Nam không có giờ mùa hè (UTC+7 cố định), nên làm tròn tới giờ tròn theo UTC cũng là giờ tròn
 * theo giờ Việt Nam.
 */

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
/** Mỗi điểm của chuỗi là một ô 10 phút. */
export const BUCKET_MS = 10 * MINUTE_MS;

export interface ChartBox {
  width: number;
  height: number;
  /** Chừa chỗ cho nhãn trục và dải vận động. */
  padding: { top: number; right: number; bottom: number; left: number };
}

export interface ChartPoint {
  x: number;
  y: number;
  value: number;
}

export interface StressChart {
  /** Nét liền của các ô liên tiếp có điểm; ô lẻ thành đoạn một điểm (vẽ chấm). */
  segments: ChartPoint[][];
  /** Ô chỉ có mẫu vận động: vẽ thành vạch dưới trục, không có điểm S. */
  motion: { x: number; width: number }[];
  /** Mốc giờ trên trục X. */
  ticks: { x: number; label: string }[];
  /** Vị trí ngang của đường lưới điểm 25, 50, 75 và mép 0, 100. */
  yFor(value: number): number;
  plot: { left: number; right: number; top: number; bottom: number };
  /** Giờ đầu và giờ cuối của trục, `06:00`. */
  startLabel: string;
  endLabel: string;
}

const hourLabel = (ms: number): string => {
  const { hour } = getVnDateParts(ms);
  return `${String(hour).padStart(2, "0")}:00`;
};

/** Khoảng cách giữa hai mốc giờ: ngắn thì dày, dài thì thưa, để nhãn không đè nhau ở 338px. */
function tickStepHours(spanMs: number): number {
  const hours = spanMs / HOUR_MS;
  if (hours <= 8) return 2;
  if (hours <= 14) return 3;
  return 4;
}

/**
 * Dựng toạ độ cho `series` (tăng dần theo `ts`). Trục X phủ từ giờ tròn trước ô đầu tới giờ tròn sau ô cuối;
 * rỗng thì trả `null`. Hai ô cách nhau đúng 10 phút và đều có điểm thì nối liền; hở hoặc gặp ô vận động thì ngắt nét.
 */
export function buildStressChart(series: readonly StressPoint[], box: ChartBox): StressChart | null {
  if (series.length === 0) return null;
  const times = series.map((p) => Date.parse(p.ts));
  if (times.some((t) => !Number.isFinite(t))) return null;

  const start = Math.floor(Math.min(...times) / HOUR_MS) * HOUR_MS;
  const end = Math.ceil((Math.max(...times) + BUCKET_MS) / HOUR_MS) * HOUR_MS;
  const plot = {
    left: box.padding.left,
    right: box.width - box.padding.right,
    top: box.padding.top,
    bottom: box.height - box.padding.bottom,
  };
  const xFor = (t: number) => plot.left + ((t - start) / (end - start)) * (plot.right - plot.left);
  const yFor = (value: number) => plot.bottom - (Math.min(100, Math.max(0, value)) / 100) * (plot.bottom - plot.top);

  const segments: ChartPoint[][] = [];
  const motion: { x: number; width: number }[] = [];
  let previousTime: number | null = null;
  series.forEach((point, index) => {
    const t = times[index]!;
    if (point.state === "motion" || point.value === null) {
      motion.push({ x: xFor(t), width: xFor(t + BUCKET_MS) - xFor(t) });
      previousTime = null;
      return;
    }
    const cx = xFor(t + BUCKET_MS / 2);
    const entry = { x: cx, y: yFor(point.value), value: point.value };
    const last = segments.at(-1);
    if (previousTime !== null && t - previousTime === BUCKET_MS && last) last.push(entry);
    else segments.push([entry]);
    previousTime = t;
  });

  const step = tickStepHours(end - start);
  const ticks: { x: number; label: string }[] = [];
  for (let t = start; t <= end; t += HOUR_MS) {
    if (getVnDateParts(t).hour % step === 0) ticks.push({ x: xFor(t), label: hourLabel(t) });
  }
  return { segments, motion, ticks, yFor, plot, startLabel: hourLabel(start), endLabel: hourLabel(end) };
}

/** Chuỗi `d` của đường `<path>` cho một đoạn từ hai điểm trở lên; đoạn một điểm không có đường. */
export function segmentPath(segment: readonly ChartPoint[]): string | null {
  if (segment.length < 2) return null;
  return segment.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
}
