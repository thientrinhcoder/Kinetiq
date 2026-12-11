import { RECOVERY_ZONE_THRESHOLDS, type ScoreKind } from "@kinetiq/contracts";
import { SLEEP } from "@kinetiq/scoring";
import { createElement } from "react";
import {
  formatScore,
  SCORE_BADGE_TONES,
  SCORE_BANDS,
  SCORE_COLOR_CLASSES,
  SCORE_KIND_LABELS,
  SCORE_SCALE,
  roundScore,
  scoreBand,
  scoreBandIcon,
  type ScoreBandInfo,
  STRAIN_LEVEL_MIN,
} from "@/components/score/score-bands";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { formatNumber, RANGE_DASH } from "@/lib/format";
import { ShowcaseSection } from "../thu-thanh-phan/specimen";

/*
 * Mục "Dải điểm" của trang thử: chú giải dải và các giá trị biên của ba loại điểm.
 * Quy tắc: docs/design/score-bands.md. Chỉ trình bày, không gọi máy chủ.
 */

/** Giá trị biên hiển thị cho từng loại điểm; số lẻ cho thấy làm tròn trước khi xếp dải. */
const SAMPLES: Record<ScoreKind, (number | null)[]> = {
  recovery: [0, 33, 34, 66, 67, 100, 66.5, null],
  sleep: [0, 33, 34, 66, 67, 69, 70, 84, 85, 100, 84.5, null],
  strain: [0, 5.9, 6, 9.9, 10, 13.9, 14, 17.9, 18, 21, 9.96, null],
};

const DESCRIPTIONS: Record<ScoreKind, string> = {
  recovery: "Ba dải màu theo ngưỡng 67 và 34. Mỗi dải có chữ và biểu tượng riêng.",
  sleep: "Giữ màu tím ở mọi dải; dải đọc từ chữ và biểu tượng. Ngưỡng 85 và 70.",
  strain: "Giữ màu xanh dương ở mọi mức; số vạch tăng theo mức. Một chữ số thập phân.",
};

/** Cận dưới của từng dải, cùng thứ tự với SCORE_BANDS (cao xuống thấp). */
const BAND_MINS: Record<ScoreKind, number[]> = {
  recovery: [RECOVERY_ZONE_THRESHOLDS.greenMin, RECOVERY_ZONE_THRESHOLDS.yellowMin, 0],
  sleep: [SLEEP.bands.optimalMin, SLEEP.bands.sufficientMin, 0],
  strain: [STRAIN_LEVEL_MIN.veryHigh, STRAIN_LEVEL_MIN.high, STRAIN_LEVEL_MIN.moderate, STRAIN_LEVEL_MIN.light, 0],
};

/** Khoảng giá trị hiển thị của từng dải: `67–100`, `14,0–17,9`. */
function bandRanges(kind: ScoreKind): string[] {
  const { max, fractionDigits } = SCORE_SCALE[kind];
  const step = 10 ** -fractionDigits;
  const mins = BAND_MINS[kind];
  return mins.map((min, i) => {
    const upper = i === 0 ? max : mins[i - 1]! - step;
    const text = (n: number) => formatNumber(n, { fractionDigits });
    return `${text(min)}${RANGE_DASH}${text(upper)}`;
  });
}

function BandChip({ kind, info }: { kind: ScoreKind; info: ScoreBandInfo }) {
  const icon = createElement(scoreBandIcon(kind, info.band), { strokeWidth: 2.25 });
  return (
    <Badge tone={SCORE_BADGE_TONES[info.colorToken]} size="sm" icon={icon}>
      {info.label}
    </Badge>
  );
}

function Legend({ kind }: { kind: ScoreKind }) {
  const ranges = bandRanges(kind);
  return (
    <ul aria-label={`Chú giải dải ${SCORE_KIND_LABELS[kind]}`} className="flex min-w-0 flex-col gap-2">
      {SCORE_BANDS[kind].map((info, i) => (
        <li key={info.band} className="flex min-w-0 items-center justify-between gap-3">
          <BandChip kind={kind} info={info} />
          <span className="font-numeric text-footnote text-text-muted tabular-nums">{ranges[i]}</span>
        </li>
      ))}
    </ul>
  );
}

function SampleRow({ kind, value }: { kind: ScoreKind; value: number | null }) {
  const info = scoreBand(kind, value);
  const shown = formatScore(kind, value);
  // Giá trị đầu vào in đúng số chữ số thập phân đã khai trong SAMPLES (5,9 chứ không 5,90).
  const raw = value === null ? "chưa có số" : formatNumber(value, { fractionDigits: (String(value).split(".")[1] ?? "").length });
  const rounded = roundScore(kind, value);
  const wasRounded = value !== null && rounded !== value;
  const pct = rounded === null ? 0 : (rounded / SCORE_SCALE[kind].max) * 100;
  return (
    <li className="grid min-w-0 grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 border-t border-border py-2.5 first:border-t-0">
      <span
        className={`font-numeric text-title-2 tabular-nums ${info ? SCORE_COLOR_CLASSES[info.colorToken].text : "text-text-subtle"}`}
      >
        {shown}
      </span>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
          {info ? <BandChip kind={kind} info={info} /> : <Badge size="sm">Chưa có điểm</Badge>}
          <code className="font-numeric text-caption text-text-subtle">
            vào {raw}
            {wasRounded ? " · làm tròn" : ""}
          </code>
        </div>
        <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-ring-track">
          {info ? (
            <div className={`h-full rounded-full ${SCORE_COLOR_CLASSES[info.colorToken].fill}`} style={{ width: `${pct}%` }} />
          ) : null}
        </div>
      </div>
    </li>
  );
}

function KindCard({ kind }: { kind: ScoreKind }) {
  const titleId = `dai-${kind}`;
  return (
    <Card aria-labelledby={titleId} role="group">
      <div className="flex min-w-0 flex-col gap-1">
        <CardTitle id={titleId}>{SCORE_KIND_LABELS[kind]}</CardTitle>
        <CardDescription>{DESCRIPTIONS[kind]}</CardDescription>
      </div>
      <Legend kind={kind} />
      <ul aria-label={`Giá trị biên ${SCORE_KIND_LABELS[kind]}`} className="flex min-w-0 flex-col">
        {SAMPLES[kind].map((value, i) => (
          <SampleRow key={`${kind}-${i}`} kind={kind} value={value} />
        ))}
      </ul>
    </Card>
  );
}

export function BandsSection({ index = "01" }: { index?: string }) {
  return (
    <ShowcaseSection
      id="dai-diem"
      index={index}
      title="Dải điểm"
      description="Dải, nhãn chữ và cách làm tròn của Hồi phục, Giấc ngủ, Strain. Màu không bao giờ đứng một mình: luôn có chữ và biểu tượng."
    >
      <div className="flex min-w-0 flex-col gap-3">
        <KindCard kind="recovery" />
        <KindCard kind="sleep" />
        <KindCard kind="strain" />
      </div>
    </ShowcaseSection>
  );
}

export default BandsSection;
