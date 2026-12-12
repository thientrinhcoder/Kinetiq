import type { EnergyBand, MetricCode, MetricStatus, StressBand } from "@kinetiq/contracts";

/*
 * Bản dịch chữ của tab Chỉ số dùng lúc chạy: nhãn chữ Garmin (`MetricValue.text`), nhãn dải Căng thẳng và
 * Năng lượng, lời theo `MetricStatus`. Đây là nguồn duy nhất: `docs/design/metric-dictionary.mjs` nạp tệp này
 * để sinh và kiểm từ điển (`--check` báo nhãn fixture chưa dịch, khoá dải lệch enum contracts).
 *
 * Tệp chỉ import kiểu và không dùng bí danh `@/`, để Node nạp thẳng bằng type stripping.
 */

/**
 * Bản dịch nhãn chữ Garmin theo mã chỉ số, khoá viết hoa; so khớp không phân biệt hoa thường. Mã `label`
 * dịch `MetricValue.text`; mã danh sách `energy.vendor_events` dịch trường `type` của từng sự kiện.
 */
export const LABELS_VI = {
  "sleep.breathing_disruption": {
    NONE: "Không có",
    LOW: "Thấp",
    MODERATE: "Vừa",
    HIGH: "Cao",
  },
  "circadian.alignment_status": {
    ALIGNED: "Khớp nhịp sinh học",
    SLIGHTLY_MISALIGNED: "Hơi lệch nhịp sinh học",
    MISALIGNED: "Lệch nhịp sinh học",
  },
  "hrv.vendor_status": {
    BALANCED: "Cân bằng",
    UNBALANCED: "Mất cân bằng",
    LOW: "Thấp",
    POOR: "Kém",
    NONE: "Chưa có trạng thái",
  },
  "stress.qualifier": {
    CALM: "Thư thái",
    BALANCED: "Cân bằng",
    STRESSFUL: "Stress cao",
    VERY_STRESSFUL: "Stress rất cao",
    UNKNOWN: "Chưa xác định",
  },
  "zones.method": {
    LACTATE_THRESHOLD: "Theo ngưỡng lactate",
    HR_RESERVE: "Theo dự trữ nhịp tim",
    HR_MAX: "Theo nhịp tim tối đa",
  },
  "cycle.phase": {
    MENSTRUAL: "Hành kinh",
    FOLLICULAR: "Nang noãn",
    OVULATION: "Rụng trứng",
    LUTEAL: "Hoàng thể",
  },
  "workout.te_label": {
    RECOVERY: "Hồi phục",
    AEROBIC_BASE: "Nền hiếu khí",
    TEMPO: "Tempo",
    LACTATE_THRESHOLD: "Ngưỡng lactate",
    VO2MAX: "VO2 max",
    ANAEROBIC_CAPACITY: "Sức bền kỵ khí",
    SPRINT: "Nước rút",
    NO_BENEFIT: "Chưa rõ tác dụng",
    UNKNOWN: "Chưa xác định",
  },
  /** Trường `type` của mỗi sự kiện Body Battery (`bodyBatteryEvents`), mã danh sách nên không có `text`. */
  "energy.vendor_events": {
    SLEEP: "Ngủ",
    NAP: "Ngủ trưa",
    ACTIVITY: "Vận động",
    RECOVERY: "Nghỉ ngơi",
    STRESS: "Stress",
  },
} as const satisfies Partial<Record<MetricCode, Readonly<Record<string, string>>>>;

/** Mã có bảng dịch nhãn chữ. */
export type TranslatedLabelCode = keyof typeof LABELS_VI;

/** Nhãn khi Garmin trả một giá trị chưa có trong bảng dịch. Không hiện chữ thô tiếng Anh. */
export const LABEL_FALLBACK_VI = "Chưa có bản dịch";

/** Nhãn dải Căng thẳng theo PO (Spec §16.2), khoá trùng `STRESS_BANDS`. */
export const STRESS_BAND_LABELS_VI = {
  rest: { label: "Nghỉ", range: "0–25" },
  low: { label: "Thấp", range: "26–50" },
  medium: { label: "Vừa", range: "51–75" },
  high: { label: "Cao", range: "76–100" },
} as const satisfies Record<StressBand, { label: string; range: string }>;

/** Nhãn dải Năng lượng theo PO (Spec §17.2), khoá trùng `ENERGY_BANDS`. */
export const ENERGY_BAND_LABELS_VI = {
  full: { label: "Dồi dào", range: "76–100" },
  good: { label: "Ổn", range: "51–75" },
  low: { label: "Đang cạn", range: "26–50" },
  depleted: { label: "Cần nghỉ", range: "5–25" },
} as const satisfies Record<EnergyBand, { label: string; range: string }>;

/** Hai khoảng không tính Căng thẳng trên trục 24 giờ, khoá trùng `StressDurations`. */
export const STRESS_EXTRA_LABELS_VI = { activity: "Vận động", unmeasured: "Không đo" } as const;

/** Lời hiển thị theo `MetricStatus` khi không có số. `ok` hiện giá trị đã định dạng. */
export const STATUS_LABELS_VI = {
  ok: "Giá trị đã định dạng theo cột Ví dụ",
  no_data: "Không có dữ liệu",
  unsupported: "Thiết bị không hỗ trợ",
} as const satisfies Record<MetricStatus, string>;

function hasTable(code: string): code is TranslatedLabelCode {
  return Object.hasOwn(LABELS_VI, code);
}

/**
 * Dịch nhãn chữ Garmin của một mã: `BALANCED` của `hrv.vendor_status` → `Cân bằng`, so khớp không phân biệt
 * hoa thường (`follicular` = `FOLLICULAR`). Mã không có bảng, nhãn rỗng hay giá trị lạ → `Chưa có bản dịch`;
 * `onMissing` (nếu có) nhận mã và giá trị thô để phía máy chủ ghi log.
 */
export function translateLabel(
  code: string,
  raw: string | null | undefined,
  onMissing?: (code: string, raw: string | null | undefined) => void,
): string {
  if (hasTable(code) && typeof raw === "string") {
    const table: Readonly<Record<string, string>> = LABELS_VI[code];
    const key = raw.trim().toUpperCase();
    if (Object.hasOwn(table, key)) return table[key] ?? LABEL_FALLBACK_VI;
  }
  onMissing?.(code, raw);
  return LABEL_FALLBACK_VI;
}

/** Tên dải Căng thẳng: `rest` → `Nghỉ`. */
export function stressBandLabel(band: StressBand): string {
  return STRESS_BAND_LABELS_VI[band].label;
}

/** Tên dải Năng lượng: `low` → `Đang cạn`. */
export function energyBandLabel(band: EnergyBand): string {
  return ENERGY_BAND_LABELS_VI[band].label;
}
