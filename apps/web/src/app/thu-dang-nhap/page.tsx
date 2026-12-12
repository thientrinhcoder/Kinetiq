import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { ShowcaseSection } from "../thu-thanh-phan/specimen";
import {
  ChangePasswordDemos,
  ForcePasswordDemos,
  InviteDemos,
  LiveLoginDemo,
  LoginDemos,
  PasskeyBannerDemos,
  PasskeyDemos,
} from "./auth-demos";

export const metadata: Metadata = {
  title: "Thử đăng nhập",
  robots: { index: false, follow: false },
};

const NAV = [
  ["dang-nhap", "Đăng nhập"],
  ["doi-mat-khau", "Buộc đổi mật khẩu"],
  ["doi-mat-khau-toi", "Đổi mật khẩu"],
  ["passkey", "Passkey"],
  ["link-moi", "Link mời"],
] as const;

// Trang trưng bày nội bộ cho màn đăng nhập và tài khoản; không nằm trong thanh điều hướng đáy.
// Mô tả bố cục và hành vi: docs/design/login-screens.md.
export default function LoginShowcasePage() {
  return (
    <div className="flex min-w-0 flex-col gap-10 pb-6">
      <header className="flex min-w-0 flex-col gap-3 pt-2">
        <Badge tone="neutral" size="sm" className="self-start">
          Hệ thống thiết kế · đăng nhập
        </Badge>
        <h1 className="text-title-1 text-text">Màn đăng nhập và tài khoản</h1>
        <p className="text-body text-text-muted">
          Mọi trạng thái của đăng nhập, đổi mật khẩu, passkey và mở link mời. Thành phần chỉ
          trình bày, không gọi máy chủ; bấm nút trong mẫu không gửi gì đi.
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
        id="dang-nhap"
        index="01"
        title="Đăng nhập"
        description="LoginForm cho /dang-nhap. Lỗi sai thông tin không chỉ ra ô nào sai. Bị khoá thì nút Đăng nhập vô hiệu và số phút tự giảm."
      >
        <LiveLoginDemo />
        <LoginDemos />
      </ShowcaseSection>

      <ShowcaseSection
        id="doi-mat-khau"
        index="02"
        title="Buộc đổi mật khẩu"
        description="ForcePasswordChangeForm cho /doi-mat-khau, chỉ còn cho tài khoản cũ đang dùng mật khẩu tạm. Chỉ báo độ mạnh theo quy tắc ít nhất 10 ký tự, có chữ và số."
      >
        <ForcePasswordDemos />
      </ShowcaseSection>

      <ShowcaseSection
        id="doi-mat-khau-toi"
        index="03"
        title="Đổi mật khẩu trong Tôi"
        description="ChangePasswordCard. Đổi xong thì xoá ba ô và báo các thiết bị khác đã được đăng xuất."
      >
        <ChangePasswordDemos />
      </ShowcaseSection>

      <ShowcaseSection
        id="passkey"
        index="04"
        title="Passkey"
        description="PasskeyCard trong /toi và PasskeyBanner gợi ý cho Admin chưa có passkey. Xoá luôn qua bước xác nhận trong dòng."
      >
        <PasskeyBannerDemos />
        <PasskeyDemos />
      </ShowcaseSection>

      <ShowcaseSection
        id="link-moi"
        index="05"
        title="Mở link mời"
        description="Trang /moi: InvitePasskeyStep dẫn thành viên tạo passkey ngay sau khi mở link; InviteProblem khi link không dùng được hoặc chưa gửi được mã."
      >
        <InviteDemos />
      </ShowcaseSection>
    </div>
  );
}
