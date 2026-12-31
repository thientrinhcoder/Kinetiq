import { focusRing } from "@/components/ui/interaction";

/** Số 115 trong câu chữ: gọi được ngay, vùng chạm cao 44 mà không đẩy dòng chữ. */
export function CallLink() {
  return (
    <a href="tel:115" className={`relative rounded-xs font-semibold text-text underline after:absolute after:-inset-x-3 after:-inset-y-3.5 ${focusRing}`}>
      115
    </a>
  );
}
