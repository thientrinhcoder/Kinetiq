"use client";

import type { AiEvidence } from "@kinetiq/contracts";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { FigureChips } from "@/components/today/advice-section";
import { Button } from "@/components/ui/button";
import { Card, cardVariants } from "@/components/ui/card";
import { isInternalHref } from "@/lib/assistant/links";
import { cn } from "@/lib/utils";

const VISIBLE = 3;

export interface EvidenceCardsProps {
  evidence: readonly AiEvidence[];
  animated: boolean;
  /** Sắp rời màn để xem chi tiết: nơi gọi nhớ vị trí cuộn. */
  onLeave: () => void;
}

/** Số liệu câu trả lời đã dùng, dựng từ kết quả công cụ. Liên kết duy nhất trong một câu trả lời. */
export function EvidenceCards({ evidence, animated, onLeave }: EvidenceCardsProps) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? evidence : evidence.slice(0, VISIBLE);
  const hidden = evidence.length - shown.length;
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", animated && "animate-fade-in")}>
      <h3 className="text-footnote font-semibold text-text-muted">Số liệu đã dùng</h3>
      {shown.map((item, index) =>
        item.href !== null && isInternalHref(item.href) ? (
          <Link
            key={index}
            href={item.href}
            onClick={onLeave}
            className={cn(cardVariants({ interactive: true }), "gap-2 p-3")}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="min-w-0 text-footnote font-semibold">{item.title}</span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-text-subtle" />
            </span>
            <FigureChips figures={item.figures} />
          </Link>
        ) : (
          <Card key={index} className="gap-2 p-3">
            <p className="text-footnote font-semibold">{item.title}</p>
            <FigureChips figures={item.figures} />
          </Card>
        ),
      )}
      {hidden > 0 ? (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setExpanded(true)}>
          {`Xem thêm ${hidden} nguồn`}
        </Button>
      ) : null}
    </div>
  );
}
