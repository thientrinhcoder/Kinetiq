"use client";

import type { SourceConnection } from "@kinetiq/contracts";
import { CircleCheck, CircleMinus, Info, TriangleAlert, Watch } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { ListRow } from "@/components/ui/list-row";
import { getDataSource, type MockScenario } from "@/lib/data-source";
import { summarizeGarminConnection, type GarminStatusTone } from "./garmin/garmin-status";

type RowState = { status: "loading" } | { status: "ready"; connection: SourceConnection } | { status: "error" };

const TONE_ICON: Record<GarminStatusTone, ReactNode> = {
  good: <CircleCheck />,
  fair: <CircleMinus />,
  low: <TriangleAlert />,
  neutral: <Info />,
};

/**
 * Hàng "Kết nối Garmin" trong thẻ "Hồ sơ và gia đình" của `/toi`: đọc trạng thái hiện tại và mở
 * `/toi/garmin`. Key hết hạn hoặc sai thì chip đỏ "Key đã hết hạn" nhắc nhập key mới.
 */
export function GarminConnectionRow({ scenario, href }: { scenario?: MockScenario; href: string }) {
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const [state, setState] = useState<RowState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    dataSource.getGarminConnection().then(
      (connection) => {
        if (!cancelled) setState({ status: "ready", connection });
      },
      () => {
        if (!cancelled) setState({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [dataSource]);

  if (state.status !== "ready") {
    return (
      <ListRow
        href={href}
        icon={<Watch />}
        title="Kết nối Garmin"
        description={state.status === "loading" ? "Đang tải trạng thái…" : "Chưa tải được trạng thái. Mở để thử lại."}
      />
    );
  }

  const summary = summarizeGarminConnection(state.connection);
  return (
    <ListRow
      href={href}
      icon={<Watch />}
      title="Kết nối Garmin"
      description={summary.detail}
      trailing={
        <Badge tone={summary.tone} size="sm" icon={TONE_ICON[summary.tone]}>
          {summary.label}
        </Badge>
      }
    />
  );
}
