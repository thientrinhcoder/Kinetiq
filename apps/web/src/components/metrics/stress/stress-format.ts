import {
  METRIC_CATALOG,
  type BodyBatteryEvent,
  type EnergyDay,
  type MetricCode,
  type MetricSeries,
  type MetricValue,
  type ScoreCalibration,
  type StressDay,
} from "@kinetiq/contracts";
import { EMPTY_VALUE, formatDuration, formatMetricValue, formatNumber, formatTime, getVnDateParts, toVnDateKey } from "@/lib/format";
import { translateLabel } from "@/lib/metrics/labels";

/*
 * Hàm thuần của màn Stress và năng lượng (docs/design/metrics-stress-energy.md): chữ của số Garmin để đối
 * chiếu, sự kiện Body Battery, dòng "Cập nhật lúc", ngày trống. Không đọc đồng hồ, không dùng hook.
 */

/** Câu bắt buộc dưới chú giải Căng thẳng (chốt PO): không phải đo cảm xúc. */
export const STRESS_EXPLAINER =
  "Căng thẳng ở đây là mức nhịp tim cao hơn nhịp nghỉ của bạn khi không tập luyện. Đây không phải đo cảm xúc.";

/** Dòng cuối khối 2: gói Personal không có stress theo giờ. */
export const STRESS_VENDOR_NOTE =
  "Gói Garmin Personal không có stress theo giờ, nên đường 24 giờ ở trên là Căng thẳng Kinetiq tự tính. Garmin tính stress theo cách riêng nên hai số có thể lệch nhau.";

/** Dòng cuối khối 4. */
export const ENERGY_VENDOR_NOTE =
  "Body Battery là số của Garmin, chỉ để đối chiếu. Kinetiq tính Năng lượng theo cách riêng nên hai số có thể lệch nhau.";

/** Mã `stress.duration.*` của Garmin theo thứ tự hiển thị, kèm tên ngắn. */
export const GARMIN_DURATION_ROWS = [
  ["stress.duration.rest", "Nghỉ"],
  ["stress.duration.low", "Thấp"],
  ["stress.duration.medium", "Vừa"],
  ["stress.duration.high", "Cao"],
  ["stress.duration.activity", "Vận động"],
  ["stress.duration.uncategorized", "Không phân loại"],
] as const satisfies ReadonlyArray<readonly [MetricCode, string]>;

/** Ba dòng `dl` đầu của khối số Garmin. */
export const GARMIN_SUMMARY_CODES = ["stress.avg", "stress.max", "stress.qualifier"] as const satisfies ReadonlyArray<MetricCode>;

export function findMetric(metrics: ReadonlyArray<MetricValue>, code: MetricCode): MetricValue | undefined {
  return metrics.find((metric) => metric.code === code);
}

/** Số đã có giá trị (`status` ok, hữu hạn); `no_data`, `unsupported`, thiếu → `null`, không bao giờ 0. */
export function metricNumber(metrics: ReadonlyArray<MetricValue>, code: MetricCode): number | null {
  const metric = findMetric(metrics, code);
  return metric?.status === "ok" && typeof metric.value === "number" && Number.isFinite(metric.value) ? metric.value : null;
}

/**
 * Chữ hiển thị của một mã Garmin: nhãn dịch cho mã `label` (`BALANCED` → `Cân bằng`), số theo danh mục cho
 * các mã còn lại; thiếu số trả `null` để nơi gọi ghi `Không có dữ liệu`.
 */
export function garminText(metrics: ReadonlyArray<MetricValue>, code: MetricCode): string | null {
  const metric = findMetric(metrics, code);
  if (!metric || metric.status !== "ok") return null;
  const spec = METRIC_CATALOG[code];
  if (spec.format === "label") return metric.text ? translateLabel(code, metric.text) : null;
  const text = formatMetricValue(spec, metric.value);
  return text === EMPTY_VALUE ? null : text;
}

/** Cả bảy mã khối số Garmin đều không có số. */
export function garminHasNoData(metrics: ReadonlyArray<MetricValue>): boolean {
  return [...GARMIN_SUMMARY_CODES, ...GARMIN_DURATION_ROWS.map(([code]) => code)].every((code) => garminText(metrics, code) === null);
}

