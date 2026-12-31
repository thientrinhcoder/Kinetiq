"use client";

import type { AiProvider, AiSettings } from "@kinetiq/contracts";
import { ExternalLink, Eye, EyeOff, Info, WifiOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { AuthNotice } from "@/components/auth/auth-notice";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import { getDataSource, type DataSource, type MockScenario } from "@/lib/data-source";
import { clearInsightMarks } from "@/lib/today/insight-marks";
import { cn } from "@/lib/utils";
import {
  CUSTOM_MODEL,
  isAiOn,
  keyFailure,
  modelOf,
  offlineFailure,
  PROVIDER_NAMES,
  validateApiKey,
  validateModel,
  type KeyFailure,
  type ModelChoice,
} from "../ai-settings-logic";
import { ModelField } from "../model-field";
import { CheckField } from "../settings-parts";
import { useCheckSession, useLoaded } from "../use-loaded";

type FieldErrors = { key?: string; model?: string; paid?: string };

const KEY_FIELD = "ai-api-key";

function KeyForm({
  settings,
  dataSource,
  settingsHref,
}: {
  settings: AiSettings;
  dataSource: DataSource;
  settingsHref: string;
}) {
  const id = useId();
  const router = useRouter();
  const checkSession = useCheckSession();
  const keyRef = useRef<HTMLInputElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const customRef = useRef<HTMLInputElement>(null);
  const paidRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);

  const optionOf = (provider: AiProvider | null) =>
    settings.providers.find((candidate) => candidate.id === provider) ?? settings.providers[0]!;
  const [provider, setProvider] = useState<AiProvider>(() => optionOf(settings.provider).id);
  const option = optionOf(provider);
  const [choice, setChoice] = useState<ModelChoice>({ selected: option.defaultModel, custom: "" });
  const [paid, setPaid] = useState(false);
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [checking, setChecking] = useState(false);
  const [failure, setFailure] = useState<KeyFailure | null>(null);

  const name = PROVIDER_NAMES[provider];
  const aiOn = isAiOn(settings);
  const switching = aiOn && settings.provider !== null && settings.provider !== provider;

  const modelInput = () => (choice.selected === CUSTOM_MODEL ? customRef.current : selectRef.current);

  // Kết quả hỏng: đưa tiêu điểm tới chỗ sửa được. Mỗi lần kiểm tra là một đối tượng mới nên hỏng lặp lại vẫn chạy.
  useEffect(() => {
    if (!failure) return;
    if (failure.at === "model") (customRef.current ?? selectRef.current)?.focus();
    else if (failure.focus === "key") {
      keyRef.current?.focus();
      keyRef.current?.select();
    } else submitRef.current?.focus();
  }, [failure]);

  const chooseProvider = (next: AiProvider) => {
    setProvider(next);
    setChoice({ selected: optionOf(next).defaultModel, custom: "" });
    setPaid(false);
    setErrors({});
    setFailure(null);
    // Khoá của hãng cũ không bao giờ được gửi nhầm sang hãng mới.
    if (keyRef.current) keyRef.current.value = "";
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (checking) return;
    // Khoá chỉ nằm trong ô nhập và biến cục bộ của lần gửi này; không vào state, URL hay kho lưu trữ.
    const raw = keyRef.current?.value ?? "";
    const found: FieldErrors = {
      key: validateApiKey(raw),
      model: validateModel(choice),
      paid: provider === "google" && !paid ? "Tích ô này để dùng khoá Gemini." : undefined,
    };
    setErrors(found);
    setFailure(null);
    const firstInvalid = found.key ? keyRef.current : found.model ? modelInput() : found.paid ? paidRef.current : null;
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    if (!navigator.onLine) {
      setFailure({ ...offlineFailure });
      return;
    }
    setVisible(false);
    setChecking(true);
    try {
      await dataSource.saveAiKey({
        provider,
        apiKey: raw.trim(),
        model: modelOf(choice),
        ...(provider === "google" ? { paidTierConfirmed: true as const } : {}),
      });
      if (keyRef.current) keyRef.current.value = "";
      clearInsightMarks();
      const separator = settingsHref.includes("?") ? "&" : "?";
      router.replace(`${settingsHref}${separator}da-luu=khoa#nguon-ai`);
    } catch (error) {
      checkSession(error);
      const next = keyFailure(error, provider);
      setFailure({ ...next });
      if (next.at === "model") setErrors({ model: next.message });
      setChecking(false);
    }
  };

  return (
    <form
      noValidate
      // Nếu trình duyệt tự gửi biểu mẫu thì khoá vẫn không vào URL.
      method="post"
      autoComplete="off"
      aria-labelledby={`${id}-tieu-de`}
      aria-busy={checking || undefined}
      onSubmit={submit}
      className="flex min-w-0 flex-col gap-6"
    >
      <div className="flex flex-col gap-1">
        <h1 id={`${id}-tieu-de`} className="text-title-2">
          {settings.ownKey ? "Đổi khoá" : "Dùng khoá của tôi"}
        </h1>
        <p className="text-body text-text-muted">
          Không bắt buộc. Hãng AI tính tiền cho bạn theo lượng dùng, Kinetiq không thu.
        </p>
      </div>

      <ChoiceGroup
        legend="Hãng AI"
        name={`${id}-hang`}
        value={provider}
        readOnly={checking}
        options={settings.providers.map((candidate) => ({ value: candidate.id, label: candidate.label }))}
        onChange={chooseProvider}
        hint={provider === "openrouter" ? "OpenRouter chuyển số liệu tới hãng làm mô hình bạn chọn." : undefined}
      />

      <div className="flex min-w-0 flex-col gap-1.5">
        <a
          href={option.keyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ variant: "secondary" }), "w-full")}
        >
          <ExternalLink aria-hidden="true" className="size-5" />
          {`Lấy khoá ở ${name}`}
          <span className="sr-only"> (mở trang mới)</span>
        </a>
        <p className="text-footnote text-text-muted">
          Đăng nhập, tạo khoá mới cho riêng Kinetiq, đặt hạn mức chi tiêu rồi chép khoá về đây.
        </p>
      </div>

      {failure?.at === "notice" ? (
        <AuthNotice
          tone={failure.tone}
          icon={failure.offline ? <WifiOff /> : undefined}
          title={failure.title}
          description={failure.description}
        />
      ) : null}

      <TextField
        ref={keyRef}
        id={`${id}-khoa`}
        name={KEY_FIELD}
        label="Khoá API"
        type={visible ? "text" : "password"}
        readOnly={checking}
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
        error={errors.key}
        hint="Khoá được mã hoá trước khi lưu. Sau đó Kinetiq chỉ hiện bốn ký tự cuối."
        onChange={() => {
          if (errors.key) setErrors((current) => ({ ...current, key: undefined }));
        }}
        suffix={
          <IconButton
            label={visible ? "Ẩn khoá" : "Hiện khoá"}
            aria-pressed={visible}
            icon={visible ? <EyeOff /> : <Eye />}
            // Chạm nút không lấy tiêu điểm khỏi ô, để bàn phím iOS không đóng giữa lúc dán.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => setVisible((value) => !value)}
            className="-mr-2.5"
          />
        }
      />

      <div className="flex min-w-0 flex-col gap-4">
        <ModelField
          key={provider}
          option={option}
          choice={choice}
          error={errors.model}
          readOnly={checking}
          selectRef={selectRef}
          customRef={customRef}
          onChange={(next) => {
            setChoice(next);
            setErrors((current) => ({ ...current, model: undefined }));
          }}
        />
      </div>

      {provider === "google" ? (
        <div className="flex min-w-0 flex-col gap-2">
          <p className="flex items-start gap-2 rounded-md bg-surface-raised px-3 py-3 text-footnote text-text">
            <Info aria-hidden="true" className="mt-px size-4 shrink-0 text-text-muted" />
            <span className="min-w-0">
              Bậc miễn phí của Gemini dùng dữ liệu gửi lên để huấn luyện, và người của Google có thể đọc. Kinetiq không nhận ra
              bậc của khoá, nên cần bạn xác nhận.
            </span>
          </p>
          <CheckField
            ref={paidRef}
            label="Khoá này thuộc dự án đã bật thanh toán"
            checked={paid}
            errorId={`${id}-thanh-toan-loi`}
            error={errors.paid}
            onChange={(event) => {
              if (checking) return;
              setPaid(event.target.checked);
              setErrors((current) => ({ ...current, paid: undefined }));
            }}
          />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col gap-3">
        {switching && settings.provider ? (
          <p className="text-footnote text-text">
            {`Sau khi lưu, số liệu của bạn được gửi tới ${name} thay cho ${PROVIDER_NAMES[settings.provider]}.`}
          </p>
        ) : null}
        {aiOn ? null : (
          <p className="text-footnote text-text">Lưu khoá chưa bật AI. Bạn bật ở trang Trợ lý AI.</p>
        )}
        <Button ref={submitRef} type="submit" className="w-full" loading={checking} loadingText="Đang kiểm tra khoá…">
          Kiểm tra và lưu khoá
        </Button>
        <Link href={settingsHref} className={cn(buttonVariants({ variant: "ghost" }), "w-full")}>
          Để sau
        </Link>
      </div>
      <p role="status" className="sr-only">
        {checking ? `Đang kiểm tra khoá với ${name}…` : ""}
      </p>
    </form>
  );
}

/** Nhập hoặc đổi khoá riêng: kiểm hình thức, để API thử với hãng rồi mới lưu; hỏng thì khoá cũ vẫn chạy. */
export function AiKeyForm({ scenario, settingsHref }: { scenario?: MockScenario; settingsHref: string }) {
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const { state, reload } = useLoaded(() => dataSource.getAiSettings());

  if (state.status === "loading") {
    return (
      <LoadingState title="Đang tải cài đặt trợ lý…">
        <div className="flex flex-col gap-6">
          <Skeleton shape="title" />
          <Skeleton shape="block" className="h-52" />
          <Skeleton shape="block" className="h-32" />
        </div>
      </LoadingState>
    );
  }
  if (state.status === "error") {
    return <ErrorState layout="page" title="Không tải được cài đặt trợ lý" onRetry={reload} />;
  }
  return <KeyForm settings={state.value} dataSource={dataSource} settingsHref={settingsHref} />;
}
