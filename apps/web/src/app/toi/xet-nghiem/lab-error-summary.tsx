"use client";

import { CircleAlert } from "lucide-react";
import type { MouseEvent, RefObject } from "react";
import type { ErrorSummaryEntry } from "./lab-results-form-state";

/** Đưa focus vào ô nhập của một lỗi: chính phần tử nếu là ô nhập, nếu không thì ô nhập đầu tiên bên trong. */
export function focusField(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  const control = target.matches("input, select, textarea")
    ? target
    : (target.querySelector<HTMLElement>("input, select") ?? target);
  control.scrollIntoView({ block: "center" });
  control.focus();
}

interface LabErrorSummaryProps {
  entries: readonly ErrorSummaryEntry[];
  /** Lỗi của API không gắn được vào ô nào. */
  unmapped: readonly string[];
  /** "Kinetiq chưa lưu kết quả nào." hoặc "Kết quả của bạn chưa thay đổi." */
  outcome: string;
  summaryRef: RefObject<HTMLDivElement | null>;
}

/** Khối tóm tắt lỗi `role="alert"` nhận focus, kèm liên kết nhảy tới từng ô lỗi. */
export function LabErrorSummary({ entries, unmapped, outcome, summaryRef }: LabErrorSummaryProps) {
  const count = entries.length + unmapped.length;
  return (
    <div
      ref={summaryRef}
      role="alert"
      tabIndex={-1}
      className="flex flex-col gap-2 rounded-md border border-danger bg-recovery-low-soft p-3 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <p className="flex items-start gap-2 text-footnote font-semibold text-text">
        <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0 text-danger" />
        Có {count} ô cần sửa. {outcome}
      </p>
      <ul className="flex flex-col text-footnote text-text">
        {entries.map((entry) => (
          <li key={entry.id}>
            <a
              href={`#${entry.id}`}
              onClick={(event: MouseEvent) => {
                event.preventDefault();
                focusField(entry.id);
              }}
              className="inline-flex min-h-touch items-center underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {entry.label}
            </a>
          </li>
        ))}
        {unmapped.map((message) => (
          <li key={message} className="py-1">
            {message}
          </li>
        ))}
      </ul>
    </div>
  );
}
