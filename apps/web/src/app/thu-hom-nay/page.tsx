import type { TodayResponse } from "@kinetiq/contracts";
import {
  todayAlertFixture,
  todayLearningFixture,
  todayProvisionalFixture,
  todayReadyFixture,
} from "@kinetiq/contracts/fixtures";
import type { Metadata } from "next";
import { ActivityList } from "@/components/today/activity-list";
import { JournalButton } from "@/components/today/journal-button";
import { MetricGrid } from "@/components/today/metric-grid";
import { RecommendationCard } from "@/components/today/recommendation-card";

export const metadata: Metadata = {
  title: "Mẫu màn Hôm nay",
  robots: { index: false, follow: false },
};

/** Trang mẫu để chụp ảnh các khối Hôm nay trước khi ghép vào màn thật; dữ liệu chỉ từ fixture. */

const alertFirst = todayAlertFixture.recommendation.facts.alerts[0]!;

function withAlerts(base: TodayResponse, alerts: TodayResponse["recommendation"]["facts"]["alerts"]): TodayResponse {
  return {
    ...base,
    recommendation: { ...base.recommendation, facts: { ...base.recommendation.facts, alerts } },
  };
}

// Có `baseline` thì câu thêm "dưới nền 61 ms của bạn"; không có thì chỉ chuỗi số.
const alertWithBaseline = { ...alertFirst, baseline: 61 };
const alertWithoutBaseline = { ...alertFirst, baseline: null };

const SAMPLES: Record<string, TodayResponse> = {
  ready: todayReadyFixture,
  learning: todayLearningFixture,
  provisional: todayProvisionalFixture,
  alert: todayAlertFixture,
  "alert-baseline": withAlerts(todayAlertFixture, [alertWithBaseline]),
  "alert-no-baseline": withAlerts(todayAlertFixture, [alertWithoutBaseline]),
  "alert-multi": withAlerts(todayAlertFixture, [
    { code: "resp_high", series: [16.9, 17.2], unit: "brpm", baseline: 15.1 },
    { code: "rhr_high_streak", series: [57, 58, 60], unit: "bpm", baseline: 52 },
    { code: "illness", series: [], unit: null, baseline: null },
    alertWithoutBaseline,
  ]),
  "no-activities": { ...todayReadyFixture, activities: [] },
  insufficient: {
    ...todayReadyFixture,
    scores: { ...todayReadyFixture.scores, recovery: { value: null, zone: null, flags: [] } },
    metrics: todayReadyFixture.metrics.map((tile) => (tile.key === "hrv_night" ? { ...tile, value: null, deltaFromBaseline: null } : tile)),
    recommendation: {
      ...todayReadyFixture.recommendation,
      status: "insufficient_data",
      driver: "none",
      headline: "Chưa đủ dữ liệu để gợi ý",
      targetStrain: null,
      facts: { ...todayReadyFixture.recommendation.facts, recoveryZone: null, recoveryScore: null },
    },
  },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function TodaySamplePage({ searchParams }: { searchParams: SearchParams }) {
  const raw = (await searchParams).mau;
  const key = typeof raw === "string" && raw in SAMPLES ? raw : "ready";
  const data = SAMPLES[key]!;

  return (
    <section aria-labelledby="mau-hom-nay-tieu-de" className="flex min-w-0 flex-col gap-3">
      <h1 id="mau-hom-nay-tieu-de" className="text-title-2">
        Mẫu Hôm nay
      </h1>
      <RecommendationCard data={data} />
      <MetricGrid metrics={data.metrics} calibration={data.calibration} />
      <ActivityList activities={data.activities} />
      <JournalButton />
    </section>
  );
}
