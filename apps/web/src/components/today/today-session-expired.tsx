"use client";

import { useEffect } from "react";
import { LoadingState } from "@/components/states/loading-state";
import { useSession } from "@/lib/auth/session-context";

/**
 * API trả 401 khi đang xem một ngày: kiểm lại phiên. Phiên vừa mất thì bộ chặn tuyến chuyển về đăng nhập
 * kèm `ly-do=het-phien` và giữ đúng địa chỉ đang xem. Không gọi `redirect()` của server ở đây vì phần
 * này đang stream trong ranh giới Suspense theo ngày, nơi chuyển hướng giữa chừng làm màn treo.
 */
export function TodaySessionExpired() {
  const { refresh } = useSession();
  useEffect(() => {
    void refresh();
  }, [refresh]);
  return <LoadingState layout="section" title="Đang kiểm tra phiên đăng nhập…" />;
}
