import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MetricsScreenFrame, MetricsScreenLoading } from "@/components/metrics/frame";
import { RecoveryBody } from "@/components/metrics/recovery/recovery-body";
import { resolveMockScenario } from "@/lib/data-source";
import { resolveScreenParams, vnNow } from "@/lib/metrics";

export const metadata: Metadata = { title: "Hồi phục" };

const PATHNAME = "/chi-so/hoi-phuc";
const HEADING_ID = "tieu-de-hoi-phuc";

export default async function RecoveryPage({ searchParams }: PageProps<"/chi-so/hoi-phuc">) {
  const now = vnNow();
  const query = await searchParams;
  const params = resolveScreenParams(PATHNAME, query, now.date);
  if (params.kind === "redirect") redirect(params.href);
  const { date, range, bucket } = params;
  // `?kich-ban=alert` chọn kịch bản dữ liệu mẫu; chế độ api bỏ qua tham số này.
  const scenario = resolveMockScenario(query["kich-ban"]);

  return (
    <MetricsScreenFrame pathname={PATHNAME} title="Hồi phục" headingId={HEADING_ID} date={date} today={now.date} range={range} bucket={bucket}>
      {/* Khoá theo ngày: đổi ngày hiện khung xương ngay thay vì giữ màn ngày cũ. */}
      <Suspense key={date} fallback={<MetricsScreenLoading title="Hồi phục" />}>
        <RecoveryBody date={date} today={now.date} range={range} bucket={bucket} scenario={scenario} nowMinute={date === now.date ? now.minute : undefined} />
      </Suspense>
    </MetricsScreenFrame>
  );
}
