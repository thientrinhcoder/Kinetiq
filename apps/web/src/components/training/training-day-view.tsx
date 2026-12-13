import type { KinetiqTrainingStatus, TrainingSession, TrainingStatusDay } from "@kinetiq/contracts";
import { Dumbbell } from "lucide-react";
import { EmptyState } from "@/components/states/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EMPTY_VALUE, formatNumber } from "@/lib/format";
import {
  explainRule,
  holdNote,
  hrvStatusLabel,
  LOAD_SOURCE_LABEL,
  notEnoughDataNote,
  sessionTitle,
  TRAINING_LABELS,
  VO2_TREND_LABEL,
  vo2Detail,
} from "./training-copy";

const SOURCE_NOTE = "Ước tính từ tải tập, VO2 max và HRV";

const fixed = (value: number, digits: number) => formatNumber(value, { fractionDigits: digits });

function Stat({ label, value, hint, slot }: { label: string; value: string; hint?: string; slot?: string }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-footnote text-text-muted">{label}</dt>
      <dd className="font-numeric text-title-3 tabular-nums text-text" data-slot={slot}>
        {value}
      </dd>
      {hint ? <dd className="text-caption text-text-subtle">{hint}</dd> : null}
    </div>
  );
}

function StatusCard({ k }: { k: KinetiqTrainingStatus }) {
  const info = TRAINING_LABELS[k.label];
  const hold = holdNote(k.rawLabel, k.label);
  return (
    <Card aria-labelledby="tieu-de-trang-thai" data-slot="training-status" role="group">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="tieu-de-trang-thai" className="text-headline">
          Trạng thái
        </h2>
        <Badge size="sm">{SOURCE_NOTE}</Badge>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-title-1 text-text" data-slot="training-label" data-label={k.label}>
          {info.label}
        </span>
        {k.rawLabel !== k.label ? (
          <Badge size="sm" tone="fair" data-slot="training-pending">
            Chờ xác nhận
          </Badge>
        ) : null}
      </div>
      <p className="text-body text-text">{info.meaning}</p>
      <p className="text-footnote text-text-muted" data-slot="training-explain">
        {explainRule(k)}
      </p>
      {hold ? (
        <p className="text-footnote text-text-muted" data-slot="training-hold">
          {hold}
        </p>
      ) : null}
    </Card>
  );
}

function Bar({ label, value, max, tone }: { label: string; value: number; max: number; tone: string }) {
  const width = max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0;
  return (
    <li className="grid grid-cols-[5.5rem_minmax(0,1fr)_3.5rem] items-center gap-x-3 py-1.5">
      <span className="text-footnote text-text-muted">{label}</span>
      <span aria-hidden="true" className="flex h-2.5 w-full overflow-hidden rounded-xs bg-ring-track">
        <span className={tone} style={{ width: `${width}%` }} />
      </span>
      <span className="text-right font-numeric text-body tabular-nums text-text">{fixed(value, 1)}</span>
    </li>
  );
}

function SessionRow({ session }: { session: TrainingSession }) {
  const day = `${session.date.slice(8, 10)}/${session.date.slice(5, 7)}`;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-2" data-slot="training-session-row">
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body text-text">{sessionTitle(session.type, session.name)}</span>
        <span className="text-caption text-text-subtle">
          {day} · {LOAD_SOURCE_LABEL[session.source]}
        </span>
      </span>
      <span className="font-numeric text-body tabular-nums text-text">
        {session.load === null ? EMPTY_VALUE : fixed(session.load, 1)}
      </span>
    </li>
  );
}

