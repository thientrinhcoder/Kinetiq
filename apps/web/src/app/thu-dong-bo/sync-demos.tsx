"use client";

import { SYNC_COOLDOWN_SEC } from "@kinetiq/contracts";
import { syncCooldownErrorFixture, syncFailedFixture } from "@kinetiq/contracts/fixtures";
import { useRef, useState, type ReactNode } from "react";
import { SyncButton, type SyncButtonState } from "@/components/sync/sync-button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { toVnDateKey } from "@/lib/format";
import { cn } from "@/lib/utils";

/*
 * Mẫu cho trang thử. Đối tượng trạng thái tạo một lần (useState) để giữ tham chiếu ổn định:
 * SyncButton bắt đầu lại đồng hồ đếm lùi khi nhận đối tượng mới.
 */
const noop = () => {};

// Thời gian giả lập một lần đồng bộ, chỉ cho trang thử.
const DEMO_RUN_MS = 2500;

/** Mốc hôm nay theo giờ Việt Nam, ví dụ `todayAt("14:02")` → `2026-12-08T14:02:00+07:00`. */
function todayAt(hhmm: string): string {
  return `${toVnDateKey(Date.now())}T${hhmm}:00+07:00`;
}

// Ngày cố định trong quá khứ để chữ giống nhau giữa máy chủ và trình duyệt.
const EARLIER_SYNC = "2026-12-01T22:45:00+07:00";

/** Một mẫu: chú thích trạng thái ở trên, thành phần trong khung ở dưới. */
function Demo({ caption, code, children }: { caption: string; code?: string; children: ReactNode }) {
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-footnote font-semibold text-text">{caption}</span>
        {code ? <code className="font-numeric text-caption break-all text-text-subtle">{code}</code> : null}
      </figcaption>
      {children}
    </figure>
  );
}

type Sample = { caption: string; code: string; make: () => SyncButtonState };

const SAMPLES: Sample[] = [
  { caption: "Chưa đồng bộ lần nào", code: "idle, lastSucceededAt: null", make: () => ({ kind: "idle", lastSucceededAt: null }) },
  { caption: "Đã đồng bộ hôm nay", code: "idle", make: () => ({ kind: "idle", lastSucceededAt: todayAt("14:02") }) },
  { caption: "Lần đồng bộ cuối ở ngày khác", code: "idle", make: () => ({ kind: "idle", lastSucceededAt: EARLIER_SYNC }) },
  { caption: "Đang chạy", code: "running", make: () => ({ kind: "running", lastSucceededAt: todayAt("14:02") }) },
  {
    caption: "Bấm lại trong 5 phút, đếm lùi",
    code: `cooldown, retryAfterSec: ${syncCooldownErrorFixture.error.retryAfterSec}`,
    make: () => ({
      kind: "cooldown",
      lastSucceededAt: todayAt("14:02"),
      retryAfterSec: syncCooldownErrorFixture.error.retryAfterSec,
    }),
  },
  {
    caption: "Lỗi, thử lại được ngay",
    code: "failed",
    make: () => ({ kind: "failed", lastSucceededAt: todayAt("14:02"), message: syncFailedFixture.errorMessage }),
  },
  {
    caption: "Lỗi, còn thời gian chờ",
    code: "failed, retryAfterSec: 225",
    make: () => ({ kind: "failed", lastSucceededAt: todayAt("14:02"), message: syncFailedFixture.errorMessage, retryAfterSec: 225 }),
  },
  {
    caption: "Lỗi mạng, không có lời từ máy chủ",
    code: "failed, message: null",
    make: () => ({ kind: "failed", lastSucceededAt: EARLIER_SYNC, message: null }),
  },
];

/** Mẫu tĩnh; mẫu có thời gian chờ đếm lùi thật, "Bắt đầu lại" tạo đối tượng mới để đếm lại. */
function SampleDemo({ caption, code, make }: Sample) {
  const [state, setState] = useState(make);
  return (
    <Demo caption={caption} code={code}>
      <Card variant="outline">
        <SyncButton state={state} onSync={noop} />
      </Card>
      {state.kind === "cooldown" || (state.kind === "failed" && state.retryAfterSec) ? (
        <button
          type="button"
          onClick={() => setState(make())}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "self-start px-3 text-text-muted")}
        >
          Bắt đầu lại đồng hồ
        </button>
      ) : null}
    </Demo>
  );
}

export function SyncStateDemos() {
  return SAMPLES.map((sample) => <SampleDemo key={sample.caption} {...sample} />);
}

/**
 * Bản thật giả lập luồng của màn Hôm nay: bấm → đang chạy → xong (hoặc lỗi); bấm lại trong 5 phút →
 * "Thử lại sau 04:xx" tính từ lần bấm trước, như máy chủ trả 429.
 */
function LiveDemo({ caption, code, outcome }: { caption: string; code: string; outcome: "succeeded" | "failed" }) {
  const [state, setState] = useState<SyncButtonState>(() => ({ kind: "idle", lastSucceededAt: todayAt("14:02") }));
  const lastRequestAt = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sync = () => {
    const now = Date.now();
    const last = state.lastSucceededAt;
    const waitedSec = lastRequestAt.current === null ? Infinity : (now - lastRequestAt.current) / 1000;
    if (waitedSec < SYNC_COOLDOWN_SEC) {
      setState({ kind: "cooldown", lastSucceededAt: last, retryAfterSec: Math.ceil(SYNC_COOLDOWN_SEC - waitedSec) });
      return;
    }
    lastRequestAt.current = now;
    setState({ kind: "running", lastSucceededAt: last });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setState(
        outcome === "succeeded"
          ? { kind: "idle", lastSucceededAt: new Date().toISOString() }
          : { kind: "failed", lastSucceededAt: last, message: syncFailedFixture.errorMessage },
      );
    }, DEMO_RUN_MS);
  };

  return (
    <Demo caption={caption} code={code}>
      <Card variant="outline">
        <SyncButton
          state={state}
          onSync={sync}
          onCooldownEnd={() => setState((current) => (current.kind === "cooldown" ? { kind: "idle", lastSucceededAt: current.lastSucceededAt } : current))}
        />
      </Card>
    </Demo>
  );
}

export function LiveSyncDemos() {
  return (
    <>
      <LiveDemo caption="Thử bản thật: đồng bộ thành công" code="bấm, rồi bấm lại" outcome="succeeded" />
      <LiveDemo caption="Thử bản thật: Garmin từ chối" code="bấm để thấy lỗi" outcome="failed" />
    </>
  );
}

/** Dựng lại phần đầu màn Hôm nay để thấy vị trí của nút. */
export function TodayPlacementDemo() {
  const [state] = useState<SyncButtonState>(() => ({ kind: "idle", lastSucceededAt: todayAt("14:02") }));
  return (
    <Demo caption="Đầu màn Hôm nay" code="ngay dưới tiêu đề, trên thẻ điểm">
      <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-border p-3">
        <p className="text-title-2" aria-hidden="true">
          Hôm nay
        </p>
        <SyncButton state={state} onSync={noop} />
        <div aria-hidden="true" className="grid grid-cols-3 gap-3">
          {["Hồi phục", "Giấc ngủ", "Gắng sức"].map((label) => (
            <div key={label} className="min-w-0 rounded-lg bg-surface p-3">
              <p className="text-caption text-text-muted">{label}</p>
              <p className="mt-1 h-7 rounded-xs bg-surface-raised" />
            </div>
          ))}
        </div>
      </div>
    </Demo>
  );
}
