"use client";

import { Check, Copy, Info, UserPlus, WandSparkles, WifiOff } from "lucide-react";
import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import { AUTH_MESSAGES } from "@/components/auth/auth-messages";
import { AuthNotice } from "@/components/auth/auth-notice";
import { PasswordField } from "@/components/auth/password-field";
import { checkPassword } from "@/components/auth/password-rules";
import { PasswordStrength } from "@/components/auth/password-strength";
import { useOnStateChange } from "@/components/auth/use-on-state-change";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { cn } from "@/lib/utils";
import { ADMIN_MESSAGES, MEMBER_NAME_MAX_LENGTH } from "./admin-messages";
import type { CreateMemberValues } from "./admin-types";
import { generateTemporaryPassword } from "./temporary-password";

export type CreateMemberField = keyof CreateMemberValues;

/**
 * Trạng thái biểu mẫu do trang giữ, ánh xạ từ kết quả `POST /api/admin/users`:
 * 201 → `success`; 400 `VALIDATION_FAILED` → `validation-failed`; 400 `WEAK_PASSWORD` →
 * `weak-password`; 409 `EMAIL_TAKEN` → `email-taken`; 403 `FORBIDDEN` → `forbidden`;
 * không có mạng → `offline`; 5xx hoặc mã lạ → `unavailable`.
 */
export type CreateMemberFormState =
  | { kind: "idle" }
  | { kind: "submitting" }
  /** `fields` mang lời lỗi theo ô nếu máy chủ chỉ ra được; không có thì hiện thông báo chung. */
  | { kind: "validation-failed"; fields?: Partial<Record<CreateMemberField, string>> }
  | { kind: "weak-password" }
  | { kind: "email-taken" }
  | { kind: "forbidden" }
  | { kind: "offline" }
  | { kind: "unavailable" }
  /** Tên và email lấy từ `MemberSummary` máy chủ trả về (đã chuẩn hoá). */
  | { kind: "success"; member: { name: string; email: string } };

export type CreateMemberFormProps = {
  state?: CreateMemberFormState;
  /** Gọi khi mọi ô hợp lệ; họ tên và email đã bỏ khoảng trắng hai đầu. */
  onSubmit: (values: CreateMemberValues) => void;
  /** Giá trị ban đầu; chỉ trang thử dùng. */
  defaultValues?: Partial<CreateMemberValues>;
  /** Cấp tiêu đề "Thêm thành viên"; mặc định `h2` (dưới `h1` của trang). */
  headingLevel?: 2 | 3;
  className?: string;
};

type Errors = Partial<Record<CreateMemberField, string>>;

const IDLE: CreateMemberFormState = { kind: "idle" };
// Đủ để bắt lỗi gõ nhầm; máy chủ mới là nơi quyết định email hợp lệ.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function errorsFromState(state: CreateMemberFormState): Errors {
  if (state.kind === "validation-failed") return { ...state.fields };
  if (state.kind === "weak-password") return { temporaryPassword: AUTH_MESSAGES.weakPassword };
  if (state.kind === "email-taken") return { email: ADMIN_MESSAGES.emailTaken };
  return {};
}

/** Phím Tiếp (Enter) chuyển sang ô kế; bỏ qua khi bộ gõ tiếng Việt đang ghép chữ. */
function focusNextOnEnter(event: KeyboardEvent, target: RefObject<HTMLInputElement | null>) {
  if (event.key === "Enter" && !event.nativeEvent.isComposing) {
    event.preventDefault();
    target.current?.focus();
  }
}

