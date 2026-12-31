"use client";

import type { ConnectionCheckResult, SourceConnection } from "@kinetiq/contracts";
import { RefreshCw, Unplug } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AuthNotice, type AuthNoticeTone } from "@/components/auth/auth-notice";
import { useOnStateChange } from "@/components/auth/use-on-state-change";
import { GarminChecking } from "@/components/garmin/garmin-checking";
import { formatSyncMoment, GarminConnectResult } from "@/components/garmin/garmin-connect-result";
import { GarminKeyForm, type GarminKeyFormState } from "@/components/garmin/garmin-key-form";
import { GarminKeyGuide } from "@/components/garmin/garmin-key-guide";
import {
  screenFromCheckResult,
  toGarminScreen,
  type GarminResultState,
  type GarminScreen,
} from "@/components/garmin/garmin-state";
import { ErrorState, LoadingState, OfflineState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, type MockScenario } from "@/lib/data-source";
import { GarminHistorySection } from "./garmin-history-section";

/** Khoảng hỏi lại `GET /api/sources/garmin` khi đang nạp lịch sử hoặc máy chủ đang kiểm tra key. */
export const GARMIN_POLL_MS = 3000;

export type GarminFlowStep =
  | { screen: "loading" }
  | { screen: "load-error"; offline: boolean; description: string }
  | { screen: "guide" }
  | { screen: "form"; state: GarminKeyFormState }
  /** `waitingForServer`: mở màn khi kết nối đang `unverified` (màn này không có yêu cầu nào đang chờ). */
  | { screen: "checking"; waitingForServer: boolean }
  /** `retryAfterSec`: số giây Garmin yêu cầu chờ khi `RATE_LIMITED`; `shownAt` để tính giờ kiểm tra lại được. */
  | { screen: "result"; state: GarminResultState; retryAfterSec: number | null; shownAt: number };

type Notice = { tone: AuthNoticeTone; title: string; description: string };

const FORM_IDLE: GarminKeyFormState = { kind: "idle" };
const LOADING: GarminFlowStep = { screen: "loading" };
const GENERIC_FAILURE = "Đã có lỗi xảy ra. Vui lòng thử lại sau.";

const NOT_CONNECTED: SourceConnection = {
  source: "garmin",
  status: "not_connected",
  lastCheckedAt: null,
  lastSyncedAt: null,
  errorCode: null,
  historyBackfill: null,
};

/** Màn của luồng từ màn mà `garmin-state.ts` chọn. */
export function stepFromScreen(
  screen: GarminScreen,
  retryAfterSec: number | null = null,
  now: number = Date.now(),
): GarminFlowStep {
  switch (screen.screen) {
    case "guide":
      return { screen: "guide" };
    case "checking":
      return { screen: "checking", waitingForServer: true };
    case "result":
      return { screen: "result", state: screen.state, retryAfterSec, shownAt: now };
  }
}

/** Màn sau "Kiểm tra kết nối": `ok = false` ra màn lỗi theo mã, kèm thời gian chờ nếu Garmin giới hạn. */
export function stepFromCheckResult(result: ConnectionCheckResult, now: number = Date.now()): GarminFlowStep {
  return stepFromScreen(screenFromCheckResult(result), result.retryAfterSec ?? null, now);
}

/**
 * Trạng thái màn dán key khi quay lại từ màn kết quả: key sai nhắc key trước không đúng, key hết hạn
 * (hoặc kết nối `needs_reauth`) đổi tiêu đề thành "Nhập key Garmin mới", còn lại là mặc định.
 * Ca lỗi trả đối tượng mới mỗi lần để biểu mẫu nhận ra trạng thái vừa đổi.
 */
export function formStateForReentry(
  connection: SourceConnection | null,
  result: GarminResultState | null,
): GarminKeyFormState {
  if (result?.kind === "error" && result.code === "INVALID_KEY") return { kind: "invalid-key" };
  if ((result?.kind === "error" && result.code === "KEY_EXPIRED") || connection?.status === "needs_reauth") {
    return { kind: "needs-reauth" };
  }
  return FORM_IDLE;
}

/**
 * Lỗi gọi `PUT /api/sources/garmin` thành trạng thái màn dán key (key chưa được lưu trong cả hai ca):
 * mất mạng thật (`navigator.onLine` false) là `offline`, mọi lỗi khác là `server-error`.
 */
export function formStateForError(error: unknown, offline: boolean = isOfflineNow()): GarminKeyFormState {
  if (isApiClientError(error) && error.kind === "network" && offline) return { kind: "offline" };
  return { kind: "server-error" };
}

/** Màn đang chờ máy chủ: hỏi lại GET định kỳ tới khi xong. */
export function isPollingStep(step: GarminFlowStep): boolean {
  return (
    (step.screen === "result" && step.state.kind === "backfilling") ||
    (step.screen === "checking" && step.waitingForServer)
  );
}

