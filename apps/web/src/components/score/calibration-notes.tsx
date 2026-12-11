import { CalendarClock, CircleAlert, CircleSlash, Hourglass } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  CALIBRATION_MESSAGES,
  dayProgress,
  LOW_CONFIDENCE_REASON_LABELS,
  lowConfidenceReasons,
  UNSCORED_REASON_LABELS,
  unscoredReasons,
  type ScoreState,
} from "./score-state";

/*
 * Chip hiệu chỉnh dùng chung cho vòng điểm và ô chỉ số. Chip được xuống dòng (không cắt chữ) vì
 * cột vòng điểm trên màn Hôm nay chỉ rộng khoảng 115px.
 * Cặp màu: `text-muted` và `text` trên `surface-raised` (docs/design/contrast-report.md).
 */

function Chip({ icon, emphasis = false, children }: { icon: ReactNode; emphasis?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full min-w-0 items-start gap-1 rounded-xs bg-surface-raised px-2 py-0.5 text-left text-caption font-semibold",
        "[&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0",
        emphasis ? "text-text" : "text-text-muted",
      )}
    >
      <span aria-hidden="true" className="contents">
        {icon}
      </span>
      <span className="min-w-0">{children}</span>
    </span>
  );
}

export interface CalibrationNotesProps {
  state: ScoreState;
  align?: "center" | "start";
  className?: string;
}

/**
 * Chip "Đang học cơ thể bạn (5/14 ngày)", "Tạm tính", "Độ tin cậy thấp" và dòng lý do; điểm không tính
 * được thì một chip nêu thẳng lý do ("Thiếu HRV đêm qua"). Đủ tin cậy thì không hiện gì.
 */
export function CalibrationNotes({ state, align = "start", className }: CalibrationNotesProps) {
  const reasons = lowConfidenceReasons(state);
  const chips: ReactNode[] = [];

  if (state.kind === "learning") {
    chips.push(
      <Chip key="learning" icon={<CalendarClock strokeWidth={2.25} />}>
        {CALIBRATION_MESSAGES.learning(dayProgress(state))}
      </Chip>,
    );
  }
  if (state.kind === "unscored") {
    const missing = unscoredReasons(state);
    if (missing.length > 0) {
      chips.push(
        <Chip key="unscored" emphasis icon={<CircleSlash strokeWidth={2.25} />}>
          {missing.map((reason) => UNSCORED_REASON_LABELS[reason]).join(" · ")}
        </Chip>,
      );
    }
  }
  if (state.kind === "provisional") {
    chips.push(
      <Chip key="provisional" icon={<Hourglass strokeWidth={2.25} />}>
        {CALIBRATION_MESSAGES.provisional}
      </Chip>,
    );
  }
  if (reasons.length > 0) {
    chips.push(
      <Chip key="low" emphasis icon={<CircleAlert strokeWidth={2.25} />}>
        {CALIBRATION_MESSAGES.lowConfidence}
      </Chip>,
    );
  }
  if (chips.length === 0) return null;

  return (
    <div
      data-calibration={state.kind}
      className={cn("flex min-w-0 flex-col gap-1", align === "center" ? "items-center text-center" : "items-start", className)}
    >
      <div className={cn("flex min-w-0 flex-wrap gap-1", align === "center" && "justify-center")}>{chips}</div>
      {reasons.length > 0 ? (
        <p className="min-w-0 text-caption text-text-muted">
          <span className="sr-only">Lý do: </span>
          {reasons.map((reason) => LOW_CONFIDENCE_REASON_LABELS[reason]).join(" · ")}
        </p>
      ) : null}
    </div>
  );
}
