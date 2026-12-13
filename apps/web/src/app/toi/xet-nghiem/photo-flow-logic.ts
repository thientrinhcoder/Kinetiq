import { LAB_EXTRACT_LIMITS, type ExtractLabResultsResponse } from "@kinetiq/contracts";
import { isApiClientError } from "@/lib/api";
import type { DataSource, LabExtractUpload } from "@/lib/data-source";
import { formatNumber } from "@/lib/format";
import { rowFromInitial } from "./lab-results-form-state";

/**
 * Cờ "đã đồng ý gửi phiếu trong phiên" ở `sessionStorage` (chỉ cờ `1`, không giữ ảnh). Đóng app là hỏi lại.
 */
export const LAB_CONSENT_STORAGE_KEY = "kinetiq.lab-consent";

/** Sau 20 giây chưa xong thì đổi câu mô tả màn đang đọc. Máy chủ cắt ở 30 giây. */
export const PHOTO_SLOW_AFTER_MS = 20_000;

/** Chất lượng JPEG khi thu nhỏ ảnh phiếu. */
export const PHOTO_JPEG_QUALITY = 0.85;

/** `accept` của hai ô chọn tệp (Chụp ảnh có `capture`, Chọn tệp thì không). */
export const PHOTO_ACCEPT = "image/*,application/pdf";

// ---------------------------------------------------------------------------------------------------------------
// Lỗi

export type PhotoErrorKind = "unreadable" | "quota" | "too-large" | "invalid-file" | "unavailable" | "disabled" | "network";

/**
 * Hành động trên màn lỗi: `retake` về bước chọn cách lấy phiếu, `pick-again` mở lại ô chọn tệp, `retry` gửi lại tệp
 * đang giữ trong bộ nhớ, `manual` mở biểu mẫu trống, `back-to-list` về `/toi/xet-nghiem`.
 */
export type PhotoErrorAction = "retake" | "pick-again" | "retry" | "manual" | "back-to-list";

export interface PhotoError {
  kind: PhotoErrorKind;
  title: string;
  description: string;
  primary: PhotoErrorAction;
  secondary: PhotoErrorAction;
}

const ERROR_COPY: Record<PhotoErrorKind, Omit<PhotoError, "kind">> = {
  unreadable: {
    title: "Chưa đọc được phiếu này",
    description: "Ảnh có thể bị mờ, nghiêng hoặc thiếu sáng. Hãy chụp lại thẳng và rõ hơn, hoặc nhập tay.",
    primary: "retake",
    secondary: "manual",
  },
  quota: {
    title: "Đã hết lượt đọc hôm nay",
    description: `Bạn đã dùng hết ${LAB_EXTRACT_LIMITS.dailyQuota} lượt đọc phiếu hôm nay, hãy nhập tay hoặc thử lại ngày mai.`,
    primary: "manual",
    secondary: "back-to-list",
  },
  "too-large": {
    title: "Tệp lớn hơn giới hạn",
    description: "Ảnh tối đa 5 MB; PDF tối đa 10 trang và 10 MB. Hãy chọn tệp khác hoặc nhập tay.",
    primary: "pick-again",
    secondary: "manual",
  },
  "invalid-file": {
    title: "Chưa mở được tệp này",
    description: "Kinetiq chỉ đọc ảnh JPEG, PNG, WebP hoặc tệp PDF. Hãy chọn ảnh JPEG hoặc chụp lại.",
    primary: "pick-again",
    secondary: "manual",
  },
  unavailable: {
    title: "Dịch vụ đọc phiếu đang tạm lỗi",
    description: "Lượt này không bị trừ. Hãy thử lại sau ít phút hoặc nhập tay.",
    primary: "retry",
    secondary: "manual",
  },
  disabled: {
    title: "Chưa bật đọc phiếu khám",
    description: "Tính năng đọc phiếu khám chưa được bật trên Kinetiq này. Bạn vẫn nhập tay được.",
    primary: "manual",
    secondary: "back-to-list",
  },
  network: {
    title: "Chưa gửi được phiếu",
    description: "Không kết nối được máy chủ Kinetiq. Hãy kiểm tra mạng rồi thử lại, hoặc nhập tay.",
    primary: "retry",
    secondary: "manual",
  },
};

/** Màn lỗi theo loại; mô tả là câu của API khi có, còn không thì câu mặc định của đặc tả. */
export function photoError(kind: PhotoErrorKind, apiMessage?: string): PhotoError {
  const copy = ERROR_COPY[kind];
  const message = apiMessage?.trim();
  return { kind, ...copy, description: message ? message : copy.description };
}

