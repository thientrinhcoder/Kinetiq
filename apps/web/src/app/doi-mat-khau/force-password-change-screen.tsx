"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ForcePasswordChangeForm,
  type ForcePasswordChangeState,
} from "@/components/auth/force-password-change-form";
import { changePassword, changePasswordFailureKind } from "@/lib/auth/password";
import { CHANGE_PASSWORD_PATH, NEXT_PARAM, sanitizeNextPath } from "@/lib/auth/route-guard";
import { useSession } from "@/lib/auth/session-context";

/** Mỗi trạng thái một đối tượng cố định: biểu mẫu so tham chiếu để biết trạng thái vừa đổi. */
const STATES = {
  idle: { kind: "idle" },
  submitting: { kind: "submitting" },
  "wrong-current-password": { kind: "wrong-current-password" },
  "weak-password": { kind: "weak-password" },
  "same-password": { kind: "same-password" },
  offline: { kind: "offline" },
  unavailable: { kind: "unavailable" },
} as const satisfies Record<string, ForcePasswordChangeState>;

/** Đường đi tiếp sau khi đổi xong: `tiep` nếu là đường nội bộ hợp lệ, ngược lại `/`. */
export function nextPathAfterChange(search: string): string {
  const next = sanitizeNextPath(new URLSearchParams(search).get(NEXT_PARAM));
  return next && next !== CHANGE_PASSWORD_PATH ? next : "/";
}

/**
 * Màn `/doi-mat-khau`: người dùng đăng nhập bằng mật khẩu tạm Admin đặt phải đổi mật khẩu trước khi
 * dùng tiếp. `AuthGate` đã chặn người chưa đăng nhập; ai không cần đổi thì về `/toi`.
 */
export function ForcePasswordChangeScreen() {
  const router = useRouter();
  const { session, refresh, signOut } = useSession();
  const [state, setState] = useState<ForcePasswordChangeState>(STATES.idle);
  // Đổi xong, phiên đọc lại có `mustChangePassword: false`; lúc đó đi theo `tiep`, không về `/toi`.
  const [changed, setChanged] = useState(false);
  const user = session.status === "authenticated" ? session.user : null;
  const mustChange = user?.mustChangePassword ?? false;

  useEffect(() => {
    if (user && !mustChange && !changed) router.replace("/toi");
  }, [router, user, mustChange, changed]);

  const handleSubmit = async ({ currentPassword = "", newPassword }: { currentPassword?: string; newPassword: string }) => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setState(STATES.offline);
      return;
    }
    setState(STATES.submitting);
    const result = await changePassword({ currentPassword, newPassword });
    if (result.kind === "changed") {
      setChanged(true);
      await refresh();
      router.replace(nextPathAfterChange(window.location.search));
      return;
    }
    const failure = changePasswordFailureKind(result);
    if (failure === "session-ended") {
      await refresh();
      return;
    }
    setState(STATES[failure]);
  };

  if (!user || (!mustChange && !changed)) return null;

  return (
    <ForcePasswordChangeForm
      state={state}
      email={user.email}
      requireCurrentPassword
      onSubmit={(values) => void handleSubmit(values)}
      onSignOut={() => void signOut()}
      className="pt-4"
    />
  );
}
