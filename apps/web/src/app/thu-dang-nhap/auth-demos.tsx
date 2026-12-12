"use client";

import { useRef, useState, type ReactNode } from "react";
import { ChangePasswordCard, type ChangePasswordState } from "@/components/auth/change-password-card";
import { ForcePasswordChangeForm, type ForcePasswordChangeState } from "@/components/auth/force-password-change-form";
import { InvitePasskeyStep, InviteProblem, type InvitePasskeyStatus } from "@/components/auth/invite-steps";
import { LoginForm, type LoginFormState } from "@/components/auth/login-form";
import { PasskeyBanner } from "@/components/auth/passkey-banner";
import { PasskeyCard, type PasskeyCardState, type PasskeyItem } from "@/components/auth/passkey-card";
import { Card } from "@/components/ui/card";

/*
 * Mẫu tĩnh cho trang thử. Đối tượng trạng thái khai báo một lần ở mức tệp để giữ tham chiếu ổn
 * định (LoginForm bắt đầu lại đồng hồ khoá khi nhận đối tượng `locked` mới).
 */
const noop = () => {};

// Thời gian giả lập một lần gọi mạng, chỉ cho trang thử.
const DEMO_DELAY_MS = 1200;
const DEMO_EMAIL = "lan.nguyen@gmail.com";

/** Một mẫu: chú thích trạng thái ở trên, thành phần ở dưới. */
function Demo({ caption, code, children }: { caption: string; code?: string; children: ReactNode }) {
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-footnote font-semibold text-text">{caption}</span>
        {code ? <code className="font-numeric text-caption break-all text-text-subtle">{code}</code> : null}
      </figcaption>
      {children}
    </figure>
  );
}

/* ---------- Đăng nhập ---------- */

const LOGIN_SAMPLES: { caption: string; code: string; state: LoginFormState; email?: string }[] = [
  { caption: "Mặc định", code: "idle", state: { kind: "idle" } },
  { caption: "Đang gửi", code: "submitting", state: { kind: "submitting" }, email: DEMO_EMAIL },
  { caption: "Sai email hoặc mật khẩu", code: "invalid-credentials", state: { kind: "invalid-credentials" }, email: DEMO_EMAIL },
  {
    caption: "Cảnh báo còn 1 lần thử",
    code: "invalid-credentials, attemptsLeft: 1",
    state: { kind: "invalid-credentials", attemptsLeft: 1 },
    email: DEMO_EMAIL,
  },
  {
    caption: "Bị khoá, đếm ngược theo phút",
    code: "locked, retryAfterSeconds: 690",
    state: { kind: "locked", retryAfterSeconds: 690 },
    email: DEMO_EMAIL,
  },
  { caption: "Đang chờ passkey", code: "passkey-pending", state: { kind: "passkey-pending" } },
  { caption: "Passkey bị huỷ", code: "passkey-cancelled", state: { kind: "passkey-cancelled" } },
  { caption: "Thiết bị không hỗ trợ passkey", code: "passkey-unsupported", state: { kind: "passkey-unsupported" } },
  { caption: "Mất mạng", code: "offline", state: { kind: "offline" }, email: DEMO_EMAIL },
  { caption: "Phiên đã hết", code: "session-expired", state: { kind: "session-expired" }, email: DEMO_EMAIL },
];

export function LoginDemos() {
  return LOGIN_SAMPLES.map(({ caption, code, state, email }) => (
    <Demo key={code} caption={caption} code={code}>
      <Card variant="outline" className="px-4 py-6">
        <LoginForm headingLevel={2} state={state} defaultEmail={email} onSubmit={noop} onPasskey={noop} />
      </Card>
    </Demo>
  ));
}

/** Bản thật: sai lần 4 cảnh báo, lần 5 khoá 15 phút; passkey luôn giả lập bị huỷ. */
export function LiveLoginDemo() {
  const [state, setState] = useState<LoginFormState>({ kind: "idle" });
  const failures = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const later = (next: () => LoginFormState) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState(next()), DEMO_DELAY_MS);
  };

  return (
    <Demo caption="Thử bản thật" code="mật khẩu nào cũng sai">
      <Card variant="outline" className="px-4 py-6">
        <LoginForm
          headingLevel={2}
          state={state}
          onSubmit={() => {
            setState({ kind: "submitting" });
            later(() => {
              failures.current += 1;
              if (failures.current >= 5) {
                failures.current = 0;
                return { kind: "locked", retryAfterSeconds: 900 };
              }
              return { kind: "invalid-credentials", attemptsLeft: 5 - failures.current };
            });
          }}
          onPasskey={() => {
            setState({ kind: "passkey-pending" });
            later(() => ({ kind: "passkey-cancelled" }));
          }}
        />
      </Card>
    </Demo>
  );
}