/** Lỗi có giữ được tệp để bấm "Thử lại" gửi lại không. */
export function isRetryable(error: PhotoError): boolean {
  return error.primary === "retry";
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

// 400 của API đọc phiếu cùng mã `VALIDATION_FAILED`; tiêu đề chọn theo câu (các câu cố định ở `apps/api`).
const UNREADABLE_400 = /^Chưa đọc được phiếu/;
const TOO_LARGE_400 = /lớn hơn|hơn \d+ trang/;

/**
 * Đổi lỗi của `extractLabResults` thành màn lỗi. `AbortError` (người dùng bấm Huỷ) không phải lỗi: trả `null`.
 */
export function photoErrorFromFailure(error: unknown): PhotoError | null {
  if (isAbortError(error)) return null;
  if (!isApiClientError(error)) return photoError("unavailable");
  if (error.kind === "network") return photoError("network");
  const message = error.serverMessage;
  if (error.status === 503 && error.code === "FEATURE_DISABLED") return photoError("disabled", message);
  if (error.status === 429) return photoError("quota", message);
  if (error.status === 413) return photoError("too-large", message);
  if (error.status === 400) {
    if (message && UNREADABLE_400.test(message)) return photoError("unreadable", message);
    if (message && TOO_LARGE_400.test(message)) return photoError("too-large", message);
    return photoError("invalid-file", message);
  }
  // 503 `SERVICE_UNAVAILABLE` mang câu viết cho người dùng; 5xx khác và phản hồi lệch hợp đồng dùng câu mặc định.
  if (error.status === 503) return photoError("unavailable", message);
  return photoError("unavailable");
}

// ---------------------------------------------------------------------------------------------------------------
// Tệp

export type PickedFileKind = { kind: "image" } | { kind: "pdf" } | { kind: "error"; error: PhotoError };

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "heic", "heif"]);

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
}

/**
 * Kiểm tệp vừa chọn trước khi gửi (không tốn lượt): ảnh JPEG, PNG, WebP, HEIC hoặc PDF tối đa 10 MB. Ảnh được thu
 * nhỏ rồi mới kiểm 5 MB. Trình duyệt có thể để trống `type` (HEIC trên vài máy), nên xét cả phần mở rộng.
 */
export function classifyPickedFile(file: { name: string; type: string; size: number }): PickedFileKind {
  if (file.size <= 0) return { kind: "error", error: photoError("invalid-file") };
  const type = file.type.toLowerCase();
  const extension = extensionOf(file.name);
  if (type === LAB_EXTRACT_LIMITS.pdfMimeType || (type === "" && extension === "pdf")) {
    if (file.size > LAB_EXTRACT_LIMITS.maxPdfBytes) return { kind: "error", error: photoError("too-large") };
    return { kind: "pdf" };
  }
  if (IMAGE_TYPES.has(type) || (type === "" && IMAGE_EXTENSIONS.has(extension))) return { kind: "image" };
  return { kind: "error", error: photoError("invalid-file") };
}

/** Kích thước sau khi thu cạnh dài về tối đa `maxEdge` px, giữ tỉ lệ; ảnh nhỏ hơn giữ nguyên. */
export function scaledSize(
  width: number,
  height: number,
  maxEdge: number = LAB_EXTRACT_LIMITS.maxImageEdgePx,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Tên tệp sau khi xuất JPEG: đổi phần mở rộng thành `.jpg` (`IMG_0412.HEIC` → `IMG_0412.jpg`). */
export function jpegFileName(name: string): string {
  const base = name.replace(/\.[^./\\]*$/, "").trim();
  return `${base || "phieu-kham"}.jpg`;
}

/** Cỡ tệp kiểu Việt Nam: `850 KB`, `1,2 MB`. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${formatNumber(Math.max(1, Math.round(bytes / 1024)))} KB`;
  return `${formatNumber(bytes / (1024 * 1024), { fractionDigits: 1 })} MB`;
}

// ---------------------------------------------------------------------------------------------------------------
// Các bước

export type PhotoStep =
  | { name: "checking" }
  | { name: "consent" }
  | { name: "choose"; notice: string | null }
  | { name: "preparing"; fileName: string }
  | { name: "reading"; fileName: string; sizeLabel: string; slow: boolean }
  | { name: "review"; result: ExtractLabResultsResponse }
  | { name: "error"; error: PhotoError }
  | { name: "manual" };

export interface PhotoFlowState {
  step: PhotoStep;
  /** Đã đồng ý trong phiên (cờ ở `sessionStorage`). */
  consented: boolean;
  /** Lượt đọc còn lại hôm nay theo lần hỏi gần nhất; `null` khi chưa biết. */
  remaining: number | null;
}

export type PhotoFlowEvent =
  | { type: "status"; enabled: boolean | null; remaining: number | null }
  | { type: "consent" }
  | { type: "consent-restored" }
  | { type: "choose" }
  | { type: "prepare"; fileName: string }
  | { type: "send"; fileName: string; size: number }
  | { type: "slow" }
  | { type: "result"; result: ExtractLabResultsResponse }
  | { type: "fail"; error: PhotoError }
  | { type: "cancel" }
  | { type: "manual" };

export function initialPhotoFlowState(consented: boolean): PhotoFlowState {
  return { step: { name: "checking" }, consented, remaining: null };
}

