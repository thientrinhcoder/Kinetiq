"use client";

import { AI_CONSENT_VERSION, type AiSettings } from "@kinetiq/contracts";
import { ChevronDown, Info } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { JournalSwitch } from "@/components/journal/journal-switch";
import { buttonVariants } from "@/components/ui/button-variants";
import type { DataSource } from "@/lib/data-source";
import { clearInsightMarks } from "@/lib/today/insight-marks";
import { cn } from "@/lib/utils";
import { CONSENT_DATA_ITEMS, consentNotice, formatMoment, isAiOn, isConsentOutdated } from "./ai-settings-logic";
import { CheckField, InlineError, SettingsCard } from "./settings-parts";
import { useCheckSession } from "./use-loaded";

type Saving = "processing" | "history";

export interface ConsentCardProps {
  settings: AiSettings;
  dataSource: DataSource;
  offline: boolean;
  onSaved: (settings: AiSettings) => void;
  /** Vừa bật xong thì có lối sang màn Trợ lý. */
  assistantHref: string;
  /** Mở từ màn Trợ lý (`?tu=tro-ly`): lối đó là "Quay lại". */
  fromAssistant: boolean;
}

/**
 * Thông báo dữ liệu và hai công tắc đồng ý. Lưu ngay khi gạt, giữ vị trí cũ tới khi API trả; bật AI không bao giờ tự
 * bật đọc lịch sử, tắt AI tắt luôn đọc lịch sử.
 */
export function ConsentCard({ settings, dataSource, offline, onSaved, assistantHref, fromAssistant }: ConsentCardProps) {
  const id = useId();
  const ageRef = useRef<HTMLInputElement>(null);
  const checkSession = useCheckSession();
  const [adult, setAdult] = useState(false);
  const [ageError, setAgeError] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [saving, setSaving] = useState<Saving | null>(null);
  const [failed, setFailed] = useState(false);
  const [justChanged, setJustChanged] = useState<"on" | "off" | null>(null);

  const on = isAiOn(settings);
  const history = on && settings.consent.history;

  const save = async (which: Saving, next: { processing: boolean; history: boolean }) => {
    if (saving) return;
    setSaving(which);
    setFailed(false);
    setJustChanged(null);
    try {
      const saved = await dataSource.saveAiConsent({ ...next, version: AI_CONSENT_VERSION });
      clearInsightMarks();
      onSaved(saved);
      if (which === "processing") {
        setAdult(false);
        setJustChanged(next.processing ? "on" : "off");
      }
    } catch (error) {
      checkSession(error);
      setFailed(true);
    } finally {
      setSaving(null);
    }
  };

  const toggleProcessing = (processing: boolean) => {
    if (processing && !adult) {
      setAgeError(true);
      ageRef.current?.focus();
      return;
    }
    void save("processing", { processing, history: false });
  };

  return (
    <SettingsCard id="dong-y" title="Dữ liệu gửi tới hãng AI">
      {isConsentOutdated(settings) ? (
        <p className="flex items-start gap-2 rounded-md bg-surface-raised px-3 py-3 text-footnote text-text">
          <Info aria-hidden="true" className="mt-px size-4 shrink-0 text-text-muted" />
          <span>Thông báo dữ liệu đã đổi. Hãy đọc lại và bật nếu bạn đồng ý.</span>
        </p>
      ) : null}
      <p className="text-body text-text">{consentNotice(settings.provider)}</p>
      <div className="flex min-w-0 flex-col">
        <button
          type="button"
          aria-expanded={detailsOpen}
          aria-controls={`${id}-chi-tiet`}
          onClick={() => setDetailsOpen((open) => !open)}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-3.5 self-start")}
        >
          Dữ liệu được gửi gồm những gì
          <ChevronDown
            aria-hidden="true"
            className={cn("transition-transform duration-(--duration-fast) motion-reduce:transition-none", detailsOpen && "rotate-180")}
          />
        </button>
        <ul id={`${id}-chi-tiet`} hidden={!detailsOpen} className="flex flex-col gap-1 pb-1 text-footnote text-text-muted">
          {CONSENT_DATA_ITEMS.map((item) => (
            <li key={item} className="flex gap-1.5">
              <span aria-hidden="true" className="text-text-subtle">
                –
              </span>
              <span className="min-w-0">{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex min-w-0 flex-col gap-3 border-t border-border pt-3">
        {on ? null : (
          <CheckField
            ref={ageRef}
            label="Tôi đủ 18 tuổi"
            checked={adult}
            disabled={offline}
            errorId={`${id}-tuoi-loi`}
            error={ageError ? "Tích ô này nếu bạn đủ 18 tuổi để bật AI." : undefined}
            onChange={(event) => {
              setAdult(event.target.checked);
              setAgeError(false);
            }}
          />
        )}
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <p id={`${id}-ai`} className="text-body text-text">
              Cho phép dùng AI
            </p>
            <p id={`${id}-ai-mo-ta`} className="text-footnote text-text-muted">
              Trợ lý trả lời câu hỏi, viết nhận định, soạn buổi tập và lưu ý an toàn ở màn Hôm nay.
            </p>
          </div>
          <JournalSwitch
            checked={on}
            labelledBy={`${id}-ai`}
            describedBy={`${id}-ai-mo-ta`}
            busy={saving === "processing"}
            disabled={offline}
            onCheckedChange={toggleProcessing}
          />
        </div>
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <p id={`${id}-lich-su`} className="text-body text-text">
              Cho AI đọc lịch sử của tôi
            </p>
            <p id={`${id}-lich-su-mo-ta`} className="text-footnote text-text-muted">
              {on
                ? "Để so với tuần, tháng và năm trước. Tắt thì AI chỉ xem số trong ngày."
                : "Bật “Cho phép dùng AI” trước."}
            </p>
          </div>
          <JournalSwitch
            checked={history}
            labelledBy={`${id}-lich-su`}
            describedBy={`${id}-lich-su-mo-ta`}
            busy={saving === "history"}
            disabled={offline || !on}
            onCheckedChange={(next) => void save("history", { processing: true, history: next })}
          />
        </div>
        {on && settings.consent.acceptedAt ? (
          <p className="text-caption text-text-subtle">
            {`Đồng ý lúc ${formatMoment(settings.consent.acceptedAt)}. Bạn đã xác nhận đủ 18 tuổi.`}
          </p>
        ) : null}
        {failed ? <InlineError alert>Chưa lưu được lựa chọn. Hãy thử lại.</InlineError> : null}
        <p role="status" className={justChanged === "off" ? "text-footnote text-text" : "sr-only"}>
          {justChanged === "off"
            ? "Đã tắt AI. Kinetiq không gửi thêm số liệu nào. Các cuộc trò chuyện cũ vẫn còn, bạn xoá được ở màn Trợ lý."
            : ""}
        </p>
        {on && justChanged === "on" ? (
          <Link href={assistantHref} className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "self-start")}>
            {fromAssistant ? "Quay lại trợ lý" : "Mở trợ lý"}
          </Link>
        ) : null}
      </div>
    </SettingsCard>
  );
}
