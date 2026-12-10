import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { ShowcaseSection } from "../thu-thanh-phan/specimen";
import { CheckingDemo, GuideDemo, KeyFormDemos, LiveConnectDemo, ResultDemos } from "./garmin-demos";

export const metadata: Metadata = {
  title: "Thử kết nối Garmin",
  robots: { index: false, follow: false },
};

const NAV = [
  ["huong-dan", "Tạo key"],
  ["dan-key", "Dán key"],
  ["kiem-tra", "Kiểm tra"],
  ["ket-qua", "Kết quả"],
  ["thu-that", "Bản thật"],
] as const;

// Trang trưng bày nội bộ cho luồng kết nối Garmin; không nằm trong thanh điều hướng đáy.
// Mô tả bố cục và hành vi: docs/design/garmin-connect-screens.md.
export default function GarminShowcasePage() {
  return (
    <div className="flex min-w-0 flex-col gap-10 pb-6">
      <header className="flex min-w-0 flex-col gap-3 pt-2">
        <Badge tone="neutral" size="sm" className="self-start">
          Hệ thống thiết kế · Garmin
        </Badge>
        <h1 className="text-title-1 text-text">Kết nối Garmin</h1>
        <p className="text-body text-text-muted">
          Bốn màn của luồng kết nối và mọi trạng thái: key sai, key hết hạn, Garmin bận, đang nạp lịch sử.
          Thành phần chỉ trình bày, không gọi máy chủ; key gõ vào đây không được gửi đi.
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
        id="huong-dan"
        index="01"
        title="Hướng dẫn tạo key"
        description="GarminKeyGuide. Bốn bước trên Garmin Connect; nhắc key chỉ hiện một lần và một key cho cả tài khoản."
      >
        <GuideDemo />
      </ShowcaseSection>

      <ShowcaseSection
        id="dan-key"
        index="02"
        title="Dán key"
        description="GarminKeyForm. Ô key kiểu mật khẩu có nút hiện/ẩn, tắt tự điền. Kiểm tra độ dài trước khi gửi."
      >
        <KeyFormDemos />
      </ShowcaseSection>

      <ShowcaseSection
        id="kiem-tra"
        index="03"
        title="Đang kiểm tra"
        description="GarminChecking. Hiện từ lúc gửi key tới khi có kết quả; không có nút."
      >
        <CheckingDemo />
      </ShowcaseSection>

      <ShowcaseSection
        id="ket-qua"
        index="04"
        title="Kết quả"
        description="GarminConnectResult. Thành công kèm tiến độ nạp lịch sử; mỗi lỗi có cách khắc phục từng bước và nút làm tiếp."
      >
        <ResultDemos />
      </ShowcaseSection>

      <ShowcaseSection
        id="thu-that"
        index="05"
        title="Thử bản thật"
        description="Đi hết bốn màn với máy chủ giả trong trang. Key bắt đầu bằng “sai” ra key sai, bằng “ban” ra Garmin bận."
      >
        <LiveConnectDemo />
      </ShowcaseSection>
    </div>
  );
}
