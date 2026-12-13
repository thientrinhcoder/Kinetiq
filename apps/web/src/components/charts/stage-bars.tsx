import type { MetricCode, MetricValue } from "@kinetiq/contracts";
import { MoonStar } from "lucide-react";
import { LoadingState } from "@/components/states";
import { formatClock, formatDuration } from "@/lib/format";
import { describeSleepStages, type SleepStageSummary } from "./chart-a11y";
import {
  ChartErrorBlock,
  ChartFigure,
  ChartSkeletonBlock,
  ChartStateBlock,
  ChartTitle,
  chartIds,
  type ChartHeadingLevel,
} from "./chart-frame";
import { addDaysToKey, percentOf, STAGE_COLUMNS_HEIGHT } from "./chart-geometry";
import { StageColumns, type StageKey } from "./stage-columns";

/*
 * Cột giai đoạn ngủ (docs/design/charts.md §6): gói Personal không có hypnogram theo phút nên vẽ bốn cột
 * tổng Sâu, Nông, REM, Thức từ `sleep.stage.*`. Thành phần server đọc số từ `metrics` của màn Giấc ngủ, dựng
 * trạng thái trống, đang tải, lỗi; có số thì `StageColumns` (client) xử lý chạm chọn cột.
 */

const STAGES: ReadonlyArray<{ key: StageKey; label: string; code: MetricCode; pctCode: MetricCode | null }> = [
  { key: "deep", label: "Sâu", code: "sleep.stage.deep", pctCode: "sleep.stage_pct.deep" },
  { key: "light", label: "Nông", code: "sleep.stage.light", pctCode: "sleep.stage_pct.light" },
  { key: "rem", label: "REM", code: "sleep.stage.rem", pctCode: "sleep.stage_pct.rem" },
  { key: "awake", label: "Thức", code: "sleep.stage.awake", pctCode: null },
];

const FOOTNOTE = "Gói Garmin Personal không có giai đoạn ngủ theo phút, nên Kinetiq hiện tổng thời lượng từng giai đoạn.";

/** Thân trạng thái trống và đang tải: dòng đọc số 48 + 12 + bốn cột 176 + 12 + ghi chú hai dòng 32. */
const BODY_HEIGHT = 48 + 12 + STAGE_COLUMNS_HEIGHT + 12 + 32;

export interface StageBarsProps {
  /** Ngày thức dậy `YYYY-MM-DD` (đêm là ngày trước tới ngày này). */
  date: string;
  /** `metrics` của màn Giấc ngủ; `null` khi đang tải. */
  metrics: ReadonlyArray<MetricValue> | null;
  title?: string;
  error?: boolean;
  id?: string;
  headingLevel?: ChartHeadingLevel;
  /** Chọn sẵn một cột cho ảnh chụp trang mẫu; màn thật không truyền. */
  demoSelected?: StageKey;
}

function valueOf(metrics: ReadonlyArray<MetricValue>, code: MetricCode): number | null {
  const metric = metrics.find((m) => m.code === code);
  return metric?.status === "ok" && metric.value !== null && Number.isFinite(metric.value) ? metric.value : null;
}

export function StageBars({ date, metrics, title = "Giai đoạn ngủ", error, id = "giai-doan-ngu", headingLevel = 3, demoSelected }: StageBarsProps) {
  const ids = chartIds(id);
  const header = (
    <ChartTitle id={ids.title} level={headingLevel}>
      {title}
    </ChartTitle>
  );

  if (error) {
    return (
      <ChartFigure chart="sleep-stages" state="error" idBase={id} summary="Giai đoạn ngủ: không tải được dữ liệu.">
        {header}
        <ChartErrorBlock height={BODY_HEIGHT} />
      </ChartFigure>
    );
  }

  if (metrics === null) {
    return (
      <ChartFigure chart="sleep-stages" state="loading" idBase={id} summary="Đang tải giai đoạn ngủ…">
        {header}
        <LoadingState title="Đang tải giai đoạn ngủ…" className="flex flex-col gap-3" style={{ height: BODY_HEIGHT }}>
          <span className="flex h-12 flex-col justify-between">
            <ChartSkeletonBlock className="h-6 w-40" />
            <ChartSkeletonBlock className="h-3 w-48" />
          </span>
          <span className="grid grid-cols-4 items-end gap-3" style={{ height: STAGE_COLUMNS_HEIGHT }}>
            {[112, 80, 56, 24].map((h) => (
              <span key={h} className="flex flex-col items-center gap-2">
                <ChartSkeletonBlock className="w-8" style={{ height: h }} />
                <ChartSkeletonBlock className="h-3 w-10" />
              </span>
            ))}
          </span>
        </LoadingState>
      </ChartFigure>
    );
  }

  const asleepMetric = valueOf(metrics, "sleep.asleep");
  const asleepSum = STAGES.filter((s) => s.key !== "awake").reduce((sum, s) => sum + (valueOf(metrics, s.code) ?? 0), 0);
  const asleep = asleepMetric ?? (asleepSum > 0 ? asleepSum : null);
  const stages: SleepStageSummary[] = STAGES.map((s) => {
    const minutes = valueOf(metrics, s.code);
    const garminPct = s.pctCode ? valueOf(metrics, s.pctCode) : null;
    const pct =
      s.key === "awake" || minutes === null ? null : garminPct !== null ? Math.round(garminPct) : asleep !== null ? percentOf(minutes, asleep) : null;
    return { key: s.key, label: s.label, minutes, pct };
  });
  const startMin = valueOf(metrics, "sleep.start");
  const endMin = valueOf(metrics, "sleep.end");
  const summary = describeSleepStages({ nightOf: addDaysToKey(date, -1), date, startMin, endMin, stages });

  if (stages.every((s) => s.minutes === null)) {
    return (
      <ChartFigure chart="sleep-stages" state="empty" idBase={id} summary={summary}>
        {header}
        <ChartStateBlock
          height={BODY_HEIGHT}
          icon={<MoonStar strokeWidth={1.75} />}
          title="Chưa có giấc ngủ đêm qua"
          description="Đeo đồng hồ khi ngủ rồi đồng bộ Garmin."
        />
      </ChartFigure>
    );
  }

  const awake = stages.find((s) => s.key === "awake")?.minutes ?? null;
  const defaultTitle = [asleep === null ? null : `Ngủ ${formatDuration(asleep)}`, awake === null ? null : `Thức ${formatDuration(awake)}`]
    .filter(Boolean)
    .join(" · ");
  const window =
    startMin !== null && endMin !== null && endMin > startMin
      ? `${formatClock(startMin)} → ${formatClock(endMin)} · Trên giường ${formatDuration(endMin - startMin)}`
      : "";
  const state = stages.some((s) => s.minutes === null) ? "partial" : "full";

  return (
    <ChartFigure chart="sleep-stages" state={state} idBase={id} summary={summary}>
      <figcaption className="flex min-w-0 flex-col gap-3">{header}</figcaption>
      <StageColumns stages={stages} defaultTitle={defaultTitle} windowLine={window} demoSelected={demoSelected} />
      <p className="text-caption text-text-subtle">{FOOTNOTE}</p>
    </ChartFigure>
  );
}
