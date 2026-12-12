import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MetricsScreenFrame } from "@/components/metrics/frame";
import { resolveScreenParams, vnNow } from "@/lib/metrics";

export const metadata: Metadata = { title: "Giấc ngủ" };

const PATHNAME = "/chi-so/giac-ngu";
const HEADING_ID = "tieu-de-giac-ngu";

export default async function SleepPage({ searchParams }: PageProps<"/chi-so/giac-ngu">) {
  const today = vnNow().date;
  const params = resolveScreenParams(PATHNAME, await searchParams, today);
  if (params.kind === "redirect") redirect(params.href);
  const { date, range } = params;

  return (
    <MetricsScreenFrame pathname={PATHNAME} title="Giấc ngủ" headingId={HEADING_ID} date={date} today={today} range={range}>
      <p className="rounded-lg bg-surface p-4 text-footnote text-text-muted">Đang xây</p>
    </MetricsScreenFrame>
  );
}
