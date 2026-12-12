import type { ScoreCalibration } from "@kinetiq/contracts";
import type { ReactNode } from "react";
import { CalibrationNotes } from "@/components/score/calibration-notes";
import { Card } from "@/components/ui/card";
import { EMPTY_VALUE, formatTime } from "@/lib/format";
import { baselineNote, missingText, type MetricView } from "@/lib/metrics/metric-display";
import { learningWithValue } from "@/lib/metrics/summary-ring-state";
import { cn } from "@/lib/utils";

/*
 * Thẻ tóm tắt dùng chung cho Giấc ngủ, Strain và chi tiết hoạt động (docs/design/metrics-sleep.md mục 1.3):
 * hàng vòng điểm cỡ `sm` ở trái, `Cập nhật lúc …` ở phải, rồi lưới hai cột các ô số. Số thiếu là `—` kèm chữ
 * ẩn `Không có dữ liệu`; mã không hỗ trợ là chữ `Thiết bị không hỗ trợ`; không bao giờ hiện 0 thay số thiếu.
 */

export type CellTone = "text" | "sleep" | "strain";

const TONE_CLASS: Record<CellTone, string> = { text: "text-text", sleep: "text-sleep", strain: "text-strain" };

export interface MetricCellProps {
  label: string;
  view: MetricView;
  tone?: CellTone;
  /** Dòng so với nền cá nhân dưới số (`−42p so với nền`); bỏ khi không có nền. */
  withBaseline?: boolean;
  /** Dòng phụ cố định dưới số (nhãn Garmin của buổi tập); `undefined` thì không có dòng. */
  sub?: string | null;
}

/** Một ô số của thẻ tóm tắt: `dt` nhãn, `dd` số, dòng so với nền. */
export function MetricCell({ label, view, tone = "text", withBaseline = false, sub }: MetricCellProps) {
  const note = withBaseline ? baselineNote(view) : null;
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-caption text-text-muted">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-0.5">
        {view.status === "ok" ? (
          <>
            <span aria-hidden="true" className={cn("flex min-w-0 flex-wrap items-baseline gap-x-1", TONE_CLASS[tone])}>
              <span className="font-numeric text-headline tabular-nums">
                {view.text}
                {view.unit === "%" ? "%" : ""}
              </span>
              {view.unit && view.unit !== "%" ? <span className="text-footnote text-text-muted">{view.unit}</span> : null}
            </span>
            <span className="sr-only">{view.spoken}</span>
          </>
        ) : view.status === "unsupported" ? (
          <span className="text-footnote text-text-subtle">{missingText(view)}</span>
        ) : (
          <>
            <span aria-hidden="true" className="font-numeric text-headline text-text-subtle">
              {EMPTY_VALUE}
            </span>
            <span className="sr-only">{missingText(view)}</span>
          </>
        )}
        {note ? (
          <>
            <span aria-hidden="true" className="text-caption text-text-muted">
              {note.text}
            </span>
            <span className="sr-only">{note.spoken}</span>
          </>
        ) : null}
        {sub ? (
          <span aria-hidden="true" className="text-caption text-text-muted">
            {sub}
          </span>
        ) : null}
      </dd>
    </div>
  );
}

export interface MetricSummaryCardProps {
  /** Tiêu đề ẩn của thẻ: `Tóm tắt đêm 30/11 tới 01/12`. */
  srTitle: string;
  /** Vòng điểm `MiniRing` đã dựng; thẻ bỏ nền và đệm của chính vòng để không có thẻ trong thẻ. */
  ring: ReactNode;
  /** Dòng phụ dưới vòng (ví dụ `+1,6 so với nền`); bỏ khi không có. */
  ringNote?: ReactNode;
  /** Hiệu chỉnh nền cá nhân của màn; chi tiết hoạt động không có nên bỏ. */
  calibration?: ScoreCalibration;
  /** Điểm của ngày, để thêm chip học nền khi điểm đã có số. */
  score?: number | null;
  /** Lần đồng bộ gần nhất; `null` thì ghi `Chưa đồng bộ`; bỏ hẳn thì không có dòng này. */
  updatedAt?: string | null;
  children: ReactNode;
  id: string;
}

/** Lớp đưa `MiniRing` (vốn là một thẻ) về hàng phẳng trong thẻ tóm tắt. */
export const RING_FLAT_CLASS = "min-h-0 bg-transparent p-0";

export function MetricSummaryCard({ srTitle, ring, ringNote, calibration, score, updatedAt, children, id }: MetricSummaryCardProps) {
  const learning = calibration ? learningWithValue(calibration, score ?? null) : null;
  return (
    <Card data-slot="summary" role="region" aria-labelledby={id} className="gap-3">
      <h2 id={id} className="sr-only">
        {srTitle}
      </h2>
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {ring}
          {ringNote}
          {learning ? <CalibrationNotes state={learning} /> : null}
        </div>
        {updatedAt === undefined ? null : (
          <p className="shrink-0 text-caption text-text-subtle">
            {updatedAt === null ? "Chưa đồng bộ" : `Cập nhật lúc ${formatTime(new Date(updatedAt))}`}
          </p>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-3">{children}</dl>
    </Card>
  );
}
