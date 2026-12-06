"use client";

import { LogOut, WifiOff } from "lucide-react";
import { useState } from "react";
import { AuthNotice } from "@/components/auth/auth-notice";
import { AUTH_MESSAGES } from "@/components/auth/auth-messages";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/auth/session-context";

type SignOutState = "idle" | "submitting" | "offline" | "unavailable";

/** Nút "Đăng xuất". Thành công thì `AuthGate` đưa về `/dang-nhap`; lỗi thì giữ phiên và báo. */
export function SignOutButton() {
  const { signOut } = useSession();
  const [state, setState] = useState<SignOutState>("idle");

  const handleClick = async () => {
    setState("submitting");
    const result = await signOut();
    if (result.kind !== "signed-out") setState(result.kind);
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {state === "offline" ? (
        <AuthNotice tone="info" icon={<WifiOff />} title={AUTH_MESSAGES.offlineTitle} description={AUTH_MESSAGES.offlineDescription} />
      ) : null}
      {state === "unavailable" ? <AuthNotice tone="danger" title={AUTH_MESSAGES.unavailable} /> : null}
      <Button
        variant="secondary"
        className="w-full"
        icon={<LogOut />}
        loading={state === "submitting"}
        loadingText="Đang đăng xuất…"
        onClick={() => void handleClick()}
      >
        Đăng xuất
      </Button>
    </div>
  );
}
