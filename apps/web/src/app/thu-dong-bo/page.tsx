import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { ShowcaseSection } from "../thu-thanh-phan/specimen";
import { LiveSyncDemos, SyncStateDemos, TodayPlacementDemo } from "./sync-demos";

export const metadata: Metadata = {
  title: "Thử đồng bộ",
  robots: { index: false, follow: false },
};

const NAV = [
  ["trang-thai", "Bốn trạng thái"],
  ["ban-that", "Bản thật"],
  ["vi-tri", "Vị trí"],
] as const;

// Trang trưng bày nội bộ cho nút "Đồng bộ ngay"; không nằm trong thanh điều hướng đáy.
// Mô tả bố cục và hành vi: docs/design/sync-button.md.
export default function SyncShowcasePage() {
  return (
    <div className="flex min-w-0 flex-col gap-10 pb-6">
      <header className="flex min-w-0 flex-col gap-3 pt-2">
        <Badge tone="neutral" size="sm" className="self-start">
          Hệ thống thiết kế · đồng bộ
        </Badge>
        <h1 className="text-title-1 text-text">Nút Đồng bộ ngay</h1>
        <p className="text-body text-text-muted">
          Mọi trạng thái của nút đồng bộ trên màn Hôm nay. Thành phần chỉ trình bày, không gọi máy chủ; bấm nút
          trong mẫu không gửi gì đi.
        </p>
        <nav aria-label="Mục trong trang" className="-mx-1 flex min-w-0 flex-wrap gap-1">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "px-3 text-text-muted")}>
              {label}
            </a>
          ))}
        </nav>
      </header>

      <ShowcaseSection
        id="trang-thai"
        index="01"
        title="Bốn trạng thái"
        description="Đã cập nhật, đang chạy, chờ giữa hai lần bấm, lỗi. Thời gian chờ đếm lùi thật theo đồng hồ máy."
      >
        <SyncStateDemos />
      </ShowcaseSection>

      <ShowcaseSection
        id="ban-that"
        index="02"
        title="Bản thật"
        description="Giả lập lần đồng bộ 2,5 giây. Bấm lại trong 5 phút kể từ lần bấm trước thì hiện thời gian chờ, như máy chủ trả 429."
      >
        <LiveSyncDemos />
      </ShowcaseSection>

      <ShowcaseSection
        id="vi-tri"
        index="03"
        title="Vị trí trên màn Hôm nay"
        description="Ngay dưới tiêu đề Hôm nay, trên ba thẻ điểm. Dòng Cập nhật lúc nằm bên trái, nút bên phải."
      >
        <TodayPlacementDemo />
      </ShowcaseSection>
    </div>
  );
}
