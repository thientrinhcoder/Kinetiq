import {
  Bell,
  Footprints,
  HeartPulse,
  Moon,
  NotebookPen,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Watch,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/states/empty-state";
import { LoadingState } from "@/components/states/loading-state";
import { OfflineState } from "@/components/states/offline-state";
import { Badge, RecoveryBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle, cardVariants } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { SectionHeader } from "@/components/ui/section-header";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import {
  formatDate,
  formatDelta,
  formatDuration,
  formatNumber,
  formatPercent,
  formatRange,
  formatTime,
  formatWithUnit,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { LiveButtonRow, LiveErrorState, LiveSyncButtons } from "./live-demos";
import { ShowcaseSection, Specimen, SpecimenGrid } from "./specimen";

export const metadata: Metadata = {
  title: "Thử thành phần",
  robots: { index: false, follow: false },
};

// Mốc cố định để trang hiển thị giống nhau ở máy chủ và trình duyệt.
const SAVED_AT = new Date("2026-11-14T15:45:00Z"); // 22:45, 14/11/2026 giờ Việt Nam
const SYNCED_AT = new Date("2026-11-15T07:02:00Z"); // 14:02, 15/11/2026

const NAV = [
  ["nut", "Nút"],
  ["nut-bieu-tuong", "Nút biểu tượng"],
  ["the", "Thẻ"],
  ["o-nhap", "Ô nhập"],
  ["huy-hieu", "Huy hiệu"],
  ["danh-sach", "Danh sách"],
  ["khung-xuong", "Khung xương"],
  ["trang-thai", "Trạng thái dữ liệu"],
] as const;

const BUTTON_SAMPLES = [
  { variant: "primary", label: "Lưu nhật ký", busy: "Đang lưu…", icon: <NotebookPen /> },
  { variant: "secondary", label: "Kết nối Garmin", busy: "Đang kết nối…", icon: <Watch /> },
  { variant: "ghost", label: "Để sau", busy: "Đang lưu…", icon: null },
  { variant: "danger", label: "Xoá dữ liệu", busy: "Đang xoá…", icon: <Trash2 /> },
] as const;

const VARIANT_NAMES = {
  primary: "Chính",
  secondary: "Phụ",
  ghost: "Ghost",
  danger: "Nguy hiểm",
} as const;

const ICON_SAMPLES = [
  { variant: "ghost", label: "Thông báo", icon: <Bell /> },
  { variant: "secondary", label: "Đồng bộ ngay", icon: <RefreshCw /> },
  { variant: "primary", label: "Thêm nhật ký", icon: <Plus /> },
] as const;

export default function ComponentShowcasePage() {
  return (
    <div className="flex min-w-0 flex-col gap-10 pb-6">
      <header className="flex min-w-0 flex-col gap-3 pt-2">
        <Badge tone="neutral" size="sm" className="self-start">
          Hệ thống thiết kế · chỉ nền tối
        </Badge>
        <h1 className="text-title-1 text-text">Thư viện thành phần</h1>
        <p className="text-body text-text-muted">
          Mọi thành phần cơ bản của Kinetiq ở mọi biến thể và trạng thái. Trạng thái nhấn và focus
          được vẽ tĩnh để soát bằng mắt; bấm hoặc dùng phím Tab để thử bản thật.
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
        id="nut"
        index="01"
        title="Nút"
        description="Bốn biến thể, hai cỡ. Cỡ nhỏ thấp 44px nên vùng chạm vẫn đủ 44×44. Vô hiệu dùng chữ text-subtle trên surface-raised (5,73:1), không giảm độ đục."
      >
        {BUTTON_SAMPLES.map(({ variant, label, busy, icon }) => (
          <Card key={variant} variant="outline">
            <CardHeader>
              <CardTitle>{VARIANT_NAMES[variant]}</CardTitle>
              <code className="font-numeric text-caption text-text-subtle">variant=&quot;{variant}&quot;</code>
            </CardHeader>
            <SpecimenGrid>
              <Specimen caption="Mặc định">
                <Button variant={variant} icon={icon}>
                  {label}
                </Button>
              </Specimen>
              <Specimen caption="Nhấn (ép tĩnh)">
                <Button variant={variant} icon={icon} demoState="pressed" tabIndex={-1}>
                  {label}
                </Button>
              </Specimen>
              <Specimen caption="Focus bàn phím (ép tĩnh)">
                <Button variant={variant} icon={icon} demoState="focus" tabIndex={-1}>
                  {label}
                </Button>
              </Specimen>
              <Specimen caption="Vô hiệu">
                <Button variant={variant} icon={icon} disabled>
                  {label}
                </Button>
              </Specimen>
              <Specimen caption="Đang xử lý">
                <Button variant={variant} loading loadingText={busy}>
                  {label}
                </Button>
              </Specimen>
              <Specimen caption="Cỡ nhỏ, cao 44px">
                <Button variant={variant} size="sm" icon={icon}>
                  {label}
                </Button>
              </Specimen>
            </SpecimenGrid>
          </Card>
        ))}
        <Card>
          <CardTitle>Thử bản thật</CardTitle>
          <CardDescription>Bấm để thấy vòng xoay và chữ &quot;Đang đồng bộ…&quot; trong 2 giây.</CardDescription>
          <LiveSyncButtons />
        </Card>
      </ShowcaseSection>

      <ShowcaseSection
        id="nut-bieu-tuong"
        index="02"
        title="Nút biểu tượng"
        description="Luôn 44×44 và bắt buộc có prop label, được đọc như aria-label."
      >
        <Card variant="outline">
          {ICON_SAMPLES.map(({ variant, label, icon }) => (
            <div key={variant} className="flex min-w-0 flex-col gap-2">
              <p className="text-footnote text-text-muted">
                {label} · <code className="font-numeric text-caption text-text-subtle">{variant}</code>
              </p>
              <div className="grid min-w-0 grid-cols-4 gap-2">
                <Specimen caption="Mặc định">
                  <IconButton variant={variant} label={label} icon={icon} />
                </Specimen>
                <Specimen caption="Nhấn">
                  <IconButton variant={variant} label={label} icon={icon} demoState="pressed" tabIndex={-1} />
                </Specimen>
                <Specimen caption="Focus">
                  <IconButton variant={variant} label={label} icon={icon} demoState="focus" tabIndex={-1} />
                </Specimen>
                <Specimen caption="Vô hiệu">
                  <IconButton variant={variant} label={label} icon={icon} disabled />
                </Specimen>
              </div>
            </div>
          ))}
        </Card>
      </ShowcaseSection>

      <ShowcaseSection
        id="the"
        index="03"
        title="Thẻ"
        description="Nền surface bo 20px, đệm 16px. Thẻ lồng dùng raised; thẻ cả khối bấm được dùng cardVariants({ interactive: true })."
      >
        <Card>
          <CardHeader>
            <CardTitle>Khuyến nghị hôm nay</CardTitle>
            <RecoveryBadge level="good" size="sm" />
          </CardHeader>
          <p className="text-body text-text">
            Cơ thể đã sẵn sàng cho buổi tập vừa. Chạy nhẹ {formatDuration(45)}, giữ strain trong
            khoảng {formatRange(12, 14)}.
          </p>
          <Card variant="raised" className="flex-row items-baseline justify-between gap-2 p-3">
            <span className="text-footnote text-text-muted">HRV đêm qua</span>
            <span className="flex items-baseline gap-1">
              <span className="font-numeric text-title-2 tabular-nums">{formatNumber(58)}</span>
              <span className="text-footnote text-text-muted">ms</span>
              <span className="ml-1 text-footnote text-success">{formatDelta(4, "ms")}</span>
            </span>
          </Card>
          <CardFooter>
            <span>Cập nhật lúc {formatTime(SYNCED_AT)}</span>
            <Link href="/" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-mr-2")}>
              Xem Hôm nay
            </Link>
          </CardFooter>
        </Card>

        <SpecimenGrid>
          {(
            [
              ["Mặc định", undefined],
              ["Nhấn (ép tĩnh)", "pressed"],
              ["Focus (ép tĩnh)", "focus"],
            ] as const
          ).map(([caption, demo]) => (
            <Specimen key={caption} caption={caption} className="[&>div]:items-stretch">
              <Link
                href="/chi-so"
                data-demo-state={demo}
                tabIndex={demo ? -1 : undefined}
                className={cn(cardVariants({ interactive: true }), "w-full gap-1 p-3")}
              >
                <span className="text-footnote text-text-muted">Giấc ngủ</span>
                <span className="font-numeric text-title-2 text-sleep tabular-nums">{formatDuration(432)}</span>
              </Link>
            </Specimen>
          ))}
          <Specimen caption="Vô hiệu" className="[&>div]:items-stretch">
            <button type="button" disabled className={cn(cardVariants({ interactive: true }), "w-full gap-1 p-3")}>
              <span className="text-footnote">Giấc ngủ</span>
              <span className="font-numeric text-title-2 tabular-nums">{formatDuration(null)}</span>
            </button>
          </Specimen>
        </SpecimenGrid>
      </ShowcaseSection>

      <ShowcaseSection
        id="o-nhap"
        index="04"
        title="Ô nhập"
        description="Nhãn luôn hiện phía trên, chữ 16px để Safari không phóng to. Lỗi có biểu tượng và chữ, nối aria-describedby. Ô nhập không có trạng thái nhấn riêng: chạm vào là focus."
      >
        <Card variant="outline" className="gap-5">
          <TextField label="Cân nặng" name="can-nang" inputMode="decimal" defaultValue="62,5" suffix="kg" hint="Mặc định" />
          <TextField
            label="Giờ đi ngủ mục tiêu"
            name="gio-ngu"
            defaultValue={formatTime(SAVED_AT)}
            hint="Theo giờ Việt Nam. Focus (ép tĩnh)"
            demoState="focus"
          />
          <TextField
            label="Nhu cầu ngủ"
            name="nhu-cau-ngu"
            defaultValue="15g00p"
            error={`Nhập trong khoảng ${formatDuration(240)} tới ${formatDuration(720)}.`}
            required
          />
          <TextField
            label="Mã thiết bị Garmin"
            name="ma-garmin"
            defaultValue="Forerunner 965 · 3412"
            hint="Vô hiệu: quản trị viên đã khoá kết nối này."
            disabled
          />
          <TextField label="Ghi chú hôm nay" name="ghi-chu" placeholder="Ví dụ: ngủ muộn vì làm việc" />
        </Card>
      </ShowcaseSection>

      <ShowcaseSection
        id="huy-hieu"
        index="05"
        title="Huy hiệu"
        description="Chỉ hiển thị, không bấm được. Ba mức hồi phục luôn có biểu tượng và chữ."
      >
        <Card variant="outline">
          <CardTitle as="h3">Hồi phục · nền nhạt</CardTitle>
          <div className="flex min-w-0 flex-wrap gap-2">
            <RecoveryBadge level="good" />
            <RecoveryBadge level="fair" />
            <RecoveryBadge level="low" />
          </div>
          <CardTitle as="h3">Hồi phục · khối đặc</CardTitle>
          <div className="flex min-w-0 flex-wrap gap-2">
            <RecoveryBadge level="good" appearance="solid" />
            <RecoveryBadge level="fair" appearance="solid" />
            <RecoveryBadge level="low" appearance="solid" />
          </div>
          <CardTitle as="h3">Chỉ số · cỡ nhỏ</CardTitle>
          <div className="flex min-w-0 flex-wrap gap-2">
            <Badge tone="strain" size="sm">
              Strain {formatNumber(12.4, { fractionDigits: 1 })}
            </Badge>
            <Badge tone="sleep" size="sm">
              Ngủ {formatDuration(432)}
            </Badge>
            <Badge tone="stress" size="sm">
              Căng thẳng {formatPercent(38)}
            </Badge>
            <Badge tone="neutral" size="sm">
              Đang học cơ thể bạn (5/14 ngày)
            </Badge>
          </div>
        </Card>
      </ShowcaseSection>

      <ShowcaseSection
        id="danh-sach"
        index="06"
        title="Tiêu đề mục và dòng danh sách"
        description="Dòng cao tối thiểu 56px. Có href thì là liên kết, có onClick thì là nút, còn lại là dòng tĩnh."
      >
        <SectionHeader
          title="Chỉ số chính"
          description="So với nền 28 ngày"
          action={
            <Link href="/chi-so" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Xem tất cả
            </Link>
          }
        />
        <ListGroup label="Chỉ số chính">
          <li>
            <ListRow
              icon={<HeartPulse />}
              title="HRV"
              description={`${formatDelta(4, "ms")} so với nền`}
              value={formatWithUnit(58, "ms")}
              href="/chi-so"
            />
          </li>
          <li>
            <ListRow
              icon={<Moon />}
              title="Giấc ngủ"
              description="Nhấn (ép tĩnh)"
              value={formatDuration(432)}
              href="/chi-so"
              demoState="pressed"
            />
          </li>
          <li>
            <ListRow
              icon={<Footprints />}
              title="Bước chân"
              description="Focus (ép tĩnh)"
              value={formatWithUnit(8432, "bước")}
              href="/chi-so"
              demoState="focus"
            />
          </li>
          <li>
            <ListRow
              icon={<Watch />}
              title="Nhịp tim nghỉ"
              description="Dòng tĩnh"
              value={formatWithUnit(52, "nhịp/phút")}
              trailing={<RecoveryBadge level="fair" size="sm" />}
            />
          </li>
        </ListGroup>
        <ListGroup label="Cài đặt">
          <li>
            <LiveButtonRow title="Kiểm tra kết nối Garmin" description={`Lần cuối ${formatTime(SYNCED_AT)}, ${formatDate(SYNCED_AT)}`} />
          </li>
          <li>
            <LiveButtonRow title="Xuất dữ liệu" description="Vô hiệu: cần quyền quản trị" disabled />
          </li>
          <li>
            <ListRow icon={<Settings />} title="Cài đặt thông báo" href="/toi" />
          </li>
        </ListGroup>
      </ShowcaseSection>

      <ShowcaseSection
        id="khung-xuong"
        index="07"
        title="Khung xương"
        description="Mô phỏng bố cục thật khi đang tải. Giảm chuyển động: khối đứng yên."
      >
        <SpecimenGrid>
          <Specimen caption='shape="text"' className="[&>div]:flex-col [&>div]:items-stretch">
            <Skeleton />
          </Specimen>
          <Specimen caption='shape="title"' className="[&>div]:flex-col [&>div]:items-stretch">
            <Skeleton shape="title" />
          </Specimen>
          <Specimen caption='shape="metric"'>
            <Skeleton shape="metric" />
          </Specimen>
          <Specimen caption='shape="circle"'>
            <Skeleton shape="circle" className="size-12" />
          </Specimen>
        </SpecimenGrid>
        <LoadingState title="Đang tải thẻ khuyến nghị…">
          <Card>
            <div className="flex items-center justify-between gap-3">
              <Skeleton shape="title" className="w-2/5" />
              <Skeleton className="h-6 w-24 rounded-xs" />
            </div>
            <SkeletonText lines={3} />
            <Skeleton shape="block" className="h-14" />
          </Card>
        </LoadingState>
      </ShowcaseSection>

      <ShowcaseSection
        id="trang-thai"
        index="08"
        title="Trạng thái dữ liệu"
        description="Trống, đang tải, lỗi, ngoại tuyến. Mỗi cái có biểu tượng, tiêu đề, mô tả và hành động tuỳ chọn."
      >
        <EmptyState
          headingLevel={3}
          action={
            <Link href="/toi" className={buttonVariants({ variant: "secondary", size: "sm" })}>
              Kiểm tra kết nối
            </Link>
          }
        />
        <LoadingState headingLevel={3} description="Thường mất dưới 10 giây." />
        <LiveErrorState />
        <OfflineState layout="banner" savedAt={SAVED_AT} />
        <OfflineState headingLevel={3} savedAt={null} />
      </ShowcaseSection>
    </div>
  );
}