function LoadCard({ k }: { k: KinetiqTrainingStatus }) {
  const max = Math.max(k.acuteLoad, k.chronicLoad);
  return (
    <Card aria-labelledby="tieu-de-tai" data-slot="training-load" role="group">
      <h2 id="tieu-de-tai" className="text-headline">
        Tải tập
      </h2>
      <dl className="grid grid-cols-3 gap-3">
        <Stat label="ACWR" value={fixed(k.acwr, 2)} hint="7 ngày ÷ 28 ngày" slot="training-acwr" />
        <Stat label="Tải 7 ngày" value={fixed(k.acuteLoad, 1)} hint="trung bình trượt" />
        <Stat label="Tải 28 ngày" value={fixed(k.chronicLoad, 1)} hint="trung bình trượt" />
      </dl>
      <ul className="-my-1">
        <Bar label="7 ngày" value={k.acuteLoad} max={max} tone="bg-strain" />
        <Bar label="28 ngày" value={k.chronicLoad} max={max} tone="bg-text-subtle" />
      </ul>
      <h3 className="text-footnote font-semibold text-text-muted">Buổi tập 7 ngày gần nhất</h3>
      {k.sessions.length > 0 ? (
        <ul className="-mt-2 divide-y divide-border">
          {k.sessions.map((s) => (
            <SessionRow key={s.id} session={s} />
          ))}
        </ul>
      ) : (
        <p className="text-footnote text-text-muted">Chưa có buổi tập nào trong 7 ngày gần nhất.</p>
      )}
      {k.flags.includes("trimp_fallback_used") ? (
        <p className="text-footnote text-text-muted">
          Một số buổi dùng tải tính từ nhịp tim vì Garmin chưa trả Training Load.
        </p>
      ) : null}
      {k.flags.includes("session_load_missing") ? (
        <p className="text-footnote text-text-muted">
          Có buổi thiếu cả Training Load lẫn nhịp tim nên chưa được tính vào tải.
        </p>
      ) : null}
      <p className="text-footnote text-text-subtle">
        Tải mỗi ngày là tổng Training Load Garmin của các buổi trong ngày. ACWR dưới 0,8 là tải nhẹ, 0,8 đến 1,3 là vừa
        sức, trên 1,5 là tăng quá nhanh. Dùng để gợi ý nghỉ hay tập, không dự báo chấn thương.
      </p>
    </Card>
  );
}

function Vo2Card({ k }: { k: KinetiqTrainingStatus }) {
  return (
    <Card aria-labelledby="tieu-de-vo2" data-slot="training-vo2" role="group">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="tieu-de-vo2" className="text-headline">
          Xu hướng VO2 max
        </h2>
        <Badge size="sm">28 ngày</Badge>
      </div>
      <div className="flex items-baseline gap-3">
        <span className="text-title-3 text-text" data-slot="training-vo2-trend" data-trend={k.vo2.trend}>
          {VO2_TREND_LABEL[k.vo2.trend]}
        </span>
        {k.vo2.last ? (
          <span className="font-numeric text-body tabular-nums text-text-muted">
            {fixed(k.vo2.last.value, 1)} ml/kg/phút
          </span>
        ) : null}
      </div>
      <p className="text-footnote text-text-muted">{vo2Detail(k.vo2)}</p>
    </Card>
  );
}

function HrvCard({ k }: { k: KinetiqTrainingStatus }) {
  const label = hrvStatusLabel(k.hrvStatus);
  return (
    <Card aria-labelledby="tieu-de-hrv" data-slot="training-hrv" role="group" variant="outline">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="tieu-de-hrv" className="text-headline">
          HRV Status của Garmin
        </h2>
        {label ? (
          <Badge size="sm" tone={k.hrvBad ? "low" : "neutral"}>
            {label}
          </Badge>
        ) : null}
      </div>
      <p className="text-footnote text-text-muted">
        {label
          ? `Đêm qua Garmin xếp HRV ở mức ${label.toLowerCase()}. ${k.hrvBad ? "Mức này được coi là xấu và có thể làm nhãn nặng hơn." : "Mức này không làm nhãn nặng hơn."}`
          : "Garmin chưa trả HRV Status cho ngày này nên nhãn chỉ dựa vào tải và VO2 max."}
      </p>
      <p className="text-footnote text-text-subtle">
        Số của Garmin, dùng làm đầu vào của nhãn: chỉ mức Thấp hoặc Kém được coi là xấu.
      </p>
    </Card>
  );
}

/** Nội dung trang Tập luyện cho một ngày đã tải; không gồm bộ chọn ngày. */
export function TrainingDayView({ day }: { day: TrainingStatusDay }) {
  const k = day.kinetiq;
  if (k === null) {
    return (
      <EmptyState
        icon={<Dumbbell strokeWidth={1.75} />}
        title="Chưa có trạng thái tập luyện cho ngày này"
        description={notEnoughDataNote()}
      />
    );
  }
  return (
    <>
      <StatusCard k={k} />
      <LoadCard k={k} />
      <Vo2Card k={k} />
      <HrvCard k={k} />
    </>
  );
}
