"use client";

import { Clock, RefreshCw } from "lucide-react";
import { useState } from "react";
import { AuthNotice } from "@/components/auth/auth-notice";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatCountdown } from "./countdown";
import { describeLastSync, SYNC_MESSAGES, syncAnnouncement, type SyncViewKind } from "./sync-messages";
import { useCountdown } from "./use-countdown";

/**
 * Trạng thái nút do nơi gọi API quyết định. Truyền đối tượng ổn định (từ `useState`): mỗi đối tượng
 * mới có `retryAfterSec` sẽ bắt đầu lại đồng hồ đếm lùi. `lastSucceededAt` là ISO của lần đồng bộ
 * thành công gần nhất (`SyncStatus.lastSucceededAt`), giữ ở mọi trạng thái.
 */
export type SyncButtonState =
  | { kind: "idle"; lastSucceededAt: string | null }
  /** Đã bấm hoặc lịch đang chạy: `SyncRun.status` là `queued` hay `running`. */
  | {
      kind: "running";
      lastSucceededAt: string | null;
      /** `SyncRun.retryNotice`: nguồn bắt chờ, Kinetiq đã hẹn tự thử lại (ví dụ "… sau 20 giây (lần 1/3)."). */
      retryNotice?: string | null;
    }
  /** Bấm trong thời gian chờ: `retryAfterSec` lấy từ 429 `SyncCooldownError`. */
  | { kind: "cooldown"; lastSucceededAt: string | null; retryAfterSec: number }
  /**
   * Lần chạy thất bại hoặc không gửi được yêu cầu. `message` là `SyncRun.errorMessage`; trống thì
   * dùng lời mặc định. `retryAfterSec` > 0 khi vẫn còn thời gian chờ (`cooldownRemainingSec`).
   */
  | { kind: "failed"; lastSucceededAt: string | null; message?: string | null; retryAfterSec?: number };

export type SyncButtonProps = {
  state: SyncButtonState;
  /** Gọi khi bấm "Đồng bộ ngay" hoặc "Thử lại". Không gọi khi đang chạy hay còn thời gian chờ. */
  onSync: () => void;
  /** Gọi một lần khi thời gian chờ về 0, để nơi dùng đặt lại `state` nếu muốn. */
  onCooldownEnd?: () => void;
  className?: string;
};

// Đủ chỗ cho "Thử lại sau 04:12" nên nút không đổi bề rộng khi chuyển trạng thái.
const BUTTON_WIDTH = "min-w-44";

// Trông như vô hiệu nhưng vẫn giữ focus (aria-disabled): cùng cặp màu với `disabled` của Button.
const WAITING_LOOK =
  "cursor-not-allowed border-border bg-surface-raised text-text-subtle active:scale-100 active:bg-surface-raised";

/**
 * Nút "Đồng bộ ngay" của màn Hôm nay kèm dòng "Cập nhật lúc 14:02". Chỉ trình bày: không gọi API.
 * Bốn trạng thái: idle, running, cooldown ("Thử lại sau 04:12" đếm lùi), failed.
 */
export function SyncButton({ state, onSync, onCooldownEnd, className }: SyncButtonProps) {
  const waitTotal = state.kind === "cooldown" || state.kind === "failed" ? state.retryAfterSec : undefined;
  const remaining = useCountdown(state, waitTotal, onCooldownEnd);
  const waiting = remaining > 0;
  const view: SyncViewKind = state.kind === "cooldown" && !waiting ? "idle" : state.kind;

  // Mốc "hôm nay" chốt một lần lúc dựng; màn Hôm nay dựng lại khi đổi ngày nên không cần tính lại.
  const [now] = useState(() => Date.now());
  const lastSync = describeLastSync(state.lastSucceededAt, now);

  // Câu cho vùng sống chỉ đổi khi trạng thái nhìn thấy đổi; lần dựng đầu im lặng.
  const [announced, setAnnounced] = useState({ view, text: "" });
  if (announced.view !== view) {
    setAnnounced({
      view,
      text: syncAnnouncement(announced.view, view, {
        lastSync,
        cooldownSec: waitTotal ?? 0,
      }),
    });
  }

  const running = view === "running";
  // Một phần tử duy nhất để khoảng `gap` của nút không chen vào giữa chữ và số.
  const label = waiting ? (
    <span>
      {SYNC_MESSAGES.retryAfterPrefix}{" "}
      <span className="font-numeric tabular-nums">{formatCountdown(remaining)}</span>
    </span>
  ) : view === "failed" ? (
    SYNC_MESSAGES.retry
  ) : (
    SYNC_MESSAGES.syncNow
  );

  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <p className="text-caption text-text-muted">{lastSync}</p>
          {view === "cooldown" ? <p className="text-caption text-text-subtle">{SYNC_MESSAGES.cooldownHint}</p> : null}
          {state.kind === "running" && state.retryNotice ? (
            <p className="text-caption text-text-subtle">{state.retryNotice}</p>
          ) : null}
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={waiting ? <Clock /> : <RefreshCw />}
          loading={running}
          loadingText={SYNC_MESSAGES.running}
          aria-disabled={running || waiting || undefined}
          onClick={waiting ? undefined : onSync}
          className={cn(BUTTON_WIDTH, waiting && WAITING_LOOK)}
        >
          {label}
        </Button>
      </div>
      {view === "failed" ? (
        <AuthNotice
          tone="danger"
          title={SYNC_MESSAGES.failedTitle}
          description={state.kind === "failed" && state.message ? state.message : SYNC_MESSAGES.failedFallback}
        />
      ) : null}
      <p role="status" className="sr-only">
        {announced.text}
      </p>
    </div>
  );
}
