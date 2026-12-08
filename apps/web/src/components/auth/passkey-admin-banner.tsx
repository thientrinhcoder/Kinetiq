"use client";

import { KeyRound, WifiOff } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { dismissPasskeyBanner, getPasskeyClient, isPasskeyBannerDismissed, readDefaultPasskeyName } from "@/lib/auth/passkey";
import { useSession } from "@/lib/auth/session-context";
import { cn } from "@/lib/utils";
import { AUTH_MESSAGES } from "./auth-messages";
import { AuthNotice } from "./auth-notice";
import { PasskeyBanner } from "./passkey-banner";

type BannerAction = "idle" | "adding" | "added" | "cancelled" | "failed" | "offline";

const subscribeNothing = () => () => {};

/** Admin chưa có passkey, máy hỗ trợ passkey và chưa bấm "Để sau" trên máy này (quy tắc 7). */
export function shouldShowPasskeyBanner({
  role,
  hasPasskey,
  supported,
  dismissed,
}: {
  role: string;
  hasPasskey: boolean;
  supported: boolean;
  dismissed: boolean;
}): boolean {
  return role === "admin" && !hasPasskey && supported && !dismissed;
}

/**
 * Banner gợi ý thêm passkey trên màn chính. Bấm "Thêm passkey" đăng ký ngay trên máy này; thêm xong
 * đọc lại phiên nên `hasPasskey` thành `true` và banner tự ẩn. "Để sau" lưu ở localStorage theo user id.
 */
export function PasskeyAdminBanner({ className }: { className?: string }) {
  const { session, refresh } = useSession();
  const passkey = getPasskeyClient();
  const supported = useSyncExternalStore(subscribeNothing, () => passkey.isSupported(), () => false);
  const [action, setAction] = useState<BannerAction>("idle");
  const [dismissedId, setDismissedId] = useState<string | null>(null);

  if (session.status !== "authenticated") return null;
  const { user } = session;
  const visible = shouldShowPasskeyBanner({
    role: user.role,
    hasPasskey: user.hasPasskey,
    supported,
    dismissed: dismissedId === user.id || isPasskeyBannerDismissed(user.id),
  });

  const handleAdd = async () => {
    if (action === "adding") return;
    if (navigator.onLine === false) {
      setAction("offline");
      return;
    }
    setAction("adding");
    const result = await passkey.add(readDefaultPasskeyName());
    if (result.kind === "added") {
      setAction("added");
      await refresh();
      return;
    }
    setAction(result.kind === "cancelled" ? "cancelled" : result.kind === "offline" ? "offline" : "failed");
  };

  const handleDismiss = () => {
    dismissPasskeyBanner(user.id);
    setDismissedId(user.id);
  };

  const notice =
    action === "added" ? (
      <AuthNotice tone="success" title="Đã thêm passkey. Lần sau bạn có thể đăng nhập bằng Face ID hoặc Touch ID." />
    ) : visible && action === "cancelled" ? (
      <AuthNotice tone="info" icon={<KeyRound />} title={AUTH_MESSAGES.passkeyAddCancelled} />
    ) : visible && action === "failed" ? (
      <AuthNotice tone="danger" title={AUTH_MESSAGES.passkeyAddFailed} />
    ) : visible && action === "offline" ? (
      <AuthNotice tone="info" icon={<WifiOff />} title={AUTH_MESSAGES.offlineTitle} description={AUTH_MESSAGES.offlineDescription} />
    ) : null;

  if (!visible && !notice) return null;
  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      {visible ? <PasskeyBanner adding={action === "adding"} onAdd={() => void handleAdd()} onDismiss={handleDismiss} /> : null}
      {notice}
    </div>
  );
}
