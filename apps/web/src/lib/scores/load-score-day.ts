import type { ScoreDay } from "@kinetiq/contracts";
import { DEFAULT_SCORE_SAMPLE, SCORE_SAMPLES, type ScoreSample } from "./score-samples";

export interface LoadScoreDayOptions {
  /** Mẫu dữ liệu khi chưa nối API (`?mau=` trên trang). */
  sample?: ScoreSample;
}

/**
 * Điểm và thành phần giải thích của một ngày (`date` dạng `YYYY-MM-DD`, giờ Việt Nam). Đây là lối duy
 * nhất màn giải thích lấy dữ liệu điểm: hiện trả mẫu cố định mang đúng `date`; khi nối API, hàm này
 * gọi `GET /api/scores/:date` và giữ nguyên chữ ký.
 */
export async function loadScoreDay(date: string, { sample = DEFAULT_SCORE_SAMPLE }: LoadScoreDayOptions = {}): Promise<ScoreDay> {
  return { ...SCORE_SAMPLES[sample], date };
}
