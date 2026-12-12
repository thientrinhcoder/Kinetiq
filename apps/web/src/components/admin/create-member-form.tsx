"use client";

import { Info, UserPlus, WifiOff } from "lucide-react";
import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import { AUTH_MESSAGES } from "@/components/auth/auth-messages";
import { AuthNotice } from "@/components/auth/auth-notice";
import { useOnStateChange } from "@/components/auth/use-on-state-change";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { TextField } from "@/components/ui/text-field";
import { cn } from "@/lib/utils";
import { ADMIN_MESSAGES, MEMBER_NAME_MAX_LENGTH } from "./admin-messages";
import type { CreateMemberValues, MemberInviteLink } from "./admin-types";
import { InviteLink } from "./invite-link";

export type CreateMemberField = keyof CreateMemberValues;

/**
 * Trạng thái biểu mẫu do trang giữ, ánh xạ từ kết quả `POST /api/admin/users`:
 * 201 → `success` (kèm link mời); 400 `VALIDATION_FAILED` → `validation-failed`; 409 `EMAIL_TAKEN` → `email-taken`; 403 `FORBIDDEN` → `forbidden`;
 * không có mạng → `offline`; 5xx hoặc mã lạ → `unavailable`.
 */
export type CreateMemberFormState =
  | { kind: "idle" }
  | { kind: "submitting" }
  /** `fields` mang lời lỗi theo ô nếu máy chủ chỉ ra được; không có thì hiện thông báo chung. */
  | { kind: "validation-failed"; fields?: Partial<Record<CreateMemberField, string>> }
  | { kind: "email-taken" }
  | { kind: "forbidden" }
  | { kind: "offline" }
  | { kind: "unavailable" }
  /** Tên và email lấy từ `MemberSummary` máy chủ trả về (đã chuẩn hoá), kèm link mời vừa phát. */
  | { kind: "success"; member: { name: string; email: string }; invite: MemberInviteLink };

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
export function validateCreateMember({ name, email }: CreateMemberValues): Errors {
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
  };
}

/**
 * Admin thêm một thành viên: họ tên và email; không có ô vai trò hay mật khẩu (quy tắc 1, 3). Khi
 * thành công, hai ô được xoá để thêm người kế tiếp, link mời vừa phát hiện trong thông báo kèm nút
 * **Sao chép link** và giờ hết hạn để Admin gửi cho người nhận.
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
  // Mở sẵn ở trạng thái thành công (trang thử) thì ô trống như sau khi gửi xong.
  const initial = state.kind === "success" ? {} : (defaultValues ?? {});
  const [name, setName] = useState(initial.name ?? "");
  const [email, setEmail] = useState(initial.email ?? "");
  const [errors, setErrors] = useState<Errors>(() => errorsFromState(state));
  const [shownState, setShownState] = useState(state);
  const submitting = state.kind === "submitting";
  const titleId = `${id}-tieu-de`;

  if (shownState !== state) {
    setShownState(state);
    setErrors(errorsFromState(state));
    if (state.kind === "success") {
      setName("");
      setEmail("");
    }
  }

  useOnStateChange(state, (next) => {
    const nextErrors = errorsFromState(next);
    if (nextErrors.name) nameRef.current?.focus();
    else if (nextErrors.email) emailRef.current?.focus();
  });

  const clearError = (field: CreateMemberField) => {
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const values = { name: name.trim(), email: email.trim() };
    const next = validateCreateMember(values);
    setErrors(next);
    if (next.name) nameRef.current?.focus();
    else if (next.email) emailRef.current?.focus();
    else onSubmit(values);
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
              <span className="flex min-w-0 flex-col gap-3">
                <span>{ADMIN_MESSAGES.createdHint}</span>
                <InviteLink invite={state.invite} />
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
          enterKeyHint="done"
          value={email}
          error={errors.email}
          onChange={(event) => {
            setEmail(event.target.value);
            clearError("email");
          }}
        />
        <Button type="submit" className="w-full" loading={submitting} loadingText="Đang tạo tài khoản…">
          Tạo tài khoản và link mời
        </Button>
        <p className="flex min-w-0 items-start gap-2 text-footnote text-text-muted">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{ADMIN_MESSAGES.noPublicSignUp}</span>
        </p>
      </form>
    </Card>
  );
}