/** Giờ có thể kiểm tra lại khi Garmin giới hạn, ví dụ "22:47, 08/12/2026"; `null` khi không có thời gian chờ. */
export function retryMomentText(step: GarminFlowStep): string | null {
  if (step.screen !== "result" || step.retryAfterSec === null) return null;
  return formatSyncMoment(new Date(step.shownAt + step.retryAfterSec * 1000).toISOString());
}

function isOfflineNow(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function userMessageOf(error: unknown): string {
  return isApiClientError(error) ? error.userMessage : GENERIC_FAILURE;
}

/**
 * Màn `/toi/garmin`: gọi API kết nối Garmin và dựng một trong bốn màn của #31 (hướng dẫn, dán key,
 * đang kiểm tra, kết quả). Key chỉ nằm trong ô nhập (DOM) cho tới lúc gửi, không vào state, URL hay
 * storage; ô mất theo màn dán key ngay khi chuyển sang "Đang kiểm tra".
 */
export function GarminConnectFlow({ scenario }: { scenario?: MockScenario }) {
  const router = useRouter();
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const [step, setStep] = useState<GarminFlowStep>(LOADING);
  const [connection, setConnection] = useState<SourceConnection | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [loadRun, setLoadRun] = useState(0);
  const [pollRun, setPollRun] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const screenRef = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const disconnectButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);

  // Hết phiên: đọc lại phiên để AuthGate đưa về màn đăng nhập.
  const handleUnauthorized = (error: unknown) => {
    if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
  };

  /** Đổi màn do người dùng bấm: con trỏ chuyển tới màn mới. Hỏi lại định kỳ thì không giành focus. */
  const go = (next: GarminFlowStep) => {
    moveFocus.current = true;
    setNotice(null);
    setConfirming(false);
    setStep(next);
  };

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    screenRef.current?.focus();
  }, [step]);

  // Tải trạng thái kết nối khi mở màn và khi bấm "Thử lại".
  useEffect(() => {
    let cancelled = false;
    dataSource.getGarminConnection().then(
      (next) => {
        if (cancelled) return;
        setConnection(next);
        setStep(stepFromScreen(toGarminScreen(next)));
      },
      (error: unknown) => {
        if (cancelled) return;
        if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
        setStep({
          screen: "load-error",
          offline: isApiClientError(error) && error.kind === "network" && isOfflineNow(),
          description: userMessageOf(error),
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [dataSource, loadRun, refresh]);

  // Đang nạp lịch sử hoặc máy chủ đang kiểm tra: hỏi lại sau mỗi GARMIN_POLL_MS, dừng khi rời màn.
  const polling = isPollingStep(step);
  useEffect(() => {
    if (!polling) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      dataSource.getGarminConnection().then(
        (next) => {
          if (cancelled) return;
          setConnection(next);
          setStep((current) => (isPollingStep(current) ? stepFromScreen(toGarminScreen(next)) : current));
          setPollRun((run) => run + 1);
        },
        () => {
          // Lỗi tạm (mất mạng, máy chủ bận): giữ màn hiện tại, hỏi lại ở nhịp sau.
          if (!cancelled) setPollRun((run) => run + 1);
        },
      );
    }, GARMIN_POLL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [polling, pollRun, dataSource]);

  // Mở bước xác nhận: con trỏ tới nút an toàn "Giữ kết nối". Đóng: về nút "Ngắt kết nối Garmin".
  useOnStateChange(confirming, (open) => {
    if (open) keepButton.current?.focus();
    else disconnectButton.current?.focus();
  });

  const submitKey = async ({ apiKey }: { apiKey: string }) => {
    if (isOfflineNow()) {
      // Chưa gửi gì: giữ màn dán key (key còn trong ô) và báo ngoại tuyến.
      setStep({ screen: "form", state: { kind: "offline" } });
      return;
    }
    go({ screen: "checking", waitingForServer: false });
    try {
      const result = await dataSource.connectGarmin({ apiKey });
      setConnection(result.connection);
      go(stepFromCheckResult(result));
    } catch (error) {
      handleUnauthorized(error);
      // Không qua `go`: màn dán key tự đưa con trỏ về ô key (chọn sẵn để dán đè), không để khung màn giành focus.
      setStep({ screen: "form", state: formStateForError(error) });
    }
  };

  const recheck = async () => {
    const previous = step;
    go({ screen: "checking", waitingForServer: false });
    try {
      const result = await dataSource.checkGarminConnection();
      setConnection(result.connection);
      go(stepFromCheckResult(result));
    } catch (error) {
      handleUnauthorized(error);
      go(previous);
      setNotice({ tone: "danger", title: "Chưa kiểm tra được kết nối", description: userMessageOf(error) });
    }
  };

  const disconnect = async () => {
    setDisconnecting(true);
    try {
      await dataSource.disconnectGarmin();
      setConnection(NOT_CONNECTED);
      go({ screen: "guide" });
      setNotice({
        tone: "success",
        title: "Đã ngắt kết nối Garmin",
        description: "Kinetiq đã xoá key và ngừng đồng bộ. Dán key mới bất cứ lúc nào để kết nối lại.",
      });
    } catch (error) {
      handleUnauthorized(error);
      setNotice({ tone: "danger", title: "Chưa ngắt được kết nối", description: userMessageOf(error) });
    } finally {
      setDisconnecting(false);
    }
  };

  const retryLoad = () => {
    go(LOADING);
    setLoadRun((run) => run + 1);
  };

  const reenterKey = () => {
    go({ screen: "form", state: formStateForReentry(connection, step.screen === "result" ? step.state : null) });
  };

  const noticeView = notice ? (
    <AuthNotice tone={notice.tone} title={notice.title} description={notice.description} />
  ) : null;

  let content: ReactNode;
  switch (step.screen) {
    case "loading":
      content = <LoadingState title="Đang tải kết nối Garmin…" layout="page" headingLevel={1} />;
      break;
    case "load-error":
      content = step.offline ? (
        <OfflineState
          layout="page"
          headingLevel={1}
          description="Cần kết nối mạng để xem trạng thái Garmin. Kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại."
          action={
            <Button variant="secondary" size="sm" icon={<RefreshCw />} onClick={retryLoad}>
              Thử lại
            </Button>
          }
        />
      ) : (
        <ErrorState
          layout="page"
          headingLevel={1}
          title="Chưa tải được kết nối Garmin"
          description={step.description}
          onRetry={retryLoad}
        />
      );
      break;
    case "guide":
      content = (
        <>
          {noticeView}
          <GarminKeyGuide
            onContinue={() => go({ screen: "form", state: formStateForReentry(connection, null) })}
            onCancel={() => router.push("/toi")}
          />
        </>
      );
      break;
    case "form":
      content = (
        <GarminKeyForm
          state={step.state}
          onSubmit={(request) => void submitKey(request)}
          onShowGuide={() => go({ screen: "guide" })}
        />
      );
      break;
    case "checking":
      content = <GarminChecking />;
      break;
    case "result": {
      const retryAt = retryMomentText(step);
      content = (
        <>
          {noticeView}
          <GarminConnectResult
            state={step.state}
            onDone={() => router.push("/")}
            onReenterKey={reenterKey}
            onRetryCheck={() => void recheck()}
          />
          {retryAt ? <p className="text-footnote text-text-muted">Garmin cho kiểm tra lại từ {retryAt}.</p> : null}
          {step.state.kind === "connected" ? <GarminHistorySection dataSource={dataSource} /> : null}
          {connection && connection.status !== "not_connected" ? (
            <section
              aria-labelledby="quan-ly-garmin"
              className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface p-4"
            >
              <h2 id="quan-ly-garmin" className="text-headline text-text">
                Quản lý kết nối
              </h2>
              {connection.lastCheckedAt ? (
                <p className="text-footnote text-text-muted">
                  Kiểm tra lần cuối {formatSyncMoment(connection.lastCheckedAt)}
                </p>
              ) : null}
              {connection.status === "active" ? (
                <Button variant="secondary" className="w-full" icon={<RefreshCw />} onClick={() => void recheck()}>
                  Kiểm tra kết nối
                </Button>
              ) : null}
              <Button
                ref={disconnectButton}
                variant="ghost"
                className="w-full"
                icon={<Unplug />}
                aria-expanded={confirming}
                onClick={() => setConfirming(true)}
              >
                Ngắt kết nối Garmin
              </Button>
              {confirming ? (
                <div
                  role="group"
                  aria-label="Xác nhận ngắt kết nối Garmin"
                  className="flex min-w-0 animate-fade-in flex-col gap-3 rounded-md bg-surface-raised p-3"
                >
                  <p className="text-footnote text-text">
                    Ngắt kết nối Garmin? Kinetiq xoá key đã lưu và ngừng đồng bộ. Muốn kết nối lại, bạn cần dán
                    key Personal API một lần nữa.
                  </p>
                  <div className="flex min-w-0 flex-wrap gap-2">
                    <Button
                      variant="danger"
                      size="sm"
                      icon={<Unplug />}
                      loading={disconnecting}
                      loadingText="Đang ngắt…"
                      onClick={() => void disconnect()}
                    >
                      Ngắt kết nối
                    </Button>
                    <Button
                      ref={keepButton}
                      variant="ghost"
                      size="sm"
                      disabled={disconnecting}
                      onClick={() => setConfirming(false)}
                    >
                      Giữ kết nối
                    </Button>
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}
        </>
      );
      break;
    }
  }

  return (
    // Màn nhận focus khi đổi để người dùng bàn phím và VoiceOver bắt đầu từ đầu màn mới.
    <div ref={screenRef} tabIndex={-1} className="flex min-w-0 flex-col gap-6 outline-none">
      {content}
    </div>
  );
}
