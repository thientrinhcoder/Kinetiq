"use client";

import { AI_LIMITS, type AiProviderOption } from "@kinetiq/contracts";
import type { Ref } from "react";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { CUSTOM_MODEL, customModelHint, type ModelChoice } from "./ai-settings-logic";

export interface ModelFieldProps {
  option: AiProviderOption;
  choice: ModelChoice;
  onChange: (choice: ModelChoice) => void;
  error?: string;
  /** Mã đang lưu không nằm trong danh sách gợi ý vẫn là một dòng chọn được. */
  savedModel?: string;
  disabled?: boolean;
  /** Đang kiểm tra: giữ nguyên lựa chọn nhưng không làm xám. */
  readOnly?: boolean;
  selectRef?: Ref<HTMLSelectElement>;
  customRef?: Ref<HTMLInputElement>;
}

/** Ô chọn mô hình, dòng cuối `Mã khác…` mở ô nhập mã ngay dưới. */
export function ModelField({
  option,
  choice,
  onChange,
  error,
  savedModel,
  disabled,
  readOnly = false,
  selectRef,
  customRef,
}: ModelFieldProps) {
  const custom = choice.selected === CUSTOM_MODEL;
  const listed = option.models.some((model) => model.id === savedModel);
  return (
    <>
      <SelectField
        ref={selectRef}
        label="Mô hình"
        value={choice.selected}
        disabled={disabled}
        aria-readonly={readOnly || undefined}
        error={custom ? undefined : error}
        onChange={(event) => {
          if (!readOnly) onChange({ ...choice, selected: event.target.value });
        }}
      >
        {savedModel && !listed ? <option value={savedModel}>{savedModel}</option> : null}
        {option.models.map((model) => (
          <option key={model.id} value={model.id}>
            {model.label}
          </option>
        ))}
        <option value={CUSTOM_MODEL}>Mã khác…</option>
      </SelectField>
      {custom ? (
        <TextField
          ref={customRef}
          // Vừa chọn "Mã khác…" thì việc kế tiếp luôn là gõ mã.
          autoFocus
          label="Mã mô hình"
          name="ai-model"
          value={choice.custom}
          maxLength={AI_LIMITS.modelMax}
          disabled={disabled}
          readOnly={readOnly}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          error={error}
          hint={customModelHint(option)}
          onChange={(event) => onChange({ ...choice, custom: event.target.value })}
        />
      ) : null}
    </>
  );
}
