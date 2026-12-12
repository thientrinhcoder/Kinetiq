import { z } from "zod";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";
import { IntradaySeriesSchema } from "./metric-catalog.js";
import { ScoreCalibrationSchema } from "./score-common.js";

// Căng thẳng (Spec §16) và Năng lượng (Spec §17) Kinetiq tự tính theo bước 2 phút, lưu theo ngày sinh
// lý ở bảng `derived_days` (`summary`, `series`, `calibration`). Số lưu là số thực; dải xếp trên giá
// trị đã làm tròn hiển thị (Spec §2.5).

const score100 = z.number().min(0).max(100);
const seconds = z.number().int().min(0);

/** Dải Căng thẳng: `rest` Nghỉ 0–25, `low` Thấp 26–50, `medium` Vừa 51–75, `high` Cao 76–100. */
export const STRESS_BANDS = ["rest", "low", "medium", "high"] as const;
export const StressBandSchema = z.enum(STRESS_BANDS).meta({ id: "StressBand" });
export type StressBand = z.infer<typeof StressBandSchema>;

/** Dải của một điểm Căng thẳng, xếp trên số đã làm tròn. */
export function stressBandOf(score: number): StressBand {
  const s = Math.round(score);
  if (s <= 25) return "rest";
  if (s <= 50) return "low";
  if (s <= 75) return "medium";
  return "high";
}

/** Dưới ngưỡng phủ này (phần trăm giờ thức có mẫu nhịp tim) gắn nhãn `Thiếu dữ liệu đeo`. */
export const STRESS_LOW_WEAR_COVERAGE_PCT = 60;

/** Thời gian theo dải trong ngày sinh lý, tính giây; thêm `activity` (Vận động) và `unmeasured` (Không đo). */
export const StressDurationsSchema = z
  .object({
    rest: seconds,
    low: seconds,
    medium: seconds,
    high: seconds,
    activity: seconds,
    unmeasured: seconds,
  })
  .meta({ id: "StressDurations" });
export type StressDurations = z.infer<typeof StressDurationsSchema>;

/**
 * Khoảng không vẽ đường Căng thẳng hoặc Năng lượng, phút như `IntradaySeries`: `activity` trong hoạt
 * động hoặc 30 phút sau, hay x ≥ 0,30; `unmeasured` không có mẫu nhịp tim; `sleep` giấc ngủ chính hoặc
 * ngủ trưa. Giao diện tô ba loại khác màu với bốn dải.
 */
export const DerivedGapSchema = z
  .object({
    kind: z.enum(["activity", "unmeasured", "sleep"]),
    startMin: z.number().int().min(-1440).max(2880),
    endMin: z.number().int().min(-1440).max(2880),
  })
  .refine((g) => g.startMin < g.endMin, { message: "startMin phải nhỏ hơn endMin", path: ["endMin"] })
  .meta({ id: "DerivedGap" });
export type DerivedGap = z.infer<typeof DerivedGapSchema>;

const gapsSorted = (gaps: DerivedGap[]) => gaps.every((g, i) => i === 0 || gaps[i - 1]!.endMin <= g.startMin);

/** Căng thẳng của một ngày sinh lý. Giao diện luôn ghi `Ước tính từ nhịp tim`. */
export const StressDaySchema = z
  .object({
    date: LocalDateSchema,
    algoVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    /** Trung bình S(t) của các mẫu được tính lúc thức; `null` khi không có mẫu nào được tính. */
    avg: score100.nullable(),
    /** Trung bình trượt 30 phút lớn nhất. */
    max: score100.nullable(),
    /** Căng thẳng khi ngủ (giấc ngủ chính), báo riêng, không gộp vào `avg`. */
    sleepAvg: score100.nullable(),
    band: StressBandSchema.nullable(),
    durations: StressDurationsSchema,
    /** Phần trăm giờ thức có mẫu nhịp tim, 0–100. */
    coveragePct: score100,
    /** `true` khi `coveragePct` dưới 60: vẫn tính, gắn nhãn `Thiếu dữ liệu đeo`. */
    lowWear: z.boolean(),
    /** Nền và giai đoạn hiệu chỉnh theo Spec §2.2; `learning` dùng nhịp nghỉ hồ sơ, hiển thị `Tạm tính`. */
    calibration: ScoreCalibrationSchema,
    /** S(t) mỗi 2 phút; `null` ở mẫu không tính (xem `gaps`). */
    series: IntradaySeriesSchema,
    gaps: z.array(DerivedGapSchema).refine(gapsSorted, { message: "gaps phải sắp tăng dần, không chồng nhau" }),
    updatedAt: IsoDateTimeSchema,
  })
  .refine((d) => (d.avg === null ? d.band === null && d.max === null : d.band === stressBandOf(d.avg)), {
    message: "band phải khớp dải của avg (null khi avg null); max null khi avg null",
    path: ["band"],
  })
  .refine((d) => d.lowWear === d.coveragePct < STRESS_LOW_WEAR_COVERAGE_PCT, {
    message: "lowWear đúng khi và chỉ khi coveragePct dưới 60",
    path: ["lowWear"],
  })
  .meta({ id: "StressDay" });
