import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { BandsSection } from "../thu-diem/bands-section";

export const metadata: Metadata = {
  title: "Thử dải điểm",
  robots: { index: false, follow: false },
};

// Trang thử riêng của mục "Dải điểm" để xem độc lập với /thu-diem; không nằm trong thanh điều hướng đáy.
// Quy tắc: docs/design/score-bands.md.
export default function ScoreBandsShowcasePage() {
  return (
    <div className="flex min-w-0 flex-col gap-10 pb-6">
      <header className="flex min-w-0 flex-col gap-3 pt-2">
        <Badge tone="neutral" size="sm" className="self-start">
          Hệ thống thiết kế · điểm
        </Badge>
        <h1 className="text-title-1 text-text">Dải điểm</h1>
        <p className="text-body text-text-muted">
          Dải, nhãn chữ và cách làm tròn của ba điểm. Thành phần chỉ trình bày, không gọi máy chủ.
        </p>
      </header>
      <BandsSection />
    </div>
  );
}
