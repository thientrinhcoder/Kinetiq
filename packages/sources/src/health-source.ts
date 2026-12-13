// Hợp đồng chung của mọi nguồn dữ liệu sức khoẻ. Code gọi (API, worker) chỉ làm việc với
// `HealthSource` lấy từ registry, nên đổi adapter hay thêm nguồn không phải sửa code gọi.
import type { SourceErrorCode } from "@kinetiq/contracts";

export type { SourceErrorCode };

/** Mã nguồn, ví dụ `garmin`. Để kiểu chuỗi để thêm nguồn mới không phải sửa hợp đồng. */
export type SourceId = string;

/** Thông tin xác thực đã giải mã, chỉ sống trong bộ nhớ của lời gọi. */
export interface SourceCredentials {
  /** Key người dùng dán vào (Garmin: Personal API key). Không bao giờ ghi ra log hay lỗi. */
  apiKey: string;
  /**
   * Key này từng chạy được (kết nối đang `active`). Khi nguồn từ chối key: `true` → `KEY_EXPIRED`
   * (hết hạn hoặc bị thu hồi), `false` hoặc bỏ trống → `INVALID_KEY` (key sai ngay từ đầu).
   */
  previouslyActive?: boolean;
}

/** Khoảng ngày lịch cần kéo, dạng `YYYY-MM-DD`, gồm cả hai đầu. */
export interface FetchWindow {
  from: string;
  to: string;
}

/** Tuỳ chọn của một lần kéo; bỏ trống thì nguồn kéo mọi thứ của khoảng ngày. */
export interface FetchWindowOptions {
  /**
   * Mã buổi tập (phía nguồn) đã có bản thô chi tiết: nguồn không kéo lại chi tiết của các buổi này, chỉ
   * kéo cho buổi mới. Nguồn không có endpoint chi tiết thì bỏ qua.
   */
  knownActivityDetailIds?: ReadonlySet<string>;
  /**
   * Gọi khi nguồn bỏ qua chi tiết của một buổi tập vì lỗi riêng của buổi đó (403, 5xx, hết giờ chờ): lần
   * kéo vẫn tiếp tục, buổi đó được kéo lại ở lần sau. Lỗi key và 429 không đi qua đây mà vẫn ném. Không
   * được ném; chỉ nhận mã buổi và mã lỗi, không có payload.
   */
  onActivityDetailSkipped?: (info: { activityId: string; errorCode: SourceErrorCode }) => void;
}

/** Một phản hồi thô của nguồn, lưu nguyên vào `raw_payloads` trước khi chuẩn hoá. */
export interface RawSourcePayload {
  /** Tên endpoint ổn định, ví dụ `sleep-daily`; khớp cột `raw_payloads.endpoint`. */
  endpoint: string;
  /** Khoảng ngày đã yêu cầu cho payload này, `YYYY-MM-DD`, gồm cả hai đầu. */
  windowStart: string;
  windowEnd: string;
  /** JSON nguyên bản của nguồn. */
  payload: unknown;
}

export type ConnectionCheckOutcome =
  | { ok: true }
  | {
      ok: false;
      errorCode: SourceErrorCode;
      /** Lời tiếng Việt kèm cách khắc phục, hiện thẳng cho người dùng. */
      message: string;
      /**
       * Chỉ có với `RATE_LIMITED`: số giây nguồn yêu cầu chờ, hoặc `RATE_LIMIT_DEFAULT_WAIT_SEC` khi
       * nguồn không báo (adapter Garmin luôn điền).
       */
      retryAfterSec?: number;
    };

export interface HealthSource {
  readonly source: SourceId;
  /** "Kiểm tra kết nối": luôn hỏi lại nguồn, không dựa vào token đã cache. Không ném `SourceError`. */
  checkConnection(credentials: SourceCredentials): Promise<ConnectionCheckOutcome>;
  /**
   * Kéo dữ liệu thô của một khoảng ngày. Ngày không có dữ liệu thì không có phần tử.
   * Ném `SourceError` khi key hỏng, bị giới hạn tần suất hoặc nguồn không phản hồi;
   * ném `RangeError` khi khoảng ngày sai (lỗi của code gọi).
   */
  fetchWindow(
    credentials: SourceCredentials,
    window: FetchWindow,
    options?: FetchWindowOptions,
  ): Promise<RawSourcePayload[]>;
}

/**
 * Giây chờ mặc định khi nguồn trả 429 mà không có `Retry-After` hợp lệ. RFC 9110 để client tự chọn;
 * Garmin không công bố hạn mức của Personal API, nên chờ 1 phút: đủ xa so với giãn cách 2 giây giữa hai
 * lời gọi (đo ở spike) để không gọi dồn, đủ gần để lần thử lại vẫn kịp trước mốc đồng bộ kế tiếp.
 */
export const RATE_LIMIT_DEFAULT_WAIT_SEC = 60;

/** Lỗi nguồn có mã ổn định. `message` là lời tiếng Việt, không bao giờ chứa key hay token. */
export class SourceError extends Error {
  override readonly name = "SourceError";

  constructor(
    readonly code: SourceErrorCode,
    readonly messageVi: string,
    readonly retryAfterSec?: number,
  ) {
    super(messageVi);
  }

  /** Dạng kết quả "Kiểm tra kết nối" của lỗi này. */
  toOutcome(): ConnectionCheckOutcome {
    return {
      ok: false,
      errorCode: this.code,
      message: this.messageVi,
      ...(this.retryAfterSec === undefined ? {} : { retryAfterSec: this.retryAfterSec }),
    };
  }
}

export const isSourceError = (err: unknown): err is SourceError => err instanceof SourceError;
