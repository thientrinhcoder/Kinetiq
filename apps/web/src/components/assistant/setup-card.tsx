import Link from "next/link";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import type { SetupCopy } from "@/lib/assistant/copy";
import { cn } from "@/lib/utils";
import { CallLink } from "./call-link";

/** Việc cần làm trước khi hỏi được. Ô soạn vẫn mở vì câu khẩn cấp luôn được trả lời. */
export function SetupCard({ copy, primary }: { copy: SetupCopy; primary: boolean }) {
  return (
    <Card>
      <CardTitle>{copy.title}</CardTitle>
      <CardDescription>{copy.description}</CardDescription>
      <p className="text-footnote text-text-muted">
        Nếu đang có dấu hiệu nguy hiểm, hãy gọi <CallLink />.
      </p>
      <Link href={copy.action.href} className={cn(buttonVariants({ variant: primary ? "primary" : "secondary" }))}>
        {copy.action.label}
      </Link>
    </Card>
  );
}
