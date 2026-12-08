"use client";

import {
  garminActiveFixture,
  garminCheckInvalidKeyFixture,
  garminCheckOkFixture,
  garminNeedsReauthFixture,
} from "@kinetiq/contracts/fixtures";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { GarminChecking } from "@/components/garmin/garmin-checking";
import { GarminConnectResult } from "@/components/garmin/garmin-connect-result";
import { GarminKeyForm, type GarminKeyFormState } from "@/components/garmin/garmin-key-form";
import { GarminKeyGuide } from "@/components/garmin/garmin-key-guide";
import { screenFromCheckResult, toGarminScreen, type GarminResultState } from "@/components/garmin/garmin-state";
import { Card } from "@/components/ui/card";

/*
 * Mẫu tĩnh cho trang thử. Đối tượng trạng thái khai báo một lần ở mức tệp để giữ tham chiếu ổn
 * định (GarminKeyForm chỉ đưa con trỏ về ô key khi `state` đổi tham chiếu).
 */
const noop = () => {};
const DEMO_DELAY_MS = 1500;
const BACKFILL_STEP_MS = 700;

function Demo({ id, caption, code, children }: { id?: string; caption: string; code?: string; children: ReactNode }) {
  return (
    <figure id={id} className="flex min-w-0 scroll-mt-(--header-total) flex-col gap-2">
      <figcaption className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-footnote font-semibold text-text">{caption}</span>
        {code ? <code className="font-numeric text-caption break-all text-text-subtle">{code}</code> : null}
      </figcaption>
      <Card variant="outline" className="px-4 py-6">
        {children}
      </Card>
    </figure>
  );
}

/** Lấy trạng thái màn 4 từ fixture hợp đồng, để trang thử đi đúng đường ánh xạ của màn thật. */
function resultOf(screen: ReturnType<typeof toGarminScreen>): GarminResultState {
  if (screen.screen !== "result") throw new Error("Fixture không dẫn tới màn kết quả");
  return screen.state;
}

/* ---------- Màn 1, 3 ---------- */

export function GuideDemo() {
  return (
    <Demo id="mau-huong-dan" caption="Hướng dẫn tạo key" code="not_connected">
      <GarminKeyGuide headingLevel={2} onContinue={noop} onCancel={noop} />
    </Demo>
  );
}

export function CheckingDemo() {
  return (
    <Demo id="mau-dang-kiem-tra" caption="Đang kiểm tra" code="unverified">
      <GarminChecking headingLevel={2} />
    </Demo>
  );
}

/* ---------- Màn 2 ---------- */

const FORM_SAMPLES: { id: string; caption: string; code: string; state: GarminKeyFormState }[] = [
  { id: "mau-dan-key", caption: "Mặc định", code: "idle", state: { kind: "idle" } },
  { id: "mau-dan-key-sai", caption: "Quay lại sau key sai", code: "invalid-key", state: { kind: "invalid-key" } },
  { id: "mau-dan-key-het-han", caption: "Key hết hạn, nhập key mới", code: "needs-reauth", state: { kind: "needs-reauth" } },
  { id: "mau-dan-key-ngoai-tuyen", caption: "Mất mạng", code: "offline", state: { kind: "offline" } },
  { id: "mau-dan-key-may-chu", caption: "Máy chủ Kinetiq lỗi", code: "server-error", state: { kind: "server-error" } },
];

export function KeyFormDemos() {
  return FORM_SAMPLES.map(({ id, caption, code, state }) => (
    <Demo key={id} id={id} caption={caption} code={code}>
      <GarminKeyForm headingLevel={2} state={state} onSubmit={noop} onShowGuide={noop} />
    </Demo>
  ));
}

/* ---------- Màn 4 ---------- */

const RESULT_SAMPLES: { id: string; caption: string; code: string; state: GarminResultState }[] = [
  {
    id: "mau-nap-lich-su",
    caption: "Đang nạp lịch sử 12/28 ngày",
    code: "active, running 12/28",
    state: resultOf(screenFromCheckResult(garminCheckOkFixture)),
  },
  {
    id: "mau-chuan-bi-nap",
    caption: "Chờ nạp lịch sử",
    code: "active, pending 0/28",
    state: { kind: "backfilling", daysLoaded: 0, daysTotal: 28 },
  },
  {
    id: "mau-da-ket-noi",
    caption: "Đã kết nối, nạp xong",
    code: "active, done 28/28",
    state: resultOf(toGarminScreen(garminActiveFixture)),
  },
  {
    id: "mau-nap-loi",
    caption: "Nạp lịch sử dừng giữa chừng",
    code: "active, failed 12/28",
    state: { kind: "backfill-failed", daysLoaded: 12, daysTotal: 28 },
  },
  {
    id: "mau-key-sai",
    caption: "Key sai",
    code: "invalid · INVALID_KEY",
    state: resultOf(screenFromCheckResult(garminCheckInvalidKeyFixture)),
  },
  {
    id: "mau-key-het-han",
    caption: "Key hết hạn",
    code: "needs_reauth · KEY_EXPIRED",
    state: resultOf(toGarminScreen(garminNeedsReauthFixture)),
  },
  {
    id: "mau-gioi-han",
    caption: "Garmin giới hạn lượt gọi",
    code: "RATE_LIMITED",
    state: { kind: "error", code: "RATE_LIMITED", lastSyncedAt: null },
  },
  {
    id: "mau-garmin-ban",
    caption: "Garmin bận",
    code: "UPSTREAM_UNAVAILABLE",
    state: { kind: "error", code: "UPSTREAM_UNAVAILABLE", lastSyncedAt: null },
  },
];

