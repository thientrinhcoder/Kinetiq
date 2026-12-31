"use client";

import type { AiKeyStatus, AiSettings } from "@kinetiq/contracts";
import { CircleCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { JournalSavedNotice } from "@/components/journal/journal-saved-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { ListRow } from "@/components/ui/list-row";
import type { DataSource } from "@/lib/data-source";
import { formatNumber } from "@/lib/format";
import { clearInsightMarks } from "@/lib/today/insight-marks";
import { cn } from "@/lib/utils";
import {
  deleteKeyDescription,
  formatMoment,
  isKeyReplaced,
  KEY_STATUS_LABELS,
  keyStatusDetail,
  modelChangeError,
  modelOf,
  PROVIDER_NAMES,
  validateModel,
  type ModelChoice,
} from "./ai-settings-logic";
import { ModelField } from "./model-field";
import { InlineError, KeyTail, SettingsCard } from "./settings-parts";
import { useCheckSession } from "./use-loaded";

export interface SourceCardProps {
  settings: AiSettings;
  dataSource: DataSource;
  offline: boolean;
  onSaved: (settings: AiSettings) => void;
  /** Trang nhập khoá, giữ `kich-ban` khi có. */
  keyHref: string;
  /** Câu "Đã lưu khoá…" khi vừa quay lại từ trang nhập khoá. */
  savedMessage: string | null;
  onDismissSaved: () => void;
}

const rowBleed = "-mx-4 w-auto";

function KeyStatusBadge({ status }: { status: AiKeyStatus }) {
  const ok = status === "active";
  return (
    <Badge tone={ok ? "neutral" : "low"} size="sm" icon={ok ? <CircleCheck /> : <TriangleAlert />}>
      {KEY_STATUS_LABELS[status]}
    </Badge>
  );
}

function OwnKeyDetail({
  settings,
  ownKey,
  dataSource,
  offline,
  onSaved,
  keyHref,
  onDelete,
  onReplaced,
}: Pick<SourceCardProps, "settings" | "dataSource" | "offline" | "onSaved" | "keyHref"> & {
  ownKey: NonNullable<AiSettings["ownKey"]>;
  onDelete: () => void;
  /** Khoá đã đổi ở nơi khác: đọc lại cài đặt. */
  onReplaced: () => void;
}) {
  const checkSession = useCheckSession();
  const selectRef = useRef<HTMLSelectElement>(null);
  const [choice, setChoice] = useState<ModelChoice>({ selected: ownKey.model, custom: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState("");
  const option = settings.providers.find((provider) => provider.id === ownKey.provider);
  const detail = keyStatusDetail(ownKey.status, ownKey.provider, settings.defaultAvailable);

  const saveModel = async () => {
    const invalid = validateModel(choice);
    setError(invalid);
    if (invalid) return;
    const model = modelOf(choice);
    setSaving(true);
    setMessage("Đang kiểm tra mô hình…");
    try {
      const saved = await dataSource.updateAiKeyModel({ model });
      clearInsightMarks();
      onSaved(saved);
      setChoice({ selected: saved.ownKey?.model ?? model, custom: "" });
      setMessage(`Đã đổi sang ${saved.ownKey?.model ?? model}.`);
      // Nút vừa bấm và ô mã tự nhập biến mất sau khi lưu.
      selectRef.current?.focus();
    } catch (cause) {
      checkSession(cause);
      setMessage("");
      if (isKeyReplaced(cause)) {
        onReplaced();
        return;
      }
      setError(modelChangeError(cause, ownKey.provider));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-part="own-key" className="flex min-w-0 flex-col gap-3 rounded-md bg-surface-raised p-3">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-body font-semibold text-text">
            {option?.label ?? PROVIDER_NAMES[ownKey.provider]} · <KeyTail last4={ownKey.last4} />
          </p>
          <p className="text-caption text-text-muted">{`Kiểm tra lần cuối ${formatMoment(ownKey.lastCheckedAt)}`}</p>
        </div>
        <KeyStatusBadge status={ownKey.status} />
      </div>
      {detail ? <p className="text-footnote text-text">{detail}</p> : null}
      {option ? (
        <ModelField
          option={option}
          choice={choice}
          savedModel={ownKey.model}
          selectRef={selectRef}
          error={error}
          disabled={offline}
          readOnly={saving}
          onChange={(next) => {
            setChoice(next);
            setError(undefined);
            setMessage("");
          }}
        />
      ) : null}
      {choice.selected !== ownKey.model ? (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          loading={saving}
          loadingText="Đang kiểm tra…"
          disabled={offline}
          onClick={() => void saveModel()}
        >
          Lưu mô hình
        </Button>
      ) : null}
      <p role="status" className={message && !saving ? "text-footnote break-all text-text" : "sr-only"}>
        {message}
      </p>
      <div className="flex flex-wrap gap-2">
        {offline ? (
          <Button variant="secondary" size="sm" disabled>
            Đổi khoá
          </Button>
        ) : (
          <Link href={keyHref} className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}>
            Đổi khoá
          </Link>
        )}
        <Button variant="danger" size="sm" disabled={offline || saving} onClick={onDelete}>
          Xoá khoá
        </Button>
      </div>
    </div>
  );
}

/** Nguồn AI: khoá chung hay khoá riêng, ai trả tiền, trạng thái khoá riêng và lượt hỏi hôm nay. */
export function SourceCard({
  settings,
  dataSource,
  offline,
  onSaved,
  keyHref,
  savedMessage,
  onDismissSaved,
}: SourceCardProps) {
  const checkSession = useCheckSession();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [result, setResult] = useState<"deleted" | "failed" | "replaced" | null>(null);
  const { ownKey, keySource, defaultAvailable, chatQuota } = settings;

  // Hộp xác nhận trả tiêu điểm về nút vừa bấm khi đóng; nút đó đã biến mất cùng khoá nên đưa về tiêu đề thẻ.
  useEffect(() => {
    if (result === "deleted") headingRef.current?.focus();
  }, [result]);

  const reread = async () => {
    setResult("replaced");
    // Đọc lại không được thì giữ cài đặt đang hiện; câu báo vẫn nhắc người dùng xem lại.
    await dataSource.getAiSettings().then(onSaved, checkSession);
  };
  const ask = () => {
    setResult(null);
    setConfirming(true);
  };
  const remove = async () => {
    setDeleting(true);
    try {
      const saved = await dataSource.deleteAiKey();
      clearInsightMarks();
      onDismissSaved();
      onSaved(saved);
      setResult("deleted");
    } catch (error) {
      checkSession(error);
      setResult("failed");
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  };

  const inUse = (
    <Badge tone="neutral" size="sm" icon={<CircleCheck />}>
      Đang dùng
    </Badge>
  );
  const sharedRow = {
    title: "Khoá của Kinetiq",
    description: defaultAvailable ? "Kinetiq trả tiền. Có giới hạn lượt mỗi ngày." : "Máy chủ này chưa có khoá chung.",
    trailing: keySource === "default" ? inUse : undefined,
    className: rowBleed,
  };
  const ownRow = {
    title: "Khoá của tôi",
    description: "Bạn trả tiền trực tiếp cho hãng AI theo lượng dùng.",
    trailing: keySource === "own" ? inUse : undefined,
    className: rowBleed,
  };

  return (
    <SettingsCard
      id="nguon-ai"
      title="Nguồn AI"
      headingRef={headingRef}
      description={
        defaultAvailable
          ? "Khoá riêng là tuỳ chọn. Bạn dùng được trợ lý mà không cần khoá."
          : "Máy chủ chưa có khoá chung, nên cần khoá của bạn để dùng AI."
      }
    >
      {savedMessage ? <JournalSavedNotice message={savedMessage} onDismiss={onDismissSaved} /> : null}
      <ul aria-label="Nguồn AI" className="flex min-w-0 flex-col divide-y divide-border border-y border-border">
        <li>
          {defaultAvailable && ownKey && !offline ? (
            <ListRow {...sharedRow} className="-mx-4 w-[calc(100%+2rem)]" onClick={ask} />
          ) : (
            <ListRow {...sharedRow} />
          )}
        </li>
        <li>{ownKey || offline ? <ListRow {...ownRow} /> : <ListRow {...ownRow} href={keyHref} />}</li>
      </ul>
      {ownKey ? (
        <OwnKeyDetail
          key={`${ownKey.provider}-${ownKey.last4}`}
          settings={settings}
          ownKey={ownKey}
          dataSource={dataSource}
          offline={offline}
          onSaved={onSaved}
          keyHref={keyHref}
          onDelete={ask}
          onReplaced={() => void reread()}
        />
      ) : null}
      {result === "failed" ? <InlineError alert>Chưa xoá được khoá. Hãy thử lại.</InlineError> : null}
      {result === "replaced" ? (
        <InlineError alert>Khoá vừa được đổi hoặc xoá ở nơi khác. Hãy xem lại rồi chọn mô hình.</InlineError>
      ) : null}
      <p role="status" className={result === "deleted" ? "text-footnote text-text" : "sr-only"}>
        {result === "deleted" ? "Đã xoá khoá." : ""}
      </p>
      {keySource === "none" ? null : (
        <div className="flex flex-col gap-0.5">
          <p className="text-footnote text-text">
            Hôm nay đã dùng{" "}
            <span className="tabular-nums">{`${formatNumber(chatQuota.used)}/${formatNumber(chatQuota.limit)}`}</span> câu hỏi
          </p>
          <p className="text-footnote text-text-muted">Có lượt mới lúc 00:00.</p>
        </div>
      )}
      {confirming && ownKey ? (
        <ConfirmSheet
          title={`Xoá khoá ${PROVIDER_NAMES[ownKey.provider]}?`}
          description={deleteKeyDescription(ownKey, defaultAvailable)}
          confirmLabel="Xoá khoá"
          confirmVariant="danger"
          cancelLabel="Giữ khoá"
          busy={deleting}
          onConfirm={() => void remove()}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
    </SettingsCard>
  );
}
