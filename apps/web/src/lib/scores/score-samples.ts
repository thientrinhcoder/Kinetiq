import type { ScoreDay } from "@kinetiq/contracts";
import {
  scoreDayCappedFixture,
  scoreDayLearningFixture,
  scoreDayLowConfidenceFixture,
  scoreDayLowRecoveryFixture,
  scoreDayMissingHrvFixture,
  scoreDayReadyFixture,
} from "@kinetiq/contracts/fixtures";

/*
 * Ngày điểm mẫu cho màn giải thích, chọn bằng query `?mau=` để trang thử chạy được khi không có API
 * hoặc chưa có điểm thật. Mọi mẫu lấy thẳng fixture của hợp đồng.
 */

export const SCORE_SAMPLES = {
  du: scoreDayReadyFixture,
  thap: scoreDayLowRecoveryFixture,
  "dang-hoc": scoreDayLearningFixture,
  "tin-cay-thap": scoreDayLowConfidenceFixture,
  "thieu-hrv": scoreDayMissingHrvFixture,
  "tran-an-toan": scoreDayCappedFixture,
} as const satisfies Record<string, ScoreDay>;

export type ScoreSample = keyof typeof SCORE_SAMPLES;

export const DEFAULT_SCORE_SAMPLE: ScoreSample = "du";

/** Tên mẫu từ query; giá trị lạ, rỗng hoặc lặp nhiều lần (`?mau=a&mau=b`) đều về mẫu mặc định. */
export function parseScoreSample(raw: string | string[] | null | undefined): ScoreSample {
  if (typeof raw !== "string") return DEFAULT_SCORE_SAMPLE;
  return Object.hasOwn(SCORE_SAMPLES, raw) ? (raw as ScoreSample) : DEFAULT_SCORE_SAMPLE;
}

/**
 * Mẫu trang cần dùng: không có `?mau=` thì `undefined` (lấy điểm thật từ API); có `?mau=` (kể cả giá trị
 * lạ hay lặp) thì luôn là một mẫu, theo `parseScoreSample`.
 */
export function readScoreSample(raw: string | string[] | undefined): ScoreSample | undefined {
  return raw === undefined ? undefined : parseScoreSample(raw);
}
