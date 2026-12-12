// Chế độ lỗi của máy chủ giả lập. Chuỗi chế độ gồm các mục cách nhau bởi dấu phẩy:
//   expire-after-token      key coi như hết hạn: token đã cấp bị 401, đổi token mới bị 401
//   rate-limit=N            N lời gọi kế tiếp trả 429 kèm Retry-After
//   retry-after=S           số giây trong Retry-After (mặc định 60); `none` để bỏ header
//   retry-after-date        gửi Retry-After dạng ngày giờ HTTP (bây giờ + S giây) thay cho số giây
//   fail-after=N            N lời gọi kế tiếp bình thường, sau đó đóng kết nối mọi lời gọi
//   server-error-after=N    N lời gọi kế tiếp bình thường, sau đó trả 503
//   overlap-activity        chế độ dữ liệu: chèn một buổi stop_watch trùng giờ sau mỗi buổi tập
//                           (thiết bị thứ hai), xem overlap-activity.ts; không phải lỗi
//   late-hr=YYYY-MM-DD      chế độ dữ liệu: nhịp tim của ngày đó khác bản spike (dữ liệu về muộn)
//   drop-activity=YYYY-MM-DD chế độ dữ liệu: bỏ buổi tập của ngày đó (bị xoá trên Garmin); xem late-data.ts
//   detail-error=ID         chi tiết của buổi tập mã ID luôn trả 500 (buổi lỗi cố định phía Garmin); lời gọi
//                           khác bình thường
// Chuỗi rỗng hoặc `normal` là chạy bình thường.

export interface ModeSpec {
  expireAfterToken: boolean;
  rateLimit: number;
  /** `null`: không gửi Retry-After. */
  retryAfterSec: number | null;
  /** Gửi Retry-After dạng ngày giờ HTTP (IMF-fixdate) thay cho số giây. */
  retryAfterAsDate: boolean;
  failAfter: number | null;
  serverErrorAfter: number | null;
  /** Chèn buổi tập trùng giờ từ thiết bị thứ hai vào kết quả tìm hoạt động. */
  overlapActivity: boolean;
  /** Ngày có nhịp tim đổi so với spike; `null` là tắt. */
  lateHeartRateDate: string | null;
  /** Ngày bị bỏ mọi buổi tập; `null` là tắt. */
  dropActivityDate: string | null;
  /** Mã buổi tập có chi tiết luôn trả 500; `null` là tắt. */
  detailErrorActivityId: string | null;
}

export const NORMAL_MODE: ModeSpec = {
  expireAfterToken: false,
  rateLimit: 0,
  retryAfterSec: 60,
  retryAfterAsDate: false,
  failAfter: null,
  serverErrorAfter: null,
  overlapActivity: false,
  lateHeartRateDate: null,
  dropActivityDate: null,
  detailErrorActivityId: null,
};

export class ModeParseError extends Error {
  override readonly name = "ModeParseError";
}

const parseCount = (name: string, raw: string | undefined): number => {
  if (raw === undefined || !/^\d+$/.test(raw)) {
    throw new ModeParseError(`Chế độ ${name} cần số nguyên không âm, ví dụ ${name}=3.`);
  }
  return Number(raw);
};

const parseDate = (name: string, raw: string | undefined): string => {
  if (raw === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(`${raw}T00:00:00Z`))) {
    throw new ModeParseError(`Chế độ ${name} cần ngày dạng YYYY-MM-DD, ví dụ ${name}=2026-11-10.`);
  }
  return raw;
};

export function parseMode(input: string): ModeSpec {
  const spec: ModeSpec = { ...NORMAL_MODE };
  for (const item of input.split(",").map((s) => s.trim()).filter(Boolean)) {
    const [name, raw] = item.split("=", 2) as [string, string | undefined];
    switch (name) {
      case "normal":
        break;
      case "expire-after-token":
        spec.expireAfterToken = true;
        break;
      case "rate-limit":
        spec.rateLimit = parseCount(name, raw);
        break;
      case "retry-after":
        spec.retryAfterSec = raw === "none" ? null : parseCount(name, raw);
        break;
      case "retry-after-date":
        spec.retryAfterAsDate = true;
        break;
      case "fail-after":
        spec.failAfter = parseCount(name, raw);
        break;
      case "server-error-after":
        spec.serverErrorAfter = parseCount(name, raw);
        break;
      case "overlap-activity":
        spec.overlapActivity = true;
        break;
      case "late-hr":
        spec.lateHeartRateDate = parseDate(name, raw);
        break;
      case "drop-activity":
        spec.dropActivityDate = parseDate(name, raw);
        break;
      case "detail-error":
        if (raw === undefined || !/^\d+$/.test(raw)) {
          throw new ModeParseError("Chế độ detail-error cần mã buổi tập là số, ví dụ detail-error=21234567890.");
        }
        spec.detailErrorActivityId = raw;
        break;
      default:
        throw new ModeParseError(
          `Không hiểu chế độ "${name}". Dùng: expire-after-token, rate-limit=N, retry-after=S, retry-after-date, fail-after=N, server-error-after=N, overlap-activity, late-hr=YYYY-MM-DD, drop-activity=YYYY-MM-DD, detail-error=ID.`,
        );
    }
  }
  return spec;
}

/** Hành động máy chủ phải làm với một lời gọi. */
export type ModeAction =
  | { kind: "pass" }
  | { kind: "expired" }
  | { kind: "rate-limited"; retryAfterSec: number | null; asDate: boolean }
  | { kind: "drop-connection" }
  | { kind: "server-error" };

/** Chế độ đang chạy cho một phạm vi (toàn máy chủ hoặc một key), kèm bộ đếm lời gọi. */
export class ModeState {
  readonly spec: ModeSpec;
  private calls = 0;
  private rateLimitLeft: number;

  constructor(spec: ModeSpec) {
    this.spec = spec;
    this.rateLimitLeft = spec.rateLimit;
  }

  /** Ghi nhận một lời gọi và quyết định cách trả lời. */
  next(): ModeAction {
    this.calls += 1;
    const { spec } = this;
    if (spec.failAfter !== null && this.calls > spec.failAfter) return { kind: "drop-connection" };
    if (spec.serverErrorAfter !== null && this.calls > spec.serverErrorAfter) return { kind: "server-error" };
    if (this.rateLimitLeft > 0) {
      this.rateLimitLeft -= 1;
      return { kind: "rate-limited", retryAfterSec: spec.retryAfterSec, asDate: spec.retryAfterAsDate };
    }
    if (spec.expireAfterToken) return { kind: "expired" };
    return { kind: "pass" };
  }

  describe(): Record<string, unknown> {
    return { ...this.spec, calls: this.calls, rateLimitLeft: this.rateLimitLeft };
  }
}
