import { cn } from "@/lib/utils";

/**
 * Dấu Kinetiq (vòng ba cung quanh chữ K), cùng hình học với `public/icons/icon.svg` nhưng không có
 * nền đặc và tô bằng token để khớp nền tối. Trang trí: `aria-hidden`, tên app nằm ở chữ bên cạnh.
 */
export function KinetiqMark({ className }: { className?: string }) {
  return (
    <svg viewBox="150 150 724 724" aria-hidden="true" focusable="false" className={cn("size-14 shrink-0", className)}>
      <circle cx="512" cy="512" r="330" fill="none" strokeWidth="96" className="stroke-ring-track" />
      <g fill="none" strokeWidth="96" strokeLinecap="round">
        <path d="M597.4 193.2 A330 330 0 0 1 701.3 782.3" className="stroke-recovery-good" />
        <path d="M540.8 840.7 A330 330 0 0 1 193.2 597.4" className="stroke-strain" />
        <path d="M193.2 426.6 A330 330 0 0 1 426.6 193.2" className="stroke-sleep" />
      </g>
      <g fill="none" strokeWidth="80" strokeLinecap="round" strokeLinejoin="round" className="stroke-text">
        <path d="M427 372 V652" />
        <path d="M597 372 L449 512 L597 652" />
      </g>
    </svg>
  );
}
