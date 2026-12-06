"use client";

import { useState } from "react";
import {
  AdminResetPasswordCard,
  type AdminResetPasswordState,
  type AdminResetPasswordValues,
} from "@/components/auth/admin-reset-password-card";
import {
  ChangePasswordCard,
  type ChangePasswordState,
  type ChangePasswordValues,
} from "@/components/auth/change-password-card";
import { adminResetFailureKind, resetMemberPassword } from "@/lib/auth/admin";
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

const RESET_STATES = {
  idle: { kind: "idle" },
  submitting: { kind: "submitting" },
  "member-not-found": { kind: "member-not-found" },
  "cannot-reset-own-password": { kind: "cannot-reset-own-password" },
  "weak-password": { kind: "weak-password" },
  forbidden: { kind: "forbidden" },
  offline: { kind: "offline" },
  unavailable: { kind: "unavailable" },
} as const satisfies Record<string, AdminResetPasswordState>;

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

/** Khối Admin đặt mật khẩu tạm cho thành viên (quy tắc 8). Chỉ dựng cho Admin. */
export function PasswordResetSection() {
  const { refresh } = useSession();
  const [state, setState] = useState<AdminResetPasswordState>(RESET_STATES.idle);

  const handleSubmit = async (values: AdminResetPasswordValues) => {
    if (isOffline()) {
      setState(RESET_STATES.offline);
      return;
    }
    setState(RESET_STATES.submitting);
    const result = await resetMemberPassword(values);
    if (result.kind === "reset") {
      setState({ kind: "success", email: result.email });
      return;
    }
    const failure = adminResetFailureKind(result);
    if (failure === "session-ended") {
      await refresh();
      return;
    }
    setState(RESET_STATES[failure]);
  };

  return <AdminResetPasswordCard state={state} onSubmit={(values) => void handleSubmit(values)} />;
}

/** Các khối mật khẩu của `/toi`: đổi mật khẩu cho mọi người, đặt lại cho thành viên chỉ với Admin. */
export function PasswordSections() {
  const { session } = useSession();
  if (session.status !== "authenticated") return null;
  const { user } = session;
  return (
    <>
      <PasswordChangeSection email={user.email} />
      {user.role === "admin" ? <PasswordResetSection /> : null}
    </>
  );
}
