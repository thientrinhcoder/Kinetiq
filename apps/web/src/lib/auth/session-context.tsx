"use client";

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { clearInsightMarks } from "@/lib/today/insight-marks";
import { getAuthClient } from "./index";
import type { SessionState } from "./route-guard";
import type { AuthClient, EmailCredentials, SessionResult, SignInResult, SignOutResult } from "./types";

export interface SessionContextValue {
  session: SessionState;
  /** Kiểm lại phiên (nút "Thử lại", app quay về từ nền). */
  refresh: () => Promise<SessionResult>;
  signIn: (credentials: EmailCredentials) => Promise<SignInResult>;
  signOut: () => Promise<SignOutResult>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

function toState(result: SessionResult, previous: SessionState): SessionState {
  switch (result.kind) {
    case "authenticated":
      return { status: "authenticated", user: result.user };
    case "anonymous":
      // Đang đăng nhập mà máy chủ báo không còn phiên: phiên đã hết hạn hoặc bị thu hồi.
      return previous.status === "authenticated" ? { status: "anonymous", reason: "expired" } : { status: "anonymous" };
    case "offline":
      return { status: "offline" };
    case "unavailable":
      return { status: "unavailable" };
  }
}

/** Giữ phiên đăng nhập cho cả app. Gắn một lần trong layout gốc. */
export function SessionProvider({ children, client }: { children: ReactNode; client?: AuthClient }) {
  const auth = client ?? getAuthClient();
  const [session, setSession] = useState<SessionState>({ status: "loading" });
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  // Kết quả AI còn giữ trong tab là của người vừa dùng: hết phiên hoặc đổi người thì quên. Cùng người tải lại trang thì giữ.
  const lastUserRef = useRef<string | null>(null);
  const forgetPreviousUser = useCallback((result: SessionResult) => {
    if (result.kind !== "authenticated" && result.kind !== "anonymous") return;
    const userId = result.kind === "authenticated" ? result.user.id : null;
    const last = lastUserRef.current;
    if (userId === null || (last !== null && last !== userId)) clearInsightMarks();
    lastUserRef.current = userId;
  }, []);

  const refresh = useCallback(async () => {
    const result = await auth.getSession();
    forgetPreviousUser(result);
    setSession((previous) => toState(result, previous));
    return result;
  }, [auth, forgetPreviousUser]);

  useEffect(() => {
    let cancelled = false;
    void auth.getSession().then((result) => {
      if (cancelled) return;
      forgetPreviousUser(result);
      setSession((previous) => toState(result, previous));
    });
    return () => {
      cancelled = true;
    };
  }, [auth, forgetPreviousUser]);

  // iOS giữ PWA ở nền nhiều ngày; quay lại thì kiểm phiên vì có thể đã hết hoặc bị thu hồi.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && sessionRef.current.status === "authenticated") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  const signIn = useCallback(
    async (credentials: EmailCredentials) => {
      const result = await auth.signIn(credentials);
      if (result.kind === "signed-in") {
        clearInsightMarks();
        lastUserRef.current = result.user.id;
        setSession({ status: "authenticated", user: result.user });
      }
      return result;
    },
    [auth],
  );

  const signOut = useCallback(async () => {
    const result = await auth.signOut();
    if (result.kind === "signed-out") {
      clearInsightMarks();
      lastUserRef.current = null;
      setSession({ status: "anonymous", reason: "signed-out" });
    }
    return result;
  }, [auth]);

  const value = useMemo(() => ({ session, refresh, signIn, signOut }), [session, refresh, signIn, signOut]);
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionContextValue {
  const value = use(SessionContext);
  if (!value) throw new Error("useSession cần nằm trong <SessionProvider>.");
  return value;
}
