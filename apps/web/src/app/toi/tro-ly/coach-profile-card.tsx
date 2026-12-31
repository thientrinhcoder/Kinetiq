"use client";

import { AI_ADDRESS_FORMS, AI_LIMITS, type AiAddressForm, type AiCoachProfile } from "@kinetiq/contracts";
import { useEffect, useId, useRef, useState, type FormEvent, type RefObject } from "react";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { Skeleton } from "@/components/ui/skeleton";
import type { DataSource } from "@/lib/data-source";
import { ADDRESS_FORM_LABELS } from "./ai-settings-logic";
import { InlineError, SettingsCard } from "./settings-parts";
import { useCheckSession, type Loaded } from "./use-loaded";

/** Bộ đếm chỉ đọc to khi gần chạm giới hạn. */
const COUNTER_LIVE_FROM = AI_LIMITS.goalMax - 20;

function CoachProfileForm({
  profile,
  dataSource,
  offline,
  onSaved,
  headingRef,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  profile: AiCoachProfile;
  dataSource: DataSource;
  offline: boolean;
  onSaved: (profile: AiCoachProfile) => void;
}) {
  const id = useId();
  const checkSession = useCheckSession();
  const [addressForm, setAddressForm] = useState<AiAddressForm>(profile.addressForm);
  const [goal, setGoal] = useState(profile.goal ?? "");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<"saved" | "failed" | null>(null);
  const next: AiCoachProfile = { goal: goal.trim() || null, addressForm };
  const unchanged = next.goal === profile.goal && next.addressForm === profile.addressForm;

  // Lưu xong thì nút "Lưu" bị khoá và mất tiêu điểm: đưa về tiêu đề thẻ thay vì để rơi về đầu trang.
  useEffect(() => {
    if (result === "saved") headingRef.current?.focus();
  }, [result, headingRef]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || unchanged || offline) return;
    setSaving(true);
    setResult(null);
    try {
      onSaved(await dataSource.saveAiCoachProfile(next));
      setResult("saved");
    } catch (error) {
      checkSession(error);
      setResult("failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form noValidate onSubmit={submit} className="flex min-w-0 flex-col gap-4">
      <SelectField
        label="Trợ lý gọi bạn là"
        value={addressForm}
        disabled={offline}
        aria-readonly={saving || undefined}
        onChange={(event) => {
          if (saving) return;
          setAddressForm(event.target.value as AiAddressForm);
          setResult(null);
        }}
      >
        {AI_ADDRESS_FORMS.map((form) => (
          <option key={form} value={form}>
            {ADDRESS_FORM_LABELS[form]}
          </option>
        ))}
      </SelectField>
      <div className="flex min-w-0 flex-col gap-1.5">
        <label htmlFor={`${id}-muc-tieu`} className="text-footnote font-semibold text-text">
          Mục tiêu của bạn
        </label>
        <textarea
          id={`${id}-muc-tieu`}
          rows={2}
          maxLength={AI_LIMITS.goalMax}
          value={goal}
          readOnly={saving}
          disabled={offline}
          placeholder="Ví dụ: chạy 10 km vào tháng 3"
          aria-describedby={`${id}-goi-y ${id}-dem`}
          onChange={(event) => {
            setGoal(event.target.value);
            setResult(null);
          }}
          className="field-sizing-content max-h-[calc(5lh+1rem)] min-h-18 w-full min-w-0 resize-none rounded-sm border border-border-strong bg-surface px-3 py-2 text-body text-text outline-none placeholder:text-text-subtle focus-visible:border-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus disabled:cursor-not-allowed disabled:border-border disabled:bg-bg disabled:text-text-subtle"
        />
        <div className="flex items-start justify-between gap-3 text-text-subtle">
          <p id={`${id}-goi-y`} className="min-w-0 text-footnote">
            Không bắt buộc. Mức Duy trì, Tăng cường, Biohacking đặt ở Hồ sơ sức khoẻ.
          </p>
          <span
            id={`${id}-dem`}
            aria-live={goal.length >= COUNTER_LIVE_FROM ? "polite" : undefined}
            className="shrink-0 font-numeric text-caption leading-[18px] tabular-nums"
          >
            {`${goal.length}/${AI_LIMITS.goalMax}`}
          </span>
        </div>
      </div>
      {result === "failed" ? <InlineError alert>Chưa lưu được. Nội dung bạn nhập vẫn còn ở đây.</InlineError> : null}
      <Button
        type="submit"
        variant="secondary"
        className="self-start"
        disabled={(unchanged && !saving) || offline}
        loading={saving}
        loadingText="Đang lưu…"
      >
        Lưu
      </Button>
      <p role="status" className={result === "saved" ? "text-footnote text-text" : "sr-only"}>
        {result === "saved" ? "Đã lưu. Trợ lý dùng từ câu hỏi sau." : ""}
      </p>
    </form>
  );
}

/** Cách xưng hô và mục tiêu; dùng được cả khi AI đang tắt. */
export function CoachProfileCard({
  state,
  dataSource,
  offline,
  onSaved,
  onRetry,
}: {
  state: Loaded<AiCoachProfile>;
  dataSource: DataSource;
  offline: boolean;
  onSaved: (profile: AiCoachProfile) => void;
  onRetry: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  return (
    <SettingsCard id="xung-ho" title="Trợ lý nói chuyện với bạn" headingRef={headingRef}>
      {state.status === "loading" ? (
        <LoadingState title="Đang tải cách xưng hô và mục tiêu…">
          <Skeleton shape="block" className="h-40" />
        </LoadingState>
      ) : null}
      {state.status === "error" ? (
        <ErrorState headingLevel={3} title="Không tải được cách xưng hô và mục tiêu" onRetry={onRetry} />
      ) : null}
      {state.status === "ready" ? (
        <CoachProfileForm
          headingRef={headingRef}
          profile={state.value}
          dataSource={dataSource}
          offline={offline}
          onSaved={onSaved}
        />
      ) : null}
    </SettingsCard>
  );
}
