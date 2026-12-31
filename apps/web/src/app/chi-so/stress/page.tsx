import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MetricsScreenFrame } from "@/components/metrics/frame";
import { StressScreenBody, StressScreenSkeleton } from "@/components/metrics/stress";
import { resolveMockScenario } from "@/lib/data-source";
import { resolveScreenParams, vnNow } from "@/lib/metrics";

export const metadata: Metadata = { title: "Stress và năng lượng" };

const PATHNAME = "/chi-so/stress";
const HEADING_ID = "tieu-de-stress";

export default async function StressPage({ searchParams }: PageProps<"/chi-so/stress">) {
  const now = vnNow(); // đọc đồng hồ ở server, truyền xuống; thành phần biểu đồ không tự đọc
  const query = await searchParams;
  const params = resolveScreenParams(PATHNAME, query, now.date);
  if (params.kind === "redirect") redirect(params.href);
  const { date, range, bucket } = params;
  // `?kich-ban=` chỉ có tác dụng ở chế độ mock; chế độ api bỏ qua.
  const scenario = resolveMockScenario(query["kich-ban"]);

  return (
    <MetricsScreenFrame pathname={PATHNAME} title="Stress và năng lượng" headingId={HEADING_ID} date={date} today={now.date} range={range} bucket={bucket}>
      {/* Khoá theo ngày để đổi ngày hiện khung xương ngay. */}
      <Suspense key={date} fallback={<StressScreenSkeleton />}>
        <StressScreenBody date={date} today={now.date} nowMinute={now.minute} range={range} bucket={bucket} scenario={scenario} />
      </Suspense>
    </MetricsScreenFrame>
  );
}
