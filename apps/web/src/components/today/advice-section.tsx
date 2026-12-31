"use client";

import type { AdviceFigure, AdviceSection as Section, AdviceSectionKind } from "@kinetiq/contracts";
import {
  BatteryCharging,
  BedDouble,
  ChevronDown,
  ChevronRight,
  Dumbbell,
  ListChecks,
  Utensils,
  Wind,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { useAiWorkout } from "./advice-insight";
import { spokenFigure } from "./advice-logic";

/*
 * Một phần của lời khuyên (docs/design/advice-card.md mục 4–5): ô biểu tượng, tiêu đề `h3`, dòng việc, và nút
 * "Vì sao" mở lý do kèm chip số. Nút là `button` thật nên Enter và Space mở, đóng; Esc khi tiêu điểm ở trong phần
 * đóng lý do và trả tiêu điểm về nút.
 */

const SECTION_ICONS: Record<AdviceSectionKind, LucideIcon> = {
  training: Dumbbell,
  nutrition: Utensils,
  sleep: BedDouble,
  recovery: BatteryCharging,
  stress: Wind,
  habits: ListChecks,
};

/** Chip số, không bấm được; phần nhìn thấy ẩn với trình đọc, câu đọc nằm trong `sr-only`. */
export function FigureChips({ figures }: { figures: readonly AdviceFigure[] }) {
  return (
    <>
      <ul aria-hidden="true" className="flex min-w-0 flex-wrap gap-1.5">
        {figures.map((figure, index) => (
          <li
            key={`${figure.label}-${index}`}
            className="inline-flex h-6 max-w-full min-w-0 items-baseline gap-1 rounded-xs bg-surface-raised px-2 text-caption leading-6"
          >
            <span className="truncate text-text-muted">{figure.label}</span>
            <span className="shrink-0 font-numeric font-semibold text-text tabular-nums">{figure.display}</span>
          </li>
        ))}
      </ul>
      <p className="sr-only">{figures.map(spokenFigure).join(" ")}</p>
    </>
  );
}

export interface AdviceSectionProps {
  section: Section;
  /** Dòng việc đã lọc (phần Hoạt động bỏ câu kê bài trùng khối kê bài). */
  lines: readonly string[];
  /** Khối chen trước dòng việc, ví dụ khối kê bài của phần Hoạt động. */
  lead?: ReactNode;
  /** Dòng còn lại khi phần Hoạt động đang hiện buổi tập AI soạn. */
  linesWithAi?: readonly string[];
  first?: boolean;
}

export function AdviceSection({ section, lines: ruleLines, linesWithAi = [], lead, first = false }: AdviceSectionProps) {
  const id = useId();
  const titleId = `${id}-tieu-de`;
  const reasonId = `${id}-ly-do`;
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  // Hai lời dặn tập khác nhau thì không biết theo lời nào: có buổi AI soạn thì ẩn dòng của luật.
  const hasAiWorkout = useAiWorkout() !== null && section.kind === "training";
  const lines = hasAiWorkout ? linesWithAi : ruleLines;
  const Icon = SECTION_ICONS[section.kind];

  const closeOnEscape = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || !open) return;
    event.stopPropagation();
    setOpen(false);
    toggleRef.current?.focus();
  };

  return (
    <section
      aria-labelledby={titleId}
      data-part="section"
      data-kind={section.kind}
      className={cn("flex min-w-0 gap-3", first ? "pt-0.5 pb-3.5" : "border-t border-border py-3.5")}
    >
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-surface-raised text-text-muted"
      >
        <Icon className="size-5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2" onKeyDown={closeOnEscape}>
        <h3 id={titleId} className="pt-1.5 text-footnote font-semibold text-text-muted">
          {section.title}
        </h3>
        {lead}
        {lines.length > 0 ? (
          <ul className="flex flex-col gap-1.5">
            {lines.map((line, index) => (
              <li key={`${index}-${line}`} className="text-body break-words text-text">
                {line}
              </li>
            ))}
          </ul>
        ) : null}
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={reasonId}
          onClick={() => setOpen((value) => !value)}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-3.5 self-start text-text-muted")}
        >
          Vì sao
          <ChevronDown
            aria-hidden="true"
            className={cn("transition-transform duration-(--duration-fast) motion-reduce:transition-none", open && "rotate-180")}
          />
          <span className="sr-only">{`, lý do của phần ${section.title}`}</span>
        </button>
        <div
          id={reasonId}
          data-part="reason"
          hidden={!open}
          className="-mt-1 flex min-w-0 flex-col gap-1.5 border-l-2 border-border-strong pl-2.5"
        >
          <p className="text-footnote text-text-muted">
            <b className="font-semibold text-text">Vì sao:</b> {section.reason.text}
          </p>
          <FigureChips figures={section.reason.figures} />
        </div>
        {section.kind === "habits" ? (
          <Link
            href="/nhat-ky/thoi-quen"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-3.5 self-start")}
          >
            Xem tác động thói quen
            <ChevronRight aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </section>
  );
}
