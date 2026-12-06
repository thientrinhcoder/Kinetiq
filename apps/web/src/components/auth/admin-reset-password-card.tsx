"use client";

import { ShieldCheck, WifiOff } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { cn } from "@/lib/utils";
import { AUTH_MESSAGES } from "./auth-messages";
import { AuthNotice } from "./auth-notice";
import { PasswordField } from "./password-field";
import { checkPassword } from "./password-rules";
import { PasswordStrength } from "./password-strength";
import { useOnStateChange } from "./use-on-state-change";

/** Trạng thái khối Admin đặt mật khẩu tạm. `success` mang email vừa đặt để nhắc lại trong lời xác nhận. */
export type AdminResetPasswordState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "weak-password" }
  | { kind: "member-not-found" }
  /** Admin nhập email của chính mình (`CANNOT_RESET_OWN_PASSWORD`). */
  | { kind: "cannot-reset-own-password" }
  | { kind: "forbidden" }
  | { kind: "offline" }
  /** Máy chủ lỗi hoặc trả lỗi không nhận ra. */
  | { kind: "unavailable" }
  | { kind: "success"; email: string };

export type AdminResetPasswordValues = { email: string; temporaryPassword: string };

export type AdminResetPasswordCardProps = {
  state?: AdminResetPasswordState;
  onSubmit: (values: AdminResetPasswordValues) => void;
  /** Giá trị ban đầu; chỉ trang thử dùng. */
  defaultValues?: { email?: string; temporaryPassword?: string };
  className?: string;
};

type Errors = { email?: string; temporaryPassword?: string };

const IDLE: AdminResetPasswordState = { kind: "idle" };

function errorsFromState(kind: AdminResetPasswordState["kind"]): Errors {
  if (kind === "weak-password") return { temporaryPassword: AUTH_MESSAGES.weakPassword };
  if (kind === "member-not-found") return { email: AUTH_MESSAGES.memberNotFound };
  if (kind === "cannot-reset-own-password") return { email: AUTH_MESSAGES.cannotResetOwnPassword };
  return {};
}

/**
 * Admin đặt mật khẩu tạm cho thành viên quên mật khẩu (quy tắc 8). Ô mật khẩu dùng
 * `autocomplete="off"` để Safari không gợi ý hay lưu mật khẩu này vào Keychain của Admin.
 */
export function AdminResetPasswordCard({ state = IDLE, onSubmit, defaultValues, className }: AdminResetPasswordCardProps) {
  const id = useId();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState(defaultValues?.email ?? "");
  const [temporaryPassword, setTemporaryPassword] = useState(defaultValues?.temporaryPassword ?? "");
  const [errors, setErrors] = useState<Errors>(() => errorsFromState(state.kind));
  const [shownState, setShownState] = useState(state);
  const submitting = state.kind === "submitting";
  const passwordId = `${id}-mat-khau-tam`;
  const strengthId = `${id}-do-manh`;

  if (shownState !== state) {
    setShownState(state);
    setErrors(errorsFromState(state.kind));
    if (state.kind === "success") {
      setEmail("");
      setTemporaryPassword("");
    }
  }

  useOnStateChange(state, (next) => {
    if (next.kind === "member-not-found" || next.kind === "cannot-reset-own-password") emailRef.current?.focus();
    if (next.kind === "weak-password") passwordRef.current?.focus();
  });

  const clearError = (field: keyof Errors) => {
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const trimmed = email.trim();
    const next: Errors = {
      email: trimmed ? undefined : AUTH_MESSAGES.memberEmailRequired,
      temporaryPassword: !temporaryPassword
        ? AUTH_MESSAGES.temporaryPasswordRequired
        : checkPassword(temporaryPassword).ok
          ? undefined
          : AUTH_MESSAGES.weakPassword,
    };
    setErrors(next);
    if (next.email) emailRef.current?.focus();
    else if (next.temporaryPassword) passwordRef.current?.focus();
    else onSubmit({ email: trimmed, temporaryPassword });
  };

  return (
    <Card className={cn("gap-4", className)}>
      <form noValidate aria-labelledby={`${id}-tieu-de`} aria-busy={submitting || undefined} onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-raised text-text-muted [&_svg]:size-5">
            <ShieldCheck />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <CardTitle as="h2" id={`${id}-tieu-de`}>
              Đặt lại mật khẩu cho thành viên
            </CardTitle>
            <CardDescription>
              Thành viên phải đổi mật khẩu tạm ở lần đăng nhập kế. Mọi phiên đăng nhập cũ của họ bị đăng xuất.
            </CardDescription>
          </div>
        </div>

        {state.kind === "success" ? (
          <AuthNotice
            tone="success"
            title={
              <>
                Đã đặt mật khẩu tạm cho <span className="wrap-anywhere">{state.email}</span>.
              </>
            }
            description="Hãy báo mật khẩu tạm cho họ trực tiếp, không gửi qua nhóm chat chung."
          />
        ) : null}
        {state.kind === "forbidden" ? <AuthNotice tone="danger" title={AUTH_MESSAGES.forbidden} /> : null}
        {state.kind === "unavailable" ? <AuthNotice tone="danger" title={AUTH_MESSAGES.unavailable} /> : null}
        {state.kind === "offline" ? (
          <AuthNotice tone="info" icon={<WifiOff />} title={AUTH_MESSAGES.offlineTitle} description={AUTH_MESSAGES.offlineDescription} />
        ) : null}

        <TextField
          ref={emailRef}
          id={`${id}-email`}
          name="memberEmail"
          label="Email thành viên"
          type="email"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          value={email}
          error={errors.email}
          onChange={(event) => {
            setEmail(event.target.value);
            clearError("email");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              passwordRef.current?.focus();
            }
          }}
        />
        <div className="flex min-w-0 flex-col gap-3">
          <PasswordField
            ref={passwordRef}
            id={passwordId}
            name="temporaryPassword"
            label="Mật khẩu tạm"
            autoComplete="off"
            enterKeyHint="done"
            value={temporaryPassword}
            error={errors.temporaryPassword}
            aria-describedby={[errors.temporaryPassword ? `${passwordId}-loi` : null, strengthId].filter(Boolean).join(" ")}
            onChange={(event) => {
              setTemporaryPassword(event.target.value);
              clearError("temporaryPassword");
            }}
          />
          <PasswordStrength id={strengthId} password={temporaryPassword} />
        </div>

        <Button type="submit" variant="secondary" className="w-full" loading={submitting} loadingText="Đang đặt mật khẩu tạm…">
          Đặt mật khẩu tạm
        </Button>
      </form>
    </Card>
  );
}
