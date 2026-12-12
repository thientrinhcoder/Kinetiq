"use client";

import { KeyRound, Lock, TriangleAlert, WifiOff } from "lucide-react";
import { useEffect, useEffectEvent, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { cn } from "@/lib/utils";
import { AUTH_MESSAGES, lockMinutes } from "./auth-messages";
import { AuthNotice } from "./auth-notice";
import { KinetiqMark } from "./kinetiq-mark";
import { PasswordField } from "./password-field";
import { useOnStateChange } from "./use-on-state-change";

/**
 * Trạng thái màn đăng nhập do nơi gọi API quyết định. Truyền một đối tượng ổn định (từ `useState`),
 * vì mỗi đối tượng `locked` mới sẽ bắt đầu lại đồng hồ đếm ngược.
 */
export type LoginFormState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "passkey-pending" }
  /** `INVALID_CREDENTIALS`. `attemptsLeft: 1` hiện cảnh báo còn 1 lần thử. */
  | { kind: "invalid-credentials"; attemptsLeft?: number }
  /** `ACCOUNT_LOCKED` kèm `retryAfterSeconds` từ máy chủ. */
  | { kind: "locked"; retryAfterSeconds: number }
  | { kind: "passkey-cancelled" }
  | { kind: "passkey-unsupported" }
  | { kind: "offline" }
  /** Máy chủ lỗi (5xx) hoặc trả lỗi không nhận ra; vẫn cho bấm "Đăng nhập" để thử lại. */
  | { kind: "unavailable" }
  /** `UNAUTHENTICATED`: bị đưa về màn đăng nhập vì phiên đã hết. */
  | { kind: "session-expired" };

export type LoginCredentials = { email: string; password: string };

export type LoginFormProps = {
  state?: LoginFormState;
  defaultEmail?: string;
  /** Gọi khi người dùng bấm "Đăng nhập" và hai ô đã có giá trị. Email đã bỏ khoảng trắng hai đầu. */
  onSubmit: (credentials: LoginCredentials) => void;
  /** Gọi khi bấm "Đăng nhập bằng passkey". */
  onPasskey: () => void;
  /** Gọi một lần khi đồng hồ khoá về 0, để nơi gọi đặt lại `state` về `idle`. */
  onLockExpired?: () => void;
  /** `1` trên màn `/dang-nhap`; trang thử dùng `2` để giữ một `h1` mỗi trang. */
  headingLevel?: 1 | 2;
  className?: string;
};

type FieldErrors = { email?: string; password?: string };

const IDLE: LoginFormState = { kind: "idle" };

