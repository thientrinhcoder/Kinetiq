import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MetricsScreenFrame } from "@/components/metrics/frame";
import { SleepScreen } from "@/components/metrics/sleep/sleep-screen";
import { SleepScreenSkeleton } from "@/components/metrics/sleep/sleep-skeleton";
import { resolveMockScenario } from "@/lib/data-source";
import { resolveScreenParams, vnNow } from "@/lib/metrics";

export const metadata: Metadata = { title: "Giấc ngủ" };

const PATHNAME = "/chi-so/giac-ngu";
const HEADING_ID = "tieu-de-giac-ngu";

export default async function SleepPage({ searchParams }: PageProps<"/chi-so/giac-ngu">) {
  const today = vnNow().date;
  const query = await searchParams;
  const params = resolveScreenParams(PATHNAME, query, today);
  if (params.kind === "redirect") redirect(params.href);
  const { date, range, bucket } = params;
  // `?kich-ban=` chọn kịch bản dữ liệu mẫu (đang học, không có dữ liệu…); chế độ api bỏ qua.
  const scenario = resolveMockScenario(query["kich-ban"]);

  return (
    <MetricsScreenFrame pathname={PATHNAME} title="Giấc ngủ" headingId={HEADING_ID} date={date} today={today} range={range} bucket={bucket}>
      {/* Khoá theo ngày: đổi ngày hiện khung xương ngay, không giữ màn ngày cũ tới khi dữ liệu về. */}
      <Suspense key={date} fallback={<SleepScreenSkeleton />}>
        <SleepScreen date={date} today={today} range={range} bucket={bucket} scenario={scenario} />
      </Suspense>
    </MetricsScreenFrame>
  );
}
