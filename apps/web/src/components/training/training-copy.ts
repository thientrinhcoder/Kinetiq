import type {
  KinetiqTrainingStatus,
  TrainingLoadSource,
  TrainingStatusLabel,
  Vo2Trend,
} from "@kinetiq/contracts";
import { formatDelta, formatNumber } from "@/lib/format";

/*
 * Nhãn, câu ý nghĩa và câu giải thích của trang Tập luyện (Spec §19.2, §19.3). Câu giải thích dựng từ luật đã
 * áp (`rule`) và các số đã lưu, không phải văn bản tự do; ngưỡng ghi ở đây trùng `TRAINING_STATUS` của
 * `packages/scoring` (0,5 · 0,8 · 1,0 · 1,3 · 1,5; VO2 max ±0,5; 3 buổi trong 14 ngày; chuỗi 28 ngày).
 */

export type TrainingTone = "neutral" | "good" | "fair" | "low";

export interface TrainingLabelInfo {
  label: string;
  /** Câu ý nghĩa của nhãn (Spec §19.2). */
  meaning: string;
  tone: TrainingTone;
}

export const TRAINING_LABELS: Record<TrainingStatusLabel, TrainingLabelInfo> = {
  insufficient_data: {
    label: "Chưa đủ dữ liệu",
    meaning: "Cần thêm vài buổi tập trong hai tuần để xếp trạng thái.",
    tone: "neutral",
  },
  overreaching: {
    label: "Quá tải",
    meaning: "Tải gần đây quá cao so với nền 4 tuần; nên xen ngày nhẹ.",
    tone: "low",
  },
  unproductive: {
    label: "Không hiệu quả",
    meaning: "Tải ở mức tốt nhưng thể lực hoặc HRV đang đi xuống; chú ý nghỉ, ăn, ngủ.",
    tone: "fair",
  },
  detraining: {
    label: "Giảm sút",
    meaning: "Tải thấp hơn nhiều so với thường lệ; thể lực có thể giảm.",
    tone: "fair",
  },
  recovery: {
    label: "Phục hồi",
    meaning: "Tải nhẹ hơn thường lệ, cơ thể đang hồi phục.",
    tone: "neutral",
  },
  maintaining: {
    label: "Duy trì",
    meaning: "Tải đủ để giữ thể lực; muốn tiến bộ thì tăng khối lượng hoặc đa dạng bài tập.",
    tone: "neutral",
  },
  productive: {
    label: "Hiệu quả",
    meaning: "Tải đang đẩy thể lực đi đúng hướng; nhớ xen thời gian hồi phục.",
    tone: "good",
  },
};

/** Nhãn tiếng Việt của HRV Status Garmin; giá trị lạ không hiện (không để chữ tiếng Anh lọt ra). */
const HRV_STATUS: Record<string, string> = {
  BALANCED: "Cân bằng",
  UNBALANCED: "Lệch cân bằng",
  LOW: "Thấp",
  POOR: "Kém",
};

export function hrvStatusLabel(status: string | null | undefined): string | null {
  if (!status) return null;
  return HRV_STATUS[status.trim().toUpperCase()] ?? null;
}

export const VO2_TREND_LABEL: Record<Vo2Trend, string> = {
  up: "Tăng",
  flat: "Đi ngang",
  down: "Giảm",
  unknown: "Chưa rõ",
};

export const LOAD_SOURCE_LABEL: Record<TrainingLoadSource, string> = {
  garmin: "Garmin",
  trimp: "Tính từ nhịp tim",
  missing: "Thiếu tải",
};

/** Tên loại buổi theo mã Garmin; mã lạ trả `null` để chỉ hiện tên buổi (nếu có). */
const SESSION_TYPES: Record<string, string> = {
  running: "Chạy bộ",
  trail_running: "Chạy địa hình",
  treadmill_running: "Chạy máy",
  boxing: "Võ thuật",
  strength_training: "Tập tạ",
  hiit: "HIIT",
  indoor_cardio: "Cardio trong nhà",
  elliptical: "Máy elip",
  badminton: "Cầu lông",
  stop_watch: "Bấm giờ",
  walking: "Đi bộ",
  cycling: "Đạp xe",
  swimming: "Bơi",
  yoga: "Yoga",
};

export function sessionTitle(type: string, name: string | null): string {
  const known = SESSION_TYPES[type];
  if (known) return known;
  return name?.trim() || "Buổi tập";
}

const num = (value: number, digits = 2) => formatNumber(value, { fractionDigits: digits });

/** Làm tròn tới `digits` chữ số thập phân (cùng cách làm tròn với `formatNumber`). */
const roundTo = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;

/**
 * ACWR để đưa vào câu giải thích. Hai chữ số, trừ khi giá trị làm tròn hai chữ số bằng đúng một ngưỡng mà câu so sánh
 * (ví dụ 0,7963 là "0,80" nhưng nhỏ hơn 0,8): khi đó thêm chữ số cho tới lúc số hiển thị khác ngưỡng (tối đa 4 chữ số).
 */