/** Kiểm tra phía giao diện trước khi gửi, cùng quy tắc với máy chủ. */
export function validateCreateMember({ name, email, temporaryPassword }: CreateMemberValues): Errors {
  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  return {
    name: !trimmedName
      ? ADMIN_MESSAGES.nameRequired
      : Array.from(trimmedName).length > MEMBER_NAME_MAX_LENGTH
        ? ADMIN_MESSAGES.nameTooLong
        : undefined,
    email: !trimmedEmail
      ? AUTH_MESSAGES.memberEmailRequired
      : EMAIL_PATTERN.test(trimmedEmail)
        ? undefined
        : ADMIN_MESSAGES.emailInvalid,
    temporaryPassword: !temporaryPassword
      ? AUTH_MESSAGES.temporaryPasswordRequired
      : checkPassword(temporaryPassword).ok
        ? undefined
        : AUTH_MESSAGES.weakPassword,
  };
}

/**
 * Admin thêm một thành viên: họ tên, email, mật khẩu tạm. Không có ô vai trò. Ô mật khẩu tạm dùng
 * `autocomplete="off"` để Safari không lưu mật khẩu của người khác vào Keychain của Admin. Khi
 * thành công, ba ô được xoá để thêm người kế tiếp, mật khẩu tạm vừa gửi hiện trong thông báo kèm
 * nút sao chép để Admin chuyển cho người nhận.
 */
