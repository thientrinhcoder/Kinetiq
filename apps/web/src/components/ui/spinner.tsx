import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Biểu tượng đang xử lý, chỉ trang trí (`aria-hidden`). Trạng thái phải được nói bằng chữ bên cạnh
 * hoặc `aria-busy` trên phần tử cha. Khi giảm chuyển động, `animate-sync-spin` tắt nên biểu tượng
 * đứng yên.
 */
export function Spinner({ className, ...props }: ComponentProps<typeof LoaderCircle>) {
  return (
    <LoaderCircle
      aria-hidden="true"
      strokeWidth={2.25}
      className={cn("size-5 shrink-0 animate-sync-spin", className)}
      {...props}
    />
  );
}
