"use client";

import type { RefObject } from "react";
import { AUTH_MESSAGES } from "./auth-messages";
import { PasswordField } from "./password-field";
import { checkPassword } from "./password-rules";
import { PasswordStrength } from "./password-strength";

export type NewPasswordErrors = { newPassword?: string; confirmPassword?: string };

/** Kiểm tra phía giao diện trước khi gửi: trống, chưa đạt quy tắc 4, nhập lại chưa khớp. */
export function validateNewPassword(newPassword: string, confirmPassword: string): NewPasswordErrors {
  return {
    newPassword: !newPassword
      ? AUTH_MESSAGES.newPasswordRequired
      : checkPassword(newPassword).ok
        ? undefined
        : AUTH_MESSAGES.weakPassword,
    confirmPassword: !confirmPassword
      ? AUTH_MESSAGES.confirmPasswordRequired
      : confirmPassword !== newPassword
        ? AUTH_MESSAGES.passwordMismatch
        : undefined,
  };
}

/** Lỗi ô theo trạng thái từ ngoài: `weak-password`, `same-password` và `mismatch`. */
export function errorsFromNewPasswordState(kind: string): NewPasswordErrors {
  if (kind === "weak-password") return { newPassword: AUTH_MESSAGES.weakPassword };
  if (kind === "same-password") return { newPassword: AUTH_MESSAGES.newPasswordSameAsCurrent };
  if (kind === "mismatch") return { confirmPassword: AUTH_MESSAGES.passwordMismatch };
  return {};
}

/**
 * Ô tên đăng nhập ẩn để trình quản lý mật khẩu (iCloud Keychain) biết lưu mật khẩu mới cho tài
 * khoản nào. Không nhận focus, không đọc cho trình đọc màn hình.
 */
export function UsernameHint({ email }: { email?: string }) {
  if (!email) return null;
  return <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />;
}

type NewPasswordFieldsProps = {
  idPrefix: string;
  newPassword: string;
  confirmPassword: string;
  onNewPasswordChange: (value: string) => void;
  onConfirmPasswordChange: (value: string) => void;
  errors: NewPasswordErrors;
  newPasswordRef: RefObject<HTMLInputElement | null>;
  confirmPasswordRef: RefObject<HTMLInputElement | null>;
  /** Nhãn ô đầu; mặc định "Mật khẩu mới". */
  newPasswordLabel?: string;
  /** `autocomplete` của hai ô; Admin đặt mật khẩu cho người khác thì dùng `"off"`. */
  autoComplete?: "new-password" | "off";
  /** Nhãn phím Return của ô cuối, ô này gửi biểu mẫu: `done` hoặc `go`. */
  lastEnterKeyHint?: "done" | "go";
};

/** Ô mật khẩu mới kèm chỉ báo độ mạnh và ô nhập lại. Giá trị do biểu mẫu cha giữ. */
export function NewPasswordFields({
  idPrefix,
  newPassword,
  confirmPassword,
  onNewPasswordChange,
  onConfirmPasswordChange,
  errors,
  newPasswordRef,
  confirmPasswordRef,
  newPasswordLabel = "Mật khẩu mới",
  autoComplete = "new-password",
  lastEnterKeyHint = "done",
}: NewPasswordFieldsProps) {
  const newId = `${idPrefix}-mat-khau-moi`;
  const strengthId = `${idPrefix}-do-manh`;
  // Giữ thứ tự TextField tự nối (lỗi trước), rồi thêm chỉ báo độ mạnh.
  const describedBy = [errors.newPassword ? `${newId}-loi` : null, strengthId].filter(Boolean).join(" ");

  return (
    <>
      <div className="flex min-w-0 flex-col gap-3">
        <PasswordField
          ref={newPasswordRef}
          id={newId}
          name="newPassword"
          label={newPasswordLabel}
          autoComplete={autoComplete}
          enterKeyHint="next"
          value={newPassword}
          error={errors.newPassword}
          aria-describedby={describedBy}
          onChange={(event) => onNewPasswordChange(event.target.value)}
          onKeyDown={(event) => {
            // Phím "Tiếp" chuyển sang ô nhập lại thay vì gửi biểu mẫu.
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              confirmPasswordRef.current?.focus();
            }
          }}
        />
        <PasswordStrength id={strengthId} password={newPassword} />
      </div>
      <PasswordField
        ref={confirmPasswordRef}
        id={`${idPrefix}-nhap-lai`}
        name="confirmPassword"
        label="Nhập lại mật khẩu mới"
        autoComplete={autoComplete}
        enterKeyHint={lastEnterKeyHint}
        value={confirmPassword}
        error={errors.confirmPassword}
        onChange={(event) => onConfirmPasswordChange(event.target.value)}
      />
    </>
  );
}
