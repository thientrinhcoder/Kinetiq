import { CircleAlert } from "lucide-react";

/** Dòng lỗi ngay dưới một mục của form nhật ký. */
export function JournalFieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} className="flex items-start gap-1.5 px-3.5 pb-2.5 text-footnote text-danger">
      <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
      <span>{message}</span>
    </p>
  );
}
