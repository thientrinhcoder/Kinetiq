"use client";

import { Fingerprint, KeyRound, Plus, Trash2, WifiOff } from "lucide-react";
import { useId, useRef, useState, type Ref } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { formatDate, type DateInput } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AUTH_MESSAGES } from "./auth-messages";
import { AuthNotice } from "./auth-notice";
import { useOnStateChange } from "./use-on-state-change";

export type PasskeyItem = {
  id: string;
  /** Tên do trình duyệt hoặc người dùng đặt, ví dụ "iPhone 16 Pro". */
  name: string;
  createdAt: DateInput;
  /** `null`: chưa dùng lần nào. Bỏ trống: máy chủ không ghi lần dùng cuối, chỉ hiện ngày thêm. */
  lastUsedAt?: DateInput | null;
};

/** Trạng thái thao tác của khối passkey; danh sách truyền riêng qua `passkeys`. */
export type PasskeyCardState =
  | { kind: "idle" }
  | { kind: "adding" }
  | { kind: "add-cancelled" }
  | { kind: "add-failed" }
  | { kind: "unsupported" }
  | { kind: "delete-failed" }
  /** `LAST_PASSKEY`: thành viên không được xoá passkey cuối cùng. */
  | { kind: "last-passkey" }
  | { kind: "offline" };

export type PasskeyCardProps = {
  passkeys: readonly PasskeyItem[];
  state?: PasskeyCardState;
  /** Passkey đang được xoá: nút xác nhận của dòng đó hiện vòng xoay. */
  deletingId?: string | null;
  onAdd: () => void;
  /** Gọi sau bước xác nhận trong dòng. */
  onDelete: (id: string) => void;
  /** Dòng đang mở bước xác nhận lúc dựng; chỉ trang thử dùng. */
  defaultConfirmingId?: string | null;
  /** Nút "Thêm passkey", để nơi dùng đưa con trỏ về sau khi xoá xong một dòng. */
  addButtonRef?: Ref<HTMLButtonElement>;
  /**
   * Tài khoản có mật khẩu (Admin): bước xác nhận xoá nhắc mật khẩu vẫn dùng được. Thành viên không có
   * mật khẩu nên câu đó không đúng với họ. Mặc định `true`.
   */
  hasPassword?: boolean;
  className?: string;
};

const IDLE: PasskeyCardState = { kind: "idle" };

function StateNotice({ state }: { state: PasskeyCardState }) {
  switch (state.kind) {
    case "add-cancelled":
      return <AuthNotice tone="info" icon={<KeyRound />} title={AUTH_MESSAGES.passkeyAddCancelled} />;
    case "add-failed":
      return <AuthNotice tone="danger" title={AUTH_MESSAGES.passkeyAddFailed} />;
    case "unsupported":
      return <AuthNotice tone="info" icon={<KeyRound />} title={AUTH_MESSAGES.passkeyAddUnsupported} />;
    case "delete-failed":
      return <AuthNotice tone="danger" title="Chưa xoá được passkey. Hãy thử lại sau ít phút." />;
    case "last-passkey":
      return (
        <AuthNotice
          tone="info"
          icon={<KeyRound />}
          title={AUTH_MESSAGES.lastPasskey}
          description={AUTH_MESSAGES.lastPasskeyHint}
        />
      );
    case "offline":
      return (
        <AuthNotice tone="info" icon={<WifiOff />} title={AUTH_MESSAGES.offlineTitle} description={AUTH_MESSAGES.offlineDescription} />
      );
    default:
      return null;
  }
}

function usageText(passkey: PasskeyItem): string {
  const added = `Thêm ngày ${formatDate(passkey.createdAt)}`;
  if (passkey.lastUsedAt === undefined) return added;
  return passkey.lastUsedAt ? `${added} · Dùng lần cuối ${formatDate(passkey.lastUsedAt)}` : `${added} · Chưa dùng lần nào`;
}

