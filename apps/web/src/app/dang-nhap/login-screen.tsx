"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { LoginForm, type LoginCredentials, type LoginFormState } from "@/components/auth/login-form";
import { getPasskeyClient, type PasskeySignInResult } from "@/lib/auth/passkey";
import { useSession } from "@/lib/auth/session-context";
import { loginStateForFailure, loginStateForPasskey } from "./login-state";

const IDLE: LoginFormState = { kind: "idle" };
const SUBMITTING: LoginFormState = { kind: "submitting" };
const PASSKEY_PENDING: LoginFormState = { kind: "passkey-pending" };
const OFFLINE: LoginFormState = { kind: "offline" };
const UNAVAILABLE: LoginFormState = { kind: "unavailable" };
const SESSION_EXPIRED: LoginFormState = { kind: "session-expired" };

/** Yêu cầu passkey chạy nền cho gợi ý trong ô email; huỷ được bằng `controller`. */
type ConditionalRequest = { controller: AbortController; done: Promise<void> };

/**
 * Màn đăng nhập: nối `LoginForm` với lớp client auth. Đăng nhập xong chỉ cập nhật phiên;
 * `AuthGate` quyết định đi đâu (`tiep`, `/` hoặc `/doi-mat-khau`), nên chỉ có một nơi chuyển hướng.
 */
export function LoginScreen({ sessionExpired }: { sessionExpired: boolean }) {
  const { signIn, refresh } = useSession();
  const [state, setState] = useState<LoginFormState>(sessionExpired ? SESSION_EXPIRED : IDLE);
  const conditional = useRef<ConditionalRequest | null>(null);

  // Mất mạng thì báo ngay; có mạng lại thì bỏ thông báo ngoại tuyến.
  useEffect(() => {
    const onOffline = () => setState(OFFLINE);
    const onOnline = () => setState((current) => (current.kind === "offline" ? IDLE : current));
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  /** Passkey đã tạo phiên: đọc `GET /api/me` để AuthGate chuyển hướng như đăng nhập email. */
  const finishPasskey = async (result: PasskeySignInResult): Promise<"done" | "retry"> => {
    if (result.kind === "aborted") return "done";
    if (result.kind === "signed-in") {
      const session = await refresh();
      if (session.kind === "authenticated") return "done";
      setState(session.kind === "offline" ? OFFLINE : UNAVAILABLE);
      return "retry";
    }
    setState(loginStateForPasskey(result));
    return "retry";
  };

  // Gợi ý passkey trong ô email (Safari: thanh QuickType) nếu trình duyệt hỗ trợ. Tăng
  // `conditionalRun` để mở lại yêu cầu nền sau khi bấm nút passkey mà không đăng nhập được. Yêu cầu
  // nền tự thất bại thì chỉ báo lỗi, không tự mở lại, để không lặp gọi máy chủ.
  const [conditionalRun, setConditionalRun] = useState(0);
  const onConditionalResult = useEffectEvent(async (result: PasskeySignInResult) => {
    // Trình duyệt không chạy được gợi ý nền (ví dụ máy không có authenticator nền tảng) không có nghĩa
    // là thiết bị không hỗ trợ passkey: người dùng chưa bấm gì, nên giữ thông báo đang hiện (như
    // "Phiên đăng nhập đã hết") và để nút passkey quyết định khi được bấm. Vì cùng lý do, trình duyệt
    // từ chối yêu cầu nền (`NotAllowedError`) cũng không phải người dùng vừa huỷ.
    if (result.kind === "unsupported" || result.kind === "cancelled") return;
    await finishPasskey(result);
  });

  useEffect(() => {
    const passkey = getPasskeyClient();
    const controller = new AbortController();
    const done = (async () => {
      if (!(await passkey.isConditionalAvailable()) || controller.signal.aborted) return;
      const result = await passkey.signIn({ conditional: true, signal: controller.signal });
      if (!controller.signal.aborted) await onConditionalResult(result);
    })();
    conditional.current = { controller, done };
    // Rời trang thì huỷ yêu cầu nền.
    return () => {
      controller.abort();
      if (conditional.current?.controller === controller) conditional.current = null;
    };
  }, [conditionalRun]);

  const stopConditional = async () => {
    const current = conditional.current;
    conditional.current = null;
    if (!current) return;
    current.controller.abort();
    // Chờ yêu cầu cũ kết thúc hẳn, tránh lỗi "request already pending" khi mở hộp thoại passkey.
    await current.done.catch(() => undefined);
  };

  const handleSubmit = async (credentials: LoginCredentials) => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setState(OFFLINE);
      return;
    }
    setState(SUBMITTING);
    const result = await signIn(credentials);
    if (result.kind === "signed-in") return;
    if (result.kind === "rejected" && result.error.error.code === "PASSWORD_CHANGE_REQUIRED") {
      // Máy chủ đã tạo phiên nhưng chặn vì mật khẩu tạm: đọc lại phiên để AuthGate đưa sang /doi-mat-khau.
      const session = await refresh();
      if (session.kind !== "authenticated") setState(session.kind === "offline" ? OFFLINE : UNAVAILABLE);
      return;
    }
    setState(loginStateForFailure(result));
  };

  const handlePasskey = async () => {
    if (state.kind === "passkey-pending" || state.kind === "submitting") return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setState(OFFLINE);
      return;
    }
    setState(PASSKEY_PENDING);
    await stopConditional();
    const result = await getPasskeyClient().signIn();
    if ((await finishPasskey(result)) === "retry") setConditionalRun((run) => run + 1);
  };

  return (
    // Không truyền `onLockExpired`: giữ `locked` khi đồng hồ về 0 để LoginForm hiện "Đã hết thời gian
    // khoá…" và mở lại nút; lần gửi kế tiếp sẽ đổi `state`.
    <LoginForm
      state={state}
      onSubmit={(credentials) => void handleSubmit(credentials)}
      onPasskey={() => void handlePasskey()}
      className="pt-4"
    />
  );
}
