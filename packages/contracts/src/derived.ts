import { z } from "zod";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";
import { IntradayMinuteSchema, intradaySeriesSchema } from "./metric-catalog.js";
import { ScoreCalibrationSchema } from "./score-common.js";

// Căng thẳng (Spec §16) và Năng lượng (Spec §17) Kinetiq tự tính theo bước 2 phút, lưu theo ngày ở bảng
// `derived_days` (`summary`, `series`, `calibration`). Số lưu là số thực; dải xếp trên giá trị đã làm tròn
// hiển thị (Spec §2.5). Phút của chuỗi và khoảng trống tính từ 00:00 giờ Việt Nam của ngày D.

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

/**
 * Thời gian theo dải trong ngày sinh lý, tính **giây** (số mẫu × 120); thêm `activity` (Vận động) và
 * `unmeasured` (Không đo). Mã `stress.self_duration.*` của màn Stress cùng đơn vị giây và cùng số.
 */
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
    startMin: IntradayMinuteSchema,
    endMin: IntradayMinuteSchema,
  })
  .refine((g) => g.startMin < g.endMin, { message: "startMin phải nhỏ hơn endMin", path: ["endMin"] })
  .meta({ id: "DerivedGap" });
export type DerivedGap = z.infer<typeof DerivedGapSchema>;

/** Tổng giờ thức (giây): mỗi bước thức nằm ở đúng một mục của `durations`. */
const awakeSeconds = (d: StressDurations): number => d.rest + d.low + d.medium + d.high + d.activity + d.unmeasured;

const gapsSorted = (gaps: DerivedGap[]) => gaps.every((g, i) => i === 0 || gaps[i - 1]!.endMin <= g.startMin);

/** Chuỗi Căng thẳng S(t): giá trị chặn 0–100 như số tổng hợp. */
export const StressSeriesSchema = intradaySeriesSchema({ min: 0, max: 100 }).meta({ id: "StressSeries" });

/** Căng thẳng của một ngày sinh lý. Giao diện luôn ghi `Ước tính từ nhịp tim`. */
export const StressDaySchema = z
  .object({
    date: LocalDateSchema,
    algoVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    /** Trung bình S(t) của các mẫu được tính lúc thức; `null` khi không có mẫu nào được tính. */
    avg: score100.nullable(),
    /** Trung bình trượt 30 phút lớn nhất; không nhỏ hơn `avg`. */
    max: score100.nullable(),
    /** Căng thẳng khi ngủ (giấc ngủ chính), báo riêng, không gộp vào `avg`. */
    sleepAvg: score100.nullable(),
    band: StressBandSchema.nullable(),
    durations: StressDurationsSchema,
    /** Phần trăm giờ thức có mẫu nhịp tim, 0–100. */
    coveragePct: score100,
    /**
     * `true` khi `coveragePct` dưới 60: vẫn tính, gắn nhãn `Thiếu dữ liệu đeo`. Chưa có giờ thức nào (mọi
     * `durations` bằng 0, ví dụ đồng bộ ngay sau giờ dậy) thì độ phủ chưa xác định: `false`.
     */
    lowWear: z.boolean(),
    /** Nền và giai đoạn hiệu chỉnh theo Spec §2.2; `learning` dùng nhịp nghỉ hồ sơ, hiển thị `Tạm tính`. */
    calibration: ScoreCalibrationSchema,
    /** S(t) mỗi 2 phút, 0–100; `null` ở mẫu không tính (xem `gaps`). */
    series: StressSeriesSchema,
    gaps: z.array(DerivedGapSchema).refine(gapsSorted, { message: "gaps phải sắp tăng dần, không chồng nhau" }),
    updatedAt: IsoDateTimeSchema,
  })
  .refine((d) => (d.avg === null ? d.band === null && d.max === null : d.band === stressBandOf(d.avg)), {
    message: "band phải khớp dải của avg (null khi avg null); max null khi avg null",
    path: ["band"],
  })
  .refine((d) => d.lowWear === (awakeSeconds(d.durations) > 0 && d.coveragePct < STRESS_LOW_WEAR_COVERAGE_PCT), {
    message: "lowWear đúng khi và chỉ khi có giờ thức và coveragePct dưới 60",
    path: ["lowWear"],
  })
  .refine((d) => d.avg === null || d.max === null || d.max >= d.avg, {
    message: "max không nhỏ hơn avg",
    path: ["max"],
  })
  .meta({ id: "StressDay" });
export type StressDay = z.infer<typeof StressDaySchema>;

/**
 * Bốn dải Năng lượng theo Spec §17.2: `full` Dồi dào 76–100, `ok` Ổn 51–75, `low` Đang cạn 26–50,
 * `drained` Cần nghỉ 0–25. Năng lượng Kinetiq chặn dưới ở 5 (công thức §17.1) nên dải `drained` của
 * nó chỉ gặp 5–25; Body Battery của Garmin có thể xuống 0.
 */
export const ENERGY_BANDS = ["full", "ok", "low", "drained"] as const;
export const EnergyBandSchema = z.enum(ENERGY_BANDS).meta({ id: "EnergyBand" });
export type EnergyBand = z.infer<typeof EnergyBandSchema>;

/** Dải của một mức Năng lượng 0–100, xếp trên số đã làm tròn. */
export function energyBandOf(level: number): EnergyBand {
  const e = Math.round(level);
  if (e >= 76) return "full";
  if (e >= 51) return "ok";
  if (e >= 26) return "low";
  return "drained";
}

