import type { TodayResponse } from "@kinetiq/contracts";
import Link from "next/link";
import { EnergyRing } from "@/components/score/energy-ring";
import { GarminSleepRing } from "@/components/score/garmin-sleep-ring";
import { ScoreRing } from "@/components/score/score-ring";
import { focusRing } from "@/components/ui/interaction";
import { scoreExplainHref } from "@/lib/scores/score-route";
import { todayScoreStates } from "@/lib/today/today-score-states";

export interface ScoreRowProps {
  /** Ngày đang xem `YYYY-MM-DD`, dùng cho liên kết giải thích. */
  date: string;
  today: TodayResponse;
}

/**
 * Hàng bốn vòng đặt thẳng trên nền (không bọc thẻ, để màn đầu còn chỗ cho khuyến nghị): Giấc ngủ, Hồi phục,
 * Năng lượng, Strain. Hồi phục và Strain (điểm Kinetiq) là liên kết tới màn giải thích điểm của ngày đó.
 * Giấc ngủ (Sleep Score của Garmin) và Năng lượng (Body Battery của Garmin) không phải liên kết: màn giải
 * thích Giấc ngủ nói về điểm Kinetiq nên sẽ hiện số khác. Dưới mỗi vòng chỉ có tên và nhãn dải (nguồn và giờ
 * lấy số nằm trong lời đọc của vòng). Bốn vòng luôn một hàng, chật thì thu đường kính vòng.
 */
export function ScoreRow({ date, today }: ScoreRowProps) {
  const states = todayScoreStates(today);
  const linked = (kind: "recovery" | "strain", order: number) => (
    // key theo ngày: đổi ngày dựng lại vòng nên cung chạy lại chuyển động.
    <Link
      key={`${date}-${kind}`}
      href={scoreExplainHref(date, kind)}
      className={`flex min-w-0 flex-col items-stretch rounded-lg ${focusRing}`}
    >
      <ScoreRing kind={kind} value={today.scores[kind].value} state={states[kind]} size="sm" order={order} />
      <span className="sr-only">Xem giải thích.</span>
    </Link>
  );
  return (
    <section data-slot="score-row" aria-labelledby="diem-trong-ngay" className="min-w-0">
      <h2 id="diem-trong-ngay" className="sr-only">
        Điểm trong ngày
      </h2>
      <div className="grid grid-cols-4 gap-2">
        <GarminSleepRing key={`${date}-sleep`} sleep={today.sleepScore} size="sm" order={0} />
        {linked("recovery", 1)}
        <EnergyRing key={`${date}-energy`} energy={today.energy} date={date} size="sm" order={2} />
        {linked("strain", 3)}
      </div>
    </section>
  );
}
