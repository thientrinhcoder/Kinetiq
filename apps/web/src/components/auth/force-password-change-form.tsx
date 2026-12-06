"use client";

import { WifiOff } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AUTH_MESSAGES } from "./auth-messages";
import { AuthNotice } from "./auth-notice";
import { KinetiqMark } from "./kinetiq-mark";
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
  | { kind: "weak-password" }
  | { kind: "mismatch" }
  | { kind: "offline" };

export type ForcePasswordChangeFormProps = {
  state?: ForcePasswordChangeState;
  /** Email đang đăng nhập, hiện để người dùng biết đổi cho tài khoản nào. */
  email?: string;
  /** Gọi khi mật khẩu mới đạt quy tắc và hai ô khớp nhau. */
  onSubmit: (values: { newPassword: string }) => void;
  /** Có thì hiện nút "Đăng xuất" để thoát màn bắt buộc này. */
  onSignOut?: () => void;
  /** Giá trị ban đầu; chỉ trang thử dùng để vẽ chỉ báo độ mạnh. */
  defaultValues?: { newPassword?: string; confirmPassword?: string };
  headingLevel?: 1 | 2;
  className?: string;
};

const IDLE: ForcePasswordChangeState = { kind: "idle" };

/** Màn buộc đặt mật khẩu mới sau khi Admin đặt mật khẩu tạm (`PASSWORD_CHANGE_REQUIRED`). */
export function ForcePasswordChangeForm({
  state = IDLE,
  email,
  onSubmit,
  onSignOut,
  defaultValues,
  headingLevel = 1,
  className,
}: ForcePasswordChangeFormProps) {
  const id = useId();
  const newRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const [newPassword, setNewPassword] = useState(defaultValues?.newPassword ?? "");
  const [confirmPassword, setConfirmPassword] = useState(defaultValues?.confirmPassword ?? "");
  const [errors, setErrors] = useState<NewPasswordErrors>(() => errorsFromNewPasswordState(state.kind));
  const [shownState, setShownState] = useState(state);
  const submitting = state.kind === "submitting";
  const Heading = headingLevel === 1 ? "h1" : "h2";

  // Lỗi từ máy chủ thay lỗi cũ ngay khi `state` đổi (cập nhật trong lúc dựng, không qua effect).
  if (shownState !== state) {
    setShownState(state);
    setErrors(errorsFromNewPasswordState(state.kind));
  }

  useOnStateChange(state, (next) => {
    if (next.kind === "weak-password") newRef.current?.focus();
    if (next.kind === "mismatch") confirmRef.current?.focus();
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const next = validateNewPassword(newPassword, confirmPassword);
    setErrors(next);
    if (next.newPassword) newRef.current?.focus();
    else if (next.confirmPassword) confirmRef.current?.focus();
    else onSubmit({ newPassword });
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

      <div className="flex min-w-0 flex-col gap-4">
        <UsernameHint email={email} />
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
