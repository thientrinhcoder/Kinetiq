import { ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { ListRow } from "@/components/ui/list-row";
import { resolveMockScenario } from "@/lib/data-source";
import { AssistantCard } from "./assistant-card";
import { GarminConnectionRow } from "./garmin-connection-row";
import { scenarioQuery } from "./garmin/scenario-query";
import { AdminLink } from "./admin-link";
import { HealthProfileCard } from "./health-profile-card";
import { readSavedProfileNotice } from "./health-profile-links";
import { PasskeySection } from "./passkey-section";
import { PasswordSections } from "./password-section";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = { title: "Tôi" };

export default async function ProfilePage({ searchParams }: PageProps<"/toi">) {
  // `?kich-ban=` chọn kết nối Garmin mẫu ở chế độ mock; chế độ api bỏ qua tham số này.
  const params = await searchParams;
  const raw = params["kich-ban"];
  const scenario = resolveMockScenario(raw);
  return (
    <section aria-labelledby="tieu-de-toi" className="flex flex-col gap-3">
      <h1 id="tieu-de-toi" className="text-title-2">
        Tôi
      </h1>
      <HealthProfileCard scenario={scenario} savedNotice={readSavedProfileNotice(params)} />
      <AssistantCard scenario={scenario} href={`/toi/tro-ly${scenarioQuery(raw)}`} />
      <section aria-labelledby="tieu-de-ho-so" className="overflow-hidden rounded-lg bg-surface">
        <div className="p-4 pb-3">
          <h2 id="tieu-de-ho-so" className="text-headline">
            Hồ sơ và gia đình
          </h2>
          <p className="mt-1 text-footnote text-text-muted">
            Quản lý tài khoản Garmin đã kết nối, thành viên trong gia đình và quyền xem dữ liệu của
            từng người.
          </p>
        </div>
        <ul aria-label="Hồ sơ và gia đình" className="border-t border-border">
          <li>
            <GarminConnectionRow scenario={scenario} href={`/toi/garmin${scenarioQuery(raw)}`} />
          </li>
        </ul>
      </section>
      <section aria-labelledby="tieu-de-nhat-ky-toi" className="overflow-hidden rounded-lg bg-surface">
        <div className="p-4 pb-3">
          <h2 id="tieu-de-nhat-ky-toi" className="text-headline">
            Nhật ký
          </h2>
          <p className="mt-1 text-footnote text-text-muted">Chọn mục ghi mỗi tối, liều mặc định và giờ form tự hiện.</p>
        </div>
        <ul aria-label="Nhật ký" className="border-t border-border">
          <li>
            <ListRow icon={<ListChecks />} title="Danh mục nhật ký" href={`/toi/nhat-ky${scenarioQuery(raw)}`} />
          </li>
        </ul>
      </section>
      <AdminLink />
      <PasskeySection />
      <PasswordSections />
      <SignOutButton />
    </section>
  );
}
