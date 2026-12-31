"use client";

import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { formatDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { GARMIN_ERROR_MESSAGES, GARMIN_MESSAGES, backfillPercent, formatBackfillProgress } from "./garmin-messages";
import { GarminConnectLink } from "./garmin-connect-link";
import type { GarminResultState } from "./garmin-state";
import { GarminStepHeader } from "./garmin-step-header";

/** "22:00, 08/12/2026" theo giờ Việt Nam. */
export function formatSyncMoment(iso: string): string {
  const date = new Date(iso);
  return `${formatTime(date)}, ${formatDate(date)}`;
}

export type GarminBackfillProgressProps = {
  daysLoaded: number;
  daysTotal: number;
  /** `failed`: chữ "Đã nạp 12/28 ngày", thanh màu `recovery-fair`. */
  failed?: boolean;
  className?: string;
};

/**
 * Tiến độ nạp lịch sử: chữ "Đang nạp lịch sử 12/28 ngày" và thanh `progressbar` có giá trị đọc được.
 * Thanh `strain` trên `ring-track` (nét phi văn bản ≥ 3:1); độ dài đổi có `motion-reduce:transition-none`.
 */
export function GarminBackfillProgress({ daysLoaded, daysTotal, failed = false, className }: GarminBackfillProgressProps) {
  const id = useId();
  const total = Math.max(1, daysTotal);
  const loaded = Math.min(total, Math.max(0, daysLoaded));
  const label = failed ? `Đã nạp ${loaded}/${total} ngày` : formatBackfillProgress(loaded, total);
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <p id={`${id}-nhan`} className="font-numeric text-footnote font-semibold text-text tabular-nums">
        {label}
      </p>
      <div
        role="progressbar"
        aria-labelledby={`${id}-nhan`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={loaded}
        aria-valuetext={`${loaded} trên ${total} ngày`}
        className="h-2 w-full overflow-hidden rounded-full bg-ring-track"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-(--duration-slow) ease-standard motion-reduce:transition-none",
            failed ? "bg-recovery-fair" : "bg-strain",
          )}
          style={{ width: `${backfillPercent(loaded, total)}%` }}
        />
      </div>
    </div>
  );
}

export type GarminConnectResultProps = {
  state: GarminResultState;
  /** "Về Hôm nay": rời luồng. */
  onDone: () => void;
  /** "Nhập lại key" / "Nhập key mới" / "Đổi key": về màn 2. */
  onReenterKey: () => void;
  /** "Kiểm tra lại" với key đang lưu (`POST /api/sources/garmin/check`): về màn 3. */
  onRetryCheck: () => void;
  headingLevel?: 1 | 2;
  className?: string;
};

type Tone = "success" | "warning" | "danger";

const toneIcon: Record<Tone, ReactNode> = {
  success: <CircleCheck className="text-recovery-good" />,
  warning: <TriangleAlert className="text-recovery-fair" />,
  danger: <CircleAlert className="text-danger" />,
};

function ResultFrame({
  tone,
  title,
  description,
  headingLevel,
  children,
  actions,
  className,
}: {
  tone: Tone;
  title: string;
  description: ReactNode;
  headingLevel: 1 | 2;
  children?: ReactNode;
  actions: ReactNode;
  className?: string;
}) {
  const id = useId();
  const titleId = `${id}-tieu-de`;
  return (
    <section aria-labelledby={titleId} className={cn("flex min-w-0 flex-col gap-6", className)}>
      {/* Tiêu đề kết quả nằm trong vùng thông báo để trình đọc màn hình đọc ngay khi màn đổi. */}
      <div role={tone === "danger" ? "alert" : "status"} className="min-w-0 animate-fade-in">
        <GarminStepHeader
          step={4}
          titleId={titleId}
          headingLevel={headingLevel}
          icon={toneIcon[tone]}
          title={title}
          description={description}
        />
      </div>
      {children}
      <div className="flex min-w-0 flex-col gap-3">{actions}</div>
    </section>
  );
}