/** Điểm của chuỗi Body Battery (Garmin); không `ok` hoặc rỗng → `null`. */
export function vendorSeriesPoints(series: ReadonlyArray<MetricSeries>): MetricSeries["points"] | null {
  const found = series.find((item) => item.code === "energy.vendor_series");
  return found && found.status === "ok" && found.points.length > 0 ? found.points : null;
}

const dayMonth = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/** Ngày dạng `dd/mm` của một mốc ISO theo giờ Việt Nam. */
function isoDayMonth(iso: string): string {
  const { day, month } = getVnDateParts(new Date(iso));
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}`;
}

function isValidIso(iso: string | null | undefined): iso is string {
  return typeof iso === "string" && Number.isFinite(Date.parse(iso));
}

/**
 * `Cập nhật lúc 22:35`; mốc khác ngày đang xem thì thêm ngày: `Cập nhật lúc 22:35, 02/12`. Mốc thiếu hoặc
 * hỏng → `null` (không ghi giờ bịa).
 */
export function updatedAtText(updatedAt: string | null | undefined, viewedDate: string): string | null {
  if (!isValidIso(updatedAt)) return null;
  const at = new Date(updatedAt);
  const time = formatTime(at);
  return toVnDateKey(at) === viewedDate ? `Cập nhật lúc ${time}` : `Cập nhật lúc ${time}, ${isoDayMonth(updatedAt)}`;
}

/** Dòng cuối khối 1: `Độ phủ dữ liệu đeo 94% · Cập nhật lúc 22:35`; bỏ phần nào thiếu. */
export function stressFooterText(day: StressDay, viewedDate: string): string | null {
  const parts = [`Độ phủ dữ liệu đeo ${formatNumber(day.coveragePct)}%`, updatedAtText(day.updatedAt, viewedDate)].filter(
    (part): part is string => part !== null,
  );
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Ngày không có Căng thẳng: không số, không chuỗi; biểu đồ hiện trạng thái trống từ `avg = null`. */
export function emptyStressDay(date: string, calibration: ScoreCalibration): StressDay {
  return {
    date,
    algoVersion: "0.0.0",
    avg: null,
    max: null,
    sleepAvg: null,
    band: null,
    durations: { rest: 0, low: 0, medium: 0, high: 0, activity: 0, unmeasured: 0 },
    coveragePct: 0,
    lowWear: false,
    calibration,
    series: [],
    gaps: [],
    updatedAt: new Date(0).toISOString(),
  };
}

/** Ngày không có Năng lượng: `current = null`, biểu đồ hiện trạng thái trống. */
export function emptyEnergyDay(date: string): EnergyDay {
  return {
    date,
    algoVersion: "0.0.0",
    atWake: null,
    atBed: null,
    min: null,
    current: null,
    charged: null,
    drained: null,
    band: null,
    calibration: { stage: "ready", daysCollected: 3, daysRequired: 3 },
    series: [],
    gaps: [],
    updatedAt: new Date(0).toISOString(),
  };
}

/** Tên sự kiện Body Battery theo `type` Garmin; loại lạ → `Chưa có bản dịch` (không hiện chữ thô). */
export function eventTitle(type: string): string {
  return translateLabel("energy.vendor_events", type);
}

/** Dòng mô tả: `23:00, 30/11 · 7g12p` (thêm ngày khi khác ngày đang xem). */
export function eventDescription(event: BodyBatteryEvent, viewedDate: string): string {
  const at = new Date(event.startAt);
  const time = formatTime(at);
  const when = toVnDateKey(at) === viewedDate ? time : `${time}, ${dayMonth(toVnDateKey(at))}`;
  return `${when} · ${formatDuration(event.durationMin)}`;
}

function spokenMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest} phút`;
  return rest === 0 ? `${hours} giờ` : `${hours} giờ ${rest} phút`;
}

/** Câu đọc: `Ngủ, bắt đầu 23:00 ngày 30/11, 7 giờ 12 phút, tăng 62.` */
export function eventSpoken(event: BodyBatteryEvent, viewedDate: string): string {
  const at = new Date(event.startAt);
  const sameDay = toVnDateKey(at) === viewedDate;
  const start = sameDay ? `bắt đầu ${formatTime(at)}` : `bắt đầu ${formatTime(at)} ngày ${dayMonth(toVnDateKey(at))}`;
  const change = event.impact < 0 ? `giảm ${Math.abs(event.impact)}` : `tăng ${event.impact}`;
  return `${eventTitle(event.type)}, ${start}, ${spokenMinutes(event.durationMin)}, ${change}.`;
}
