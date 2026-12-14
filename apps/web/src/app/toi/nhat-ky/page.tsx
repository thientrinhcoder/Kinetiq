import type { Metadata } from "next";
import { BackLink } from "@/components/navigation/back-link";
import { resolveMockScenario } from "@/lib/data-source";
import { scenarioQuery } from "../garmin/scenario-query";
import { JournalCatalogPanel } from "./journal-catalog-panel";

export const metadata: Metadata = { title: "Danh mục nhật ký" };

export default async function JournalCatalogPage({ searchParams }: PageProps<"/toi/nhat-ky">) {
  const params = await searchParams;
  // `?kich-ban=` chọn dữ liệu mẫu ở chế độ mock; chế độ api bỏ qua tham số này.
  const raw = params["kich-ban"];
  const scenario = resolveMockScenario(raw);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div data-slot="back">
        <BackLink href={`/toi${scenarioQuery(raw)}`}>Tôi</BackLink>
      </div>
      <div data-slot="title" className="flex flex-col gap-1">
        <h1 className="text-title-2">Danh mục nhật ký</h1>
        <p className="text-footnote text-text-muted">
          Chọn mục bạn muốn ghi mỗi tối. Mục tắt không hiện trong form, các ngày đã ghi vẫn giữ nguyên.
        </p>
      </div>
      <JournalCatalogPanel scenario={scenario} />
    </div>
  );
}