/**
 * Số ngày `Đang hiệu chỉnh` tính từ ngày đầu có dữ liệu hoặc từ lần đặt lại (thiếu dữ liệu quá 24 giờ):
 * ngày 1, 2, 3 là `Đang hiệu chỉnh`, ngày 4 mới `ready` (Spec §17.1).
 */
export const ENERGY_CALIBRATION_DAYS = 3;

/**
 * `daysCollected` là số ngày **đã trọn** trước ngày đang xem kể từ ngày đầu hoặc lần đặt lại: ngày 1 là 0,
 * ngày 3 là 2 (vẫn `calibrating`), ngày 4 là 3 (`ready`). Giao diện hiện tiến độ theo ngày đang xem: `daysCollected + 1`/3 (ngày 1 hiện 1/3).
 */
export const EnergyCalibrationSchema = z
  .object({
    stage: z.enum(["calibrating", "ready"]),
    daysCollected: z.number().int().min(0),
    daysRequired: z.literal(ENERGY_CALIBRATION_DAYS),
  })
  .refine((c) => (c.stage === "ready") === c.daysCollected >= ENERGY_CALIBRATION_DAYS, {
    message: "ready khi và chỉ khi đã trọn 3 ngày (từ ngày thứ 4)",
    path: ["stage"],
  })
  .meta({ id: "EnergyCalibration" });
export type EnergyCalibration = z.infer<typeof EnergyCalibrationSchema>;

/** Hiệu chỉnh của ngày thứ `dayNumber` (ngày đầu có dữ liệu hoặc ngày đặt lại là 1). */
export function energyCalibrationForDay(dayNumber: number): EnergyCalibration {
  if (!Number.isInteger(dayNumber) || dayNumber < 1) {
    throw new RangeError(`dayNumber phải là số nguyên từ 1, nhận ${dayNumber}`);
  }
  const daysCollected = dayNumber - 1;
  return {
    stage: daysCollected >= ENERGY_CALIBRATION_DAYS ? "ready" : "calibrating",
    daysCollected,
    daysRequired: ENERGY_CALIBRATION_DAYS,
  };
}

/** Mức Năng lượng 5–100 (Spec §17.1 chặn trong khoảng này). */
const energyLevel = z.number().min(5).max(100);

/** Chuỗi Năng lượng E(t): giá trị chặn 5–100 như số tổng hợp. */
export const EnergySeriesSchema = intradaySeriesSchema({ min: 5, max: 100 }).meta({ id: "EnergySeries" });

/**
 * Năng lượng của ngày D; số dư mang sang ngày sau.
 *
 * **Cửa sổ Năng lượng của ngày D** (khác ngày sinh lý Spec §2.1): từ `sleep_start` của giấc ngủ chính
 * ngày D (đi ngủ tối D−1, ví dụ phút −60) tới `sleep_start` của giấc ngủ chính ngày D+1 (đi ngủ tối D);
 * thiếu dòng ngủ thì ranh giới tương ứng là 04:00 (phút 240 của D hoặc phút 1680 cho D+1). `charged`,
 * `drained`, `min` và `series` đều tính trong cửa sổ này, nên giấc ngủ đêm trước nạp vào ngày D (test
 * vector Spec §17.3: `charged` 65,1). Điểm cuối trùng điểm kết thúc Strain của ngày D.
 */
export const EnergyDaySchema = z
  .object({
    date: LocalDateSchema,
    algoVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    /** E tại `sleep_end` của giấc ngủ chính ngày D (sáng D); `null` khi ngày không có giấc ngủ chính. */
    atWake: energyLevel.nullable(),
    /** E tại cuối cửa sổ (`sleep_start` giấc chính ngày D+1); `null` khi chưa tới giờ ngủ hoặc chưa có dữ liệu. */
    atBed: energyLevel.nullable(),
    /** E nhỏ nhất lúc thức trong cửa sổ; `null` khi `current` `null`. */
    min: energyLevel.nullable(),
    /** E tại mẫu gần nhất đã tính (tới lần đồng bộ cuối). */
    current: energyLevel.nullable(),
    /** Tổng ΔE dương và tổng |ΔE âm| trong cửa sổ Năng lượng tới `updatedAt`. */
    charged: z.number().min(0).nullable(),
    drained: z.number().min(0).nullable(),
    /** Dải của `current`. */
    band: EnergyBandSchema.nullable(),
    calibration: EnergyCalibrationSchema,
    /** E(t) lấy mẫu 10 phút trong cửa sổ để vẽ, 5–100. */
    series: EnergySeriesSchema,
    /** Khoảng không có mẫu nhịp tim (ΔE ước tính `Ước tính`); chỉ loại `unmeasured`. */
    gaps: z
      .array(DerivedGapSchema)
      .refine(gapsSorted, { message: "gaps phải sắp tăng dần, không chồng nhau" })
      .refine((gaps) => gaps.every((g) => g.kind === "unmeasured"), {
        message: "gaps của Năng lượng chỉ là khoảng unmeasured",
      }),
    /** Số liệu mới tới lần đồng bộ gần nhất: `Cập nhật lúc 14:02`. */
    updatedAt: IsoDateTimeSchema,
  })
  .refine((d) => (d.current === null ? d.band === null : d.band === energyBandOf(d.current)), {
    message: "band phải khớp dải của current (null khi current null)",
    path: ["band"],
  })
  .refine((d) => (d.current === null ? d.min === null : d.min === null || d.min <= d.current), {
    message: "min không lớn hơn current; min null khi current null",
    path: ["min"],
  })
  .meta({ id: "EnergyDay" });
export type EnergyDay = z.infer<typeof EnergyDaySchema>;
