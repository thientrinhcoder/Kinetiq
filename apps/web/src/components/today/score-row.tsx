import type { TodayResponse } from "@kinetiq/contracts";
import Link from "next/link";
import { ScoreRing } from "@/components/score/score-ring";
import type { ScoreKind } from "@/components/score/score-state";
import { focusRing } from "@/components/ui/interaction";
import { scoreExplainHref } from "@/lib/scores/score-route";
import { todayScoreStates } from "@/lib/today/today-score-states";

const KINDS: readonly ScoreKind[] = ["recovery", "sleep", "strain"];

export interface ScoreRowProps {
  /** Ngày đang xem `YYYY-MM-DD`, dùng cho liên kết giải thích. */
  date: string;
  today: TodayResponse;
}

/**
 * Hàng ba vòng điểm đặt thẳng trên nền (không bọc thẻ, để màn đầu còn chỗ cho khuyến nghị).
 * Mỗi cột là một liên kết tới màn giải thích điểm của ngày đó.
 */
export function ScoreRow({ date, today }: ScoreRowProps) {
  const states = todayScoreStates(today);
  const values: Record<ScoreKind, number | null> = {
    recovery: today.scores.recovery.value,
    sleep: today.scores.sleep.value,
    strain: today.scores.strain.value,
  };
  return (
    <section data-slot="score-row" aria-labelledby="diem-trong-ngay" className="min-w-0">
      <h2 id="diem-trong-ngay" className="sr-only">
        Điểm trong ngày
      </h2>
      <div className="grid grid-cols-3 gap-3">
        {KINDS.map((kind, order) => (
          // key theo ngày: đổi ngày dựng lại vòng nên cung chạy lại chuyển động.
          <Link
            key={`${date}-${kind}`}
            href={scoreExplainHref(date, kind)}
            className={`flex min-w-0 flex-col items-stretch rounded-lg ${focusRing}`}
          >
            <ScoreRing kind={kind} value={values[kind]} state={states[kind]} size="md" order={order} />
            <span className="sr-only">Xem giải thích.</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
