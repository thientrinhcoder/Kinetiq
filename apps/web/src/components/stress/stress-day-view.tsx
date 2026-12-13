import type { StressDay, StressDurations, StressFlag } from "@kinetiq/contracts";
import { Activity } from "lucide-react";
import { EmptyState } from "@/components/states/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EMPTY_VALUE, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { buildChartLabel, garminQualifierLabel, notComputableNote } from "./stress-copy";
import {
  bandShares,
  formatSeconds,
  formatStress,
  STRESS_BAND_INFO,
  STRESS_BANDS,
  STRESS_COLOR_CLASSES,
  stressBand,
} from "./stress-bands";
import { StressChart } from "./stress-chart";

const SOURCE_NOTE = "Ước tính từ nhịp tim";

function FlagBadges({ flags }: { flags: readonly StressFlag[] }) {
  return (
    <>
      <Badge size="sm">{SOURCE_NOTE}</Badge>
      {flags.includes("provisional") && <Badge size="sm" tone="fair">Tạm tính</Badge>}
      {flags.includes("low_wear_coverage") && <Badge size="sm" tone="fair">Thiếu dữ liệu đeo</Badge>}
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-footnote text-text-muted">{label}</dt>
      <dd className="font-numeric text-title-3 tabular-nums text-text">{value}</dd>
      {hint ? <dd className="text-caption text-text-subtle">{hint}</dd> : null}
    </div>
  );
}

function Summary({ day }: { day: StressDay }) {
  const k = day.kinetiq!;
  const info = stressBand(k.value);
  const coverage = `${formatNumber(Math.round(k.coverage * 100))}%`;
  return (
    <Card aria-labelledby="tieu-de-tom-tat" data-slot="stress-summary" role="group">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="tieu-de-tom-tat" className="text-headline">
          Trung bình trong ngày
        </h2>
        <FlagBadges flags={k.flags} />
      </div>
      <div className="flex items-baseline gap-3">
        <span className="font-numeric text-metric tabular-nums text-text" data-slot="stress-value">
          {formatStress(k.value)}
        </span>
        {info ? (
          <span className={cn("text-headline", STRESS_COLOR_CLASSES[info.colorToken].text)} data-band={info.band}>
            {info.label}
          </span>
        ) : null}
      </div>
      {k.value === null && k.flags.includes("stress_not_computable") ? (
        <p className="text-footnote text-text-muted">{notComputableNote()}</p>
      ) : null}
      <dl className="grid grid-cols-3 gap-3">
        <Stat label="Cao nhất" value={formatStress(k.max)} hint="30 phút" />
        <Stat label="Khi ngủ" value={formatStress(k.sleepAvg)} hint="đêm trước" />
        <Stat label="Độ phủ" value={coverage} hint="nhịp tim" />
      </dl>
    </Card>
  );
}

function DayChart({ day }: { day: StressDay }) {
  const k = day.kinetiq!;
  const hasMotion = k.series.some((p) => p.state === "motion");
  return (
    <Card aria-labelledby="tieu-de-duong" data-slot="stress-line" role="group">
      <h2 id="tieu-de-duong" className="text-headline">
        Trong ngày
      </h2>
      {k.series.length > 0 ? (
        <>
          <StressChart series={k.series} label={buildChartLabel(k)} />
          <p className="text-footnote text-text-muted">
            Mỗi điểm là trung bình 10 phút, thang 0–100.
            {hasMotion ? " Vạch xám dưới trục là lúc vận động, không tính căng thẳng." : ""}
          </p>
        </>
      ) : (
        <p className="text-footnote text-text-muted">Chưa có đoạn nào trong ngày đủ điều kiện để tính.</p>
      )}
    </Card>
  );
}

type Duration = keyof StressDurations;

const EXTRA_ROWS: { key: Extract<Duration, "activity" | "uncategorized">; label: string }[] = [
  { key: "activity", label: "Vận động" },
  { key: "uncategorized", label: "Không đo" },
];

