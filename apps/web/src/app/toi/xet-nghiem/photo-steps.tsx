"use client";

import { LAB_EXTRACT_CONSENT_TEXT, type ExtractLabResultsResponse } from "@kinetiq/contracts";
import { Camera, FileText, FileUp, Info, PenLine, ScanLine, ScanText, Sun, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { cardVariants } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import type { PhotoError, PhotoErrorAction } from "./photo-flow-logic";
import { reviewSummaryLines } from "./photo-flow-logic";

/** Bước A: câu đồng ý nguyên văn, Đồng ý mở bước chọn cách lấy phiếu. Focus vào tiêu đề thẻ khi mở. */
export function PhotoConsentStep({ onAccept, cancelHref }: { onAccept: () => void; cancelHref: string }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), []);
  return (
    <section aria-labelledby="dong-y-doc-phieu" className={cardVariants({ className: "gap-4" })}>
      <div className="flex items-center gap-2">
        <ScanText aria-hidden="true" className="size-6 shrink-0 text-text" />
        <h2 id="dong-y-doc-phieu" ref={titleRef} tabIndex={-1} className="text-headline outline-none">
          Đọc số từ phiếu khám
        </h2>
      </div>
      <p className="text-body text-text">{LAB_EXTRACT_CONSENT_TEXT}</p>
      <p className="text-footnote text-text-muted">
        Nhận ảnh JPEG, PNG, WebP tối đa 5 MB, hoặc PDF tối đa 10 trang và 10 MB. Bạn sẽ soát từng dòng trước khi lưu.
      </p>
      <div className="flex flex-col gap-2">
        <Button onClick={onAccept} className="w-full">
          Đồng ý
        </Button>
        <Link href={cancelHref} className={buttonVariants({ variant: "ghost", className: "w-full" })}>
          Huỷ
        </Link>
      </div>
    </section>
  );
}

const TIPS: ReadonlyArray<{ icon: ReactNode; text: string }> = [
  { icon: <Sun />, text: "Đặt phiếu trên mặt phẳng, đủ sáng, không bóng tay." },
  { icon: <ScanLine />, text: "Chụp thẳng, thấy hết bảng kết quả và đơn vị." },
  { icon: <FileText />, text: "Phiếu nhiều trang thì chọn tệp PDF." },
];

/** Dải `role="status"` trên bước chọn cách lấy phiếu, ví dụ sau khi huỷ đọc. */
function PhotoNotice({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div role="status" className="flex items-start gap-2 rounded-md bg-surface-raised py-1 pr-1 pl-3">
      <Info aria-hidden="true" className="my-3 size-5 shrink-0 text-text-muted" />
      <p className="my-3 min-w-0 flex-1 text-footnote text-text">{message}</p>
      <IconButton label="Đóng thông báo" icon={<X />} onClick={onClose} />
    </div>
  );
}

/** Bước B: Chụp ảnh (ô chọn tệp có `capture`), Chọn tệp, mẹo chụp, Nhập tay. */
export function PhotoChooseStep({
  notice,
  onCloseNotice,
  onCapture,
  onPick,
  onManual,
}: {
  notice: string | null;
  onCloseNotice: () => void;
  onCapture: () => void;
  onPick: () => void;
  onManual: () => void;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {notice ? <PhotoNotice message={notice} onClose={onCloseNotice} /> : null}
      <div className="flex flex-col gap-3">
        <Button icon={<Camera />} onClick={onCapture} className="w-full">
          Chụp ảnh
        </Button>
        <Button variant="secondary" icon={<FileUp />} onClick={onPick} className="w-full">
          Chọn tệp
        </Button>
      </div>
      <ul className="flex flex-col gap-2">
        {TIPS.map((tip) => (
          <li key={tip.text} className="flex items-start gap-2 text-footnote text-text-muted">
            <span aria-hidden="true" className="mt-0.5 shrink-0 [&_svg]:size-4">
              {tip.icon}
            </span>
            {tip.text}
          </li>
        ))}
      </ul>
      <Button variant="ghost" icon={<PenLine />} onClick={onManual} className="w-full">
        Nhập tay
      </Button>
    </div>
  );
}

/** Bước C: đang chuẩn bị ảnh hoặc đang đọc; không có thanh phần trăm vì không biết tiến độ thật. */
export function PhotoReadingStep({
  preparing,
  slow,
  fileLabel,
  onCancel,
}: {
  preparing: boolean;
  slow: boolean;
  fileLabel: string;
  onCancel: () => void;
}) {
  const description = slow
    ? "Phiếu này lâu hơn thường lệ. Kinetiq vẫn đang đọc."
    : "Thường mất 5 đến 20 giây. Hãy giữ màn hình mở.";
  return (
    <div className={cardVariants({ className: "items-stretch gap-3 px-0 py-0" })}>
      <LoadingState
        title={preparing ? "Đang chuẩn bị ảnh…" : "Đang đọc phiếu…"}
        description={
          <>
            <span className="block">{description}</span>
            <span className="mt-1 block text-caption text-text-subtle">{fileLabel}</span>
          </>
        }
      />
      <div className="px-4 pb-4">
        <Button variant="secondary" size="sm" onClick={onCancel} className="w-full">
          Huỷ
        </Button>
      </div>
    </div>
  );
}

const ACTION_LABELS: Record<PhotoErrorAction, string> = {
  retake: "Chụp lại",
  "pick-again": "Chọn tệp khác",
  retry: "Thử lại",
  manual: "Nhập tay",
  "back-to-list": "Về Kết quả xét nghiệm",
};

/** Bước E: `ErrorState` (`role="alert"`), nút xếp dọc, chính trên phụ, luôn có Nhập tay. Focus vào tiêu đề lỗi. */
export function PhotoErrorStep({
  error,
  listHref,
  onAction,
}: {
  error: PhotoError;
  listHref: string;
  onAction: (action: PhotoErrorAction) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const heading = containerRef.current?.querySelector<HTMLElement>("h2");
    if (!heading) return;
    heading.tabIndex = -1;
    heading.classList.add("outline-none");
    heading.focus();
  }, [error]);

  const renderAction = (action: PhotoErrorAction, primary: boolean) => {
    const variant = primary ? "primary" : "secondary";
    const icon = action === "manual" ? <PenLine /> : undefined;
    if (action === "back-to-list") {
      return (
        <Link key={action} href={listHref} className={buttonVariants({ variant, className: "w-full" })}>
          {ACTION_LABELS[action]}
        </Link>
      );
    }
    return (
      <Button key={action} variant={variant} icon={icon} onClick={() => onAction(action)} className="w-full">
        {ACTION_LABELS[action]}
      </Button>
    );
  };

  return (
    <div ref={containerRef} className="flex min-w-0 flex-col gap-3">
      <ErrorState layout="section" title={error.title} description={error.description} />
      <div className="flex flex-col gap-2">
        {renderAction(error.primary, true)}
        {renderAction(error.secondary, false)}
      </div>
    </div>
  );
}

/** Khối tóm tắt trên màn soát (`role="status"`, đọc một lần khi vào bước). */
export function PhotoReviewSummary({ result }: { result: ExtractLabResultsResponse }) {
  return (
    <div role="status" className={cardVariants({ className: "gap-1" })}>
      {reviewSummaryLines(result).map((line, index, lines) => (
        <p
          key={line}
          className={index === lines.length - 1 ? "text-footnote text-text-muted" : "text-body text-text"}
        >
          {line}
        </p>
      ))}
    </div>
  );
}
