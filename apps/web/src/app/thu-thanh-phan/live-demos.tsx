"use client";

import { RefreshCw } from "lucide-react";
import { useRef, useState } from "react";
import { ErrorState } from "@/components/states/error-state";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { ListRow } from "@/components/ui/list-row";

// Thời gian giả lập một lần gọi mạng, chỉ cho trang trưng bày.
const DEMO_DELAY_MS = 1800;

function useDemoBusy() {
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const run = () => {
    if (timer.current) clearTimeout(timer.current);
    setBusy(true);
    timer.current = setTimeout(() => setBusy(false), DEMO_DELAY_MS);
  };
  return [busy, run] as const;
}

/** Nút thật: bấm để thấy trạng thái đang xử lý rồi trở lại. */
export function LiveSyncButtons() {
  const [syncing, sync] = useDemoBusy();
  const [refreshing, refresh] = useDemoBusy();
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3">
      <Button icon={<RefreshCw />} loading={syncing} loadingText="Đang đồng bộ…" onClick={sync}>
        Đồng bộ ngay
      </Button>
      <IconButton variant="secondary" label="Làm mới dữ liệu" icon={<RefreshCw />} loading={refreshing} onClick={refresh} />
    </div>
  );
}

/** Trạng thái lỗi thật: bấm "Thử lại" để thấy nút chuyển sang đang thử lại. */
export function LiveErrorState() {
  const [retrying, retry] = useDemoBusy();
  return (
    <ErrorState
      headingLevel={3}
      title="Không tải được điểm hồi phục"
      onRetry={retry}
      retrying={retrying}
    />
  );
}

/** Dòng danh sách dạng nút (cần onClick nên nằm trong thành phần client). */
export function LiveButtonRow({ title, description, disabled }: { title: string; description: string; disabled?: boolean }) {
  const [busy, run] = useDemoBusy();
  return (
    <ListRow
      title={title}
      description={busy ? "Đang kiểm tra…" : description}
      onClick={run}
      disabled={disabled}
    />
  );
}
