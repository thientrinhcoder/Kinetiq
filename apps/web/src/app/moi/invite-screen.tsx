"use client";

import type { SessionUser } from "@kinetiq/contracts";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { InvitePasskeyStep, InviteProblem, type InvitePasskeyStatus } from "@/components/auth/invite-steps";
import { LoadingState } from "@/components/states";
import { acceptInvite, clearInviteHash, readInviteToken } from "@/lib/auth/invite";
import { getPasskeyClient, readDefaultPasskeyName, type PasskeyAddResult } from "@/lib/auth/passkey";
import { needsPasskey, type SessionState } from "@/lib/auth/route-guard";
import { useSession } from "@/lib/auth/session-context";
import type { AcceptInviteResult } from "@/lib/auth/types";

/** Màn đang hiện của `/moi`. */
export type InviteView =
  | { kind: "opening" }
  | { kind: "invalid" }
  /** Chưa gửi được mã (mất mạng, máy chủ lỗi): giữ mã trong bộ nhớ để thử lại. */
  | { kind: "offline" }
  | { kind: "unavailable" }
  /** `fromInvite`: vừa mở link (có thể đã có passkey trên máy khác, cho bỏ qua). */
  | { kind: "passkey"; user: SessionUser; fromInvite: boolean }
  /** Không còn việc gì ở đây: về trang chủ, `AuthGate` lo phần còn lại. */
  | { kind: "leave" };

/** Kết quả mở link → màn kế, trước khi đọc lại phiên. */
export function viewForAcceptFailure(result: Exclude<AcceptInviteResult, { kind: "accepted" }>): InviteView {
  if (result.kind === "offline") return { kind: "offline" };
  if (result.kind === "rejected" && result.error.error.code === "INVITE_INVALID") return { kind: "invalid" };
  return { kind: "unavailable" };
}

/**
 * Mở `/moi` không kèm mã (quay lại trang, tải lại sau khi mã đã bị xoá khỏi địa chỉ, `AuthGate` đưa tới):
 * thành viên chưa có passkey làm tiếp bước tạo passkey; người đã đăng nhập xong thì đi; chưa đăng nhập
 * thì không có link nào để mở.
 */
export function viewWithoutToken(session: SessionState): InviteView | null {
  switch (session.status) {
    case "loading":
      return null;
    case "authenticated":
      return needsPasskey(session.user) ? { kind: "passkey", user: session.user, fromInvite: false } : { kind: "leave" };
    case "anonymous":
      return { kind: "invalid" };
    case "offline":
      return { kind: "offline" };
    case "unavailable":
      return { kind: "unavailable" };
  }
}

/** Kết quả tạo passkey (trừ thành công) → trạng thái nút **Tạo passkey**. */
export function statusForAdd(result: Exclude<PasskeyAddResult, { kind: "added" }>): InvitePasskeyStatus {
  switch (result.kind) {
    case "cancelled":
      return { kind: "cancelled" };
    case "unsupported":
      return { kind: "unsupported" };
    case "offline":
      return { kind: "offline" };
    default:
      return { kind: "failed" };
  }
}

const IDLE: InvitePasskeyStatus = { kind: "idle" };

/**
 * Trang `/moi#<mã>` (quy tắc 8): đọc mã từ `#`, xoá ngay khỏi địa chỉ, gửi `POST /api/auth/invite/accept`
 * đúng một lần, rồi dẫn thành viên tạo passkey. Tạo xong thì về trang chủ.
 */
export function InviteScreen() {
  const router = useRouter();
  const { session, refresh, signOut } = useSession();
  // Đọc mã một lần khi dựng ở trình duyệt (`null`: không có mã). Dựng trên máy chủ thì chưa biết; cả hai
  // trường hợp lần dựng đầu đều hiện "Đang mở link mời…" nên không lệch khi hydrate.
  const [token, setToken] = useState<string | null>(() =>
    typeof window === "undefined" ? null : readInviteToken(window.location.hash),
  );
  const [view, setView] = useState<InviteView>({ kind: "opening" });
  const [status, setStatus] = useState<InvitePasskeyStatus>(IDLE);
  const [retrying, setRetrying] = useState(false);
  // StrictMode chạy effect hai lần: mã chỉ được gửi một lần, nếu không lượt hai nhận INVITE_INVALID.
  const started = useRef(false);

  /** Gửi mã rồi đọc lại phiên; trả màn kế. */
  const open = async (value: string): Promise<InviteView> => {
    const result = await acceptInvite(value);
    if (result.kind !== "accepted") return viewForAcceptFailure(result);
    const current = await refresh();
    if (current.kind === "authenticated") return { kind: "passkey", user: current.user, fromInvite: true };
    return current.kind === "offline" ? { kind: "offline" } : { kind: "unavailable" };
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    clearInviteHash();
    if (token) void open(token).then(setView);
    // Chỉ chạy một lần khi vào trang: mã dùng được đúng một lần.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Trang đang mở mà dán link mới vào cùng tab: trình duyệt chỉ đổi phần `#`, không tải lại trang.
  useEffect(() => {
    const onHashChange = () => {
      const value = readInviteToken(window.location.hash);
      if (!value) return;
      clearInviteHash();
      setToken(value);
      setStatus(IDLE);
      setView({ kind: "opening" });
      void open(value).then(setView);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
    // `open` đọc `refresh` ổn định của SessionProvider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Không có mã: quyết định theo phiên hiện tại.
  const fallback = token === null && view.kind === "opening" ? viewWithoutToken(session) : null;
  const shown = fallback ?? view;

  useEffect(() => {
    if (shown.kind === "leave") router.replace("/");
  }, [router, shown.kind]);

  const retry = async () => {
    setRetrying(true);
    try {
      if (token) setView(await open(token));
      else {
        const current = await refresh();
        if (current.kind === "anonymous") setView({ kind: "invalid" });
      }
    } finally {
      setRetrying(false);
    }
  };

  const create = async () => {
    if (status.kind === "adding") return;
    if (navigator.onLine === false) {
      setStatus({ kind: "offline" });
      return;
    }
    setStatus({ kind: "adding" });
    const result = await getPasskeyClient().add(readDefaultPasskeyName());
    if (result.kind !== "added") {
      setStatus(statusForAdd(result));
      return;
    }
    await refresh();
    router.replace("/");
  };

  switch (shown.kind) {
    case "opening":
    case "leave":
      return <LoadingState layout="page" title="Đang mở link mời…" />;
    case "invalid":
      return <InviteProblem kind="invalid" className="pt-4" />;
    case "offline":
    case "unavailable":
      return <InviteProblem kind={shown.kind} onRetry={() => void retry()} retrying={retrying} className="pt-4" />;
    case "passkey":
      return (
        <InvitePasskeyStep
          name={shown.user.name}
          status={getPasskeyClient().isSupported() ? status : { kind: "unsupported" }}
          canSkip={shown.fromInvite && shown.user.hasPasskey}
          onCreate={() => void create()}
          onSkip={() => router.replace("/")}
          onSignOut={() =>
            void signOut().then((result) => {
              if (result.kind === "signed-out") router.replace("/dang-nhap");
            })
          }
          className="pt-4"
        />
      );
  }
}
