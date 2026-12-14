"use client";

import type { JournalDay, JournalItem } from "@kinetiq/contracts";
import { CircleAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { cardVariants } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { shortDate, summarizeEntries, weekdayDateLabel } from "./journal-logic";

export const BACKFILL_DESCRIPTION =
  "Ghi bù bây giờ để Kinetiq đọc Hồi phục sáng nay chính xác hơn. Mất chưa tới 30 giây.";

export function backfillTitle(date: string): string {
  return `Bạn chưa ghi nhật ký ngày ${shortDate(date)}`;
}

function Problem({ problem }: { problem: string | null }) {
  if (!problem) return null;
  return (
    <p role="alert" className="flex items-start gap-2 text-footnote text-danger">
      <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
      {problem}
    </p>
  );
}

export interface JournalBackfillChoicesProps {
  items: readonly JournalItem[];
  /** Ngày gần nhất đã điền (nguồn "Dùng lại"); `null` thì ẩn khối tóm tắt và nút giữa. */
  suggestion: JournalDay | null;
  onFillNow: () => void;
  onReuse: () => void;
  onSkip: () => void;
  skipping: boolean;
  problem: string | null;
}

/** Thân tấm điền bù (host): khối ngày gần nhất đã ghi, rồi Điền ngay, Dùng lại, Bỏ qua ngày này. */
export function JournalBackfillChoices({
  items,
  suggestion,
  onFillNow,
  onReuse,
  onSkip,
  skipping,
  problem,
}: JournalBackfillChoicesProps) {
  return (
    <>
      {suggestion ? (
        <div className="mt-4 flex flex-col gap-0.5 rounded-md bg-surface-raised p-3">
          <p className="text-footnote font-semibold text-text">{`Ngày gần nhất đã ghi: ${weekdayDateLabel(suggestion.date)}`}</p>
          <p className="text-footnote text-text-muted">{summarizeEntries(items, suggestion.entries)}</p>
        </div>
      ) : null}
      <div className="mt-5 flex flex-col gap-2">
        <Problem problem={problem} />
        <Button className="w-full" disabled={skipping} onClick={onFillNow}>
          Điền ngay
        </Button>
        {suggestion ? (
          <Button variant="secondary" className="w-full" disabled={skipping} onClick={onReuse}>
            {`Dùng lại như ngày ${shortDate(suggestion.date)}`}
          </Button>
        ) : null}
        <Button variant="ghost" className="w-full" loading={skipping} onClick={onSkip}>
          Bỏ qua ngày này
        </Button>
      </div>
    </>
  );
}

export interface JournalBackfillCardProps {
  date: string;
  suggestion: JournalDay | null;
  fillHref: string;
  reuseHref: string;
  onSkip: () => void;
  skipping: boolean;
  problem: string | null;
}

/**
 * Thẻ điền bù trong `/nhat-ky`, dưới hàng `h1`. Form hôm nay đã có nút chính nên ba nút ở đây là `secondary`,
 * `secondary`, `ghost`. Điền ngay và Dùng lại chuyển trang sang `?ngay=`.
 */
export function JournalBackfillCard({
  date,
  suggestion,
  fillHref,
  reuseHref,
  onSkip,
  skipping,
  problem,
}: JournalBackfillCardProps) {
  const headingId = `dien-bu-${date}`;
  return (
    <section aria-labelledby={headingId} className={cardVariants()}>
      <h2 id={headingId} className="text-headline">
        {backfillTitle(date)}
      </h2>
      {suggestion ? (
        <p className="text-footnote text-text-muted">
          {`Ngày gần nhất đã ghi: ${weekdayDateLabel(suggestion.date)} · ${suggestion.entries.length} mục.`}
        </p>
      ) : (
        <p className="text-footnote text-text-muted">{BACKFILL_DESCRIPTION}</p>
      )}
      <div className="flex flex-col gap-2">
        <Problem problem={problem} />
        <Link href={fillHref} className={cn(buttonVariants({ variant: "secondary" }), "w-full")}>
          Điền ngay
        </Link>
        {suggestion ? (
          <Link href={reuseHref} className={cn(buttonVariants({ variant: "secondary" }), "w-full")}>
            {`Dùng lại như ngày ${shortDate(suggestion.date)}`}
          </Link>
        ) : null}
        <Button variant="ghost" className="w-full" loading={skipping} onClick={onSkip}>
          Bỏ qua ngày này
        </Button>
      </div>
    </section>
  );
}
