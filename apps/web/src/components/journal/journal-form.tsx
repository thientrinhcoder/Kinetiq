"use client";

import type { JournalDay, JournalEntry, JournalItem, JournalUnit } from "@kinetiq/contracts";
import { CircleAlert, ListPlus } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { EmptyState, OfflineState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { isApiClientError } from "@/lib/api";
import type { DataSource } from "@/lib/data-source";
import { cn } from "@/lib/utils";
import { JournalAmountInput } from "./journal-amount-input";
import { JournalCheckRow } from "./journal-check-row";
import { JournalDoseSheet } from "./journal-dose-sheet";
import {
  buildFormValues,
  buildPutRequest,
  describeJournalFailure,
  formatAmount,
  groupJournalItems,
  isDefaultPresetSelection,
  mapEntryApiErrors,
  setDose,
  shortDate,
  visibleFormItems,
  type JournalFieldValue,
  type JournalFormErrors,
  type JournalFormValues,
} from "./journal-logic";
import { JournalNoteInput } from "./journal-note-input";
import { JournalScaleInput } from "./journal-scale-input";
import { useOnline } from "./use-online";

/** Ngày dùng lại ("Dùng lại như ngày 12/12"): entry chép vào form, chưa lưu. */
export interface JournalPrefill {
  fromDate: string;
  entries: JournalEntry[];
}

export interface JournalFormProps {
  variant: "sheet" | "page";
  date: string;
  /** Cả danh mục chưa lưu trữ; form tự lọc mục đang bật (và mục đã tắt nhưng ngày đó có ghi). */
  items: readonly JournalItem[];
  day: JournalDay;
  prefill?: JournalPrefill | null;
  dataSource: DataSource;
  onSaved: (day: JournalDay) => void;
  onSkipped: () => void;
  /**
   * Đang lưu, đang bỏ qua hoặc đang mở tấm sửa liều chồng lên: tấm ngoài chặn ×, nền mờ, `Esc`, vuốt (hai tấm cùng
   * nghe `Esc`, khoá để `Esc` chỉ đóng tấm trên cùng).
   */
  onLockedChange?: (locked: boolean) => void;
  /** Trong tấm: đi theo liên kết sang danh mục coi như đóng tấm. */
  onLeave?: () => void;
  /** Lỗi 401: làm mới phiên. */
  onUnauthorized?: () => void;
}

/** Thân form nhật ký một ngày, dùng chung cho tấm (tự hiện, điền bù) và trang `/nhat-ky`. */
export function JournalForm({
  variant,
  date,
  items,
  day,
  prefill,
  dataSource,
  onSaved,
  onSkipped,
  onLockedChange,
  onLeave,
  onUnauthorized,
}: JournalFormProps) {
  const sourceEntries = prefill?.entries ?? day.entries;
  const visible = useMemo(
    () => visibleFormItems(items, [...day.entries, ...(prefill?.entries ?? [])]),
    [items, day.entries, prefill],
  );
  const [values, setValues] = useState<JournalFormValues>(() => buildFormValues(visible, sourceEntries));
  const [errors, setErrors] = useState<JournalFormErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "skip" | null>(null);
  const [doseItem, setDoseItem] = useState<JournalItem | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [focusErrorTick, setFocusErrorTick] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const online = useOnline();

  useEffect(() => {
    onLockedChange?.(busy !== null || doseItem !== null);
  }, [busy, doseItem, onLockedChange]);

  // Sau khi gắn lỗi theo mục: focus về ô lỗi đầu tiên.
  useEffect(() => {
    if (focusErrorTick === 0) return;
    formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [focusErrorTick]);

  const groups = groupJournalItems(visible, { skipEmpty: true });
  const readOnly = busy !== null;
  const filled = day.status === "filled";

  const update = (itemId: string, patch: Partial<JournalFieldValue>) => {
    setValues((current) => {
      const field = current[itemId];
      return field ? { ...current, [itemId]: { ...field, ...patch } } : current;
    });
    setErrors((current) => {
      if (!current[itemId]) return current;
      const next = { ...current };
      delete next[itemId];
      return next;
    });
  };

  const handleFailure = (error: unknown) => {
    if (isApiClientError(error) && error.kind === "unauthorized") onUnauthorized?.();
    setProblem(describeJournalFailure(error));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !online) return;
    const built = buildPutRequest(visible, values);
    if (!built.ok) {
      setErrors(built.errors);
      setProblem(null);
      setFocusErrorTick((tick) => tick + 1);
      return;
    }
    setBusy("save");
    setProblem(null);
    try {
      const saved = await dataSource.saveJournalDay(date, built.request);
      onSaved(saved);
    } catch (error) {
      if (isApiClientError(error) && error.status === 400 && error.details.length > 0) {
        const mapped = mapEntryApiErrors(error.details, built.request);
        setErrors(mapped.fields);
        setProblem(mapped.unmapped.join(" ") || null);
        setFocusErrorTick((tick) => tick + 1);
      } else {
        handleFailure(error);
      }
    } finally {
      setBusy(null);
    }
  };

  const skip = async () => {
    if (busy || !online) return;
    setBusy("skip");
    setProblem(null);
    try {
      await dataSource.skipJournalDay(date);
      onSkipped();
    } catch (error) {
      handleFailure(error);
    } finally {
      setBusy(null);
    }
  };

  const confirmDose = (item: JournalItem, amount: number, unit: JournalUnit) => {
    setValues((current) => setDose(current, item.id, amount, unit));
    setAnnouncement(`Đã chọn ${item.name}, liều ${formatAmount(amount, unit)}.`);
    setDoseItem(null);
  };

  if (visible.length === 0) {
    return (
      <EmptyState
        layout="section"
        icon={<ListPlus strokeWidth={1.75} />}
        title="Chưa có mục nào đang bật"
        description="Bật ít nhất một mục trong Danh mục nhật ký để ghi."
        action={
          <Link href="/toi/nhat-ky" onClick={onLeave} className={buttonVariants({ variant: "secondary", size: "sm" })}>
            Mở danh mục
          </Link>
        }
        className={variant === "sheet" ? "mt-4" : undefined}
      />
    );
  }

  const groupBg = variant === "sheet" ? "bg-surface-raised" : "bg-surface";
  const saveLabel = filled ? "Lưu thay đổi" : "Lưu nhật ký";
  const disabled = !online;

  return (
    <>
      <form
        ref={formRef}
        noValidate
        onSubmit={submit}
        aria-busy={busy !== null || undefined}
        className={cn("flex min-w-0 flex-col gap-3", variant === "sheet" && "mt-3")}
      >
        {!online ? (
          <OfflineState
            layout="banner"
            title="Bạn đang ngoại tuyến"
            description="Nhật ký chưa lưu được khi không có mạng. Lựa chọn của bạn vẫn còn trên form; có mạng lại thì bấm Lưu nhật ký."
          />
        ) : null}
        {prefill ? (
          <div role="status" className="rounded-md bg-surface-raised p-3 text-footnote text-text">
            {`Đã điền sẵn từ ngày ${shortDate(prefill.fromDate)}. Sửa nếu cần rồi bấm Lưu nhật ký.`}
          </div>
        ) : null}

        {groups.map((group) => (
          <fieldset key={group.category} className="min-w-0">
            <legend className="mb-1.5 p-0 text-footnote font-semibold text-text-muted">{group.label}</legend>
            <ul className={cn("flex min-w-0 flex-col divide-y divide-border overflow-hidden rounded-lg", groupBg)}>
              {group.items.map((item) => {
                const field = values[item.id];
                if (!field) return null;
                const error = errors[item.id];
                switch (item.kind) {
                  case "check":
                  case "dose":
                    return (
                      <JournalCheckRow
                        key={item.id}
                        item={item}
                        field={field}
                        variant={variant}
                        readOnly={readOnly}
                        error={error}
                        onToggle={(checked) => update(item.id, { checked })}
                        onEditDose={item.kind === "dose" ? () => setDoseItem(item) : undefined}
                      />
                    );
                  case "quantity":
                    return (
                      <JournalAmountInput
                        key={item.id}
                        item={item}
                        unit={field.unit}
                        text={field.amountText}
                        readOnly={readOnly}
                        error={error}
                        onChange={(amountText) => update(item.id, { amountText })}
                      />
                    );
                  case "scale":
                    return (
                      <JournalScaleInput
                        key={item.id}
                        item={item}
                        value={field.value}
                        readOnly={readOnly}
                        error={error}
                        onChange={(value) => update(item.id, { value })}
                      />
                    );
                  case "note":
                    return (
                      <JournalNoteInput
                        key={item.id}
                        item={item}
                        text={field.text}
                        readOnly={readOnly}
                        error={error}
                        onChange={(text) => update(item.id, { text })}
                      />
                    );
                }
              })}
            </ul>
          </fieldset>
        ))}

        {isDefaultPresetSelection(items) ? (
          <div onClickCapture={onLeave}>
            <ListGroup className={groupBg}>
              <li>
                <ListRow
                  icon={<ListPlus />}
                  title="Chọn thêm mục cần theo dõi"
                  description="Kẽm, Magie, Thiền, Nước… đang tắt."
                  href="/toi/nhat-ky"
                />
              </li>
            </ListGroup>
          </div>
        ) : null}

        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>

        {variant === "sheet" ? (
          // Khung cuộn của BottomSheet có đệm đáy `safe-bottom + 16px`, mà mốc dính tính trừ phần đệm đó: đặt `bottom`
          // âm đúng bằng đệm để thanh sát mép tấm cả khi đang cuộn; `-mb` lo phần cuối nội dung.
          <div className="sticky bottom-[calc(-1*(var(--safe-bottom)+16px))] -mx-gutter -mb-[calc(var(--safe-bottom)+16px)] mt-1 flex flex-col gap-2 border-t border-border bg-surface px-gutter pt-3 pb-[calc(var(--safe-bottom)+12px)]">
            <SaveProblem problem={problem} />
            <div className="flex gap-2">
              <Button
                variant="ghost"
                className="px-4"
                disabled={disabled || busy === "save"}
                loading={busy === "skip"}
                onClick={skip}
              >
                Bỏ qua
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={disabled}
                loading={busy === "save"}
                loadingText="Đang lưu…"
              >
                {saveLabel}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="sticky bottom-(--tabbar-total) z-10 -mx-gutter flex flex-col gap-2 bg-bg px-gutter py-3">
              <SaveProblem problem={problem} />
              <Button
                type="submit"
                className="w-full"
                disabled={disabled}
                loading={busy === "save"}
                loadingText="Đang lưu…"
              >
                {saveLabel}
              </Button>
            </div>
            {day.status === "empty" ? (
              <Button
                variant="ghost"
                className="-mt-2 w-full"
                disabled={disabled || busy === "save"}
                loading={busy === "skip"}
                onClick={skip}
              >
                Bỏ qua ngày này
              </Button>
            ) : null}
          </>
        )}
      </form>
      {doseItem ? (
        <JournalDoseSheet
          item={doseItem}
          date={date}
          amount={values[doseItem.id]?.amount ?? doseItem.defaultAmount}
          unit={values[doseItem.id]?.unit ?? doseItem.unit}
          onConfirm={(amount, unit) => confirmDose(doseItem, amount, unit)}
          onClose={() => setDoseItem(null)}
        />
      ) : null}
    </>
  );
}

function SaveProblem({ problem }: { problem: string | null }) {
  if (!problem) return null;
  return (
    <p role="alert" className="flex items-start gap-2 text-footnote text-danger">
      <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
      {problem}
    </p>
  );
}
