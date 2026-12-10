import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { ShowcaseSection } from "../thu-thanh-phan/specimen";
import { CreateMemberDemos, ForbiddenDemo, LiveAdminDemo, MemberListDemos } from "./admin-demos";

export const metadata: Metadata = {
  title: "Thử quản trị gia đình",
  robots: { index: false, follow: false },
};

const NAV = [
  ["trang", "Trang /quan-tri"],
  ["them-thanh-vien", "Thêm thành viên"],
  ["danh-sach", "Danh sách"],
  ["khong-quyen", "Không có quyền"],
] as const;

// Trang trưng bày nội bộ cho màn Quản trị gia đình (F1.3); không nằm trong thanh điều hướng đáy.
export default function AdminShowcasePage() {
  return (
    <div className="flex min-w-0 flex-col gap-10 pb-6">
      <header className="flex min-w-0 flex-col gap-3 pt-2">
        <Badge tone="neutral" size="sm" className="self-start">
          Hệ thống thiết kế · quản trị
        </Badge>
        <h1 className="text-title-1 text-text">Màn quản trị gia đình</h1>
        <p className="text-body text-text-muted">
          Mọi trạng thái của biểu mẫu thêm thành viên, danh sách tài khoản và trang không có quyền. Thành
          phần chỉ trình bày, không gọi máy chủ; Kinetiq không có trang đăng ký công khai.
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
        id="trang"
        index="01"
        title="Trang /quan-tri"
        description="AdminPageLayout ghép CreateMemberForm và MemberList. Bản chạy được: tạo người mới thì dòng đó hiện cuối danh sách với nhãn Vừa thêm; nhập lại email đã có thì báo trùng."
      >
        <LiveAdminDemo />
      </ShowcaseSection>

      <ShowcaseSection
        id="them-thanh-vien"
        index="02"
        title="Thêm thành viên"
        description="CreateMemberForm. Không có ô vai trò: mọi tài khoản mới là Thành viên và phải đổi mật khẩu tạm ở lần đăng nhập đầu."
      >
        <CreateMemberDemos />
      </ShowcaseSection>

      <ShowcaseSection
        id="danh-sach"
        index="03"
        title="Danh sách thành viên"
        description="MemberList. Vai trò và Chờ đổi mật khẩu là huy hiệu có biểu tượng và chữ; ngày tạo theo giờ Việt Nam."
      >
        <MemberListDemos />
      </ShowcaseSection>

      <ShowcaseSection
        id="khong-quyen"
        index="04"
        title="Không có quyền"
        description="AdminForbidden thay toàn bộ nội dung /quan-tri khi người mở là Thành viên."
      >
        <ForbiddenDemo />
      </ShowcaseSection>
    </div>
  );
}
