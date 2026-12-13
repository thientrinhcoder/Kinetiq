import type { Metadata } from "next";
import { Suspense } from "react";
import { ActivityScreen } from "@/components/metrics/activity/activity-screen";
import { ActivityScreenSkeleton } from "@/components/metrics/activity/activity-skeleton";
import { resolveMockScenario } from "@/lib/data-source";
import { vnNow } from "@/lib/metrics";

export const metadata: Metadata = { title: "Chi tiết hoạt động" };

export default async function ActivityPage({ params, searchParams }: PageProps<"/chi-so/hoat-dong/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  // `?kich-ban=` chọn kịch bản dữ liệu mẫu; chế độ api bỏ qua.
  const scenario = resolveMockScenario(query["kich-ban"]);
  return (
    <Suspense key={id} fallback={<ActivityScreenSkeleton />}>
      <ActivityScreen activityId={id} today={vnNow().date} scenario={scenario} />
    </Suspense>
  );
}
