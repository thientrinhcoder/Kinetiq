"use client";

import { useState } from "react";
import {
  ChangePasswordCard,
  type ChangePasswordState,
  type ChangePasswordValues,
} from "@/components/auth/change-password-card";
import { changePassword, changePasswordFailureKind } from "@/lib/auth/password";
import { useSession } from "@/lib/auth/session-context";

/** Mỗi trạng thái một đối tượng cố định: biểu mẫu so tham chiếu để biết trạng thái vừa đổi. */
const CHANGE_STATES = {
  idle: { kind: "idle" },
  submitting: { kind: "submitting" },
  success: { kind: "success" },
  "wrong-current-password": { kind: "wrong-current-password" },
  "weak-password": { kind: "weak-password" },
  "same-password": { kind: "same-password" },
  offline: { kind: "offline" },
  unavailable: { kind: "unavailable" },
} as const satisfies Record<string, ChangePasswordState>;

function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/** Khối "Đổi mật khẩu" trong `/toi`. Thành công thì mọi phiên khác bị đăng xuất. */
export function PasswordChangeSection({ email }: { email: string }) {
  const { refresh } = useSession();
  const [state, setState] = useState<ChangePasswordState>(CHANGE_STATES.idle);

  const handleSubmit = async (values: ChangePasswordValues) => {
    if (isOffline()) {
      setState(CHANGE_STATES.offline);
      return;
    }
    setState(CHANGE_STATES.submitting);
    const result = await changePassword(values);
    if (result.kind === "changed") {
      setState(CHANGE_STATES.success);
      return;
    }
    const failure = changePasswordFailureKind(result);
    if (failure === "session-ended") {
      await refresh();
      return;
    }
    setState(CHANGE_STATES[failure]);
  };

  return <ChangePasswordCard state={state} email={email} onSubmit={(values) => void handleSubmit(values)} />;
}

/**
 * Khối mật khẩu của `/toi`: chỉ Admin có mật khẩu (quy tắc 4, 10). Thành viên đăng nhập bằng passkey
 * nên không thấy mục này.
 */
export function PasswordSections() {
  const { session } = useSession();
  if (session.status !== "authenticated" || session.user.role !== "admin") return null;
  return <PasswordChangeSection email={session.user.email} />;
}
