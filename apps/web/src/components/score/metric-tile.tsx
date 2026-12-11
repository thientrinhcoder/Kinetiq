import Link from "next/link";
import { cardVariants } from "@/components/ui/card";
import { EMPTY_VALUE } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CalibrationNotes } from "./calibration-notes";
import { dayProgress, type ScoreState } from "./score-state";

/*
 * Ô chỉ số, chỉ trình bày: nhận giá trị đã định dạng và `state`, không gọi API.
 * Mô tả các biến thể: docs/design/score-states.md.
 */

export interface MetricTileProps {
  /** Tên chỉ số: "HRV đêm", "Nhịp tim nghỉ", "Hồi phục". */
  label: string;
  /** Số đã định dạng qua `@/lib/format` (không kèm đơn vị): "61", "7g12p"; null khi chưa có. */
  value: string | null;
  /** Đơn vị đặt ở phần tử riêng: "ms", "nhịp/phút", "%". */
  unit?: string;
  /** Dòng so với nền, ví dụ "+3 ms so với nền"; ẩn khi đang học nền vì chưa có nền. */
  delta?: string | null;
  state: ScoreState;
  /**
   * Chip hiệu chỉnh dưới ô ("Đang học cơ thể bạn (5/14 ngày)"). Mặc định hiện; màn Hôm nay tắt vì
   * bốn ô cùng đang học và thanh tiến độ đã đủ nói, chip nằm ở vòng Hồi phục.
   */
  calibrationNote?: boolean;
  /** Có thì cả ô là liên kết (vùng chạm cả ô, có nhấn và focus). */
  href?: string;
  className?: string;
}

function TileBody({ label, value, unit, delta, state, calibrationNote = true }: Omit<MetricTileProps, "href" | "className">) {
  const learning = state.kind === "learning";
  const days = learning ? dayProgress(state) : null;
  const hasValue = value !== null && value !== "" && value !== EMPTY_VALUE;

  return (
    <>
      <span className="text-footnote text-text-muted">{label}</span>
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-1">
        {hasValue ? (
          <>
            <span className="font-numeric text-title-2 text-text tabular-nums">{value}</span>
            {unit ? <span className="text-footnote text-text-muted">{unit}</span> : null}
          </>
        ) : days ? (
          <>
            <span className="font-numeric text-title-2 text-text tabular-nums">{`${days.collected}/${days.required}`}</span>
            <span className="text-footnote text-text-muted">ngày</span>
          </>
        ) : (
          <>
            <span aria-hidden="true" className="font-numeric text-title-2 text-text-subtle tabular-nums">
              {EMPTY_VALUE}
            </span>
            <span className="sr-only">Chưa có dữ liệu</span>
          </>
        )}
      </span>
      {days ? (
        <span aria-hidden="true" className="h-1 w-full overflow-hidden rounded-full bg-ring-track">
          <span className="block h-full rounded-full bg-text-subtle" style={{ width: `${(days.collected / days.required) * 100}%` }} />
        </span>
      ) : delta ? (
        <span className="text-caption text-text-muted">{delta}</span>
      ) : null}
      {calibrationNote ? <CalibrationNotes state={state} /> : null}
    </>
  );
}

export function MetricTile({ href, className, ...body }: MetricTileProps) {
  const classes = cn("gap-1 p-3", className);
  if (href) {
    return (
      <Link href={href} data-state={body.state.kind} className={cn(cardVariants({ interactive: true }), classes)}>
        <TileBody {...body} />
      </Link>
    );
  }
  return (
    <div data-state={body.state.kind} className={cn(cardVariants(), classes)}>
      <TileBody {...body} />
    </div>
  );
}
