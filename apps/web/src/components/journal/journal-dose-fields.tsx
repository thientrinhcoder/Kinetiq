"use client";

import { JOURNAL_UNIT_LABELS, JournalUnitSchema, type JournalUnit } from "@kinetiq/contracts";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";

const UNIT_OPTIONS = JournalUnitSchema.options;

/** Ô chọn đơn vị với chín `<option>`. */
export function JournalUnitSelect({
  value,
  onChange,
  disabled,
  error,
  className,
}: {
  value: JournalUnit;
  onChange: (unit: JournalUnit) => void;
  disabled?: boolean;
  error?: string;
  className?: string;
}) {
  return (
    <SelectField
      label="Đơn vị"
      value={value}
      disabled={disabled}
      error={error}
      className={className}
      onChange={(event) => {
        const parsed = JournalUnitSchema.safeParse(event.target.value);
        if (parsed.success) onChange(parsed.data);
      }}
    >
      {UNIT_OPTIONS.map((unit) => (
        <option key={unit} value={unit}>
          {JOURNAL_UNIT_LABELS[unit]}
        </option>
      ))}
    </SelectField>
  );
}

export interface JournalDoseFieldsProps {
  amountLabel: string;
  amountText: string;
  onAmountChange: (text: string) => void;
  unit: JournalUnit;
  onUnitChange: (unit: JournalUnit) => void;
  readOnly?: boolean;
  amountError?: string;
  unitError?: string;
  hint?: string;
  autoFocus?: boolean;
  amountId?: string;
}

/** Lưới Liều + Đơn vị (`minmax(0,1fr) 132px`) dùng ở tấm sửa mục, thêm mục và sửa liều của ngày. */
export function JournalDoseFields({
  amountLabel,
  amountText,
  onAmountChange,
  unit,
  onUnitChange,
  readOnly,
  amountError,
  unitError,
  hint,
  autoFocus,
  amountId,
}: JournalDoseFieldsProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="grid grid-cols-[minmax(0,1fr)_132px] items-start gap-3">
        <TextField
          id={amountId}
          label={amountLabel}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          value={amountText}
          readOnly={readOnly}
          error={amountError}
          onChange={(event) => onAmountChange(event.target.value)}
        />
        <JournalUnitSelect value={unit} onChange={onUnitChange} disabled={readOnly} error={unitError} />
      </div>
      {hint ? <p className="text-footnote text-text-subtle">{hint}</p> : null}
    </div>
  );
}
