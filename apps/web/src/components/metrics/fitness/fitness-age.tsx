import type { FitnessScreenResponse } from "@kinetiq/contracts";
import { spokenDuration } from "@/components/charts/chart-a11y";
import { Card } from "@/components/ui/card";
import { EMPTY_VALUE, formatDuration, formatNumber, formatWithUnit } from "@/lib/format";

type Components = NonNullable<FitnessScreenResponse["fitnessAgeComponents"]>;

interface ComponentCell {
  key: string;
  label: string;
  text: string;
  /** Câu đọc của giá trị khi chữ nhìn thấy khó đọc thành lời (`2g22p/tuần`). */
  spoken?: string;
}

/** Bốn ô thành phần; ô `null` hiện `—`, không bao giờ 0. */
export function ageComponentCells(components: Components): ComponentCell[] {
  const { bmi, restingHr, vigorousDaysAvg, vigorousMinutesAvg } = components;
  return [
    { key: "bmi", label: "BMI", text: bmi === null ? EMPTY_VALUE : formatNumber(bmi, { fractionDigits: 1 }) },
    { key: "resting", label: "Nhịp tim nghỉ", text: restingHr === null ? EMPTY_VALUE : formatWithUnit(restingHr, "nhịp/phút") },
    {
      key: "days",
      label: "Ngày vận động mạnh",
      text: vigorousDaysAvg === null ? EMPTY_VALUE : `${formatNumber(vigorousDaysAvg, { fractionDigits: 1 })} ngày/tuần`,
    },
    {
      key: "minutes",
      label: "Phút vận động mạnh",
      text: vigorousMinutesAvg === null ? EMPTY_VALUE : `${formatDuration(vigorousMinutesAvg)}/tuần`,
      spoken: vigorousMinutesAvg === null ? undefined : `${spokenDuration(vigorousMinutesAvg)} mỗi tuần`,
    },
  ];
}

export interface FitnessAgeComponentsProps {
  components: Components;
}

/** Lưới `Garmin tính từ` dưới biểu đồ tuổi thể lực (docs/design/metrics-fitness.md mục 3). */
export function FitnessAgeComponents({ components }: FitnessAgeComponentsProps) {
  return (
    <Card data-slot="fitness-age-components" className="gap-1">
      <p className="text-caption text-text-muted">Garmin tính từ</p>
      <dl className="m-0 mt-1 grid grid-cols-2 gap-x-3 gap-y-3">
        {ageComponentCells(components).map((cell) => (
          <div key={cell.key} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-caption text-text-muted">{cell.label}</dt>
            <dd className="m-0 font-numeric text-footnote text-text tabular-nums">
              {cell.spoken ? (
                <>
                  <span aria-hidden="true">{cell.text}</span>
                  <span className="sr-only">{cell.spoken}</span>
                </>
              ) : (
                cell.text
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
