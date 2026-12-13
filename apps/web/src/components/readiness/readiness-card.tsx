import type { KinetiqReadiness, ReadinessDay, ReadinessPart, ReadinessRecoverySession } from "@kinetiq/contracts";
import { Gauge } from "lucide-react";
import { sessionTitle } from "@/components/training/training-copy";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import {
  CALIBRATION_NOTE,
  formatHours,
  partBarClass,
  partDetail,
  READINESS_BANDS,
  READINESS_MISSING_NOTES,
  READINESS_PART_NAMES,
  recoveryHoursNote,
  shareText,
} from "./readiness-copy";

const SOURCE_NOTE = "Ước tính từ sáu yếu tố, không phải số của Garmin";

function PartRow({ part }: { part: ReadinessPart }) {
  return (
    <li className="flex flex-col gap-1 py-2" data-slot="readiness-part" data-key={part.key}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-body text-text">{READINESS_PART_NAMES[part.key]}</span>
        <span className="font-numeric text-body tabular-nums text-text" data-slot="readiness-part-score">
          {formatNumber(part.score)}
        </span>
      </div>
      <span aria-hidden="true" className="flex h-2 w-full overflow-hidden rounded-xs bg-ring-track">
        <span className={partBarClass(part.score)} style={{ width: `${Math.max(2, Math.min(100, part.score))}%` }} />
      </span>
      <span className="text-caption text-text-subtle">
        {partDetail(part)} · chiếm {shareText(part.share)} điểm · góp {formatNumber(part.contribution, { fractionDigits: 1 })}
      </span>
    </li>
  );
}

function RecoverySessionRow({ session }: { session: ReadinessRecoverySession }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-2" data-slot="readiness-session">
      <span className="truncate text-body text-text">{sessionTitle(session.type, session.name)}</span>
      <span className="font-numeric text-body tabular-nums text-text-muted">còn {formatHours(session.remainingHours)}</span>
    </li>
  );
}

function ReadinessSummary({ k }: { k: KinetiqReadiness }) {
  const info = READINESS_BANDS[k.band];
  return (
    <Card aria-labelledby="tieu-de-san-sang" data-slot="readiness-card" role="group">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="tieu-de-san-sang" className="text-headline">
          Sẵn sàng tập
        </h2>
        {k.provisional ? (
          <Badge size="sm" tone="fair" data-slot="readiness-provisional">
            Tạm tính
          </Badge>
        ) : null}
        <Badge size="sm">{SOURCE_NOTE}</Badge>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={`font-numeric text-title-1 tabular-nums ${info.scoreClass}`} data-slot="readiness-score" data-band={k.band}>
          {formatNumber(k.value)}
        </span>
        <span className="text-footnote text-text-muted">/ 100</span>
        <Badge tone={info.tone} data-slot="readiness-band">
          {info.label}
        </Badge>
      </div>
      <p className="text-body text-text" data-slot="readiness-advice">
        {info.advice}
      </p>
      <p className="text-footnote text-text-muted" data-slot="readiness-hours">
        {recoveryHoursNote(k.recoveryHours)}
      </p>

      <h3 className="text-footnote font-semibold text-text-muted">Điểm được tạo từ</h3>
      <ul className="-mt-2 divide-y divide-border">
        {k.parts.map((part) => (
          <PartRow key={part.key} part={part} />
        ))}
      </ul>
      {k.missing.length > 0 ? (
        <p className="text-footnote text-text-muted" data-slot="readiness-missing">
          {k.missing.map((key) => READINESS_MISSING_NOTES[key]).join("; ")}. Trọng số được chia lại cho các thành phần còn lại.
        </p>
      ) : null}

      {k.recoverySessions.length > 0 ? (
        <>
          <h3 className="text-footnote font-semibold text-text-muted">Buổi tập còn đang hồi phục</h3>
          <ul className="-mt-2 divide-y divide-border">
            {k.recoverySessions.map((s) => (
              <RecoverySessionRow key={s.id} session={s} />
            ))}
          </ul>
        </>
      ) : null}
      {k.flags.includes("trimp_fallback_used") ? (
        <p className="text-footnote text-text-muted">Có buổi dùng tải tính từ nhịp tim vì Garmin chưa trả Training Load.</p>
      ) : null}
      {k.flags.includes("session_load_missing") ? (
        <p className="text-footnote text-text-muted">Có buổi thiếu cả Training Load lẫn nhịp tim nên chưa được tính vào giờ hồi phục.</p>
      ) : null}
      {k.provisional ? (
        <p className="text-footnote text-text-subtle" data-slot="readiness-provisional-note">
          {k.flags.includes("readiness_uncalibrated") ? CALIBRATION_NOTE : "Tạm tính vì Hồi phục mới có nền dưới 14 ngày."}
        </p>
      ) : null}
    </Card>
  );
}

/** Thẻ Sẵn sàng tập ở đầu trang Tập luyện; ngày chưa có điểm hiện thẻ giải thích thay vì ẩn đi. */
export function ReadinessCard({ day }: { day: ReadinessDay }) {
  const k = day.kinetiq;
  if (k === null) {
    return (
      <Card aria-labelledby="tieu-de-san-sang" data-slot="readiness-empty" role="group" variant="outline">
        <div className="flex items-center gap-2">
          <Gauge aria-hidden="true" className="size-5 text-text-muted" />
          <h2 id="tieu-de-san-sang" className="text-headline">
            Sẵn sàng tập
          </h2>
        </div>
        <p className="text-footnote text-text-muted">
          Chưa có điểm cho ngày này. Cần Hồi phục của ngày và ít nhất 4 trong 6 thành phần (Hồi phục, Sleep Score, nợ ngủ, tải,
          thời gian hồi phục, căng thẳng hôm qua).
        </p>
      </Card>
    );
  }
  return <ReadinessSummary k={k} />;
}