/** Màn 4: kết quả kiểm tra. Mỗi lỗi có lời, cách khắc phục từng bước và nút làm tiếp. */
export function GarminConnectResult({
  state,
  onDone,
  onReenterKey,
  onRetryCheck,
  headingLevel = 1,
  className,
}: GarminConnectResultProps) {
  const SubHeading = headingLevel === 1 ? "h2" : "h3";
  const doneButton = (
    <Button className="w-full" onClick={onDone}>
      Về Hôm nay
    </Button>
  );

  switch (state.kind) {
    case "backfilling":
      return (
        <ResultFrame
          tone="success"
          title={GARMIN_MESSAGES.connectedTitle}
          description="Kinetiq đang nạp dữ liệu những ngày gần đây từ Garmin. Bạn có thể rời màn này, việc nạp vẫn chạy tiếp."
          headingLevel={headingLevel}
          className={className}
          actions={doneButton}
        >
          <div className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface p-4">
            <GarminBackfillProgress daysLoaded={state.daysLoaded} daysTotal={state.daysTotal} />
            <p className="text-footnote text-text-muted">
              Hồi phục và Giấc ngủ hiện dần khi đủ dữ liệu. Sau đó Kinetiq tự đồng bộ nhiều lần mỗi ngày.
            </p>
          </div>
        </ResultFrame>
      );

    case "connected":
      return (
        <ResultFrame
          tone="success"
          title={GARMIN_MESSAGES.connectedTitle}
          description="Dữ liệu gần đây đã nạp xong. Kinetiq tự đồng bộ nhiều lần mỗi ngày, bạn không cần làm gì thêm."
          headingLevel={headingLevel}
          className={className}
          actions={
            <>
              {doneButton}
              <Button variant="ghost" className="w-full" onClick={onReenterKey}>
                Đổi key
              </Button>
            </>
          }
        >
          <p className="text-footnote text-text-muted">
            {state.lastSyncedAt ? `Đồng bộ lần cuối ${formatSyncMoment(state.lastSyncedAt)}` : "Chưa có lần đồng bộ nào"}
          </p>
        </ResultFrame>
      );

    case "backfill-failed":
      return (
        <ResultFrame
          tone="warning"
          title="Đã kết nối, lịch sử chưa nạp xong"
          description="Việc nạp dữ liệu cũ dừng giữa chừng vì Garmin bận hoặc mất kết nối. Key vẫn đúng, bạn không cần nhập lại."
          headingLevel={headingLevel}
          className={className}
          actions={doneButton}
        >
          <div className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface p-4">
            <GarminBackfillProgress daysLoaded={state.daysLoaded} daysTotal={state.daysTotal} failed />
            <p className="text-footnote text-text-muted">
              Kinetiq tự nạp tiếp từ ngày còn thiếu ở lần đồng bộ kế, không nạp lại những ngày đã có.
            </p>
          </div>
        </ResultFrame>
      );

    case "error": {
      const message = GARMIN_ERROR_MESSAGES[state.code];
      const reenter = message.action === "reenter-key";
      return (
        <ResultFrame
          tone="danger"
          title={message.title}
          description={message.description}
          headingLevel={headingLevel}
          className={className}
          actions={
            reenter ? (
              <>
                <Button className="w-full" onClick={onReenterKey}>
                  {state.code === "KEY_EXPIRED" ? "Nhập key mới" : "Nhập lại key"}
                </Button>
                <GarminConnectLink />
              </>
            ) : (
              <>
                <Button className="w-full" onClick={onRetryCheck}>
                  Kiểm tra lại
                </Button>
                <Button variant="ghost" className="w-full" onClick={onReenterKey}>
                  Nhập key khác
                </Button>
              </>
            )
          }
        >
          <div className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface p-4">
            <SubHeading className="text-headline text-text">Cách khắc phục</SubHeading>
            <ol className="flex min-w-0 list-decimal flex-col gap-2 pl-5 text-body text-text marker:font-numeric marker:text-text-muted">
              {message.fix.map((step) => (
                <li key={step} className="pl-1">
                  {step}
                </li>
              ))}
            </ol>
            {state.lastSyncedAt ? (
              <p className="text-footnote text-text-muted">
                Đồng bộ thành công lần cuối {formatSyncMoment(state.lastSyncedAt)}. Dữ liệu tới lúc đó vẫn giữ nguyên.
              </p>
            ) : null}
          </div>
        </ResultFrame>
      );
    }
  }
}
