import type { Metadata } from "next";
import { BackLink } from "@/components/navigation/back-link";
import { resolveMockScenario } from "@/lib/data-source";
import { profileHomeHref } from "../health-profile-links";
import { BodyMeasurementsPanel } from "./body-measurements-panel";

export const metadata: Metadata = { title: "Số đo cơ thể" };

export default async function BodyMeasurementsPage({ searchParams }: PageProps<"/toi/so-do-co-the">) {
  const params = await searchParams;
  // `?kich-ban=` chọn dữ liệu mẫu ở chế độ mock; chế độ api bỏ qua tham số này.
  const scenario = resolveMockScenario(params["kich-ban"]);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div data-slot="back">
        <BackLink href={profileHomeHref(scenario)}>Tôi</BackLink>
      </div>
      <div data-slot="title" className="flex flex-col gap-1">
        <h1 className="text-title-2">Số đo cơ thể</h1>
        <p className="text-footnote text-text-muted">
          Nhập số đo mỗi lần đi khám. Chỉ số nào Garmin không có, hoặc lần cân Garmin cũ hơn, thì Kinetiq lấy từ
          lần khám mới nhất ở đây.
        </p>
      </div>
      <BodyMeasurementsPanel scenario={scenario} />
    </div>
  );
}
