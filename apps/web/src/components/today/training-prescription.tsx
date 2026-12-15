import type { AdviceWindow, TrainingPrescription as Prescription } from "@kinetiq/contracts";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatIntensity, formatStrain, formatTargetStrain, prescriptionTitle, strainProgress } from "./advice-logic";

/*
 * Khối kê bài và thanh Strain đã đạt của thẻ khuyến nghị (docs/design/advice-card.md mục 6). Số lấy nguyên từ
 * `advice.prescription`, cùng bản với chữ tin Telegram; `label` chỉ là tên môn, thời lượng và cường độ ghép ở đây.
 */

export interface TrainingPrescriptionProps {
  prescription: Prescription;
  window: AdviceWindow;
}

/** `Chạy bộ 45–60 phút` · Cường độ · Strain mục tiêu (không có hàng Strain khi dưới 18 tuổi). */
export function TrainingPrescription({ prescription, window }: TrainingPrescriptionProps) {
  const intensity = formatIntensity(prescription.intensity);
  const target = formatTargetStrain(prescription.targetStrain, window);
  return (
    <div
      data-part="prescription"
      data-mode={prescription.intensity.mode}
      className="flex min-w-0 flex-col gap-2 rounded-md bg-surface-raised p-3"
    >
      <p className="text-body font-semibold text-text">{prescriptionTitle(prescription)}</p>
      <dl className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-2">
        <div className="col-span-2 flex min-w-0 flex-col gap-0.5">
          <dt className="text-caption text-text-muted">Cường độ</dt>
          <dd className="text-footnote font-semibold text-text tabular-nums">
            <span aria-hidden="true">{intensity.visible}</span>
            <span className="sr-only">{intensity.spoken}</span>
          </dd>
        </div>
        {target ? (
          <div className="col-span-2 flex min-w-0 flex-col gap-0.5">
            <dt className="text-caption text-text-muted">{target.label}</dt>
            <dd className="font-numeric text-footnote font-semibold text-strain tabular-nums">
              <span aria-hidden="true">{target.value}</span>
              <span className="sr-only">{target.spoken}</span>
            </dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

export interface StrainBarProps {
  value: number;
  target: { min: number | null; max: number } | null;
  className?: string;
}

/** Thanh Strain 0–21: phần đã đạt tô `strain`, khung viền là khoảng mục tiêu. Không chạy từ 0 khi mở màn. */
export function StrainBar({ value, target, className }: StrainBarProps) {
  const progress = strainProgress(value, target);
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div role="img" aria-label={progress.ariaLabel} className="relative mx-0.5 h-2.5 rounded-full bg-ring-track">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 rounded-full bg-strain"
          style={{ width: `${progress.valuePct}%` }}
        />
        {progress.target ? (
          <span
            aria-hidden="true"
            className="absolute -top-1 -bottom-1 rounded-xs border-2 border-text-subtle"
            style={{
              left: `${progress.target.fromPct}%`,
              width: `${Math.max(1, progress.target.toPct - progress.target.fromPct)}%`,
            }}
          />
        ) : null}
      </div>
      <div aria-hidden="true" className="flex justify-between text-caption text-text-subtle">
        <span>0</span>
        {progress.target ? <span>khung là mục tiêu</span> : null}
        <span>21</span>
      </div>
    </div>
  );
}

/** Khối Strain đã đạt của khung chiều: số, nhãn mục tiêu, huy hiệu `Đã đạt` và thanh. */
export function StrainSoFar({ prescription }: { prescription: Prescription }) {
  if (prescription.strainSoFar === null) return null;
  const progress = strainProgress(prescription.strainSoFar, prescription.targetStrain);
  return (
    <div data-part="strain-progress" className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-numeric text-title-2 text-strain tabular-nums">{formatStrain(prescription.strainSoFar)}</span>
        <span className="min-w-0 text-footnote text-text-muted">
          Strain đã đạt{progress.target ? ` · mục tiêu ${progress.target.text}` : ""}
        </span>
        {progress.reached ? (
          <Badge tone="neutral" size="sm" icon={<Check aria-hidden="true" />} className="self-center">
            Đã đạt
          </Badge>
        ) : null}
      </div>
      <StrainBar value={prescription.strainSoFar} target={prescription.targetStrain} />
    </div>
  );
}
