import type { Metadata } from "next";
import { BackLink } from "@/components/navigation/back-link";
import { resolveMockScenario } from "@/lib/data-source";
import { labResultsHref } from "../lab-results-links";
import { LabResultsForm } from "../lab-results-form";

export const metadata: Metadata = { title: "Thêm kết quả xét nghiệm" };

export default async function NewLabResultsPage({ searchParams }: PageProps<"/toi/xet-nghiem/them">) {
  // `?kich-ban=` chọn dữ liệu mẫu ở chế độ mock; chế độ api bỏ qua tham số này.
  const scenario = resolveMockScenario((await searchParams)["kich-ban"]);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <BackLink href={labResultsHref(scenario)}>Kết quả xét nghiệm</BackLink>
      <div className="flex flex-col gap-1">
        <h1 className="text-title-2">Thêm kết quả xét nghiệm</h1>
        <p className="text-footnote text-text-muted">
          Nhập đúng số và đơn vị in trên phiếu. Mỗi lần lưu là một lần khám, tối đa 40 chỉ số.
        </p>
      </div>
      <LabResultsForm source="manual" scenario={scenario} />
    </div>
  );
}
