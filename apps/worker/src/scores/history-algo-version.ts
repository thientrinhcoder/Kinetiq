// Phiên bản công thức mà lượt tính lại lịch sử ghi. Mặc định là `ALGO_VERSION`; biến môi trường dev
// `KINETIQ_DEV_ALGO_VERSION` đổi nhãn để thử "đổi phiên bản" mà không sửa code (xem manual test): công
// thức vẫn là bản hiện hành, chỉ nhãn `algo_version` của dòng ghi đổi.
import { ALGO_VERSION } from "@kinetiq/scoring";

export const DEV_ALGO_VERSION_ENV = "KINETIQ_DEV_ALGO_VERSION";

const SEMVER = /^\d+\.\d+\.\d+$/;

/**
 * Phiên bản cho lượt tính lại lịch sử. Biến dev chỉ được đặt khi `NODE_ENV` khác `production`; đặt
 * trong môi trường production hoặc sai dạng `X.Y.Z` thì ném lỗi thay vì lặng lẽ bỏ qua, vì ghi nhầm
 * nhãn vào dữ liệu thật là lỗi khó gỡ.
 */
export function resolveHistoryAlgoVersion(env: NodeJS.ProcessEnv = process.env): string {
  const override = env[DEV_ALGO_VERSION_ENV]?.trim();
  if (!override) return ALGO_VERSION;
  if (env.NODE_ENV === "production") {
    throw new Error(`${DEV_ALGO_VERSION_ENV} chỉ dùng khi phát triển, không đặt trong môi trường production.`);
  }
  if (!SEMVER.test(override)) {
    throw new Error(`${DEV_ALGO_VERSION_ENV}="${override}" phải có dạng X.Y.Z, ví dụ 1.1.1.`);
  }
  return override;
}
