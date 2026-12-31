"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";

export type Loaded<T> = { status: "loading" } | { status: "error" } | { status: "ready"; value: T };

/** Tải một phần dữ liệu khi mở trang; `reload` cho nút Thử lại, `set` để thay bằng phản hồi của lệnh ghi. */
export function useLoaded<T>(load: () => Promise<T>) {
  const [state, setState] = useState<Loaded<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const checkSession = useCheckSession();
  const start = useEffectEvent(load);
  const onError = useEffectEvent(checkSession);

  useEffect(() => {
    let cancelled = false;
    start().then(
      (value) => {
        if (!cancelled) setState({ status: "ready", value });
      },
      (error: unknown) => {
        if (cancelled) return;
        onError(error);
        setState({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }, []);
  const set = useCallback((value: T) => setState({ status: "ready", value }), []);
  return { state, reload, set };
}

/** 401 ở bất kỳ lời gọi nào: kiểm lại phiên để bộ chặn tuyến đưa về đăng nhập. */
export function useCheckSession(): (error: unknown) => void {
  const { refresh } = useSession();
  return (error) => {
    if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
  };
}
