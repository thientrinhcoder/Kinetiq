import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MetricsScreenFrame, MetricsScreenLoading } from "@/components/metrics/frame";
import { FitnessBody } from "@/components/metrics/fitness/fitness-body";
import { resolveMockScenario } from "@/lib/data-source";
import { resolveScreenParams, vnNow } from "@/lib/metrics";

export const metadata: Metadata = { title: "Thể lực" };

const PATHNAME = "/chi-so/the-luc";
const HEADING_ID = "tieu-de-the-luc";

export default async function FitnessPage({ searchParams }: PageProps<"/chi-so/the-luc">) {
  const today = vnNow().date;
  const query = await searchParams;
  const params = resolveScreenParams(PATHNAME, query, today);
  if (params.kind === "redirect") redirect(params.href);
  const { date, range, bucket } = params;
  // `?kich-ban=cirqa-only` chọn kịch bản dữ liệu mẫu; chế độ api bỏ qua tham số này.
  const scenario = resolveMockScenario(query["kich-ban"]);

  return (
    <MetricsScreenFrame pathname={PATHNAME} title="Thể lực" headingId={HEADING_ID} date={date} today={today} range={range} bucket={bucket}>
      <Suspense key={date} fallback={<MetricsScreenLoading title="Thể lực" />}>
        <FitnessBody date={date} today={today} range={range} bucket={bucket} scenario={scenario} />
      </Suspense>
    </MetricsScreenFrame>
  );
}