export type StressDay = z.infer<typeof StressDaySchema>;

/** Dải Năng lượng: `full` Dồi dào 76–100, `good` Ổn 51–75, `low` Đang cạn 26–50, `depleted` Cần nghỉ 5–25. */
export const ENERGY_BANDS = ["full", "good", "low", "depleted"] as const;
export const EnergyBandSchema = z.enum(ENERGY_BANDS).meta({ id: "EnergyBand" });
export type EnergyBand = z.infer<typeof EnergyBandSchema>;

/** Dải của một mức Năng lượng, xếp trên số đã làm tròn. */
export function energyBandOf(level: number): EnergyBand {
  const e = Math.round(level);
  if (e >= 76) return "full";
  if (e >= 51) return "good";
  if (e >= 26) return "low";
  return "depleted";
}

/** Số ngày `Đang hiệu chỉnh` sau ngày đầu có dữ liệu hoặc sau khi đặt lại (thiếu dữ liệu quá 24 giờ). */
export const ENERGY_CALIBRATION_DAYS = 3;

export const EnergyCalibrationSchema = z
  .object({
    stage: z.enum(["calibrating", "ready"]),
    daysCollected: z.number().int().min(0),
    daysRequired: z.literal(ENERGY_CALIBRATION_DAYS),
  })
  .refine((c) => (c.stage === "ready") === c.daysCollected >= ENERGY_CALIBRATION_DAYS, {
    message: "ready khi và chỉ khi đủ 3 ngày",
    path: ["stage"],
  })
  .meta({ id: "EnergyCalibration" });
export type EnergyCalibration = z.infer<typeof EnergyCalibrationSchema>;

/** Mức Năng lượng 5–100 (Spec §17.1 chặn trong khoảng này). */
const energyLevel = z.number().min(5).max(100);

/** Năng lượng của một ngày sinh lý; số dư mang sang ngày sau. */
export const EnergyDaySchema = z
  .object({
    date: LocalDateSchema,
    algoVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    /** E tại giờ thức dậy (`sleep.end`); `null` khi ngày không có giấc ngủ chính. */
    atWake: energyLevel.nullable(),
    /** E tại giờ đi ngủ kế tiếp; `null` khi chưa tới giờ ngủ hoặc chưa có dữ liệu. */
    atBed: energyLevel.nullable(),
    /** E nhỏ nhất lúc thức. */
    min: energyLevel.nullable(),
    /** E tại mẫu gần nhất đã tính (tới lần đồng bộ cuối). */
    current: energyLevel.nullable(),
    /** Tổng ΔE dương và tổng |ΔE âm| trong ngày sinh lý. */
    charged: z.number().min(0).nullable(),
    drained: z.number().min(0).nullable(),
    /** Dải của `current`. */
    band: EnergyBandSchema.nullable(),
    calibration: EnergyCalibrationSchema,
    /** E(t) lấy mẫu 10 phút để vẽ. */
    series: IntradaySeriesSchema,
    /** Khoảng không có mẫu nhịp tim (ΔE ước tính), chỉ dùng loại `unmeasured`. */
    gaps: z.array(DerivedGapSchema).refine(gapsSorted, { message: "gaps phải sắp tăng dần, không chồng nhau" }),
    /** Số liệu mới tới lần đồng bộ gần nhất: `Cập nhật lúc 14:02`. */
    updatedAt: IsoDateTimeSchema,
  })
  .refine((d) => (d.current === null ? d.band === null : d.band === energyBandOf(d.current)), {
    message: "band phải khớp dải của current (null khi current null)",
    path: ["band"],
  })
  .refine((d) => d.min === null || d.current === null || d.min <= d.current, {
    message: "min không lớn hơn current",
    path: ["min"],
  })
  .meta({ id: "EnergyDay" });
export type EnergyDay = z.infer<typeof EnergyDaySchema>;
