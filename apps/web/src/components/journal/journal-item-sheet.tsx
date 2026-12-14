"use client";

import type { JournalCategory, JournalItem, JournalItemKind } from "@kinetiq/contracts";
import { Archive, CircleAlert } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { TextField } from "@/components/ui/text-field";
import { isApiClientError } from "@/lib/api";
import type { DataSource } from "@/lib/data-source";
import {
  ITEMS_FULL_MESSAGE,
  KIND_OPTION_LABELS,
  buildCreateRequest,
  buildUpdateRequest,
  defaultKindFor,
  emptyItemForm,
  itemToForm,
  mapItemApiErrors,
  validateItemForm,
  type JournalItemForm,
  type JournalItemFormErrors,
} from "./journal-catalog-logic";
import { JournalDoseFields, JournalUnitSelect } from "./journal-dose-fields";
import {
  JOURNAL_CATEGORIES,
  JOURNAL_CATEGORY_LABELS,
  JOURNAL_KIND_LABELS,
  NETWORK_MESSAGE,
  SICK_ITEM_KEY,
} from "./journal-logic";
import { JournalSwitch } from "./journal-switch";

const KIND_ORDER: readonly JournalItemKind[] = ["check", "dose", "quantity", "scale", "note"];
const DOSE_HINT = "Áp dụng cho các ngày ghi từ nay. Ngày đã ghi giữ nguyên liều cũ.";
const SAVE_FAILED = "Chưa lưu được thay đổi. Hãy thử lại.";

export interface JournalItemSheetProps {
  /** Có mục là sửa; không có là thêm mục riêng. */
  item?: JournalItem;
  dataSource: DataSource;
  onSaved: (item: JournalItem) => void;
  onClose: () => void;
  /** Chỉ mục riêng: mở hộp xác nhận lưu trữ. */
  onArchive?: () => void;
  onUnauthorized: () => void;
  /** Có hộp xác nhận chồng lên: khoá đóng để `Esc` chỉ đóng hộp trên cùng. */
  locked?: boolean;
}

function describeFailure(error: unknown): string {
  if (!isApiClientError(error)) return SAVE_FAILED;
  if (error.kind === "network") return NETWORK_MESSAGE;
  if (error.status === 409) return error.serverMessage ?? ITEMS_FULL_MESSAGE;
  if (error.status === 503 && error.serverMessage) return error.serverMessage;
  return SAVE_FAILED;
}

