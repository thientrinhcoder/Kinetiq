"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PasskeyCard, type PasskeyCardState, type PasskeyItem } from "@/components/auth/passkey-card";
import { ErrorState, LoadingState, OfflineState } from "@/components/states";
import {
  getPasskeyClient,
  readDefaultPasskeyName,
  type PasskeyAddResult,
  type PasskeyListResult,
  type PasskeyRemoveResult,
} from "@/lib/auth/passkey";
import { useSession } from "@/lib/auth/session-context";

type ListState =
  | { status: "loading" }
  | { status: "ready"; passkeys: PasskeyItem[] }
  | { status: "offline" }
  | { status: "error" };

const IDLE: PasskeyCardState = { kind: "idle" };
const UNSUPPORTED: PasskeyCardState = { kind: "unsupported" };

const subscribeNothing = () => () => {};

function toListState(result: PasskeyListResult): ListState {
  if (result.kind === "listed") return { status: "ready", passkeys: result.passkeys };
  return result.kind === "offline" ? { status: "offline" } : { status: "error" };
}

/** Kết quả thêm passkey (trừ thành công) → trạng thái của `PasskeyCard`. */
export function cardStateForAdd(result: Exclude<PasskeyAddResult, { kind: "added" }>): PasskeyCardState {
  switch (result.kind) {
    case "cancelled":
      return { kind: "add-cancelled" };
    case "unsupported":
      return { kind: "unsupported" };
    case "offline":
      return { kind: "offline" };
    default:
      return { kind: "add-failed" };
  }
}

/**
 * Kết quả xoá passkey (trừ thành công) → trạng thái của `PasskeyCard`. `LAST_PASSKEY`: thành viên định
 * xoá passkey cuối cùng, cách đăng nhập duy nhất của họ (quy tắc 7).
 */
export function cardStateForRemove(result: Exclude<PasskeyRemoveResult, { kind: "removed" }>): PasskeyCardState {
  if (result.kind === "offline") return { kind: "offline" };
  if (result.kind === "rejected" && result.error.error.code === "LAST_PASSKEY") return { kind: "last-passkey" };
  return { kind: "delete-failed" };
}

/**
 * Khối "Passkey" của `/toi`: liệt kê, thêm (đặt tên theo thiết bị), xoá có bước xác nhận. Sau mỗi
 * thay đổi đọc lại `GET /api/me` để `hasPasskey` trong phiên đúng (banner Admin dựa vào nó).
 */
export function PasskeySection({ className }: { className?: string }) {
  const { session, refresh } = useSession();
  const passkey = getPasskeyClient();
  // Thành viên không có mật khẩu: xoá passkey là mất một cách đăng nhập, không có mật khẩu dự phòng.
  const hasPassword = session.status === "authenticated" && session.user.role === "admin";
  // Máy chủ không biết trình duyệt có WebAuthn không: khi dựng trên máy chủ coi như có.
  const supported = useSyncExternalStore(subscribeNothing, () => passkey.isSupported(), () => true);
  const [list, setList] = useState<ListState>({ status: "loading" });
  const [action, setAction] = useState<PasskeyCardState>(IDLE);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loadRun, setLoadRun] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    void passkey.list().then((result) => {
      if (cancelled) return;
      setList(toListState(result));
      setRetrying(false);
    });
    return () => {
      cancelled = true;
    };
  }, [passkey, loadRun]);

  const reload = async () => {
    const result = await passkey.list();
    setList(toListState(result));
  };

  const handleAdd = async () => {
    if (action.kind === "adding") return;
    if (navigator.onLine === false) {
      setAction({ kind: "offline" });
      return;
    }
    setAction({ kind: "adding" });
    const result = await passkey.add(readDefaultPasskeyName());
    if (result.kind !== "added") {
      setAction(cardStateForAdd(result));
      return;
    }
    setAction(IDLE);
    await Promise.all([reload(), refresh()]);
  };

  const handleDelete = async (id: string) => {
    if (navigator.onLine === false) {
      setAction({ kind: "offline" });
      return;
    }
    setDeletingId(id);
    setAction(IDLE);
    const result = await passkey.remove(id);
    setDeletingId(null);
    if (result.kind !== "removed") {
      setAction(cardStateForRemove(result));
      return;
    }
    setList((current) =>
      current.status === "ready" ? { status: "ready", passkeys: current.passkeys.filter((item) => item.id !== id) } : current,
    );
    addButton.current?.focus();
    await refresh();
  };

  const retry = () => {
    setRetrying(true);
    setLoadRun((run) => run + 1);
  };

  switch (list.status) {
    case "loading":
      return <LoadingState title="Đang tải passkey…" headingLevel={2} className={className} />;
    case "offline":
      return (
        <OfflineState
          headingLevel={2}
          description="Cần kết nối mạng để xem passkey. Kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại."
          className={className}
        />
      );
    case "error":
      return (
        <ErrorState
          headingLevel={2}
          title="Chưa tải được danh sách passkey"
          description="Máy chủ Kinetiq chưa phản hồi. Hãy thử lại sau ít phút."
          onRetry={retry}
          retrying={retrying}
          className={className}
        />
      );
    case "ready":
      return (
        <PasskeyCard
          passkeys={list.passkeys}
          state={supported ? action : UNSUPPORTED}
          deletingId={deletingId}
          onAdd={() => void handleAdd()}
          onDelete={(id) => void handleDelete(id)}
          addButtonRef={addButton}
          hasPassword={hasPassword}
          className={className}
        />
      );
  }
}
