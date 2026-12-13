import type { Metadata } from "next";
import { BackLink } from "@/components/navigation/back-link";
import { resolveMockScenario } from "@/lib/data-source";
import { isPhotoMethod, labResultsHref } from "../lab-results-links";
import { LabResultsForm } from "../lab-results-form";
import { PhotoFlow } from "../photo-flow";

export async function generateMetadata({ searchParams }: PageProps<"/toi/xet-nghiem/them">): Promise<Metadata> {
  return { title: isPhotoMethod(await searchParams) ? "Chụp phiếu khám" : "Thêm kết quả xét nghiệm" };
}

export default async function NewLabResultsPage({ searchParams }: PageProps<"/toi/xet-nghiem/them">) {
  const params = await searchParams;
  // `?kich-ban=` chọn dữ liệu mẫu ở chế độ mock; chế độ api bỏ qua tham số này.
  const scenario = resolveMockScenario(params["kich-ban"]);
  // `?cach=chup`: cả luồng chụp phiếu chạy trong một thành phần client để kết quả đọc chỉ nằm trong bộ nhớ.
  if (isPhotoMethod(params)) return <PhotoFlow scenario={scenario} />;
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
