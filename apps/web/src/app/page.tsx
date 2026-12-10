import type { MetricTile, MetricTileKey, TodayResponse } from "@kinetiq/contracts";
import { PasskeyAdminBanner } from "@/components/auth/passkey-admin-banner";
import { isApiClientError } from "@/lib/api";
import { getDataSource, resolveMockScenario } from "@/lib/data-source";
import { formatDelta, formatDuration, formatNumber, formatWithUnit } from "@/lib/format";
import { TodaySync } from "./today-sync";

const METRIC_LABELS: Record<MetricTileKey, string> = {
  hrv_night: "HRV đêm",
  resting_hr: "Nhịp tim nghỉ",
  sleep_duration: "Thời lượng ngủ",
  steps: "Số bước",
};

const UNIT_LABELS: Record<MetricTile["unit"], string> = {
  ms: "ms",
  bpm: "bpm",
  min: "phút",
  steps: "bước",
};

function formatMetricValue({ unit, value }: MetricTile): string {
  return unit === "min" ? formatDuration(value) : formatWithUnit(value, UNIT_LABELS[unit]);
}

function formatMetricDelta({ unit, deltaFromBaseline }: MetricTile): string | null {
  if (deltaFromBaseline === null) return null;
  return `${formatDelta(deltaFromBaseline, UNIT_LABELS[unit])} so với nền`;
}

function scoreItems({ scores }: TodayResponse) {
  return [
    { label: "Hồi phục", value: formatWithUnit(scores.recovery.value, "%") },
    { label: "Giấc ngủ", value: formatNumber(scores.sleep.value) },
    { label: "Gắng sức", value: formatNumber(scores.strain.value, { fractionDigits: 1 }) },
  ];
}

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  // `?kich-ban=learning` chọn kịch bản dữ liệu mẫu; chế độ api bỏ qua tham số này.
  const scenario = resolveMockScenario((await searchParams)["kich-ban"]);

  let today: TodayResponse;
  try {
    today = await getDataSource({ scenario }).getToday();
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    return (
      <section aria-labelledby="tieu-de-hom-nay" className="flex flex-col gap-3">
        <h1 id="tieu-de-hom-nay" className="text-title-2">
          Hôm nay
        </h1>
        {/* Vẫn cho đồng bộ khi chưa tải được dữ liệu: lần đồng bộ xong sẽ tải lại màn. */}
        <TodaySync scenario={scenario} fallbackLastSucceededAt={null} />
        <PasskeyAdminBanner />
        <div role="alert" className="rounded-lg bg-surface p-4">
          <h2 className="text-headline">Chưa tải được dữ liệu</h2>
          <p className="mt-1 text-footnote text-text-muted">{error.userMessage}</p>
        </div>
      </section>
    );
  }

  const { calibration } = today;

  return (
    <section aria-labelledby="tieu-de-hom-nay" className="flex flex-col gap-3">
      <h1 id="tieu-de-hom-nay" className="text-title-2">
        Hôm nay
      </h1>
      {/* Dòng "Cập nhật lúc …" thuộc nút đồng bộ (docs/design/sync-button.md): màn chỉ có một mốc thời gian. */}
      <TodaySync scenario={scenario} fallbackLastSucceededAt={today.updatedAt} />

      <PasskeyAdminBanner />

      {calibration.status === "learning" && (
        <p className="rounded-lg bg-surface p-4 text-footnote text-text-muted">
          {`Đang học cơ thể bạn (${calibration.daysCollected}/${calibration.daysRequired} ngày)`}
        </p>
      )}

      <dl className="grid grid-cols-3 gap-3">
        {scoreItems(today).map(({ label, value }) => (
          <div key={label} className="min-w-0 rounded-lg bg-surface p-3">
            <dt className="text-caption text-text-muted">{label}</dt>
            <dd className="mt-1 font-numeric text-title-3 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <dl className="grid grid-cols-2 gap-3">
        {today.metrics.map((tile) => {
          const delta = formatMetricDelta(tile);
          return (
            <div key={tile.key} className="min-w-0 rounded-lg bg-surface p-3">
              <dt className="text-caption text-text-muted">{METRIC_LABELS[tile.key]}</dt>
              <dd className="mt-1 font-numeric text-headline tabular-nums">
                {formatMetricValue(tile)}
              </dd>
              {delta && <dd className="text-caption text-text-muted">{delta}</dd>}
            </div>
          );
        })}
      </dl>
    </section>
  );
}
