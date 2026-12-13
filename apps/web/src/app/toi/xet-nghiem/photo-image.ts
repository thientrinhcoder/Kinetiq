import { LAB_EXTRACT_LIMITS } from "@kinetiq/contracts";
import { jpegFileName, PHOTO_JPEG_QUALITY, photoError, scaledSize, type PhotoError } from "./photo-flow-logic";

/** Ảnh đã giải mã, đủ để vẽ lên canvas. `release` giải phóng bộ nhớ ảnh gốc. */
export interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

export interface ImageCodec {
  /** Giải mã tệp ảnh; ném lỗi khi trình duyệt không đọc được (ví dụ HEIC ngoài Safari). */
  decode(file: Blob): Promise<DecodedImage>;
  /** Vẽ ảnh ở kích thước cho trước rồi xuất JPEG; `null` khi trình duyệt không xuất được. */
  encodeJpeg(image: DecodedImage, width: number, height: number, quality: number): Promise<Blob | null>;
}

/** Lỗi chuẩn bị ảnh mang sẵn màn lỗi cần hiện. */
export class PhotoFileError extends Error {
  override readonly name = "PhotoFileError";
  constructor(readonly photoError: PhotoError) {
    super(photoError.title);
  }
}

async function decodeWithImageElement(file: Blob): Promise<DecodedImage> {
  // Object URL chỉ sống trong lúc giải mã; thu hồi ngay, kể cả khi lỗi.
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, release: () => undefined };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Bộ giải mã và xuất ảnh của trình duyệt: `createImageBitmap` (xoay theo EXIF), dự phòng thẻ `<img>`; canvas 2D. */
export const browserImageCodec: ImageCodec = {
  async decode(file) {
    if (typeof createImageBitmap === "function") {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
      } catch {
        // Vài trình duyệt không nhận tuỳ chọn hay định dạng này qua createImageBitmap: thử thẻ <img>.
      }
    }
    return decodeWithImageElement(file);
  },
  encodeJpeg(image, width, height, quality) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return Promise.resolve(null);
    // Nền trắng cho ảnh PNG/WebP có vùng trong suốt (JPEG không có kênh alpha, vùng đó sẽ thành đen).
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image.source, 0, 0, width, height);
    return new Promise((resolve) => {
      canvas.toBlob(
        (blob) => {
          // Thu canvas về 0 để trình duyệt giải phóng bộ đệm điểm ảnh ngay.
          canvas.width = 0;
          canvas.height = 0;
          resolve(blob);
        },
        "image/jpeg",
        quality,
      );
    });
  },
};

export interface PreparedLabFile {
  file: Blob;
  fileName: string;
}

/**
 * Chuẩn bị ảnh phiếu để gửi: giải mã, thu cạnh dài về tối đa 2.000 px, xuất JPEG chất lượng 0,85 (bỏ luôn EXIF
 * như vị trí chụp). Không giải mã được thì báo "Chưa mở được tệp này"; vẫn lớn hơn 5 MB thì "Tệp lớn hơn giới hạn".
 * Ảnh chỉ nằm trong bộ nhớ, không ghi vào kho nào của trình duyệt.
 */
export async function prepareLabImage(
  file: Blob,
  fileName: string,
  codec: ImageCodec = browserImageCodec,
): Promise<PreparedLabFile> {
  let image: DecodedImage;
  try {
    image = await codec.decode(file);
  } catch {
    throw new PhotoFileError(photoError("invalid-file"));
  }
  let blob: Blob | null;
  try {
    if (image.width <= 0 || image.height <= 0) throw new PhotoFileError(photoError("invalid-file"));
    const size = scaledSize(image.width, image.height);
    blob = await codec.encodeJpeg(image, size.width, size.height, PHOTO_JPEG_QUALITY);
  } finally {
    image.release();
  }
  if (!blob) throw new PhotoFileError(photoError("invalid-file"));
  if (blob.size > LAB_EXTRACT_LIMITS.maxImageBytes) throw new PhotoFileError(photoError("too-large"));
  return { file: blob, fileName: jpegFileName(fileName) };
}
