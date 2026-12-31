import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BodyBody } from "@/components/metrics/body/body-body";
import { MetricsScreenFrame, MetricsScreenLoading } from "@/components/metrics/frame";
import { resolveMockScenario } from "@/lib/data-source";
import { resolveScreenParams, vnNow } from "@/lib/metrics";

export const metadata: Metadata = { title: "Sinh hoạt và cơ thể" };

const PATHNAME = "/chi-so/sinh-hoat";
const HEADING_ID = "tieu-de-sinh-hoat";

export default async function BodyPage({ searchParams }: PageProps<"/chi-so/sinh-hoat">) {
  const today = vnNow().date;
  const query = await searchParams;
  const params = resolveScreenParams(PATHNAME, query, today);
  if (params.kind === "redirect") redirect(params.href);
  const { date, range, bucket } = params;
  // `?kich-ban=cirqa-only` chọn kịch bản dữ liệu mẫu; chế độ api bỏ qua tham số này.
  const scenario = resolveMockScenario(query["kich-ban"]);

  return (
    <MetricsScreenFrame pathname={PATHNAME} title="Sinh hoạt và cơ thể" headingId={HEADING_ID} date={date} today={today} range={range} bucket={bucket}>
      <Suspense key={date} fallback={<MetricsScreenLoading title="Sinh hoạt và cơ thể" />}>
        <BodyBody date={date} today={today} range={range} bucket={bucket} scenario={scenario} />
      </Suspense>
    </MetricsScreenFrame>
  );
}
