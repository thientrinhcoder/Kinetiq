"use client";

import type { SyncRun } from "@kinetiq/contracts";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useState, useSyncExternalStore } from "react";
import { SyncButton, type SyncButtonState } from "@/components/sync/sync-button";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, type MockScenario } from "@/lib/data-source";
import {
  isRunActive,
  stateFromRun,
  stateFromStatus,
  stateFromSyncError,
  SYNC_POLL_MAX_FAILURES,
  SYNC_POLL_MS,
  SYNC_POLL_TIMEOUT_MS,
  timedOutState,
} from "./today-sync-state";

/** Lần chạy đang theo dõi và hạn chót hỏi lại (ms, đồng hồ máy). */
type Tracking = { runId: string; deadline: number };

function subscribeVisibility(onChange: () => void): () => void {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}
const isDocumentVisible = () => document.visibilityState === "visible";
const visibleOnServer = () => true;

function track(runId: string): Tracking {
  return { runId, deadline: Date.now() + SYNC_POLL_TIMEOUT_MS };
}

export type TodaySyncProps = {
  /** Kịch bản dữ liệu mẫu (`?kich-ban=`); chế độ api bỏ qua. */
  scenario?: MockScenario;
  /** Mốc hiện trước khi `GET /api/sync/status` trả về, thường là `TodayResponse.updatedAt`. */
  fallbackLastSucceededAt: string | null;
};

/**
 * Nút "Đồng bộ ngay" của màn Hôm nay nối với API: đọc trạng thái lúc mở màn, bấm thì `POST /api/sync`,
 * rồi hỏi `GET /api/sync/:runId` mỗi 2 giây tới khi xong. Ngừng hỏi khi rời màn hoặc tab ẩn, hỏi tiếp khi
 * tab hiện lại; quá 90 giây thì báo lỗi. Xong thì `router.refresh()` để màn tải lại dữ liệu Hôm nay.
 */
export function TodaySync({ scenario, fallbackLastSucceededAt }: TodaySyncProps) {
  const router = useRouter();
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const [initial] = useState<SyncButtonState>(() => ({ kind: "idle", lastSucceededAt: fallbackLastSucceededAt }));
  const [state, setState] = useState<SyncButtonState>(initial);
  const [tracking, setTracking] = useState<Tracking | null>(null);
  const visible = useSyncExternalStore(subscribeVisibility, isDocumentVisible, visibleOnServer);

  /** 401 ở bất kỳ lời gọi nào: kiểm lại phiên để `AuthGate` đưa về đăng nhập. */
  const checkUnauthorized = (error: unknown) => {
    if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
  };
  /** Lần chạy đã kết thúc (hoặc trả về đã xong): ghi trạng thái, thôi hỏi, xong thì tải lại dữ liệu màn. */
  const settleRun = (run: SyncRun) => {
    setTracking(null);
    setState((previous) => stateFromRun(run, previous.lastSucceededAt));
    if (run.status === "succeeded") router.refresh();
  };
  const onUnauthorized = useEffectEvent(checkUnauthorized);
  const settle = useEffectEvent(settleRun);

  const fail = useEffectEvent((next: (lastSucceededAt: string | null) => SyncButtonState) => {
    setTracking(null);
    setState((previous) => next(previous.lastSucceededAt));
  });

  // Mở màn: mốc "Cập nhật lúc", lần chạy dở (kể cả do lịch) thì theo dõi tiếp. Lỗi thì giữ mốc dự phòng.
  useEffect(() => {
    let cancelled = false;
    dataSource.getSyncStatus().then(
      (status) => {
        if (cancelled) return;
        // Người dùng đã bấm trước khi trạng thái về: giữ kết quả của lần bấm.
        setState((previous) => (previous === initial ? stateFromStatus(status) : previous));
        const run = status.latestRun;
        if (run && isRunActive(run)) setTracking((previous) => previous ?? track(run.runId));
      },
      (error: unknown) => {
        if (!cancelled) onUnauthorized(error);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [dataSource, initial]);

  // Hỏi lại mỗi 2 giây khi có lần chạy đang theo dõi và tab đang hiện; rời màn hoặc ẩn tab thì dừng.
  useEffect(() => {
    if (!tracking || !visible) return;
    let cancelled = false;
    let failures = 0;
    let timer: number | undefined;

    const poll = async () => {
      try {
        const run = await dataSource.getSyncRun(tracking.runId);
        if (cancelled) return;
        failures = 0;
        if (!isRunActive(run)) return settle(run);
        if (Date.now() >= tracking.deadline) return fail((last) => timedOutState(last, run));
      } catch (error) {
        if (cancelled) return;
        failures += 1;
        onUnauthorized(error);
        const fatal =
          isApiClientError(error) && (error.kind === "unauthorized" || error.kind === "forbidden" || error.status === 404);
        if (fatal || failures >= SYNC_POLL_MAX_FAILURES) return fail((last) => stateFromSyncError(error, last));
        if (Date.now() >= tracking.deadline) return fail((last) => timedOutState(last, null));
      }
      timer = window.setTimeout(poll, SYNC_POLL_MS);
    };

    timer = window.setTimeout(poll, SYNC_POLL_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [dataSource, tracking, visible]);

  const sync = async () => {
    // Phản hồi ngay khi bấm, trước khi API trả.
    setState((previous) => ({ kind: "running", lastSucceededAt: previous.lastSucceededAt }));
    try {
      const run = await dataSource.requestSync();
      if (isRunActive(run)) setTracking(track(run.runId));
      else settleRun(run);
    } catch (error) {
      checkUnauthorized(error);
      setState((previous) => stateFromSyncError(error, previous.lastSucceededAt));
    }
  };

  const endCooldown = () =>
    setState((previous) =>
      previous.kind === "cooldown" ? { kind: "idle", lastSucceededAt: previous.lastSucceededAt } : previous,
    );

  return <SyncButton state={state} onSync={() => void sync()} onCooldownEnd={endCooldown} />;
}
