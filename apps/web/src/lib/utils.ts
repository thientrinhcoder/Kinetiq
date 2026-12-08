import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// tailwind-merge cần biết thang cỡ chữ riêng trong tokens.css; nếu không, nó coi `text-footnote`
// là màu chữ và xoá mất khi gặp `text-text`. Tương tự, khoảng cách riêng (`touch`, `gutter`…) phải khai
// báo để lớp sau thắng: không có thì `min-w-touch` của Button và `min-w-44` truyền vào cùng tồn tại, và
// thứ tự CSS (không phải thứ tự lớp) quyết định bên thắng.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "footnote", "body", "headline", "title-3", "title-2", "title-1", "metric", "metric-xl"],
      spacing: ["touch", "gutter", "header", "tabbar", "frame"],
    },
  },
});

// Gộp lớp Tailwind, lớp sau thắng lớp trước (quy ước của shadcn/ui).
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
