"use client";

import {
  HEALTH_CONDITIONS,
  HR_MEDICATIONS,
  INJURY_AREAS,
  type AgentProfile,
  type InjuryArea,
  type Sex,
} from "@kinetiq/contracts";
import { Check, CircleAlert, CircleCheck, Pencil, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { JournalSwitch } from "@/components/journal/journal-switch";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { IconButton } from "@/components/ui/icon-button";
import { SelectField } from "@/components/ui/select-field";
import { Skeleton } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { cn } from "@/lib/utils";
import {
  buildSafetyRows,
  CONDITION_LABELS,
  conditionHints,
  draftFromProfile,
  fetchAgentProfile,
  hasErrors,
  HR_MEDICATION_FORM_LABELS,
  HR_MEDICATION_HINT,
  INJURIES_MAX,
  INJURY_AREA_LABELS,
  INJURY_HINT,
  isUnchanged,
  newInjuryKey,
  NOTE_AT_LIMIT_MESSAGE,
  noteCounter,
  PREGNANCY_HINT,
  requestFromDraft,
  SAFETY_FORM_NOTICE,
  SAFETY_NOTICE,
  SAFETY_SAVED_MESSAGE,
  saveAgentProfile,
  saveErrorMessage,
  showsPregnancy,
  toggleCondition,
  validateDraft,
  type SafetyDraft,
  type SafetyErrors,
} from "./safety-profile-form";

/*
 * Mục "Giới hạn khi tập" trong thẻ Hồ sơ sức khoẻ (docs/design/safety-profile.md): xem bốn dòng, bấm **Sửa** để
 * mở biểu mẫu ngay trong mục. Lưu bằng `PUT /api/me/agent-profile` (thay cả hồ sơ); API xoá bản sáng đã lưu của hôm
 * nay nên màn Hôm nay dựng lại lời khuyên theo hồ sơ mới. `id="gioi-han"` để dải an toàn trên Hôm nay trỏ tới.
 */

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; profile: AgentProfile };

const NO_ERRORS: SafetyErrors = { injuries: {}, form: null };

function SafetySkeleton() {
  return (
    <LoadingState title="Đang tải giới hạn khi tập…">
      <div className="divide-y divide-border border-t border-border">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex items-center justify-between gap-3 px-4 py-3">
            <Skeleton shape="text" className="w-2/5" />
            <Skeleton shape="text" className="w-1/4" />
          </div>
        ))}
      </div>
    </LoadingState>
  );
}

interface SafetyFormProps {
  profile: AgentProfile;
  sex: Sex | null;
  onSaved: (profile: AgentProfile) => void;
  onCancel: () => void;
}

