import { LAB_EXTRACT_LIMITS } from "@kinetiq/contracts";

export const DEFAULT_LAB_EXTRACT_MODEL = "claude-sonnet-5-5";

/** Cấu hình đọc phiếu khám; `apiKey` là `null` khi chưa đặt khoá, và khi đó tính năng tắt. */
export interface LabExtractConfig {
  apiKey: string | null;
  model: string;
  /** Lượt đọc mỗi người mỗi ngày giờ Việt Nam, từ 1 đến `LAB_EXTRACT_LIMITS.dailyQuota`. */
  dailyLimit: number;
}

/** Token để tiêm cấu hình, thay được trong kiểm thử. */
export const LAB_EXTRACT_CONFIG = Symbol("LAB_EXTRACT_CONFIG");

/**
 * Đọc `ANTHROPIC_API_KEY`, `LAB_EXTRACT_MODEL` và `LAB_EXTRACT_DAILY_LIMIT`. Khoá trống là hợp lệ (tính năng tắt,
 * API vẫn chạy). Giới hạn lượt sai thì ném lỗi để dừng khởi động; hợp đồng chỉ cho tối đa
 * `LAB_EXTRACT_LIMITS.dailyQuota` lượt nên không nới được quá mức đó bằng biến môi trường.
 */
export function readLabExtractConfig(env: NodeJS.ProcessEnv = process.env): LabExtractConfig {
  const rawLimit = env.LAB_EXTRACT_DAILY_LIMIT?.trim();
  let dailyLimit: number = LAB_EXTRACT_LIMITS.dailyQuota;
  if (rawLimit) {
    dailyLimit = Number(rawLimit);
    if (!/^\d+$/.test(rawLimit) || dailyLimit < 1 || dailyLimit > LAB_EXTRACT_LIMITS.dailyQuota) {
      throw new Error(
        `LAB_EXTRACT_DAILY_LIMIT không hợp lệ: "${rawLimit}" (cần số nguyên 1–${LAB_EXTRACT_LIMITS.dailyQuota})`,
      );
    }
  }
  return {
    apiKey: env.ANTHROPIC_API_KEY?.trim() || null,
    model: env.LAB_EXTRACT_MODEL?.trim() || DEFAULT_LAB_EXTRACT_MODEL,
    dailyLimit,
  };
}
