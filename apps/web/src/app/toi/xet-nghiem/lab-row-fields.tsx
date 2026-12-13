"use client";

import { LAB_ANALYTES, OTHER_ANALYTE_LABEL, type CatalogAnalyte, type LabAnalyte } from "@kinetiq/contracts";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import {
  changeAnalyte,
  NAME_MAX_LENGTH,
  OTHER_UNIT_MAX_LENGTH,
  rowFieldId,
  unitsOf,
  type LabRowState,
  type RowErrors,
} from "./lab-results-form-state";

const CATALOG_ANALYTES = Object.keys(LAB_ANALYTES) as CatalogAnalyte[];

interface LabRowFieldsProps {
  row: LabRowState;
  errors: RowErrors;
  /** Đang lưu: các ô không sửa được. */
  readOnly: boolean;
  onChange: (next: LabRowState) => void;
}

/**
 * Các ô của một dòng chỉ số: chỉ số, tên (với `Chỉ số khác`), giá trị, đơn vị, khoảng tham chiếu, và hai dòng
 * chữ đối chiếu (`rawText` từ ảnh, `refText` đã lưu). Dùng chung cho biểu mẫu thêm và trang sửa.
 */
export function LabRowFields({ row, errors, readOnly, onChange }: LabRowFieldsProps) {
  const units = unitsOf(row.analyte);
  const isOther = row.analyte === "other";
  const singleUnit = units.length === 1 ? units[0] : undefined;
  const set = <K extends keyof LabRowState>(key: K, value: LabRowState[K]) => onChange({ ...row, [key]: value });
  const refSuffix = isOther ? row.unit.trim() || undefined : (singleUnit ?? (row.unit || undefined));
  const valueHint = row.needsReview && row.value.trim() === "" ? "Nhập số đúng như trên phiếu." : undefined;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {row.rawText ? (
        <p className={row.needsReview ? "text-footnote text-text" : "text-footnote text-text-muted"}>
          Trên phiếu: {row.rawText}
        </p>
      ) : null}

      <SelectField
        id={rowFieldId(row.key, "analyte")}
        label="Chỉ số"
        error={errors.analyte}
        value={row.analyte}
        disabled={readOnly}
        onChange={(event) => onChange(changeAnalyte(row, event.target.value as LabAnalyte | ""))}
      >
        <option value="">Chọn chỉ số</option>
        {CATALOG_ANALYTES.map((analyte) => (
          <option key={analyte} value={analyte}>
            {LAB_ANALYTES[analyte].name}
          </option>
        ))}
        <option value="other">{OTHER_ANALYTE_LABEL}</option>
      </SelectField>

      {isOther ? (
        <TextField
          id={rowFieldId(row.key, "name")}
          label="Tên chỉ số"
          required
          error={errors.name}
          maxLength={NAME_MAX_LENGTH}
          autoComplete="off"
          value={row.name}
          readOnly={readOnly}
          onChange={(event) => set("name", event.target.value)}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-3 min-[340px]:grid-cols-2">
        <TextField
          id={rowFieldId(row.key, "value")}
          label="Giá trị"
          required
          inputMode="decimal"
          autoComplete="off"
          error={errors.value}
          hint={valueHint}
          suffix={singleUnit}
          value={row.value}
          readOnly={readOnly}
          className={units.length <= 1 && !isOther ? "min-[340px]:col-span-2" : undefined}
          onChange={(event) => set("value", event.target.value)}
        />
        {units.length > 1 ? (
          <SelectField
            id={rowFieldId(row.key, "unit")}
            label="Đơn vị"
            required={row.needsReview && row.unit === ""}
            error={errors.unit}
            value={row.unit}
            disabled={readOnly}
            onChange={(event) => set("unit", event.target.value)}
          >
            {row.unit === "" ? <option value="">Chọn đơn vị</option> : null}
            {units.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </SelectField>
        ) : null}
        {isOther ? (
          <TextField
            id={rowFieldId(row.key, "unit")}
            label="Đơn vị"
            hint="Ví dụ: ng/mL"
            error={errors.unit}
            maxLength={OTHER_UNIT_MAX_LENGTH}
            autoComplete="off"
            value={row.unit}
            readOnly={readOnly}
            onChange={(event) => set("unit", event.target.value)}
          />
        ) : null}
      </div>

      <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-footnote font-semibold text-text">
          Khoảng tham chiếu <span className="font-normal text-text-muted">(không bắt buộc)</span>
        </legend>
        <div className="grid grid-cols-1 gap-3 min-[340px]:grid-cols-2">
          <TextField
            id={rowFieldId(row.key, "refLow")}
            label="Từ"
            inputMode="decimal"
            autoComplete="off"
            error={errors.refLow}
            suffix={refSuffix}
            value={row.refLow}
            readOnly={readOnly}
            onChange={(event) => set("refLow", event.target.value)}
          />
          <TextField
            id={rowFieldId(row.key, "refHigh")}
            label="Đến"
            inputMode="decimal"
            autoComplete="off"
            error={errors.refHigh}
            suffix={refSuffix}
            value={row.refHigh}
            readOnly={readOnly}
            onChange={(event) => set("refHigh", event.target.value)}
          />
        </div>
        {row.refText ? <p className="text-footnote text-text-muted">Trên phiếu ghi: {row.refText}</p> : null}
      </fieldset>
    </div>
  );
}
