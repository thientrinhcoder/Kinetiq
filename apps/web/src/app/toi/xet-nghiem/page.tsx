import type { Metadata } from "next";
import { BackLink } from "@/components/navigation/back-link";
import { resolveMockScenario } from "@/lib/data-source";
import { profileHomeHref } from "../health-profile-links";
import { LabResultsList } from "./lab-results-list";
import { readLabNotice } from "./lab-results-links";

export const metadata: Metadata = { title: "Kết quả xét nghiệm" };

export default async function LabResultsPage({ searchParams }: PageProps<"/toi/xet-nghiem">) {
  const params = await searchParams;
  // `?kich-ban=` chọn dữ liệu mẫu ở chế độ mock; chế độ api bỏ qua tham số này.
  const scenario = resolveMockScenario(params["kich-ban"]);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div data-slot="back">
        <BackLink href={profileHomeHref(scenario)}>Tôi</BackLink>
      </div>
      <div data-slot="title" className="flex flex-col gap-1">
        <h1 className="text-title-2">Kết quả xét nghiệm</h1>
        <p className="text-footnote text-text-muted">
          Theo dõi số trên phiếu khám của bạn. Kinetiq không chẩn đoán và không dùng các số này để tính điểm.
        </p>
      </div>
      <LabResultsList scenario={scenario} notice={readLabNotice(params)} />
    </div>
  );
}