function DurationRow({ label, swatch, kinetiq, garmin }: { label: string; swatch: string; kinetiq: string; garmin: string }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 py-2" data-slot="stress-duration-row">
      <span className="flex min-w-0 items-center gap-2 text-body">
        <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", swatch)} />
        {label}
      </span>
      <span className="text-right font-numeric text-body tabular-nums text-text">{kinetiq}</span>
      <span className="w-24 text-right font-numeric text-footnote tabular-nums text-text-subtle">{garmin}</span>
    </li>
  );
}

function Durations({ day }: { day: StressDay }) {
  const k = day.kinetiq!;
  const shares = bandShares(k.durationSec);
  return (
    <Card aria-labelledby="tieu-de-dai" data-slot="stress-durations" role="group">
      <h2 id="tieu-de-dai" className="text-headline">
        Thời gian theo mức
      </h2>
      {shares ? (
        <div aria-hidden="true" className="flex h-3 w-full overflow-hidden rounded-xs bg-ring-track">
          {STRESS_BANDS.map((band) => (
            <span
              key={band}
              className={STRESS_COLOR_CLASSES[STRESS_BAND_INFO[band].colorToken].bg}
              style={{ width: `${shares[band]}%` }}
            />
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 text-caption text-text-subtle">
        <span />
        <span className="text-right">Kinetiq</span>
        <span className="w-24 text-right">Garmin</span>
      </div>
      <ul className="-mt-2 divide-y divide-border">
        {STRESS_BANDS.map((band) => {
          const info = STRESS_BAND_INFO[band];
          return (
            <DurationRow
              key={band}
              label={`${info.label} (${info.range})`}
              swatch={STRESS_COLOR_CLASSES[info.colorToken].bg}
              kinetiq={formatSeconds(k.durationSec[band])}
              garmin={formatSeconds(day.garmin.durationSec[band])}
            />
          );
        })}
        {EXTRA_ROWS.map(({ key, label }) => (
          <DurationRow
            key={key}
            label={label}
            swatch="bg-text-subtle"
            kinetiq={formatSeconds(k.durationSec[key])}
            garmin={formatSeconds(day.garmin.durationSec[key])}
          />
        ))}
      </ul>
    </Card>
  );
}

function GarminReference({ day }: { day: StressDay }) {
  const { avg, maxLevel, qualifier } = day.garmin;
  const note = garminQualifierLabel(qualifier);
  const none = avg === null && maxLevel === null;
  return (
    <Card aria-labelledby="tieu-de-garmin" data-slot="stress-garmin" role="group" variant="outline">
      <h2 id="tieu-de-garmin" className="text-headline">
        Số của Garmin, để đối chiếu
      </h2>
      {none ? (
        <p className="text-footnote text-text-muted">Garmin chưa trả số căng thẳng cho ngày này.</p>
      ) : (
        <dl className="grid grid-cols-2 gap-3">
          <Stat label="Trung bình" value={avg === null ? EMPTY_VALUE : formatNumber(avg)} hint={note ?? undefined} />
          <Stat label="Cao nhất" value={maxLevel === null ? EMPTY_VALUE : formatNumber(maxLevel)} />
        </dl>
      )}
      <p className="text-footnote text-text-subtle">
        Kinetiq tính riêng từ nhịp tim nên hai số có thể lệch. Số của Garmin không dùng để tính.
      </p>
    </Card>
  );
}

/** Nội dung trang Căng thẳng cho một ngày đã tải; không gồm bộ chọn ngày. */
export function StressDayView({ day }: { day: StressDay }) {
  if (day.kinetiq === null) {
    return (
      <>
        <EmptyState
          icon={<Activity strokeWidth={1.75} />}
          title="Chưa có căng thẳng cho ngày này"
          description="Kinetiq cần nhịp tim từ đồng hồ trong ngày. Đồng bộ rồi quay lại, hoặc chọn ngày khác."
        />
        <GarminReference day={day} />
      </>
    );
  }
  return (
    <>
      <Summary day={day} />
      <DayChart day={day} />
      <Durations day={day} />
      <GarminReference day={day} />
    </>
  );
}
