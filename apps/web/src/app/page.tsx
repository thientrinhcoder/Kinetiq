import {
  formatDate,
  formatDelta,
  formatDuration,
  formatNumber,
  formatPercent,
  formatRange,
  formatTime,
  formatWeekday,
  formatWithUnit,
} from "@/lib/format";

// Thời điểm mẫu 15:45 UTC = 22:45 giờ Việt Nam, để kiểm bằng mắt bộ định dạng.
const SAMPLE_INSTANT = Date.UTC(2026, 10, 14, 15, 45);

const FORMAT_SAMPLES = [
  { label: "Giấc ngủ đêm qua", value: formatDuration(432) },
  { label: "Ngủ trưa", value: formatDuration(45) },
  { label: "Giờ đi ngủ", value: formatTime(SAMPLE_INSTANT) },
  { label: "Ngày", value: `${formatWeekday(SAMPLE_INSTANT)}, ${formatDate(SAMPLE_INSTANT)}` },
  { label: "HRV", value: formatWithUnit(58, "ms") },
  { label: "Hồi phục", value: formatPercent(72) },
  { label: "Mức gắng sức", value: formatNumber(12.4, { fractionDigits: 1 }) },
  { label: "Số bước", value: formatWithUnit(8432, "bước") },
  { label: "Gắng sức nên đạt", value: formatRange(12, 14) },
  { label: "HRV so với mức nền", value: formatDelta(4, "ms") },
];

export default function TodayPage() {
  return (
    <section aria-labelledby="tieu-de-hom-nay" className="flex flex-col gap-3">
      <h1 id="tieu-de-hom-nay" className="text-title-2">
        Hôm nay
      </h1>
      <div className="rounded-lg bg-surface p-4">
        <h2 className="text-headline">Chưa có dữ liệu đồng bộ</h2>
        <p className="mt-1 text-footnote text-text-muted">
          Điểm hồi phục, mức gắng sức và giấc ngủ đêm qua sẽ hiện ở đây sau lần đồng bộ Garmin
          đầu tiên.
        </p>
      </div>
      <div className="rounded-lg bg-surface p-4">
        <h2 className="text-headline">Ví dụ định dạng</h2>
        <p className="mt-1 text-footnote text-text-muted">
          Giá trị minh hoạ, không phải dữ liệu của bạn.
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-3">
          {FORMAT_SAMPLES.map(({ label, value }) => (
            <div key={label} className="min-w-0 rounded-md bg-surface-raised p-3">
              <dt className="text-caption text-text-muted">{label}</dt>
              <dd className="mt-1 font-numeric text-headline tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
