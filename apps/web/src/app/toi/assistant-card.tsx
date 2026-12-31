"use client";

import type { AiSettings } from "@kinetiq/contracts";
import { CircleCheck, Sparkles, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ListRow } from "@/components/ui/list-row";
import { getDataSource, type MockScenario } from "@/lib/data-source";
import { entryBadge, type EntryBadge } from "./tro-ly/ai-settings-logic";

type RowState = { status: "loading" } | { status: "error" } | { status: "ready"; settings: AiSettings };

const BADGE_ICONS: Record<EntryBadge["icon"], React.ReactNode> = {
  none: undefined,
  warning: <TriangleAlert />,
  check: <CircleCheck />,
};

/** Thẻ "Trợ lý AI" của `/toi`: trạng thái hiện tại và lối vào `/toi/tro-ly`. */
export function AssistantCard({ scenario, href }: { scenario?: MockScenario; href: string }) {
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const [state, setState] = useState<RowState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    dataSource.getAiSettings().then(
      (settings) => {
        if (!cancelled) setState({ status: "ready", settings });
      },
      () => {
        if (!cancelled) setState({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [dataSource]);

  const badge = state.status === "ready" ? entryBadge(state.settings) : null;
  return (
    <section aria-labelledby="tieu-de-tro-ly-toi" className="overflow-hidden rounded-lg bg-surface">
      <div className="p-4 pb-3">
        <h2 id="tieu-de-tro-ly-toi" className="text-headline">
          Trợ lý AI
        </h2>
        <p className="mt-1 text-footnote text-text-muted">
          Chọn có dùng AI hay không, nguồn AI và những điều trợ lý ghi nhớ.
        </p>
      </div>
      <ul aria-label="Trợ lý AI" className="border-t border-border">
        <li>
          <ListRow
            href={href}
            icon={<Sparkles />}
            title="Cài đặt trợ lý"
            description={
              state.status === "loading"
                ? "Đang tải trạng thái…"
                : state.status === "error"
                  ? "Chưa tải được trạng thái. Mở để thử lại."
                  : undefined
            }
            trailing={
              badge ? (
                <Badge tone={badge.tone} size="sm" icon={BADGE_ICONS[badge.icon]}>
                  {badge.label}
                </Badge>
              ) : undefined
            }
          />
        </li>
      </ul>
    </section>
  );
}
