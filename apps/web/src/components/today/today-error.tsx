"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ErrorState } from "@/components/states/error-state";

/** Lỗi tải dữ liệu Hôm nay thay các khối 3–7; "Thử lại" dựng lại màn từ server. */
export function TodayError({ message }: { message: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div data-slot="error">
      <ErrorState
        layout="section"
        description={message}
        retrying={pending}
        onRetry={() => startTransition(() => router.refresh())}
      />
    </div>
  );
}
