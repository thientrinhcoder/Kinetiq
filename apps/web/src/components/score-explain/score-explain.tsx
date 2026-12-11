import type { ScoreDay, ScoreKind } from "@kinetiq/contracts";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { ScoreRing } from "@/components/score/score-ring";
import { SCORE_LABELS, scoreStateFromDetail } from "@/components/score/score-state";
import { focusRing } from "@/components/ui/interaction";
import { formatDate, formatWeekday } from "@/lib/format";
import { describeQualityFlags, describeRecoveryCap } from "@/lib/scores/explain";
import { cn } from "@/lib/utils";
import { ExplainSection } from "./explain-section";
import { BedtimeSection, SleepNeedSection, SleepSecondarySection } from "./sleep-details";
import { ActivitiesSection, LoadSection, StrainTargetSection } from "./strain-details";
import { WhySection } from "./why-section";

/*
 * Màn giải thích một điểm của một ngày: vòng điểm và dải, "Vì sao", phần riêng từng điểm, cờ chất
 * lượng, trần an toàn và phiên bản công thức. Chỉ trình bày: dữ liệu do trang tải qua `loadScoreDay`.
 */

/** 12:00 giờ Việt Nam của ngày `YYYY-MM-DD`, để định dạng thứ và ngày không lệch múi giờ. */
function middayInVietnam(date: string): Date {
  return new Date(`${date}T12:00:00+07:00`);
}

/** Cờ chất lượng bằng lời; Hồi phục thêm dòng trần an toàn (đã áp hay chưa). */
function QualitySection({ kind, day }: { kind: ScoreKind; day: ScoreDay }) {
  const flags = describeQualityFlags(day[kind].flags);
  let items = flags;
  if (kind === "recovery") {
    const cap = describeRecoveryCap(day.recovery);
    items = [...flags, cap ? `Trần an toàn: ${cap}` : "Trần an toàn: chưa áp"];
  }
  return (
    <ExplainSection id="chat-luong" title="Chất lượng dữ liệu">
      {items.length === 0 ? (
        <p className="px-4 py-3 text-body text-text-muted">Đủ dữ liệu, không có cờ nào.</p>
      ) : (
        <ul className="flex min-w-0 flex-col">
          {items.map((item, index) => (
            <li key={item} className={cn("px-4 py-3 text-body text-text", index > 0 && "border-t border-border")}>
              {item}
            </li>
          ))}
        </ul>
      )}
    </ExplainSection>
  );
}

export function ScoreExplain({ day, kind }: { day: ScoreDay; kind: ScoreKind }) {
  const detail = day[kind];
  const state = scoreStateFromDetail(detail, day.calibration);
  const when = middayInVietnam(day.date);

  return (
    <article aria-labelledby="tieu-de-diem" className="flex min-w-0 flex-col gap-6 pb-6" data-score-explain={kind}>
      <div className="flex min-w-0 flex-col gap-1">
        <Link
          href="/"
          aria-label="Quay lại Hôm nay"
          className={cn("-ml-2 flex min-h-touch w-fit items-center gap-1 rounded-sm pr-2 text-body text-text-muted", focusRing)}
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
          Hôm nay
        </Link>
        <h1 id="tieu-de-diem" className="text-title-1 text-text">
          {SCORE_LABELS[kind]}
        </h1>
        <p className="text-footnote text-text-muted">
          {formatWeekday(when)}, {formatDate(when)}
        </p>
      </div>

      <ScoreRing kind={kind} value={detail.value} state={state} size="lg" />

      <WhySection kind={kind} detail={detail} state={state} />

      {kind === "sleep" ? (
        <>
          <SleepNeedSection sleep={day.sleep} />
          <SleepSecondarySection sleep={day.sleep} />
          <BedtimeSection bedtime={day.sleep.bedtime} />
        </>
      ) : null}

      {kind === "strain" ? (
        <>
          <ActivitiesSection activities={day.strain.activities} />
          <StrainTargetSection day={day} />
          <LoadSection load={day.strain.load} />
        </>
      ) : null}

      <QualitySection kind={kind} day={day} />

      <p className="text-caption text-text-subtle">
        Phiên bản công thức <code className="font-numeric">algo_version {day.algoVersion}</code>
      </p>
    </article>
  );
}
