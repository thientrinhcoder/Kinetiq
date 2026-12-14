import type { Metadata } from "next";
import { JournalPagePanel } from "./journal-page-panel";

export const metadata: Metadata = { title: "Nhật ký" };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function JournalPage({ searchParams }: PageProps<"/nhat-ky">) {
  const params = await searchParams;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <JournalPagePanel
        // Đổi ngày thì dựng lại panel để không giữ form và thông báo của ngày trước.
        key={`${first(params.ngay) ?? ""}-${first(params["dung-lai"]) ?? ""}`}
        rawDate={first(params.ngay)}
        reuse={first(params["dung-lai"]) === "1"}
        // `?kich-ban=` chọn dữ liệu mẫu ở chế độ mock; chế độ api bỏ qua tham số này.
        scenario={first(params["kich-ban"])}
      />
    </div>
  );
}