/* ---------- Buộc đổi mật khẩu ---------- */

const FORCE_SAMPLES: {
  caption: string;
  code: string;
  state: ForcePasswordChangeState;
  values?: { newPassword?: string; confirmPassword?: string };
}[] = [
  { caption: "Mặc định, ô trống", code: "idle", state: { kind: "idle" } },
  { caption: "Đang gõ, đạt 2/3 yêu cầu", code: "idle", state: { kind: "idle" }, values: { newPassword: "matkhau12" } },
  {
    caption: "Đạt quy tắc, đang lưu",
    code: "submitting",
    state: { kind: "submitting" },
    values: { newPassword: "bienhoa2026x", confirmPassword: "bienhoa2026x" },
  },
  {
    caption: "Mật khẩu yếu",
    code: "weak-password",
    state: { kind: "weak-password" },
    values: { newPassword: "matkhaumoi", confirmPassword: "matkhaumoi" },
  },
  {
    caption: "Nhập lại không khớp",
    code: "mismatch",
    state: { kind: "mismatch" },
    values: { newPassword: "bienhoa2026x", confirmPassword: "bienhoa2026" },
  },
  {
    caption: "Mất mạng",
    code: "offline",
    state: { kind: "offline" },
    values: { newPassword: "bienhoa2026x", confirmPassword: "bienhoa2026x" },
  },
];

export function ForcePasswordDemos() {
  return FORCE_SAMPLES.map(({ caption, code, state, values }) => (
    <Demo key={caption} caption={caption} code={code}>
      <Card variant="outline" className="px-4 py-6">
        <ForcePasswordChangeForm
          headingLevel={2}
          state={state}
          email={DEMO_EMAIL}
          defaultValues={values}
          onSubmit={noop}
          onSignOut={noop}
        />
      </Card>
    </Demo>
  ));
}

/* ---------- Đổi mật khẩu trong /toi ---------- */

const FILLED = { currentPassword: "matkhaucu2025", newPassword: "bienhoa2026x", confirmPassword: "bienhoa2026x" };

const CHANGE_SAMPLES: {
  caption: string;
  state: ChangePasswordState;
  values?: { currentPassword?: string; newPassword?: string; confirmPassword?: string };
}[] = [
  { caption: "Mặc định", state: { kind: "idle" } },
  { caption: "Đang đổi", state: { kind: "submitting" }, values: FILLED },
  { caption: "Sai mật khẩu hiện tại", state: { kind: "wrong-current-password" }, values: FILLED },
  {
    caption: "Mật khẩu mới yếu",
    state: { kind: "weak-password" },
    values: { currentPassword: "matkhaucu2025", newPassword: "12345678", confirmPassword: "12345678" },
  },
  {
    caption: "Nhập lại không khớp",
    state: { kind: "mismatch" },
    values: { ...FILLED, confirmPassword: "bienhoa2025x" },
  },
  { caption: "Thành công", state: { kind: "success" } },
  { caption: "Mất mạng", state: { kind: "offline" }, values: FILLED },
];

export function ChangePasswordDemos() {
  return CHANGE_SAMPLES.map(({ caption, state, values }) => (
    <Demo key={state.kind} caption={caption} code={state.kind}>
      <ChangePasswordCard state={state} email={DEMO_EMAIL} defaultValues={values} onSubmit={noop} />
    </Demo>
  ));
}

/* ---------- Passkey ---------- */

const PASSKEYS: PasskeyItem[] = [
  {
    id: "pk-iphone",
    name: "iPhone 16 Pro",
    createdAt: new Date("2026-11-14T03:20:00Z"),
    lastUsedAt: new Date("2026-12-05T23:41:00Z"),
  },
  {
    id: "pk-macbook",
    name: "MacBook Air của Lan (iCloud Keychain)",
    createdAt: new Date("2026-11-20T13:05:00Z"),
    lastUsedAt: null,
  },
];

