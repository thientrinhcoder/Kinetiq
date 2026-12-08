"use client";

import { WifiOff } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AUTH_MESSAGES } from "./auth-messages";
import { AuthNotice } from "./auth-notice";
import { KinetiqMark } from "./kinetiq-mark";
import { PasswordField } from "./password-field";
import {
  errorsFromNewPasswordState,
  NewPasswordFields,
  UsernameHint,
  validateNewPassword,
  type NewPasswordErrors,
} from "./new-password-fields";
import { useOnStateChange } from "./use-on-state-change";

/**
 * Trạng thái màn `/doi-mat-khau`. `weak-password` là `WEAK_PASSWORD` từ máy chủ; `mismatch` thường
 * do biểu mẫu tự phát hiện nhưng cũng nhận từ ngoài để trang thử vẽ tĩnh.
 */
export type ForcePasswordChangeState =
  | { kind: "idle" }
  | { kind: "submitting" }
  /** Mật khẩu tạm sai (`WRONG_CURRENT_PASSWORD`). */
  | { kind: "wrong-current-password" }
  | { kind: "weak-password" }
  /** Mật khẩu mới trùng mật khẩu tạm. */
  | { kind: "same-password" }
  | { kind: "mismatch" }
  | { kind: "offline" }
  /** Máy chủ lỗi hoặc trả lỗi không nhận ra. */
  | { kind: "unavailable" };

export type ForcePasswordChangeFormProps = {
  state?: ForcePasswordChangeState;
  /** Email đang đăng nhập, hiện để người dùng biết đổi cho tài khoản nào. */
  email?: string;
  /**
   * Gọi khi mật khẩu mới đạt quy tắc và hai ô khớp nhau. `currentPassword` là mật khẩu tạm, chỉ có
   * khi bật `requireCurrentPassword`.
   */
  onSubmit: (values: { newPassword: string; currentPassword?: string }) => void;
  /** Hiện ô "Mật khẩu tạm": máy chủ cần mật khẩu hiện tại để đổi (`POST /api/me/password`). */
  requireCurrentPassword?: boolean;
  /** Có thì hiện nút "Đăng xuất" để thoát màn bắt buộc này. */
  onSignOut?: () => void;
  /** Giá trị ban đầu; chỉ trang thử dùng để vẽ chỉ báo độ mạnh. */
  defaultValues?: { currentPassword?: string; newPassword?: string; confirmPassword?: string };
  headingLevel?: 1 | 2;
  className?: string;
};

const IDLE: ForcePasswordChangeState = { kind: "idle" };

type Errors = NewPasswordErrors & { currentPassword?: string };

function errorsFromState(kind: ForcePasswordChangeState["kind"]): Errors {
  if (kind === "wrong-current-password") return { currentPassword: AUTH_MESSAGES.currentPasswordWrong };
  return errorsFromNewPasswordState(kind);
}

/** Màn buộc đặt mật khẩu mới sau khi Admin đặt mật khẩu tạm (`PASSWORD_CHANGE_REQUIRED`). */
export function ForcePasswordChangeForm({
  state = IDLE,
  email,
  onSubmit,
  onSignOut,
  requireCurrentPassword = false,
  defaultValues,
  headingLevel = 1,
  className,
}: ForcePasswordChangeFormProps) {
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
  const Heading = headingLevel === 1 ? "h1" : "h2";

  // Lỗi từ máy chủ thay lỗi cũ ngay khi `state` đổi (cập nhật trong lúc dựng, không qua effect).
  if (shownState !== state) {
    setShownState(state);
    setErrors(errorsFromState(state.kind));
  }

  useOnStateChange(state, (next) => {
    if (next.kind === "wrong-current-password") currentRef.current?.focus();
    if (next.kind === "weak-password" || next.kind === "same-password") newRef.current?.focus();
    if (next.kind === "mismatch") confirmRef.current?.focus();
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const next: Errors = {
      currentPassword:
        requireCurrentPassword && !currentPassword ? AUTH_MESSAGES.temporaryPasswordRequired : undefined,
      ...validateNewPassword(newPassword, confirmPassword),
    };
    setErrors(next);
    if (next.currentPassword) currentRef.current?.focus();
    else if (next.newPassword) newRef.current?.focus();
    else if (next.confirmPassword) confirmRef.current?.focus();
    else onSubmit(requireCurrentPassword ? { currentPassword, newPassword } : { newPassword });
  };

  return (
    <form
      noValidate
      aria-labelledby={`${id}-tieu-de`}
      aria-busy={submitting || undefined}
      onSubmit={handleSubmit}
      className={cn("flex min-w-0 flex-col gap-6", className)}
    >
      <div className="flex min-w-0 flex-col items-start gap-4">
        <KinetiqMark className="size-12" />
        <div className="flex min-w-0 flex-col gap-1">
          <Heading id={`${id}-tieu-de`} className="text-title-1 text-text">
            Đặt mật khẩu mới
          </Heading>
          <p className="text-body text-text-muted">
            {AUTH_MESSAGES.passwordChangeRequired}
            {email ? (
              <>
                {" "}
                Tài khoản: <span className="text-text wrap-anywhere">{email}</span>
              </>
            ) : null}
          </p>
        </div>
      </div>

      {state.kind === "offline" ? (
        <AuthNotice
          tone="info"
          icon={<WifiOff />}
          title={AUTH_MESSAGES.offlineTitle}
          description={AUTH_MESSAGES.offlineDescription}
        />
      ) : null}
      {state.kind === "unavailable" ? <AuthNotice tone="danger" title={AUTH_MESSAGES.unavailable} /> : null}

      <div className="flex min-w-0 flex-col gap-4">
        <UsernameHint email={email} />
        {requireCurrentPassword ? (
          <PasswordField
            ref={currentRef}
            id={`${id}-mat-khau-tam`}
            name="currentPassword"
            label="Mật khẩu tạm"
            autoComplete="current-password"
            enterKeyHint="next"
            value={currentPassword}
            error={errors.currentPassword}
            onChange={(event) => {
              setCurrentPassword(event.target.value);
              if (errors.currentPassword) setErrors((current) => ({ ...current, currentPassword: undefined }));
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                newRef.current?.focus();
              }
            }}
          />
        ) : null}
        <NewPasswordFields
          idPrefix={id}
          newPassword={newPassword}
          confirmPassword={confirmPassword}
          onNewPasswordChange={(value) => {
            setNewPassword(value);
            if (errors.newPassword) setErrors((current) => ({ ...current, newPassword: undefined }));
          }}
          onConfirmPasswordChange={(value) => {
            setConfirmPassword(value);
            if (errors.confirmPassword) setErrors((current) => ({ ...current, confirmPassword: undefined }));
          }}
          errors={errors}
          newPasswordRef={newRef}
          confirmPasswordRef={confirmRef}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <Button type="submit" className="w-full" loading={submitting} loadingText="Đang lưu…">
          Lưu mật khẩu mới
        </Button>
        {onSignOut ? (
          <Button variant="ghost" className="w-full" disabled={submitting} onClick={onSignOut}>
            Đăng xuất
          </Button>
        ) : null}
      </div>
    </form>
  );
}
