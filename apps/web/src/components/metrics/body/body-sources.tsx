import Link from "next/link";
import { focusRing } from "@/components/ui/interaction";
import { bodySourceLines, type BodySourceLine } from "./body-model";

/**
 * Dòng nguồn dưới thành phần cơ thể: mỗi nhóm chỉ số lấy từ Garmin hay lần khám tự nhập, đo ngày nào, kèm
 * lối vào trang nhập số đo.
 */
export function BodySources({ sources, href }: { sources: Parameters<typeof bodySourceLines>[0]; href: string }) {
  const lines: BodySourceLine[] = bodySourceLines(sources);
  return (
    <div data-slot="body-sources" className="flex flex-col gap-1 px-1 text-caption text-text-subtle">
      {lines.map((line) => (
        <p key={line.origin}>
          <span className="font-semibold text-text-muted">{line.origin}</span>: {line.names}
        </p>
      ))}
      <p>
        <Link href={href} className={`font-semibold text-text underline underline-offset-2 ${focusRing}`}>
          Nhập số đo lần khám
        </Link>
      </p>
    </div>
  );
}