const PASSKEY_SAMPLES: {
  caption: string;
  state: PasskeyCardState;
  passkeys: PasskeyItem[];
  confirming?: string;
  deleting?: string;
  /** Thành viên không có mật khẩu. */
  member?: boolean;
}[] = [
  { caption: "Có hai passkey", state: { kind: "idle" }, passkeys: PASSKEYS },
  { caption: "Trống", state: { kind: "idle" }, passkeys: [] },
  { caption: "Xác nhận xoá", state: { kind: "idle" }, passkeys: PASSKEYS, confirming: "pk-iphone" },
  {
    caption: "Đang xoá",
    state: { kind: "idle" },
    passkeys: PASSKEYS,
    confirming: "pk-iphone",
    deleting: "pk-iphone",
  },
  { caption: "Đang thêm", state: { kind: "adding" }, passkeys: [] },
  { caption: "Huỷ thêm", state: { kind: "add-cancelled" }, passkeys: [] },
  { caption: "Thêm thất bại", state: { kind: "add-failed" }, passkeys: PASSKEYS },
  { caption: "Thiết bị không hỗ trợ", state: { kind: "unsupported" }, passkeys: [] },
  { caption: "Xoá thất bại", state: { kind: "delete-failed" }, passkeys: PASSKEYS },
  { caption: "Thành viên xác nhận xoá (không có mật khẩu)", state: { kind: "idle" }, passkeys: PASSKEYS, confirming: "pk-iphone", member: true },
  {
    caption: "Thành viên xoá passkey cuối cùng",
    state: { kind: "last-passkey" },
    passkeys: PASSKEYS.slice(0, 1),
    member: true,
  },
  { caption: "Mất mạng", state: { kind: "offline" }, passkeys: PASSKEYS },
];

export function PasskeyDemos() {
  return PASSKEY_SAMPLES.map(({ caption, state, passkeys, confirming, deleting, member }) => (
    <Demo key={caption} caption={caption} code={state.kind === "last-passkey" ? "last-passkey (400 LAST_PASSKEY)" : state.kind}>
      <PasskeyCard
        passkeys={passkeys}
        hasPassword={!member}
        state={state}
        defaultConfirmingId={confirming}
        deletingId={deleting}
        onAdd={noop}
        onDelete={noop}
      />
    </Demo>
  ));
}

export function PasskeyBannerDemos() {
  const [dismissed, setDismissed] = useState(false);
  return (
    <>
      <Demo caption="Mặc định (bấm nút đóng để ẩn tạm)">
        {dismissed ? (
          <p role="status" className="text-footnote text-text-muted">
            Đã ẩn gợi ý tới lần đăng nhập sau.{" "}
            <button type="button" className="min-h-touch text-text underline" onClick={() => setDismissed(false)}>
              Hiện lại
            </button>
          </p>
        ) : (
          <PasskeyBanner onAdd={noop} onDismiss={() => setDismissed(true)} />
        )}
      </Demo>
      <Demo caption="Đang chờ passkey" code="adding">
        <PasskeyBanner adding onAdd={noop} onDismiss={noop} />
      </Demo>
    </>
  );
}

/* ---------- Mở link mời ---------- */

const INVITE_NAME = "Nguyễn Thị Lan";

const INVITE_SAMPLES: { caption: string; status: InvitePasskeyStatus; canSkip?: boolean }[] = [
  { caption: "Vừa mở link, chưa có passkey", status: { kind: "idle" } },
  { caption: "Đang chờ Face ID", status: { kind: "adding" } },
  { caption: "Huỷ hộp thoại passkey", status: { kind: "cancelled" } },
  { caption: "Trình duyệt không hỗ trợ (trong app Zalo)", status: { kind: "unsupported" } },
  { caption: "Máy chủ không nhận passkey", status: { kind: "failed" } },
  { caption: "Mất mạng", status: { kind: "offline" } },
  { caption: "Link mới sau khi đổi máy, đã có passkey", status: { kind: "idle" }, canSkip: true },
];

export function InviteDemos() {
  return (
    <>
      {INVITE_SAMPLES.map(({ caption, status, canSkip }) => (
        <Demo key={caption} caption={caption} code={canSkip ? `${status.kind}, canSkip` : status.kind}>
          <Card variant="outline" className="px-4 py-6">
            <InvitePasskeyStep
              headingLevel={2}
              name={INVITE_NAME}
              status={status}
              canSkip={canSkip}
              onCreate={noop}
              onSkip={noop}
              onSignOut={noop}
            />
          </Card>
        </Demo>
      ))}
      <Demo caption="Link sai, hết hạn, đã dùng hoặc đã bị thay" code="invalid (410 INVITE_INVALID)">
        <Card variant="outline" className="px-4 py-6">
          <InviteProblem headingLevel={2} kind="invalid" />
        </Card>
      </Demo>
      <Demo caption="Chưa gửi được mã: mất mạng" code="offline">
        <Card variant="outline" className="px-4 py-6">
          <InviteProblem headingLevel={2} kind="offline" onRetry={noop} />
        </Card>
      </Demo>
    </>
  );
}
