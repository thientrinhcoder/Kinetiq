"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ErrorState, LoadingState, OfflineState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { resolveRoute } from "@/lib/auth/route-guard";
import { useSession } from "@/lib/auth/session-context";
import { useRenderedPathname } from "@/lib/navigation/use-rendered-pathname";

/**
 * Chặn tuyến phía client, dựa vào `GET /api/me` (hoặc phiên giả ở chế độ mock), không đọc cookie.
 * Trang cần đăng nhập không hiện nội dung cho tới khi biết phiên; chuyển hướng bằng `replace` để
 * nút Back không quay lại trang bị chặn.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  // Trang /offline do service worker trả thay (địa chỉ vẫn là trang cần đăng nhập) là trang công khai:
  // hiện ngay để nút "Thử lại" của nó tải lại đúng địa chỉ khi có mạng.
  const pathname = useRenderedPathname();
  const router = useRouter();
  const { session, refresh } = useSession();
  const [retrying, setRetrying] = useState(false);
  // `search` chỉ đọc được ở client; khi dựng trên máy chủ, quyết định không cần nó
  // (trang công khai hiện ngay, trang cần đăng nhập chờ phiên).
  const search = typeof window === "undefined" ? "" : window.location.search;
  const decision = resolveRoute({ pathname, search, session });
  const target = decision.kind === "redirect" ? decision.to : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);

  const retry = async () => {
    setRetrying(true);
    try {
      await refresh();
      // Phần server của trang được dựng lúc máy chủ chưa phản hồi: dựng lại để không hiện lỗi cũ.
      router.refresh();
    } finally {
      setRetrying(false);
    }
  };

  switch (decision.kind) {
    case "render":
      return children;
    case "offline":
      return (
        <OfflineState
          layout="page"
          description="Cần kết nối mạng để kiểm tra phiên đăng nhập. Kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại."
          action={
            <Button variant="secondary" size="sm" loading={retrying} loadingText="Đang thử lại…" onClick={retry}>
              Thử lại
            </Button>
          }
        />
      );
    case "unavailable":
      return (
        <ErrorState
          layout="page"
          title="Chưa kiểm tra được phiên đăng nhập"
          onRetry={retry}
          retrying={retrying}
        />
      );
    default:
      return <LoadingState layout="page" title="Đang kiểm tra phiên đăng nhập…" />;
  }
}
