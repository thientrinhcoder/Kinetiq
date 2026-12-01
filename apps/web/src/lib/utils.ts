import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// Gộp lớp Tailwind, lớp sau thắng lớp trước (quy ước của shadcn/ui).
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
