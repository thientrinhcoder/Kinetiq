import type { ScoreDay } from "@kinetiq/contracts";
import { MetricTile } from "@/components/score/metric-tile";
import { SectionHeader } from "@/components/ui/section-header";
import { formatDuration, formatNumber, formatPercent } from "@/lib/format";
import { describeSleepNeed } from "@/lib/scores/explain";
import { DefinitionRows, ExplainNote, ExplainSection } from "./explain-section";

/*
 * Phần riêng của Giấc ngủ: nhu cầu ngủ tách bốn phần (Spec §5.1), chỉ số phụ (§5.3) và giờ nên đi
 * ngủ (§5.4). Chỉ trình bày.
 */

type Sleep = ScoreDay["sleep"];

/** `92%` viết liền theo Spec §2.5; thiếu → `null` để ô hiện "—". */
function percentOrNull(value: number | null): string | null {
  return value === null ? null : formatPercent(value);
}

export function SleepNeedSection({ sleep }: { sleep: Sleep }) {
  const rows = describeSleepNeed(sleep.need);
  return (
    <ExplainSection id="nhu-cau-ngu" title="Nhu cầu ngủ" description="Nền theo tuổi, cộng phần bù, trừ giấc ngủ trưa.">
      <DefinitionRows rows={[...rows, { label: "Nhu cầu đêm qua", value: formatDuration(sleep.need.totalMin), total: true }]} />
    </ExplainSection>
  );
}

export function SleepSecondarySection({ sleep }: { sleep: Sleep }) {
  const { efficiencyPct, consistency, restorativePct, debtMin } = sleep.secondary;
  const full = { kind: "full" } as const;
  return (
    <section id="chi-so-phu" aria-labelledby="tieu-de-chi-so-phu" className="flex min-w-0 scroll-mt-(--header-total) flex-col gap-3">
      <SectionHeader title="Chỉ số phụ" titleId="tieu-de-chi-so-phu" description="Hiển thị kèm, không cộng vào điểm Giấc ngủ." />
      <div className="grid min-w-0 grid-cols-2 gap-3">
        <MetricTile label="Hiệu quả ngủ" value={percentOrNull(efficiencyPct)} delta="Tốt từ 85%" state={full} />
        <MetricTile label="Độ đều" value={consistency === null ? null : formatNumber(consistency)} delta="Tốt từ 80 trên 100" state={full} />
        <MetricTile label="Ngủ phục hồi" value={percentOrNull(restorativePct)} delta="Thường 35–50%" state={full} />
        <MetricTile label="Nợ ngủ" value={formatDuration(debtMin)} delta="Ba đêm gần nhất" state={full} />
      </div>
    </section>
  );
}

export function BedtimeSection({ bedtime }: { bedtime: Sleep["bedtime"] }) {
  return (
    <ExplainSection id="gio-di-ngu" title="Giờ nên đi ngủ">
      {bedtime ? (
        <div className="flex min-w-0 flex-col gap-1 px-4 py-3">
          <p className="font-numeric text-metric text-sleep tabular-nums">{bedtime}</p>
          <p className="text-footnote text-text-muted">
            Đi ngủ lúc này để ngủ đủ nhu cầu tối nay, đã tính 15 phút vào giấc.
          </p>
        </div>
      ) : (
        <ExplainNote>Chưa đủ dữ liệu giờ dậy để gợi ý giờ đi ngủ.</ExplainNote>
      )}
    </ExplainSection>
  );
}
