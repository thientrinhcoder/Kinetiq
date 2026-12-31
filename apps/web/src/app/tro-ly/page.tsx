import type { Metadata } from "next";
import { AssistantScreen } from "@/components/assistant/assistant-screen";

export const metadata: Metadata = { title: "Trợ lý" };

export default async function AssistantPage({ searchParams }: PageProps<"/tro-ly">) {
  // `?kich-ban=` chọn dữ liệu mẫu ở chế độ mock. `?cuoc=` đổi mà không tải lại trang nên màn tự đọc ở trình duyệt.
  const raw = (await searchParams)["kich-ban"];
  return <AssistantScreen scenario={typeof raw === "string" ? raw : undefined} />;
}
