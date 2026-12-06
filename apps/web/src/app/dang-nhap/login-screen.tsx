"use client";

import { useEffect, useState } from "react";
import { LoginForm, type LoginCredentials, type LoginFormState } from "@/components/auth/login-form";
import { useSession } from "@/lib/auth/session-context";
import { loginStateForFailure } from "./login-state";

const IDLE: LoginFormState = { kind: "idle" };
const SUBMITTING: LoginFormState = { kind: "submitting" };
const OFFLINE: LoginFormState = { kind: "offline" };
const UNAVAILABLE: LoginFormState = { kind: "unavailable" };
const SESSION_EXPIRED: LoginFormState = { kind: "session-expired" };

/**
 * Màn đăng nhập: nối `LoginForm` với lớp client auth. Đăng nhập xong chỉ cập nhật phiên;
 * `AuthGate` quyết định đi đâu (`tiep`, `/` hoặc `/doi-mat-khau`), nên chỉ có một nơi chuyển hướng.
 */
export function LoginScreen({ sessionExpired }: { sessionExpired: boolean }) {
  const { signIn, refresh } = useSession();
  const [state, setState] = useState<LoginFormState>(sessionExpired ? SESSION_EXPIRED : IDLE);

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

  return (
    <LoginForm
      state={state}
      onSubmit={(credentials) => void handleSubmit(credentials)}
      // Đăng nhập bằng passkey làm ở luồng riêng; nút giữ nguyên nhưng chưa làm gì.
      onPasskey={() => {}}
      onLockExpired={() => setState(IDLE)}
      className="pt-4"
    />
  );
}