/** Số giây khoá còn lại, đếm theo đồng hồ máy và tính lại khi app quay về từ nền. */
function useLockRemaining(state: LoginFormState, onExpired?: () => void): number {
  const [tick, setTick] = useState<{ source: LoginFormState; remaining: number } | null>(null);
  const expired = useEffectEvent(() => onExpired?.());

  useEffect(() => {
    if (state.kind !== "locked") return;
    const startedAt = Date.now();
    const total = state.retryAfterSeconds;
    let done = false;
    const update = () => {
      if (done) return;
      const remaining = Math.max(0, total - Math.floor((Date.now() - startedAt) / 1000));
      setTick({ source: state, remaining });
      if (remaining === 0) {
        done = true;
        window.clearInterval(timer);
        expired();
      }
    };
    const timer = window.setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      done = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [state]);

  if (state.kind !== "locked") return 0;
  return tick?.source === state ? tick.remaining : state.retryAfterSeconds;
}

/** Thông báo cấp biểu mẫu theo trạng thái; `null` khi không có gì để báo. */
function StatusNotice({ state, lockSeconds }: { state: LoginFormState; lockSeconds: number }): ReactNode {
  switch (state.kind) {
    case "invalid-credentials":
      return state.attemptsLeft === 1 ? (
        <AuthNotice
          tone="danger"
          icon={<TriangleAlert />}
          title={AUTH_MESSAGES.invalidCredentials}
          description={AUTH_MESSAGES.lastTryHint}
        />
      ) : (
        <AuthNotice tone="danger" title={AUTH_MESSAGES.invalidCredentials} />
      );
    case "locked":
      return lockSeconds > 0 ? (
        <AuthNotice tone="danger" icon={<Lock />} title={AUTH_MESSAGES.accountLocked(lockMinutes(lockSeconds))} />
      ) : (
        <AuthNotice tone="info" title={AUTH_MESSAGES.lockExpired} />
      );
    case "passkey-cancelled":
      return <AuthNotice tone="info" icon={<KeyRound />} title={AUTH_MESSAGES.passkeyCancelled} />;
    case "passkey-unsupported":
      return <AuthNotice tone="info" icon={<KeyRound />} title={AUTH_MESSAGES.passkeyUnsupported} />;
    case "offline":
      return (
        <AuthNotice
          tone="info"
          icon={<WifiOff />}
          title={AUTH_MESSAGES.offlineTitle}
          description={AUTH_MESSAGES.offlineDescription}
        />
      );
    case "unavailable":
      return <AuthNotice tone="danger" title={AUTH_MESSAGES.unavailable} />;
    case "session-expired":
      return <AuthNotice tone="info" title={AUTH_MESSAGES.unauthenticated} />;
    default:
      return null;
  }
}

/**
 * Màn đăng nhập: **Đăng nhập bằng passkey** là nút chính (thành viên chỉ có passkey, quy tắc 7); bên
 * dưới là email và mật khẩu cho Admin. Chỉ trình bày; mọi lần gọi API nằm ở nơi dùng. Lỗi sai email
 * hoặc mật khẩu không chỉ ra ô nào sai (quy tắc không tiết lộ email có tồn tại).
 */
export function LoginForm({
  state = IDLE,
  defaultEmail,
  onSubmit,
  onPasskey,
  onLockExpired,
  headingLevel = 1,
  className,
}: LoginFormProps) {
  const id = useId();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const lockSeconds = useLockRemaining(state, onLockExpired);

  const submitting = state.kind === "submitting";
  const passkeyPending = state.kind === "passkey-pending";
  const locked = state.kind === "locked" && lockSeconds > 0;
  const passkeyUnsupported = state.kind === "passkey-unsupported";
  const Heading = headingLevel === 1 ? "h1" : "h2";

  // Sai thông tin đăng nhập: đưa con trỏ về ô mật khẩu và chọn sẵn để gõ lại ngay.
  useOnStateChange(state, (next) => {
    if (next.kind !== "invalid-credentials") return;
    passwordRef.current?.focus();
    passwordRef.current?.select();
  });

  const clearError = (field: keyof FieldErrors) => {
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || passkeyPending || locked) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const next: FieldErrors = {
      email: email ? undefined : AUTH_MESSAGES.emailRequired,
      password: password ? undefined : AUTH_MESSAGES.passwordRequired,
    };
    setErrors(next);
    if (next.email) {
      emailRef.current?.focus();
    } else if (next.password) {
      passwordRef.current?.focus();
    } else {
      onSubmit({ email, password });
    }
  };

  return (
    <form
      noValidate
      aria-labelledby={`${id}-tieu-de`}
      aria-busy={submitting || passkeyPending || undefined}
      onSubmit={handleSubmit}
      className={cn("flex min-w-0 flex-col gap-6", className)}
    >
      <div className="flex min-w-0 flex-col items-start gap-4">
        <div className="flex items-center gap-3">
          <KinetiqMark className="size-12" />
          <span className="text-title-3 text-text">Kinetiq</span>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <Heading id={`${id}-tieu-de`} className="text-title-1 text-text">
            Đăng nhập
          </Heading>
          <p className="text-body text-text-muted">Theo dõi hồi phục, giấc ngủ và vận động của cả nhà.</p>
        </div>
      </div>

      <StatusNotice state={state} lockSeconds={lockSeconds} />

      <div className="flex min-w-0 flex-col gap-2">
        <Button
          className="w-full"
          icon={<KeyRound />}
          loading={passkeyPending}
          loadingText="Đang chờ passkey…"
          disabled={submitting || passkeyUnsupported}
          onClick={onPasskey}
        >
          Đăng nhập bằng passkey
        </Button>
        <p className="text-footnote text-text-muted">Dùng Face ID, Touch ID hoặc vân tay trên máy đã tạo passkey.</p>
      </div>

      <div className="flex items-center gap-3 text-caption text-text-subtle">
        <span aria-hidden="true" className="h-px flex-1 bg-border" />
        <span>Admin đăng nhập bằng mật khẩu</span>
        <span aria-hidden="true" className="h-px flex-1 bg-border" />
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <TextField
          ref={emailRef}
          id={`${id}-email`}
          name="email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="username webauthn"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          defaultValue={defaultEmail}
          error={errors.email}
          onChange={() => clearError("email")}
          onKeyDown={(event) => {
            // Phím "Tiếp" trên bàn phím iOS chuyển sang ô mật khẩu thay vì gửi biểu mẫu.
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              passwordRef.current?.focus();
            }
          }}
        />
        <PasswordField
          ref={passwordRef}
          id={`${id}-mat-khau`}
          name="password"
          label="Mật khẩu"
          autoComplete="current-password"
          enterKeyHint="go"
          error={errors.password}
          onChange={() => clearError("password")}
        />
      </div>

      <Button
        type="submit"
        variant="secondary"
        className="w-full"
        loading={submitting}
        loadingText="Đang đăng nhập…"
        disabled={locked || passkeyPending}
      >
        Đăng nhập bằng mật khẩu
      </Button>

      <p className="text-footnote text-text-muted">{AUTH_MESSAGES.lostPasskey}</p>
    </form>
  );
}