export function acwrText(acwr: number, thresholds: readonly number[]): string {
  if (!thresholds.some((t) => roundTo(acwr, 2) === t)) return num(acwr, 2);
  let digits = 3;
  while (digits < 4 && thresholds.some((t) => acwr !== t && roundTo(acwr, digits) === t)) digits += 1;
  return num(acwr, digits);
}

/**
 * Câu giải thích vì sao ra nhãn thô của ngày, theo luật `rule` (Spec §19.2). Số lấy từ phần đã lưu.
 */
export function explainRule(
  k: Pick<KinetiqTrainingStatus, "rule" | "acwr" | "chainDays" | "validSessions14d" | "hrvStatus" | "hrvBad" | "vo2">,
): string {
  const hrv = hrvStatusLabel(k.hrvStatus);
  const vo2Down = k.vo2.trend === "down" && k.vo2.delta !== null;
  const vo2Text = vo2Down ? `VO2 max giảm ${num(Math.abs(k.vo2.delta!), 1)} trong 28 ngày` : null;
  const hrvText = hrv ? `HRV Status của Garmin ở mức ${hrv.toLowerCase()}` : null;
  switch (k.rule) {
    case 1:
      return k.chainDays < 28
        ? `Chuỗi tải mới có ${k.chainDays} ngày, cần đủ 28 ngày để so tải 7 ngày với nền 28 ngày.`
        : `Chỉ có ${k.validSessions14d} buổi tập hợp lệ (tải từ 10 trở lên) trong 14 ngày, cần ít nhất 3 buổi.`;
    case 2:
      return k.acwr > 1.5
        ? `ACWR ${acwrText(k.acwr, [1.5])} lớn hơn 1,5: tải 7 ngày gấp ${num(k.acwr)} lần nền 28 ngày.`
        : `ACWR ${acwrText(k.acwr, [1.3])} lớn hơn 1,3 và ${hrvText ?? "HRV Status ở mức xấu"}.`;
    case 3: {
      const why = [vo2Text, k.hrvBad ? hrvText : null].filter((x): x is string => x !== null).join(" và ");
      return `ACWR ${acwrText(k.acwr, [0.8])} ở mức đủ tải (từ 0,8 trở lên) nhưng ${why || "thể lực hoặc HRV đang đi xuống"}.`;
    }
    case 4:
      return k.acwr < 0.5
        ? `ACWR ${acwrText(k.acwr, [0.5])} nhỏ hơn 0,5: tải 7 ngày chưa bằng nửa nền 28 ngày.`
        : `ACWR ${acwrText(k.acwr, [0.8])} nhỏ hơn 0,8 và ${vo2Text ?? "VO2 max đang giảm"}.`;
    case 5:
      return `ACWR ${acwrText(k.acwr, [0.8])} nhỏ hơn 0,8: tải 7 ngày nhẹ hơn nền 28 ngày.`;
    case 6:
      return `ACWR ${acwrText(k.acwr, [0.8, 1.0])} từ 0,8 đến dưới 1,0: tải 7 ngày thấp hơn nền 28 ngày một chút.`;
    default:
      return k.acwr > 1.3
        ? `ACWR ${acwrText(k.acwr, [1.0, 1.5])} từ 1,0 đến 1,5 và không có dấu hiệu HRV hay VO2 max đi xuống; tải đang cao hơn nền nhưng chưa quá mức.`
        : `ACWR ${acwrText(k.acwr, [1.0, 1.3])} từ 1,0 đến 1,3 và không có dấu hiệu HRV hay VO2 max đi xuống.`;
  }
}

/** Câu giải thích khi nhãn hiển thị chưa đổi theo kết quả thô của hôm nay (cần 2 ngày liên tiếp). */
export function holdNote(raw: TrainingStatusLabel, shown: TrainingStatusLabel): string | null {
  if (raw === shown) return null;
  return `Kết quả hôm nay là "${TRAINING_LABELS[raw].label}". Nhãn chỉ đổi khi hai ngày liên tiếp cùng kết quả, nên đang giữ "${TRAINING_LABELS[shown].label}".`;
}

/** Dòng mô tả xu hướng VO2 max: `+1,4 ml/kg/phút từ 16/11 đến 08/12`; chưa rõ thì giải thích cần gì. */
export function vo2Detail(vo2: KinetiqTrainingStatus["vo2"]): string {
  if (vo2.trend === "unknown" || vo2.delta === null || !vo2.first || !vo2.last) {
    return "Cần ít nhất hai lần đo cách nhau từ 7 ngày trong 28 ngày gần nhất để thấy xu hướng.";
  }
  const day = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  return `${formatDelta(vo2.delta, "ml/kg/phút", { fractionDigits: 1 })} từ ${day(vo2.first.date)} đến ${day(vo2.last.date)}`;
}

export function notEnoughDataNote(): string {
  return "Kinetiq cần buổi tập đã ghi từ đồng hồ. Đồng bộ rồi quay lại, hoặc chọn ngày khác.";
}
