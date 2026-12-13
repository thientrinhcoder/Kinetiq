"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ErrorState } from "@/components/states/error-state";

/** Lỗi mạng hoặc 5xx khi tải một buổi tập: "Thử lại" dựng lại màn từ server. */
export function ActivityError({ message }: { message: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div data-slot="error">
      <ErrorState
        layout="section"
        title="Không tải được buổi tập"
        description={message}
        retrying={pending}
        onRetry={() => startTransition(() => router.refresh())}
      />
    </div>
  );
}