/** Khối quản lý passkey trong `/toi`: liệt kê, thêm, xoá (có bước xác nhận), trạng thái trống. */
export function PasskeyCard({
  passkeys,
  state = IDLE,
  deletingId = null,
  onAdd,
  onDelete,
  defaultConfirmingId = null,
  addButtonRef,
  hasPassword = true,
  className,
}: PasskeyCardProps) {
  const id = useId();
  const [confirmingId, setConfirmingId] = useState<string | null>(defaultConfirmingId);
  const keepButtons = useRef(new Map<string, HTMLButtonElement>());
  const deleteButtons = useRef(new Map<string, HTMLButtonElement>());
  const lastClosed = useRef<string | null>(null);
  const adding = state.kind === "adding";
  const unsupported = state.kind === "unsupported";

  // Mở bước xác nhận: con trỏ tới nút an toàn "Giữ lại". Đóng: trả con trỏ về nút xoá của dòng.
  useOnStateChange(confirmingId, (next) => {
    if (next) keepButtons.current.get(next)?.focus();
    else if (lastClosed.current) deleteButtons.current.get(lastClosed.current)?.focus();
  });

  const closeConfirm = () => {
    lastClosed.current = confirmingId;
    setConfirmingId(null);
  };

  return (
    <Card className={cn("gap-4", className)}>
      <section aria-labelledby={`${id}-tieu-de`} className="flex min-w-0 flex-col gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-raised text-text-muted [&_svg]:size-5">
            <Fingerprint />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <CardTitle as="h2" id={`${id}-tieu-de`}>
                Passkey
              </CardTitle>
              {passkeys.length > 0 ? (
                <Badge tone="neutral" size="sm">
                  {passkeys.length} passkey
                </Badge>
              ) : null}
            </div>
            <CardDescription>
              {hasPassword
                ? "Đăng nhập bằng Face ID hoặc Touch ID thay cho mật khẩu."
                : "Bạn đăng nhập Kinetiq bằng Face ID hoặc vân tay. Thêm passkey trên máy mới để dùng được ở đó."}
            </CardDescription>
          </div>
        </div>

        <StateNotice state={state} />

        {passkeys.length === 0 ? (
          <div className="flex min-w-0 flex-col items-center gap-1 rounded-md border border-dashed border-border px-4 py-5 text-center">
            <p className="text-footnote font-semibold text-text">Chưa có passkey nào</p>
            <p className="text-footnote text-text-muted">
              Thêm passkey trên máy này để lần sau đăng nhập không cần gõ mật khẩu.
            </p>
          </div>
        ) : (
          <ul aria-label="Passkey đã thêm" className="flex min-w-0 flex-col divide-y divide-border rounded-md bg-surface-raised">
            {passkeys.map((passkey) => {
              const confirming = confirmingId === passkey.id;
              const deleting = deletingId === passkey.id;
              return (
                <li key={passkey.id} className="flex min-w-0 flex-col gap-3 py-2 pr-1 pl-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <KeyRound aria-hidden="true" className="size-5 shrink-0 text-text-muted" />
                    <div className="flex min-w-0 flex-1 flex-col py-1">
                      <span className="text-body text-text wrap-anywhere">{passkey.name}</span>
                      <span className="text-caption text-text-subtle">{usageText(passkey)}</span>
                    </div>
                    <IconButton
                      ref={(node) => {
                        if (node) deleteButtons.current.set(passkey.id, node);
                        else deleteButtons.current.delete(passkey.id);
                      }}
                      label={`Xoá passkey ${passkey.name}`}
                      icon={<Trash2 />}
                      aria-expanded={confirming}
                      disabled={deleting}
                      onClick={() => setConfirmingId(passkey.id)}
                    />
                  </div>
                  {confirming ? (
                    <div role="group" aria-label={`Xác nhận xoá passkey ${passkey.name}`} className="flex min-w-0 animate-fade-in flex-col gap-3 pr-2 pb-2">
                      <p className="text-footnote text-text">
                        Xoá passkey này? Bạn sẽ không đăng nhập bằng “{passkey.name}” được nữa.
                        {hasPassword ? " Mật khẩu vẫn dùng bình thường." : " Hãy chắc là bạn còn passkey khác."}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="danger"
                          size="sm"
                          icon={<Trash2 />}
                          loading={deleting}
                          loadingText="Đang xoá…"
                          onClick={() => onDelete(passkey.id)}
                        >
                          Xoá passkey
                        </Button>
                        <Button
                          ref={(node) => {
                            if (node) keepButtons.current.set(passkey.id, node);
                            else keepButtons.current.delete(passkey.id);
                          }}
                          variant="ghost"
                          size="sm"
                          disabled={deleting}
                          onClick={closeConfirm}
                        >
                          Giữ lại
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        <Button
          ref={addButtonRef}
          variant="secondary"
          className="w-full"
          icon={<Plus />}
          loading={adding}
          loadingText="Đang chờ passkey…"
          disabled={unsupported}
          onClick={onAdd}
        >
          Thêm passkey
        </Button>
      </section>
    </Card>
  );
}
