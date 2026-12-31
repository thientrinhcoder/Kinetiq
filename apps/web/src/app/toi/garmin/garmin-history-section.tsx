"use client";

import type { GarminHistory, HistoryLoadRange } from "@kinetiq/contracts";
import { useEffect, useState } from "react";
import { GarminHistoryPanel, isHistoryLoading, isHistoryRunDue, type GarminHistoryAction } from "@/components/garmin/garmin-history-panel";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import type { DataSource } from "@/lib/data-source";

/** Một khúc 7 ngày mất vài phút, nên hỏi thưa hơn màn kết nối. */
export const HISTORY_POLL_MS = 15_000;
/** Khúc tiếp sắp bắt đầu: hỏi dày hơn để trạng thái đổi ngay. */
const HISTORY_DUE_POLL_MS = 3_000;

const GENERIC_FAILURE = "Đã có lỗi xảy ra. Vui lòng thử lại sau.";

/** Đọc và điều khiển việc nạp dữ liệu cũ; lỗi đọc lần đầu thì ẩn mục, không che phần kết nối. */
export function GarminHistorySection({ dataSource }: { dataSource: DataSource }) {
  const { refresh } = useSession();
  const [history, setHistory] = useState<GarminHistory | null>(null);
  const [busy, setBusy] = useState<GarminHistoryAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pollRun, setPollRun] = useState(0);

  const loading = isHistoryLoading(history);
  const pollMs = history?.load && isHistoryRunDue(history.load) ? HISTORY_DUE_POLL_MS : HISTORY_POLL_MS;
  useEffect(() => {
    if (pollRun > 0 && !loading) return;
    let cancelled = false;
    const timer = setTimeout(
      () => {
        dataSource.getGarminHistory().then(
          (next) => {
            if (cancelled) return;
            setHistory(next);
            setPollRun((run) => run + 1);
          },
          (reason: unknown) => {
            if (cancelled) return;
            if (isApiClientError(reason) && reason.kind === "unauthorized") void refresh();
            else setPollRun((run) => run + 1);
          },
        );
      },
      pollRun === 0 ? 0 : pollMs,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [dataSource, loading, pollMs, pollRun, refresh]);

  const send = async (action: GarminHistoryAction, request: () => Promise<GarminHistory>) => {
    setBusy(action);
    setError(null);
    try {
      setHistory(await request());
    } catch (reason) {
      if (isApiClientError(reason) && reason.kind === "unauthorized") void refresh();
      setError(isApiClientError(reason) ? reason.userMessage : GENERIC_FAILURE);
      // Trạng thái có thể đã đổi ở máy chủ (vừa xong, vừa bị dừng): đọc lại để nút khớp thực tế.
      dataSource.getGarminHistory().then(setHistory, () => undefined);
    } finally {
      setBusy(null);
    }
  };

  if (history === null) return null;
  return (
    <GarminHistoryPanel
      history={history}
      busy={busy}
      error={error}
      onStart={(range: HistoryLoadRange) => void send("start", () => dataSource.startGarminHistory({ range }))}
      onAction={(action) => void send(action, () => dataSource.changeGarminHistory(action))}
    />
  );
}
