// Chuỗi TRIMP theo ngày cho ACWR của Strain (Spec §7), dựng liền như chuỗi tải của Trạng thái tập luyện (§19.1):
// từ ngày có dữ liệu đầu tiên nhưng không xa hơn `TRAINING_STATUS.lookbackDays` ngày trước D.
//
// TRIMP mỗi ngày là TRIMP cả ngày mà chính ngày đó có khi được tính ở ngày của nó (nền nhịp nghỉ và nhịp cao nhất
// đầy đủ, không bị cắt theo cửa sổ 32 ngày của `scoreDay`), nên tính một ngày hay cả lịch sử cho cùng ACWR.
// Dữ liệu cần phủ `[D − 112 − 28, D]`; lớp đọc của worker đã đọc tới đó cho Trạng thái tập luyện.
import { bodyWeightOnDay, byDay } from "./day-index.js";
import { fullBaselineContext } from "./full-baseline.js";
import { TRAINING_STATUS } from "./params/v1.js";
import type { ScoreDayInput } from "./score-day.js";
import { computeDayStrain } from "./strain.js";

/** Ngày có mẫu nhịp tim hoặc buổi tập chính thì mới vào chuỗi (cùng điều kiện ghi điểm Strain). */
export function buildStrainTrimpSeries(input: ScoreDayInput, today: number): number[] {
  const lo = today - TRAINING_STATUS.lookbackDays;
  const hr = byDay(input.hrDays, lo, today);
  const hasData = (d: number) => {
    const day = hr.get(d);
    return day !== undefined && (day.samples.length > 0 || day.activities.length > 0);
  };
  let start = lo;
  while (start <= today && !hasData(start)) start += 1;
  if (start > today) return [];

  const baseline = fullBaselineContext(input, lo, today);
  const series: number[] = [];
  for (let d = start; d <= today; d += 1) {
    series.push(
      hasData(d)
        ? computeDayStrain({
            day: hr.get(d)!,
            profile: input.profile,
            hrRestBpm: baseline.restingHrAt(d),
            maxHr28dBpm: baseline.maxHr28At(d),
            bodyWeightKg: bodyWeightOnDay(input.bodyWeights, d),
          }).trimp
        : 0,
    );
  }
  return series;
}