export function ResultDemos() {
  return RESULT_SAMPLES.map(({ id, caption, code, state }) => (
    <Demo key={id} id={id} caption={caption} code={code}>
      <GarminConnectResult headingLevel={2} state={state} onDone={noop} onReenterKey={noop} onRetryCheck={noop} />
    </Demo>
  ));
}

/* ---------- Bản thật ---------- */

type LiveStep =
  | { screen: "guide" }
  | { screen: "form"; state: GarminKeyFormState }
  | { screen: "checking" }
  | { screen: "result"; state: GarminResultState };

const LIVE_START: LiveStep = { screen: "guide" };
const FORM_IDLE: GarminKeyFormState = { kind: "idle" };
const FORM_INVALID: GarminKeyFormState = { kind: "invalid-key" };

/**
 * Đi hết bốn màn không gọi máy chủ: key bắt đầu bằng "sai" ra INVALID_KEY, key bắt đầu bằng "ban" ra
 * UPSTREAM_UNAVAILABLE, key khác ra nạp lịch sử chạy từ 0 tới 28 ngày rồi đã kết nối.
 */
export function LiveConnectDemo() {
  const [step, setStep] = useState<LiveStep>(LIVE_START);
  const lastInvalid = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const later = (next: () => LiveStep, delay = DEMO_DELAY_MS) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStep(next()), delay);
  };

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Nạp lịch sử giả: mỗi nhịp thêm 2 ngày tới 28 thì sang đã kết nối.
  useEffect(() => {
    if (step.screen !== "result" || step.state.kind !== "backfilling") return;
    const { daysLoaded, daysTotal } = step.state;
    const id = setTimeout(() => {
      const loaded = Math.min(daysTotal, daysLoaded + 2);
      setStep(
        loaded >= daysTotal
          ? { screen: "result", state: { kind: "connected", lastSyncedAt: new Date().toISOString() } }
          : { screen: "result", state: { kind: "backfilling", daysLoaded: loaded, daysTotal } },
      );
    }, BACKFILL_STEP_MS);
    return () => clearTimeout(id);
  }, [step]);

  const check = (apiKey: string) => {
    setStep({ screen: "checking" });
    later(() => {
      const prefix = apiKey.toLowerCase();
      if (prefix.startsWith("sai")) {
        lastInvalid.current = true;
        return { screen: "result", state: { kind: "error", code: "INVALID_KEY", lastSyncedAt: null } };
      }
      lastInvalid.current = false;
      if (prefix.startsWith("ban")) {
        return { screen: "result", state: { kind: "error", code: "UPSTREAM_UNAVAILABLE", lastSyncedAt: null } };
      }
      return { screen: "result", state: { kind: "backfilling", daysLoaded: 0, daysTotal: 28 } };
    });
  };

  return (
    <Demo
      id="ban-that"
      caption="Thử bản thật"
      code="key bắt đầu 'sai' → key sai; 'ban' → Garmin bận"
    >
      {step.screen === "guide" ? (
        <GarminKeyGuide headingLevel={2} onContinue={() => setStep({ screen: "form", state: FORM_IDLE })} />
      ) : null}
      {step.screen === "form" ? (
        <GarminKeyForm
          headingLevel={2}
          state={step.state}
          onSubmit={({ apiKey }) => check(apiKey)}
          onShowGuide={() => setStep(LIVE_START)}
        />
      ) : null}
      {step.screen === "checking" ? <GarminChecking headingLevel={2} /> : null}
      {step.screen === "result" ? (
        <GarminConnectResult
          headingLevel={2}
          state={step.state}
          onDone={() => setStep(LIVE_START)}
          onReenterKey={() => setStep({ screen: "form", state: lastInvalid.current ? FORM_INVALID : FORM_IDLE })}
          onRetryCheck={() => check("thu-lai-voi-key-dang-luu")}
        />
      ) : null}
    </Demo>
  );
}
