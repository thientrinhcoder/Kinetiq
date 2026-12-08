"use client";

import { GarminConnectRequestSchema } from "@kinetiq/contracts";
import { Eye, EyeOff, KeyRound, TriangleAlert, WifiOff } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AuthNotice } from "@/components/auth/auth-notice";
import { useOnStateChange } from "@/components/auth/use-on-state-change";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { TextField } from "@/components/ui/text-field";
import { cn } from "@/lib/utils";
import { GARMIN_ERROR_MESSAGES, GARMIN_MESSAGES } from "./garmin-messages";
import { GarminStepHeader } from "./garmin-step-header";

/**
 * Trạng thái màn dán key do nơi gọi API quyết định. Truyền đối tượng ổn định (từ `useState`): biểu mẫu
 * so tham chiếu để biết trạng thái vừa đổi và đưa con trỏ về ô key.
 */
export type GarminKeyFormState =
  | { kind: "idle" }
  /** Quay lại từ màn kết quả `INVALID_KEY`: nhắc key trước không đúng. */
  | { kind: "invalid-key" }
  /** Kết nối `needs_reauth` (`KEY_EXPIRED`): tiêu đề "Nhập key Garmin mới" và lời key hết hạn. */
  | { kind: "needs-reauth" }
  /** Không gửi được vì mất mạng; key chưa rời máy. */
  | { kind: "offline" }
  /** `PUT /api/sources/garmin` lỗi 5xx hoặc lỗi không nhận ra; key chưa được lưu. */
  | { kind: "server-error" };

export type GarminKeyFormProps = {
  state?: GarminKeyFormState;
  /** Gọi khi key qua kiểm tra hình thức (20–512 ký tự sau khi bỏ khoảng trắng). Nơi gọi chuyển sang màn 3. */
  onSubmit: (request: { apiKey: string }) => void;
  /** Có thì hiện nút ghost "Xem lại cách tạo key" (về màn 1). */
  onShowGuide?: () => void;
  headingLevel?: 1 | 2;
  className?: string;
};

const IDLE: GarminKeyFormState = { kind: "idle" };

/** Lỗi hình thức của key, dùng đúng lời trong `GarminConnectRequestSchema`. */
export function validateGarminKey(raw: string): string | undefined {
  if (raw.trim() === "") return GARMIN_MESSAGES.keyRequired;
  const parsed = GarminConnectRequestSchema.safeParse({ apiKey: raw });
  return parsed.success ? undefined : parsed.error.issues[0]?.message;
}

function StatusNotice({ state }: { state: GarminKeyFormState }) {
  switch (state.kind) {
    case "invalid-key":
      return (
        <AuthNotice
          tone="danger"
          title={GARMIN_ERROR_MESSAGES.INVALID_KEY.title}
          description="Hãy tạo key mới trên Garmin Connect rồi dán lại toàn bộ key."
        />
      );
    case "needs-reauth":
      return (
        <AuthNotice
          tone="danger"
          icon={<TriangleAlert />}
          title={GARMIN_ERROR_MESSAGES.KEY_EXPIRED.title}
          description={GARMIN_ERROR_MESSAGES.KEY_EXPIRED.description}
        />
      );
    case "offline":
      return (
        <AuthNotice
          tone="info"
          icon={<WifiOff />}
          title={GARMIN_MESSAGES.offlineTitle}
          description={GARMIN_MESSAGES.offlineDescription}
        />
      );
    case "server-error":
      return (
        <AuthNotice
          tone="danger"
          title={GARMIN_MESSAGES.serverErrorTitle}
          description={GARMIN_MESSAGES.serverErrorDescription}
        />
      );
    case "idle":
      return null;
  }
}

/**
 * Màn 2: dán key. Ô key kiểu mật khẩu có nút hiện/ẩn 44×44; tắt tự điền và gợi ý lưu của trình
 * quản lý mật khẩu (key không phải mật khẩu đăng nhập, không được lưu vào Keychain).
 */
export function GarminKeyForm({ state = IDLE, onSubmit, onShowGuide, headingLevel = 1, className }: GarminKeyFormProps) {
  const id = useId();
  const titleId = `${id}-tieu-de`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string>();
  const reauth = state.kind === "needs-reauth";

  // Quay lại vì key sai hoặc gửi không được: con trỏ về ô key, chọn sẵn để dán đè. Chạy cả khi màn vừa
  // được dựng lại với trạng thái lỗi (từ màn "Đang kiểm tra" quay về) lẫn khi trạng thái đổi tại chỗ.
  const focusKey = (next: GarminKeyFormState) => {
    if (next.kind === "idle") return;
    inputRef.current?.focus();
    inputRef.current?.select();
  };
  useOnStateChange(state, focusKey);
  const initialState = useRef(state);
  useEffect(() => {
    if (initialState.current.kind !== "needs-reauth") focusKey(initialState.current);
    // Chỉ chạy lúc dựng màn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const raw = String(new FormData(event.currentTarget).get("garmin-api-key") ?? "");
    const message = validateGarminKey(raw);
    setError(message);
    if (message) {
      inputRef.current?.focus();
      return;
    }
    onSubmit({ apiKey: raw.trim() });
  };

  return (
    <form
      noValidate
      autoComplete="off"
      aria-labelledby={titleId}
      onSubmit={handleSubmit}
      className={cn("flex min-w-0 flex-col gap-6", className)}
    >
      <GarminStepHeader
        step={2}
        titleId={titleId}
        headingLevel={headingLevel}
        title={reauth ? "Nhập key Garmin mới" : "Dán key Garmin"}
        description={
          reauth
            ? "Dán key mới bạn vừa tạo trên Garmin Connect. Key mới thay key đã hết hạn."
            : "Dán key bạn vừa chép từ Garmin Connect. Kinetiq kiểm tra key với Garmin ngay sau đó."
        }
      />

      <StatusNotice state={state} />

      <TextField
        ref={inputRef}
        id={`${id}-key`}
        name="garmin-api-key"
        label="Key Personal API"
        type={visible ? "text" : "password"}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        // Báo các trình quản lý mật khẩu phổ biến bỏ qua ô này (1Password, LastPass, Bitwarden, Dashlane).
        data-1p-ignore=""
        data-lpignore="true"
        data-bwignore=""
        data-form-type="other"
        error={error}
        hint="Key được mã hoá trước khi lưu. Kinetiq không hiện lại key sau khi bạn rời màn này."
        onChange={() => {
          if (error) setError(undefined);
        }}
        suffix={
          <IconButton
            label={visible ? "Ẩn key" : "Hiện key"}
            aria-pressed={visible}
            icon={visible ? <EyeOff /> : <Eye />}
            // Chạm nút không lấy focus khỏi ô, để bàn phím iOS không đóng giữa lúc dán.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => setVisible((value) => !value)}
            className="-mr-2.5"
          />
        }
      />

      <div className="flex min-w-0 flex-col gap-3">
        <Button type="submit" className="w-full" icon={<KeyRound aria-hidden="true" />}>
          Kiểm tra kết nối
        </Button>
        {onShowGuide ? (
          <Button variant="ghost" className="w-full" onClick={onShowGuide}>
            Xem lại cách tạo key
          </Button>
        ) : null}
      </div>
    </form>
  );
}
