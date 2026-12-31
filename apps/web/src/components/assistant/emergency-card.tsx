import { Phone, TriangleAlert } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

/** Câu trả lời khẩn cấp, chữ nguyên văn của máy chủ. Chỉ câu vừa tới mới cắt lời trình đọc màn hình. */
export function EmergencyCard({ content, fresh }: { content: string; fresh: boolean }) {
  return (
    <div
      role={fresh ? "alert" : undefined}
      className="flex min-w-0 flex-col gap-3 rounded-md border border-danger bg-recovery-low-soft p-4"
    >
      <div className="flex min-w-0 gap-3">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger" />
        <p className="min-w-0 text-body break-words whitespace-pre-line text-text">{content}</p>
      </div>
      <a href="tel:115" className={cn(buttonVariants(), "w-full")}>
        <Phone aria-hidden="true" />
        Gọi 115
      </a>
    </div>
  );
}
