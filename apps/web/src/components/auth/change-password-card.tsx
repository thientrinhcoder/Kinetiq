"use client";

import { KeySquare, WifiOff } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { AUTH_MESSAGES } from "./auth-messages";
import { AuthNotice } from "./auth-notice";
import {
  errorsFromNewPasswordState,
  NewPasswordFields,
  UsernameHint,
  validateNewPassword,
  type NewPasswordErrors,
} from "./new-password-fields";
import { PasswordField } from "./password-field";
import { useOnStateChange } from "./use-on-state-change";

/**
 * Trạng thái khối đổi mật khẩu trong `/toi`. `wrong-current-password` khi máy chủ từ chối mật khẩu
 * hiện tại; `success` xoá ba ô và hiện lời xác nhận.
 */
export type ChangePasswordState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "wrong-current-password" }
  | { kind: "weak-password" }
  /** Mật khẩu mới trùng mật khẩu hiện tại. */
  | { kind: "same-password" }
  | { kind: "mismatch" }
  | { kind: "success" }
  | { kind: "offline" }
  /** Máy chủ lỗi hoặc trả lỗi không nhận ra. */
  | { kind: "unavailable" };

export type ChangePasswordValues = { currentPassword: string; newPassword: string };

export type ChangePasswordCardProps = {
  state?: ChangePasswordState;
  /** Email đang đăng nhập; dùng cho ô tên đăng nhập ẩn của trình quản lý mật khẩu. */
  email?: string;
  onSubmit: (values: ChangePasswordValues) => void;
  /** Giá trị ban đầu; chỉ trang thử dùng. */
  defaultValues?: { currentPassword?: string; newPassword?: string; confirmPassword?: string };
  className?: string;
};

type Errors = NewPasswordErrors & { currentPassword?: string };

const IDLE: ChangePasswordState = { kind: "idle" };

function errorsFromState(kind: ChangePasswordState["kind"]): Errors {
  if (kind === "wrong-current-password") return { currentPassword: AUTH_MESSAGES.currentPasswordWrong };
  return errorsFromNewPasswordState(kind);
}

/** Khối "Đổi mật khẩu" trong `/toi`: mật khẩu hiện tại, mật khẩu mới, nhập lại. */
export function ChangePasswordCard({ state = IDLE, email, onSubmit, defaultValues, className }: ChangePasswordCardProps) {
  const id = useId();
  const currentRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const [currentPassword, setCurrentPassword] = useState(defaultValues?.currentPassword ?? "");
  const [newPassword, setNewPassword] = useState(defaultValues?.newPassword ?? "");
  const [confirmPassword, setConfirmPassword] = useState(defaultValues?.confirmPassword ?? "");
  const [errors, setErrors] = useState<Errors>(() => errorsFromState(state.kind));
  const [shownState, setShownState] = useState(state);
  const submitting = state.kind === "submitting";

  // Đồng bộ lỗi theo `state` trong lúc dựng; thành công thì xoá cả ba ô.
  if (shownState !== state) {
    setShownState(state);
    setErrors(errorsFromState(state.kind));
    if (state.kind === "success") {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
  }

  useOnStateChange(state, (next) => {
    if (next.kind === "wrong-current-password") currentRef.current?.focus();
    if (next.kind === "weak-password" || next.kind === "same-password") newRef.current?.focus();
    if (next.kind === "mismatch") confirmRef.current?.focus();
  });

  const clearError = (field: keyof Errors) => {
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const next: Errors = {
      currentPassword: currentPassword ? undefined : AUTH_MESSAGES.currentPasswordRequired,
      ...validateNewPassword(newPassword, confirmPassword),
    };
    setErrors(next);
    if (next.currentPassword) currentRef.current?.focus();
    else if (next.newPassword) newRef.current?.focus();
    else if (next.confirmPassword) confirmRef.current?.focus();
    else onSubmit({ currentPassword, newPassword });
  };

  return (
    <Card className={cn("gap-4", className)}>
      <form noValidate aria-labelledby={`${id}-tieu-de`} aria-busy={submitting || undefined} onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-raised text-text-muted [&_svg]:size-5">
            <KeySquare />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <CardTitle as="h2" id={`${id}-tieu-de`}>
              Đổi mật khẩu
            </CardTitle>
            <CardDescription>Đổi xong, các thiết bị khác sẽ phải đăng nhập lại.</CardDescription>
          </div>
        </div>

        {state.kind === "success" ? <AuthNotice tone="success" title={AUTH_MESSAGES.passwordChanged} /> : null}
        {state.kind === "offline" ? (
          <AuthNotice tone="info" icon={<WifiOff />} title={AUTH_MESSAGES.offlineTitle} description={AUTH_MESSAGES.offlineDescription} />
        ) : null}
        {state.kind === "unavailable" ? <AuthNotice tone="danger" title={AUTH_MESSAGES.unavailable} /> : null}

        <UsernameHint email={email} />
        <PasswordField
          ref={currentRef}
          id={`${id}-hien-tai`}
          name="currentPassword"
          label="Mật khẩu hiện tại"
          autoComplete="current-password"
          enterKeyHint="next"
          value={currentPassword}
          error={errors.currentPassword}
          onChange={(event) => {
            setCurrentPassword(event.target.value);
            clearError("currentPassword");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              newRef.current?.focus();
            }
          }}
        />
        <NewPasswordFields
          idPrefix={id}
          newPassword={newPassword}
          confirmPassword={confirmPassword}
          onNewPasswordChange={(value) => {
            setNewPassword(value);
            clearError("newPassword");
          }}
          onConfirmPasswordChange={(value) => {
            setConfirmPassword(value);
            clearError("confirmPassword");
          }}
          errors={errors}
          newPasswordRef={newRef}
          confirmPasswordRef={confirmRef}
        />

        <Button type="submit" variant="secondary" className="w-full" loading={submitting} loadingText="Đang đổi mật khẩu…">
          Đổi mật khẩu
        </Button>
      </form>
    </Card>
  );
}