/**
 * Câu dải sau khi huỷ. Huỷ khi tệp đã gửi đi thì lượt vẫn được tính (API tính lượt khi nhận tệp); huỷ lúc đang chuẩn
 * bị ảnh thì chưa gửi gì.
 */
export function cancelNotice(sent: boolean, remainingAfter: number | null): string {
  if (!sent) return "Đã huỷ đọc phiếu.";
  if (remainingAfter === null) return "Đã huỷ đọc phiếu. Lượt này vẫn được tính.";
  return `Đã huỷ đọc phiếu. Lượt này vẫn được tính, hôm nay bạn còn ${formatNumber(remainingAfter)} lượt.`;
}

/** Chuyển bước của luồng chụp phiếu. Sự kiện không hợp với bước hiện tại bị bỏ qua. */
export function photoFlowReducer(state: PhotoFlowState, event: PhotoFlowEvent): PhotoFlowState {
  const { step } = state;
  switch (event.type) {
    case "status": {
      if (step.name !== "checking") return state;
      const remaining = event.remaining ?? state.remaining;
      // Không hỏi được trạng thái thì vẫn cho đi tiếp: lần gửi sẽ trả lỗi đúng (tắt, hết lượt).
      if (event.enabled === false) return { ...state, remaining, step: { name: "error", error: photoError("disabled") } };
      return { ...state, remaining, step: state.consented ? { name: "choose", notice: null } : { name: "consent" } };
    }
    case "consent":
      return step.name === "consent" ? { ...state, consented: true, step: { name: "choose", notice: null } } : state;
    case "consent-restored":
      return { ...state, consented: true };
    case "choose":
      return { ...state, step: { name: "choose", notice: null } };
    case "prepare":
      return { ...state, step: { name: "preparing", fileName: event.fileName } };
    case "send":
      return {
        ...state,
        step: { name: "reading", fileName: event.fileName, sizeLabel: formatFileSize(event.size), slow: false },
      };
    case "slow":
      return step.name === "reading" ? { ...state, step: { ...step, slow: true } } : state;
    case "result": {
      const remaining = event.result.remainingToday;
      if (event.result.items.length === 0) {
        return { ...state, remaining, step: { name: "error", error: photoError("unreadable") } };
      }
      return { ...state, remaining, step: { name: "review", result: event.result } };
    }
    case "fail":
      return {
        ...state,
        remaining: event.error.kind === "quota" ? 0 : state.remaining,
        step: { name: "error", error: event.error },
      };
    case "cancel": {
      if (step.name === "preparing") return { ...state, step: { name: "choose", notice: cancelNotice(false, null) } };
      if (step.name !== "reading") return state;
      const remaining = state.remaining === null ? null : Math.max(0, state.remaining - 1);
      return { ...state, remaining, step: { name: "choose", notice: cancelNotice(true, remaining) } };
    }
    case "manual":
      return { ...state, step: { name: "manual" } };
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Màn soát

/** Số dòng cần soát, cùng quy tắc tô vàng của biểu mẫu (đọc không chắc, thiếu giá trị, thiếu đơn vị). */
export function countRowsNeedingReview(result: ExtractLabResultsResponse): number {
  return result.items.filter((item, index) => rowFromInitial(item, index + 1).needsReview).length;
}

/** Các câu của khối tóm tắt trên màn soát. */
export function reviewSummaryLines(result: ExtractLabResultsResponse): string[] {
  const lines = [`Kinetiq đọc được ${formatNumber(result.items.length)} chỉ số. Hãy so từng dòng với phiếu rồi bấm Lưu.`];
  const needsReview = countRowsNeedingReview(result);
  if (needsReview > 0) {
    lines.push(
      `${formatNumber(needsReview)} dòng tô vàng chưa đọc chắc: hãy nhập giá trị theo phiếu hoặc bỏ dòng đó.`,
    );
  }
  lines.push(`Còn ${formatNumber(result.remainingToday)} lượt đọc phiếu hôm nay.`);
  return lines;
}

// ---------------------------------------------------------------------------------------------------------------
// Gửi phiếu

/**
 * Gửi một phiếu đã chuẩn bị và đổi kết quả thành sự kiện của luồng. Huỷ bằng `signal` trả `null` (lượt đã tính vẫn
 * tính). Chỉ đọc, không bao giờ gọi lưu: kết quả nằm trong bộ nhớ tới khi người dùng bấm Lưu trên màn soát.
 */
export async function readLabSheet(
  dataSource: Pick<DataSource, "extractLabResults">,
  upload: LabExtractUpload,
  signal: AbortSignal,
  onUnauthorized?: () => void,
): Promise<Extract<PhotoFlowEvent, { type: "result" | "fail" }> | null> {
  try {
    const result = await dataSource.extractLabResults(upload, { signal });
    return signal.aborted ? null : { type: "result", result };
  } catch (error) {
    if (signal.aborted) return null;
    if (isApiClientError(error) && error.kind === "unauthorized") onUnauthorized?.();
    const mapped = photoErrorFromFailure(error);
    return mapped ? { type: "fail", error: mapped } : null;
  }
}
