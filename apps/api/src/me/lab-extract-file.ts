import { inflateSync } from "node:zlib";
import { HttpStatus } from "@nestjs/common";
import { LAB_EXTRACT_LIMITS } from "@kinetiq/contracts";
import { ApiException } from "../common/api-exception.js";

/** Tệp multer giữ trong bộ nhớ; chỉ khai báo phần dùng tới để không phụ thuộc kiểu của multer. */
export interface UploadedLabFile {
  buffer: Buffer;
  size: number;
}

export type LabFileKind = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

export const LAB_FILE_MISSING_MESSAGE = "Chưa có tệp phiếu khám. Hãy chọn ảnh hoặc PDF rồi thử lại.";
export const LAB_FILE_TYPE_MESSAGE = "Kinetiq chỉ đọc ảnh JPEG, PNG, WebP hoặc tệp PDF. Hãy chọn tệp khác hoặc nhập tay.";
export const LAB_FILE_TOO_LARGE_MESSAGE = "Tệp lớn hơn giới hạn. Ảnh tối đa 5 MB; PDF tối đa 10 trang và 10 MB.";
export const LAB_IMAGE_TOO_LARGE_MESSAGE = "Ảnh lớn hơn 5 MB. Hãy chụp lại hoặc chọn ảnh nhỏ hơn, hoặc nhập tay.";
export const LAB_PDF_TOO_LARGE_MESSAGE = "PDF lớn hơn 10 MB. Hãy chọn tệp nhỏ hơn hoặc nhập tay.";
export const LAB_PDF_TOO_MANY_PAGES_MESSAGE = `PDF có hơn ${LAB_EXTRACT_LIMITS.maxPdfPages} trang. Hãy chọn tệp tối đa ${LAB_EXTRACT_LIMITS.maxPdfPages} trang hoặc nhập tay.`;
export const LAB_PDF_UNREADABLE_MESSAGE = "Chưa đọc được số trang của PDF này. Hãy thử chụp ảnh phiếu hoặc nhập tay.";
export const LAB_CONSENT_MESSAGE = "Cần đồng ý gửi phiếu tới Claude API (Anthropic) để đọc số trước khi gửi tệp.";

function badRequest(message: string, path: string): ApiException {
  return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", message, [{ path, message }]);
}

/** Nhận dạng định dạng theo chữ ký đầu tệp; phần mở rộng và `Content-Type` do client gửi không đáng tin. */
export function sniffLabFile(buffer: Buffer): LabFileKind | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (buffer.length >= 12 && buffer.toString("latin1", 0, 4) === "RIFF" && buffer.toString("latin1", 8, 12) === "WEBP") {
    return "image/webp";
  }
  // Trình đọc PDF chấp nhận `%PDF-` trong 1024 byte đầu.
  if (buffer.subarray(0, 1024).includes("%PDF-")) return "application/pdf";
  return null;
}

const PAGE_OBJECT = /\/Type\s*\/Page(?![A-Za-z0-9])/g;
const MAX_OBJECT_STREAM_BYTES = 8 * 1024 * 1024;

/**
 * Đếm số đối tượng trang (`/Type /Page`) mà không cần thư viện PDF. PDF 1.5 trở lên thường nén các đối tượng
 * trang trong object stream (`/ObjStm`, nén Flate), nên các stream đó được giải nén (giới hạn 8 MB mỗi stream)
 * và dò thêm. Trả 0 khi không thấy trang nào; PDF cập nhật tăng dần có thể đếm dư vì giữ cả bản trang cũ.
 */
export function countPdfPages(buffer: Buffer): number {
  const text = buffer.toString("latin1");
  let pages = text.match(PAGE_OBJECT)?.length ?? 0;
  let cursor = 0;
  for (;;) {
    const start = text.indexOf("stream", cursor);
    if (start === -1) break;
    cursor = start + 6;
    // Bỏ qua "endstream".
    if (start >= 3 && text.startsWith("end", start - 3)) continue;
    const dictStart = text.lastIndexOf("obj", start);
    if (dictStart === -1 || !text.slice(dictStart, start).includes("/ObjStm")) continue;
    let dataStart = start + 6;
    if (text[dataStart] === "\r") dataStart += 1;
    if (text[dataStart] === "\n") dataStart += 1;
    const end = text.indexOf("endstream", dataStart);
    if (end === -1) break;
    cursor = end + 9;
    try {
      const inflated = inflateSync(buffer.subarray(dataStart, end), { maxOutputLength: MAX_OBJECT_STREAM_BYTES });
      pages += inflated.toString("latin1").match(PAGE_OBJECT)?.length ?? 0;
    } catch {
      // Stream hỏng hoặc dùng bộ lọc khác: bỏ qua, kết quả cuối cùng vẫn được kiểm bằng số trang tìm thấy.
    }
  }
  return pages;
}

/**
 * Kiểm tệp theo `LAB_EXTRACT_LIMITS`: có tệp, đúng định dạng (theo chữ ký), ảnh tối đa 5 MB, PDF tối đa 10 MB và
 * 10 trang. Sai thì ném 400 `VALIDATION_FAILED` kèm câu tiếng Việt; không đọc nội dung ngoài phần cần để kiểm.
 */
export function assertValidLabFile(file: UploadedLabFile | undefined): LabFileKind {
  if (!file || file.size === 0) throw badRequest(LAB_FILE_MISSING_MESSAGE, "file");
  const kind = sniffLabFile(file.buffer);
  if (!kind) throw badRequest(LAB_FILE_TYPE_MESSAGE, "file");
  if (kind === "application/pdf") {
    if (file.size > LAB_EXTRACT_LIMITS.maxPdfBytes) throw badRequest(LAB_PDF_TOO_LARGE_MESSAGE, "file");
    const pages = countPdfPages(file.buffer);
    if (pages === 0) throw badRequest(LAB_PDF_UNREADABLE_MESSAGE, "file");
    if (pages > LAB_EXTRACT_LIMITS.maxPdfPages) throw badRequest(LAB_PDF_TOO_MANY_PAGES_MESSAGE, "file");
  } else if (file.size > LAB_EXTRACT_LIMITS.maxImageBytes) {
    throw badRequest(LAB_IMAGE_TOO_LARGE_MESSAGE, "file");
  }
  return kind;
}

/** Kiểm trường `consent` của multipart: chỉ chuỗi đúng `"true"` mới hợp lệ. */
export function assertConsent(fields: unknown): void {
  const consent = typeof fields === "object" && fields !== null ? (fields as { consent?: unknown }).consent : undefined;
  if (consent !== "true") throw badRequest(LAB_CONSENT_MESSAGE, "consent");
}