function SafetyForm({ profile, sex, onSaved, onCancel }: SafetyFormProps) {
  const formId = useId();
  const [draft, setDraft] = useState<SafetyDraft>(() => draftFromProfile(profile));
  const [errors, setErrors] = useState<SafetyErrors>(NO_ERRORS);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  // Tăng mỗi lần cần đưa tiêu điểm vào khối lỗi; effect chạy sau khi khối đã có trên trang.
  const [summaryFocus, setSummaryFocus] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const focusAreaKey = useRef<string | null>(null);
  const { refresh } = useSession();
  const hints = conditionHints(draft.conditions);
  const showPregnancy = showsPregnancy(sex);
  const errorCount = Object.keys(errors.injuries).length + (errors.form ? 1 : 0);

  // Thêm chấn thương: chuyển tiêu điểm vào ô Vùng của dòng mới.
  useEffect(() => {
    const key = focusAreaKey.current;
    if (!key) return;
    focusAreaKey.current = null;
    document.getElementById(`${formId}-${key}-vung`)?.focus();
  }, [draft.injuries, formId]);

  useEffect(() => {
    if (summaryFocus > 0) summaryRef.current?.focus();
  }, [summaryFocus]);

  const update = (patch: Partial<SafetyDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setSaveError(null);
  };

  const updateInjury = (key: string, patch: { area?: InjuryArea; note?: string }) => {
    update({ injuries: draft.injuries.map((injury) => (injury.key === key ? { ...injury, ...patch } : injury)) });
    if (errors.injuries[key]) {
      const rest = { ...errors.injuries };
      delete rest[key];
      setErrors({ ...errors, injuries: rest });
    }
  };

  const addInjury = () => {
    if (draft.injuries.length >= INJURIES_MAX) return;
    const key = newInjuryKey();
    focusAreaKey.current = key;
    update({ injuries: [...draft.injuries, { key, area: "knee", note: "" }] });
    setAnnouncement(`Đã thêm chấn thương ${draft.injuries.length + 1}`);
  };

  const removeInjury = (key: string, area: InjuryArea) => {
    update({ injuries: draft.injuries.filter((injury) => injury.key !== key) });
    setAnnouncement(`Đã bỏ chấn thương ${INJURY_AREA_LABELS[area].toLocaleLowerCase("vi")}`);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const found = validateDraft(draft, sex);
    setErrors(found);
    if (hasErrors(found)) {
      setSummaryFocus((value) => value + 1);
      return;
    }
    const request = requestFromDraft(draft, sex);
    if (isUnchanged(profile, request)) {
      onCancel();
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      onSaved(await saveAgentProfile(request));
    } catch (error) {
      if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
      setSaveError(saveErrorMessage(error));
      setSummaryFocus((value) => value + 1);
    } finally {
      setSaving(false);
    }
  };

  const summaryMessage = saveError ?? (errorCount > 0 ? `Có ${errorCount} ô cần sửa. Hồ sơ của bạn chưa thay đổi.` : null);

  return (
    <form noValidate aria-labelledby="tieu-de-gioi-han" onSubmit={submit} className="flex flex-col gap-5 border-t border-border p-4">
      <p className="text-footnote text-text-muted">{SAFETY_FORM_NOTICE}</p>
      {summaryMessage ? (
        <div
          ref={summaryRef}
          role="alert"
          tabIndex={-1}
          className="flex items-start gap-2 rounded-md border border-danger bg-recovery-low-soft px-3.5 py-3 text-footnote text-text outline-none"
        >
          <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0 text-danger" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="font-semibold">{summaryMessage}</p>
            {errors.form ? <p>{errors.form}</p> : null}
          </div>
        </div>
      ) : null}

      <ChoiceGroup
        legend="Thuốc ảnh hưởng nhịp tim"
        name={`${formId}-thuoc`}
        value={draft.hrMedication}
        options={HR_MEDICATIONS.map((value) => ({ value, label: HR_MEDICATION_FORM_LABELS[value] }))}
        onChange={(hrMedication) => update({ hrMedication })}
        hint={HR_MEDICATION_HINT}
        readOnly={saving}
      />

      <fieldset className="flex min-w-0 flex-col gap-1.5" aria-describedby={hints.length > 0 ? `${formId}-benh-goi-y` : undefined}>
        <legend className="mb-1.5 p-0 text-footnote font-semibold text-text">Bệnh nền</legend>
        {HEALTH_CONDITIONS.map((condition) => (
          <label
            key={condition}
            className="-mx-2 flex min-h-12 cursor-pointer items-center gap-3 rounded-sm px-2 text-body text-text has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-2 has-[input:focus-visible]:outline-solid has-[input:focus-visible]:outline-focus"
          >
            <span className="relative flex size-6 shrink-0 items-center justify-center">
              <input
                type="checkbox"
                checked={draft.conditions.includes(condition)}
                disabled={saving}
                onChange={() => update({ conditions: toggleCondition(draft.conditions, condition) })}
                className="peer size-6 cursor-pointer appearance-none rounded-xs border-2 border-border-strong bg-transparent outline-none checked:border-action checked:bg-action"
              />
              <Check
                aria-hidden="true"
                strokeWidth={2.5}
                className="pointer-events-none absolute hidden size-4 text-on-action peer-checked:block"
              />
            </span>
            <span className="min-w-0">{CONDITION_LABELS[condition]}</span>
          </label>
        ))}
        {hints.length > 0 ? (
          <ul id={`${formId}-benh-goi-y`} className="flex flex-col gap-0.5 text-footnote text-text-subtle">
            {hints.map((hint) => (
              <li key={hint}>{hint}</li>
            ))}
          </ul>
        ) : null}
      </fieldset>

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-1.5 p-0 text-footnote font-semibold text-text">Chấn thương</legend>
        {draft.injuries.map((injury, index) => {
          const counter = noteCounter(injury.note);
          const error = errors.injuries[injury.key];
          return (
            <fieldset
              key={injury.key}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_44px] gap-2 rounded-md bg-surface-raised p-3"
            >
              <legend className="sr-only">{`Chấn thương ${index + 1}`}</legend>
              <SelectField
                id={`${formId}-${injury.key}-vung`}
                label="Vùng"
                value={injury.area}
                disabled={saving}
                onChange={(event) => updateInjury(injury.key, { area: event.target.value as InjuryArea })}
              >
                {INJURY_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {INJURY_AREA_LABELS[area]}
                  </option>
                ))}
              </SelectField>
              <IconButton
                label={`Bỏ chấn thương ${INJURY_AREA_LABELS[injury.area].toLocaleLowerCase("vi")}`}
                icon={<Trash2 />}
                disabled={saving}
                onClick={() => removeInjury(injury.key, injury.area)}
                className="self-end"
              />
              <TextField
                label="Ghi chú"
                className="col-span-2"
                value={injury.note}
                placeholder="Ví dụ: đầu gối phải"
                readOnly={saving}
                autoComplete="off"
                error={error}
                hint={
                  <span className="flex justify-between gap-2">
                    <span>{counter.atLimit ? NOTE_AT_LIMIT_MESSAGE : ""}</span>
                    <span className={cn("tabular-nums", counter.over && "text-danger")}>{counter.text}</span>
                  </span>
                }
                onChange={(event) => updateInjury(injury.key, { note: event.target.value })}
              />
            </fieldset>
          );
        })}
        <Button
          variant="secondary"
          size="sm"
          icon={<Plus />}
          className="self-start"
          disabled={saving || draft.injuries.length >= INJURIES_MAX}
          onClick={addInjury}
        >
          Thêm chấn thương
        </Button>
        <p className="text-footnote text-text-subtle">
          {draft.injuries.length >= INJURIES_MAX ? `Đã đủ ${INJURIES_MAX} chấn thương. ` : ""}
          {INJURY_HINT}
        </p>
      </fieldset>

      {showPregnancy ? (
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <p id={`${formId}-thai-ky`} className="text-body text-text">
              Đang mang thai
            </p>
            <p className="text-footnote text-text-subtle">{PREGNANCY_HINT}</p>
          </div>
          <JournalSwitch
            checked={draft.pregnant}
            labelledBy={`${formId}-thai-ky`}
            busy={saving}
            onCheckedChange={(pregnant) => update({ pregnant })}
          />
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <Button type="submit" loading={saving} loadingText="Đang lưu…" className="w-full">
          Lưu giới hạn
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Huỷ
        </Button>
      </div>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </form>
  );
}

