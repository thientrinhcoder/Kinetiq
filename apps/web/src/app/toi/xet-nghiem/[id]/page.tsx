import type { Metadata } from "next";
import { BackLink } from "@/components/navigation/back-link";
import { resolveMockScenario } from "@/lib/data-source";
import { labResultsHref } from "../lab-results-links";
import { LabResultEditForm } from "./lab-result-edit-form";

export const metadata: Metadata = { title: "Sửa kết quả xét nghiệm" };

export default async function EditLabResultPage({ params, searchParams }: PageProps<"/toi/xet-nghiem/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  // `?kich-ban=` chọn dữ liệu mẫu ở chế độ mock; chế độ api bỏ qua tham số này.
  const scenario = resolveMockScenario(query["kich-ban"]);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <BackLink href={labResultsHref(scenario)}>Kết quả xét nghiệm</BackLink>
      <h1 className="text-title-2">Sửa kết quả</h1>
      <LabResultEditForm id={id} scenario={scenario} />
    </div>
  );
}
