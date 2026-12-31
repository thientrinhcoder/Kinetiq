import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MetricsScreenFrame } from "@/components/metrics/frame";
import { StrainScreen } from "@/components/metrics/strain/strain-screen";
import { StrainScreenSkeleton } from "@/components/metrics/strain/strain-skeleton";
import { resolveMockScenario } from "@/lib/data-source";
import { resolveScreenParams, vnNow } from "@/lib/metrics";

export const metadata: Metadata = { title: "Strain" };

const PATHNAME = "/chi-so/strain";
const HEADING_ID = "tieu-de-strain";

export default async function StrainPage({ searchParams }: PageProps<"/chi-so/strain">) {
  const now = vnNow();
  const today = now.date;
  const query = await searchParams;
  const params = resolveScreenParams(PATHNAME, query, today);
  if (params.kind === "redirect") redirect(params.href);
  const { date, range, bucket } = params;
  // `?kich-ban=` chọn kịch bản dữ liệu mẫu (đang học, không có dữ liệu…); chế độ api bỏ qua.
  const scenario = resolveMockScenario(query["kich-ban"]);

  return (
    <MetricsScreenFrame pathname={PATHNAME} title="Strain" headingId={HEADING_ID} date={date} today={today} range={range} bucket={bucket}>
      {/* Khoá theo ngày: đổi ngày hiện khung xương ngay, không giữ màn ngày cũ tới khi dữ liệu về. */}
      <Suspense key={date} fallback={<StrainScreenSkeleton />}>
        <StrainScreen date={date} today={today} nowMinute={now.minute} range={range} bucket={bucket} scenario={scenario} />
      </Suspense>
    </MetricsScreenFrame>
  );
}