export interface SafetyProfileSectionProps {
  /** Giới tính từ hồ sơ sức khoẻ; `null` khi chưa tải được (vẫn hiện ô thai kỳ, API kiểm lại). */
  sex: Sex | null;
}

export function SafetyProfileSection({ sex }: SafetyProfileSectionProps) {
  const { refresh } = useSession();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const editRef = useRef<HTMLButtonElement>(null);
  // Đóng biểu mẫu thì trả tiêu điểm về nút Sửa (sau khi nút đã hiện lại).
  const returnFocus = useRef(false);

  useEffect(() => {
    if (!returnFocus.current || editing) return;
    returnFocus.current = false;
    editRef.current?.focus();
  }, [editing]);

  useEffect(() => {
    let cancelled = false;
    fetchAgentProfile().then(
      (profile) => {
        if (!cancelled) setState({ status: "ready", profile });
      },
      (error: unknown) => {
        if (cancelled) return;
        if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
        setState({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt, refresh]);

  const closeForm = () => {
    setEditing(false);
    returnFocus.current = true;
  };

  const rows = state.status === "ready" ? buildSafetyRows(state.profile, sex) : [];

  return (
    <section
      id="gioi-han"
      aria-labelledby="tieu-de-gioi-han"
      data-part="safety-profile"
      className="scroll-mt-(--header-total) border-t border-border"
    >
      <div className="flex flex-col gap-1 px-4 pt-3.5 pb-2.5">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <h3 id="tieu-de-gioi-han" className="min-w-0 text-headline">
            Giới hạn khi tập
          </h3>
          {state.status === "ready" && !editing ? (
            <Button
              ref={editRef}
              variant="ghost"
              size="sm"
              icon={<Pencil />}
              aria-label="Sửa giới hạn khi tập"
              onClick={() => {
                setSaved(false);
                setEditing(true);
              }}
            >
              Sửa
            </Button>
          ) : null}
        </div>
        {/* Biểu mẫu có câu thông báo đầy đủ hơn; không lặp hai câu khi đang sửa. */}
        {editing ? null : (
          <p className="flex gap-1.5 text-footnote text-text-muted">
            <ShieldCheck aria-hidden="true" className="mt-px size-4 shrink-0" />
            <span>{SAFETY_NOTICE}</span>
          </p>
        )}
      </div>

      {saved ? (
        <div role="status" className="mx-4 mb-3 flex items-start gap-2 rounded-md bg-surface-raised py-1 pr-1 pl-3">
          <CircleCheck aria-hidden="true" className="my-3 size-5 shrink-0 text-success" />
          <p className="my-3 min-w-0 flex-1 text-footnote text-text">{SAFETY_SAVED_MESSAGE}</p>
          <IconButton label="Đóng thông báo" icon={<X />} onClick={() => setSaved(false)} />
        </div>
      ) : null}

      {state.status === "loading" ? <SafetySkeleton /> : null}
      {state.status === "error" ? (
        <div className="border-t border-border">
          <ErrorState
            layout="section"
            headingLevel={3}
            title="Không tải được giới hạn khi tập"
            onRetry={() => {
              setState({ status: "loading" });
              setAttempt((value) => value + 1);
            }}
            className="rounded-none"
          />
        </div>
      ) : null}
      {state.status === "ready" && editing ? (
        <SafetyForm
          profile={state.profile}
          sex={sex}
          onCancel={closeForm}
          onSaved={(profile) => {
            setState({ status: "ready", profile });
            setSaved(true);
            closeForm();
          }}
        />
      ) : null}
      {state.status === "ready" && !editing ? (
        <dl className="divide-y divide-border border-t border-border">
          {rows.map((row) => (
            <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 px-4 py-3">
              <dt className="text-body text-text-muted">{row.label}</dt>
              <dd className="max-w-48 text-right text-headline break-words text-text">{row.value}</dd>
              {row.explanation ? (
                <dd className="col-span-2 text-footnote break-words text-text-subtle">{row.explanation}</dd>
              ) : null}
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}
