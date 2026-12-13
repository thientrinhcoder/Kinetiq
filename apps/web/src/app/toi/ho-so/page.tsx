import type { Metadata } from "next";
import { BackLink } from "@/components/navigation/back-link";
import { resolveMockScenario } from "@/lib/data-source";
import { profileHomeHref } from "../health-profile-links";
import { HealthProfileForm } from "./health-profile-form";

export const metadata: Metadata = { title: "Sửa hồ sơ sức khoẻ" };

export default async function EditHealthProfilePage({ searchParams }: PageProps<"/toi/ho-so">) {
  // `?kich-ban=` chọn dữ liệu mẫu ở chế độ mock; chế độ api bỏ qua tham số này.
  const scenario = resolveMockScenario((await searchParams)["kich-ban"]);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <BackLink href={profileHomeHref(scenario)}>Tôi</BackLink>
      <div className="flex flex-col gap-1">
        <h1 id="tieu-de-sua-ho-so" className="text-title-2">
          Sửa hồ sơ sức khoẻ
        </h1>
        <p className="text-footnote text-text-muted">Để trống ô nào thì Kinetiq coi như bạn chưa nhập ô đó.</p>
      </div>
      <HealthProfileForm scenario={scenario} />
    </div>
  );
}
