import { ScoreDaySchema, type ScoreDay } from "@kinetiq/contracts";
import {
  scoreDayLearningFixture,
  scoreDayLowConfidenceFixture,
  scoreDayLowRecoveryFixture,
  scoreDayReadyFixture,
} from "@kinetiq/contracts/fixtures";

/*
 * Ngày điểm mẫu cho màn giải thích khi chưa nối API, chọn bằng query `?mau=`. Bốn mẫu đầu lấy thẳng
 * fixture của hợp đồng; hai mẫu cuối dựng thêm ở đây cho hai ca hợp đồng chưa có fixture.
 */

/** Spec §3.1: thiếu HRV đêm qua thì không tính Hồi phục; Giấc ngủ và Strain vẫn tính. */
const scoreDayMissingHrv: ScoreDay = ScoreDaySchema.parse({
  ...scoreDayReadyFixture,
  recovery: { value: null, band: null, cap: null, confidence: null, components: [], flags: ["missing_hrv"] },
});

/**
 * Spec §4.3, §6.5: có từ 2 dấu hiệu sắp ốm nên Hồi phục bị giới hạn ở 40 (công thức ra 75,7) và Strain
 * mục tiêu có trần 8.
 */
const scoreDayCapped: ScoreDay = ScoreDaySchema.parse({
  ...scoreDayReadyFixture,
  recovery: { ...scoreDayReadyFixture.recovery, value: 40, band: "yellow", cap: 40, flags: ["cap_illness_signs"] },
  strain: { ...scoreDayReadyFixture.strain, target: { min: 11.6, max: 14.6, cap: 8 } },
});

export const SCORE_SAMPLES = {
  du: scoreDayReadyFixture,
  thap: scoreDayLowRecoveryFixture,
  "dang-hoc": scoreDayLearningFixture,
  "tin-cay-thap": scoreDayLowConfidenceFixture,
  "thieu-hrv": scoreDayMissingHrv,
  "tran-an-toan": scoreDayCapped,
} as const satisfies Record<string, ScoreDay>;

export type ScoreSample = keyof typeof SCORE_SAMPLES;

export const DEFAULT_SCORE_SAMPLE: ScoreSample = "du";

/** Tên mẫu từ query; giá trị lạ, rỗng hoặc lặp nhiều lần (`?mau=a&mau=b`) đều về mẫu mặc định. */
export function parseScoreSample(raw: string | string[] | null | undefined): ScoreSample {
  if (typeof raw !== "string") return DEFAULT_SCORE_SAMPLE;
  return Object.hasOwn(SCORE_SAMPLES, raw) ? (raw as ScoreSample) : DEFAULT_SCORE_SAMPLE;
}
