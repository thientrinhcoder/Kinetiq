"use client";

import type { JournalItem, JournalUnit } from "@kinetiq/contracts";
import { useState, type FormEvent } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { JournalDoseFields } from "./journal-dose-fields";
import { amountToInput, formatAmount, fullDate, parseAmount } from "./journal-logic";

export interface JournalDoseSheetProps {
  item: JournalItem;
  date: string;
  amount: number | null;
  unit: JournalUnit | null;
  onConfirm: (amount: number, unit: JournalUnit) => void;
  onClose: () => void;
}

/**
 * Tấm sửa liều của một ngày, chồng lên form. Chỉ đổi giá trị chip (và tự tích mục); không gọi API, không đổi liều
 * mặc định của danh mục.
 */
export function JournalDoseSheet({ item, date, amount, unit, onConfirm, onClose }: JournalDoseSheetProps) {
  const [amountText, setAmountText] = useState(amount !== null ? amountToInput(amount) : "");
  const [currentUnit, setCurrentUnit] = useState<JournalUnit>(unit ?? item.unit ?? "mg");
  const [error, setError] = useState<string | undefined>();

  const defaultLabel =
    item.defaultAmount !== null
      ? `Liều mặc định vẫn là ${formatAmount(item.defaultAmount, item.unit)}.`
      : "Liều mặc định không đổi.";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // Tấm nằm trong cây React của form ngày (qua portal): không để `submit` nổi lên form đó.
    event.stopPropagation();
    const parsed = parseAmount(amountText, "dose");
    if ("error" in parsed) {
      setError(parsed.error);
      return;
    }
    if (parsed.value === null) {
      setError("Liều phải lớn hơn 0 và không quá 100.000.");
      return;
    }
    onConfirm(parsed.value, currentUnit);
  };

  return (
    <BottomSheet
      title={`Liều ${item.name}`}
      description={`Chỉ áp dụng cho nhật ký ngày ${fullDate(date)}. ${defaultLabel}`}
      closeLabel="Đóng, giữ liều cũ"
      onClose={onClose}
    >
      <form noValidate onSubmit={submit} className="mt-5 flex flex-col gap-4">
        <JournalDoseFields
          amountLabel="Liều"
          amountText={amountText}
          onAmountChange={(text) => {
            setAmountText(text);
            setError(undefined);
          }}
          unit={currentUnit}
          onUnitChange={setCurrentUnit}
          amountError={error}
        />
        <div className="flex flex-col gap-2">
          <Button type="submit" className="w-full">
            Dùng liều này
          </Button>
          <Button variant="ghost" className="w-full" onClick={onClose}>
            Huỷ
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}