export function CreateMemberForm({
  state = IDLE,
  onSubmit,
  defaultValues,
  headingLevel = 2,
  className,
}: CreateMemberFormProps) {
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  // Mở sẵn ở trạng thái thành công (trang thử) thì ô trống như sau khi gửi xong.
  const initial = state.kind === "success" ? {} : (defaultValues ?? {});
  const [name, setName] = useState(initial.name ?? "");
  const [email, setEmail] = useState(initial.email ?? "");
  const [temporaryPassword, setTemporaryPassword] = useState(initial.temporaryPassword ?? "");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [errors, setErrors] = useState<Errors>(() => errorsFromState(state));
  const [shownState, setShownState] = useState(state);
  // Mật khẩu của lần gửi gần nhất, để hiện lại trong thông báo thành công sau khi xoá ô.
  const [sentPassword, setSentPassword] = useState(defaultValues?.temporaryPassword ?? "");
  const [announcement, setAnnouncement] = useState("");
  const submitting = state.kind === "submitting";
  const passwordId = `${id}-mat-khau-tam`;
  const strengthId = `${id}-do-manh`;
  const titleId = `${id}-tieu-de`;

  if (shownState !== state) {
    setShownState(state);
    setErrors(errorsFromState(state));
    if (state.kind === "success") {
      setName("");
      setEmail("");
      setTemporaryPassword("");
      setPasswordVisible(false);
    }
  }

  useOnStateChange(state, (next) => {
    const nextErrors = errorsFromState(next);
    if (nextErrors.name) nameRef.current?.focus();
    else if (nextErrors.email) emailRef.current?.focus();
    else if (nextErrors.temporaryPassword) passwordRef.current?.focus();
  });

  const clearError = (field: CreateMemberField) => {
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleGenerate = () => {
    setTemporaryPassword(generateTemporaryPassword());
    setPasswordVisible(true);
    clearError("temporaryPassword");
    setAnnouncement(ADMIN_MESSAGES.passwordGenerated);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const values = { name: name.trim(), email: email.trim(), temporaryPassword };
    const next = validateCreateMember(values);
    setErrors(next);
    if (next.name) nameRef.current?.focus();
    else if (next.email) emailRef.current?.focus();
    else if (next.temporaryPassword) passwordRef.current?.focus();
    else {
      setSentPassword(temporaryPassword);
      onSubmit(values);
    }
  };


  const genericValidation = state.kind === "validation-failed" && !state.fields;

  return (
    <Card className={cn("gap-4", className)}>
      <form
        noValidate
        aria-labelledby={titleId}
        aria-busy={submitting || undefined}
        onSubmit={handleSubmit}
        className="flex min-w-0 flex-col gap-4"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-raised text-text-muted [&_svg]:size-5"
          >
            <UserPlus />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <CardTitle as={headingLevel === 2 ? "h2" : "h3"} id={titleId}>
              {ADMIN_MESSAGES.createTitle}
            </CardTitle>
            <CardDescription>{ADMIN_MESSAGES.createDescription}</CardDescription>
          </div>
        </div>

        {state.kind === "success" ? (
          <AuthNotice
            tone="success"
            title={
              <>
                Đã tạo tài khoản cho {state.member.name}{" "}
                <span className="wrap-anywhere">({state.member.email})</span>.
              </>
            }
            description={
              <span className="flex min-w-0 flex-col gap-2">
                <span>{ADMIN_MESSAGES.createdHint}</span>
                {sentPassword ? <SentPassword password={sentPassword} /> : null}
              </span>
            }
          />
        ) : null}
        {genericValidation ? <AuthNotice tone="danger" title={ADMIN_MESSAGES.validationFailed} /> : null}
        {state.kind === "forbidden" ? <AuthNotice tone="danger" title={AUTH_MESSAGES.forbidden} /> : null}
        {state.kind === "unavailable" ? <AuthNotice tone="danger" title={AUTH_MESSAGES.unavailable} /> : null}
        {state.kind === "offline" ? (
          <AuthNotice
            tone="info"
            icon={<WifiOff />}
            title={AUTH_MESSAGES.offlineTitle}
            description={AUTH_MESSAGES.offlineDescription}
          />
        ) : null}

        <TextField
          ref={nameRef}
          id={`${id}-ho-ten`}
          name="name"
          label="Họ tên"
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="next"
          value={name}
          error={errors.name}
          onChange={(event) => {
            setName(event.target.value);
            clearError("name");
          }}
          onKeyDown={(event) => focusNextOnEnter(event, emailRef)}
        />
        <TextField
          ref={emailRef}
          id={`${id}-email`}
          name="email"
          label="Email"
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
          onKeyDown={(event) => focusNextOnEnter(event, passwordRef)}
        />
        <div className="flex min-w-0 flex-col gap-3">
          <PasswordField
            ref={passwordRef}
            id={passwordId}
            name="temporaryPassword"
            label="Mật khẩu tạm"
            autoComplete="off"
            enterKeyHint="done"
            visible={passwordVisible}
            onVisibleChange={setPasswordVisible}
            value={temporaryPassword}
            error={errors.temporaryPassword}
            aria-describedby={[errors.temporaryPassword ? `${passwordId}-loi` : null, strengthId]
              .filter(Boolean)
              .join(" ")}
            onChange={(event) => {
              setTemporaryPassword(event.target.value);
              clearError("temporaryPassword");
            }}
          />
          <Button
            variant="secondary"
            size="sm"
            icon={<WandSparkles />}
            onClick={handleGenerate}
            disabled={submitting}
            className="self-start"
          >
            Tạo mật khẩu
          </Button>
          <PasswordStrength id={strengthId} password={temporaryPassword} />
          <p role="status" className="sr-only">
            {announcement}
          </p>
        </div>

        <Button type="submit" className="w-full" loading={submitting} loadingText="Đang tạo tài khoản…">
          Tạo tài khoản
        </Button>
        <p className="flex min-w-0 items-start gap-2 text-footnote text-text-muted">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{ADMIN_MESSAGES.noPublicSignUp}</span>
        </p>
      </form>
    </Card>
  );
}

/** Mật khẩu tạm vừa gửi, chữ đơn cách, kèm nút sao chép 44px đổi thành "Đã chép" trong 2 giây. */
function SentPassword({ password }: { password: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Trình duyệt chặn bộ nhớ tạm: mật khẩu vẫn hiện để Admin chép tay.
    }
  };

  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <span className="min-w-0">
        Mật khẩu tạm:{" "}
        <span className="font-numeric font-semibold tracking-wide break-all text-text">{password}</span>
      </span>
      <Button
        variant="ghost"
        size="sm"
        icon={copied ? <Check /> : <Copy />}
        onClick={copy}
        aria-label={copied ? "Đã chép mật khẩu tạm" : "Sao chép mật khẩu tạm"}
        className="-ml-2"
      >
        {copied ? "Đã chép" : "Sao chép"}
      </Button>
    </span>
  );
}