/** Tấm sửa mục (liều mặc định, đơn vị, riêng tư, tên mục riêng) và tấm thêm mục riêng. */
export function JournalItemSheet({
  item,
  dataSource,
  onSaved,
  onClose,
  onArchive,
  onUnauthorized,
  locked,
}: JournalItemSheetProps) {
  const id = useId();
  const privateLabelId = `${id}-rieng-tu`;
  const adding = item === undefined;
  const custom = adding || item.key === null;
  const [form, setForm] = useState<JournalItemForm>(() => (item ? itemToForm(item) : emptyItemForm()));
  const [kindTouched, setKindTouched] = useState(false);
  const [errors, setErrors] = useState<JournalItemFormErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const change = (patch: Partial<JournalItemForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors({});
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (saving) return;
    const found = validateItemForm(form, { custom });
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    setProblem(null);
    if (item) {
      const request = buildUpdateRequest(item, form);
      if (!request) {
        onClose();
        return;
      }
      setSaving(true);
      try {
        onSaved(await dataSource.updateJournalItem(item.id, request));
      } catch (error) {
        handleError(error);
      } finally {
        setSaving(false);
      }
      return;
    }
    setSaving(true);
    try {
      onSaved(await dataSource.createJournalItem(buildCreateRequest(form)));
    } catch (error) {
      handleError(error);
    } finally {
      setSaving(false);
    }
  };

  const handleError = (error: unknown) => {
    if (isApiClientError(error) && error.kind === "unauthorized") onUnauthorized();
    if (isApiClientError(error) && error.status === 400 && error.details.length > 0) {
      const mapped = mapItemApiErrors(error.details);
      setErrors(mapped.fields);
      setProblem(mapped.unmapped.join(" ") || null);
      return;
    }
    setProblem(describeFailure(error));
  };

  const close = saving || locked ? () => {} : onClose;
  const kind = form.kind;

  const doseFields = (
    <JournalDoseFields
      amountId={`${id}-lieu`}
      amountLabel="Liều mặc định"
      amountText={form.amountText}
      onAmountChange={(amountText) => change({ amountText })}
      unit={form.unit}
      onUnitChange={(unit) => change({ unit })}
      readOnly={saving}
      amountError={errors.amount}
      unitError={errors.unit}
      hint={adding ? undefined : DOSE_HINT}
    />
  );
  const unitField = (
    <JournalUnitSelect value={form.unit} onChange={(unit) => change({ unit })} disabled={saving} error={errors.unit} />
  );

  return (
    <BottomSheet
      title={item ? item.name : "Thêm mục nhật ký"}
      description={item ? `${JOURNAL_CATEGORY_LABELS[item.category]} · ${JOURNAL_KIND_LABELS[item.kind]}` : undefined}
      closeLabel={adding ? "Đóng, không thêm" : "Đóng, không lưu"}
      onClose={close}
    >
      <form noValidate onSubmit={submit} aria-busy={saving || undefined} className="mt-5 flex flex-col gap-4">
        {custom ? (
          <TextField
            label="Tên mục"
            required
            maxLength={40}
            autoComplete="off"
            hint={adding ? "Tối đa 40 ký tự. Ví dụ: Vitamin C, Đi bộ sau ăn." : undefined}
            value={form.name}
            readOnly={saving}
            error={errors.name}
            onChange={(event) => change({ name: event.target.value })}
          />
        ) : null}

        {adding ? (
          <>
            <ChoiceGroup<JournalCategory>
              legend="Nhóm"
              name={`${id}-nhom`}
              value={form.category}
              readOnly={saving}
              options={JOURNAL_CATEGORIES.map((category) => ({
                value: category,
                label: JOURNAL_CATEGORY_LABELS[category],
              }))}
              onChange={(category) => change(kindTouched ? { category } : { category, kind: defaultKindFor(category) })}
            />
            <ChoiceGroup<JournalItemKind>
              legend="Cách ghi"
              name={`${id}-cach-ghi`}
              value={form.kind}
              readOnly={saving}
              options={KIND_ORDER.map((value) => ({
                value,
                label: KIND_OPTION_LABELS[value],
                details: value === "dose" ? doseFields : value === "quantity" ? unitField : undefined,
              }))}
              onChange={(value) => {
                setKindTouched(true);
                change({ kind: value, unit: value === "quantity" && form.unit === "mg" ? "ml" : form.unit });
              }}
            />
          </>
        ) : kind === "dose" ? (
          doseFields
        ) : kind === "quantity" ? (
          unitField
        ) : null}

        <div className="flex items-center gap-3 border-t border-border pt-3">
          <div className="flex min-w-0 flex-1 flex-col">
            <span id={privateLabelId} className="text-body text-text">
              Riêng tư
            </span>
            <span className="text-footnote text-text-muted">Giữ kín khi sau này chia sẻ dữ liệu với người nhà.</span>
          </div>
          <JournalSwitch
            checked={form.isPrivate}
            onCheckedChange={(isPrivate) => change({ isPrivate })}
            labelledBy={privateLabelId}
            disabled={saving}
          />
        </div>

        {item?.key === SICK_ITEM_KEY ? (
          <p className="text-footnote text-text-subtle">
            Mục này giới hạn Hồi phục và Strain mục tiêu của ngày ốm. Nên giữ bật.
          </p>
        ) : null}

        {problem ? (
          <p role="alert" className="flex items-start gap-2 text-footnote text-danger">
            <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
            {problem}
          </p>
        ) : null}

        <div className="flex flex-col gap-2">
          <Button type="submit" className="w-full" loading={saving} loadingText="Đang lưu…">
            {adding ? "Thêm mục" : "Lưu thay đổi"}
          </Button>
          <Button variant="ghost" className="w-full" disabled={saving} onClick={onClose}>
            Huỷ
          </Button>
          {item && item.key === null && onArchive ? (
            <Button variant="ghost" className="w-full" icon={<Archive />} disabled={saving} onClick={onArchive}>
              Lưu trữ mục
            </Button>
          ) : null}
        </div>
      </form>
    </BottomSheet>
  );
}
