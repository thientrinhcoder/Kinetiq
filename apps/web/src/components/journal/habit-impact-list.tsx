"use client";

import type { HabitImpactListResponse, JournalItem } from "@kinetiq/contracts";
import { ListChecks } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingState, OfflineState } from "@/components/states";
import { buttonVariants } from "@/components/ui/button-variants";
import { Skeleton } from "@/components/ui/skeleton";
import { createApiClient, isApiClientError } from "@/lib/api";
import { habitImpacts } from "@/lib/api/journal-insights";
import { useSession } from "@/lib/auth/session-context";
import { journalEndpoints } from "@/lib/data-source/api";
import {
  HABIT_EMPTY_DESCRIPTIONS,
  HABIT_EMPTY_TITLE,
  computedAtLabel,
  habitImpactEmptyKind,
  habitImpactIntro,
  sortHabitImpacts,
  type HabitImpactEmptyKind,
} from "./habit-impact-logic";
import { HabitImpactRow } from "./habit-impact-row";
import { useOnline } from "./use-online";

interface Loaded {
  response: HabitImpactListResponse;
  receivedAt: Date;
  empty: HabitImpactEmptyKind | null;
}

type LoadState = { status: "loading" } | { status: "error"; retrying: boolean } | { status: "ready"; data: Loaded };

/** Danh mục chỉ cần khi không có mục nào được xét, để phân biệt "chưa ghi" với "mọi mục đều riêng tư". */
async function readCatalog(): Promise<JournalItem[] | null> {
  try {
    return (await createApiClient().call(journalEndpoints.items)).items;
  } catch {
    // Không đọc được danh mục thì vẫn hiện trạng thái trống chung; lỗi chính đã do route tác động thói quen báo.
    return null;
  }
}

async function load(): Promise<Loaded> {
  const response = await habitImpacts();
  const catalog = response.items.length === 0 ? await readCatalog() : null;
  return { response, receivedAt: new Date(), empty: habitImpactEmptyKind(response.items, catalog) };
}

function ListSkeleton() {
  return (
    <LoadingState title="Đang tính tác động thói quen…">
      <div className="flex flex-col gap-3">
        <Skeleton shape="text" className="w-4/5" />
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} shape="block" className="h-42" />
        ))}
      </div>
    </LoadingState>
  );
}

/** Nội dung màn `/nhat-ky/thoi-quen`: mô tả cửa sổ, thẻ từng thói quen và chân màn; đọc thẳng API thật. */
export function HabitImpactList() {
  const { refresh } = useSession();
  const online = useOnline();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    load().then(
      (data) => {
        if (!cancelled) setState({ status: "ready", data });
      },
      (error: unknown) => {
        if (cancelled) return;
        if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
        setState({ status: "error", retrying: false });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt, refresh]);

  const offlineBanner = online ? null : <OfflineState layout="banner" />;

  if (state.status === "loading") return <ListSkeleton />;
  if (state.status === "error") {
    return (
      <>
        {offlineBanner}
        <ErrorState
          layout="section"
          title="Không tính được tác động thói quen"
          retrying={state.retrying}
          onRetry={() => {
            setState({ status: "error", retrying: true });
            setAttempt((value) => value + 1);
          }}
        />
      </>
    );
  }

  const { response, receivedAt, empty } = state.data;
  return (
    <>
      {offlineBanner}
      <p className="text-footnote text-text-muted">
        {habitImpactIntro(response.windowDays, response.from, response.to)}
      </p>
      {empty ? (
        <EmptyState
          title={HABIT_EMPTY_TITLE}
          description={HABIT_EMPTY_DESCRIPTIONS[empty]}
          icon={<ListChecks strokeWidth={1.75} />}
          action={
            <div className="flex flex-col items-center gap-2">
              <Link href="/nhat-ky" className={buttonVariants({ variant: "primary" })}>
                Ghi nhật ký hôm nay
              </Link>
              <Link href="/toi/nhat-ky" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Chọn mục để theo dõi
              </Link>
            </div>
          }
        />
      ) : (
        <>
          {sortHabitImpacts(response.items).map((item) => (
            <HabitImpactRow key={item.itemId} item={item} />
          ))}
          <p className="text-caption text-text-subtle">{computedAtLabel(receivedAt)}</p>
        </>
      )}
    </>
  );
}
