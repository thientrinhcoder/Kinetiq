import { describe, expect, it, vi } from "vitest";
import { PHOTO_JPEG_QUALITY } from "./photo-flow-logic";
import { PhotoFileError, prepareLabImage, type DecodedImage, type ImageCodec } from "./photo-image";

const MB = 1024 * 1024;

function fakeCodec(width: number, height: number, outputBytes: number | null) {
  const release = vi.fn();
  const image: DecodedImage = { source: {} as CanvasImageSource, width, height, release };
  const codec: ImageCodec = {
    decode: vi.fn(async () => image),
    encodeJpeg: vi.fn(async () => (outputBytes === null ? null : new Blob([new Uint8Array(outputBytes)], { type: "image/jpeg" }))),
  };
  return { codec, release };
}

async function failure(promise: Promise<unknown>): Promise<PhotoFileError> {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  if (!(error instanceof PhotoFileError)) throw new Error("lẽ ra phải ném PhotoFileError");
  return error;
}

const original = new Blob([new Uint8Array(16)], { type: "image/heic" });

describe("prepareLabImage", () => {
  it("vẽ ở kích thước đã thu (4032×3024 → 2000×1500), JPEG 0,85, đổi tên .jpg, giải phóng ảnh gốc", async () => {
    const { codec, release } = fakeCodec(4032, 3024, Math.round(1.2 * MB));
    const prepared = await prepareLabImage(original, "IMG_0412.HEIC", codec);
    expect(codec.encodeJpeg).toHaveBeenCalledWith(expect.anything(), 2000, 1500, PHOTO_JPEG_QUALITY);
    expect(PHOTO_JPEG_QUALITY).toBe(0.85);
    expect(prepared.fileName).toBe("IMG_0412.jpg");
    expect(prepared.file.type).toBe("image/jpeg");
    expect(release).toHaveBeenCalledOnce();
  });

  it("ảnh nhỏ giữ nguyên kích thước nhưng vẫn xuất lại JPEG (bỏ EXIF)", async () => {
    const { codec } = fakeCodec(1200, 1600, 300 * 1024);
    await prepareLabImage(original, "phieu.png", codec);
    expect(codec.encodeJpeg).toHaveBeenCalledWith(expect.anything(), 1200, 1600, PHOTO_JPEG_QUALITY);
  });

  it("không giải mã được (HEIC ngoài Safari) thì 'Chưa mở được tệp này', gợi ý chọn ảnh JPEG", async () => {
    const codec: ImageCodec = {
      decode: vi.fn(async () => Promise.reject(new Error("không hỗ trợ"))),
      encodeJpeg: vi.fn(),
    };
    const error = await failure(prepareLabImage(original, "IMG_0412.HEIC", codec));
    expect(error.photoError.kind).toBe("invalid-file");
    expect(error.photoError.description).toContain("Hãy chọn ảnh JPEG hoặc chụp lại.");
    expect(codec.encodeJpeg).not.toHaveBeenCalled();
  });

  it("sau khi thu nhỏ vẫn lớn hơn 5 MB thì 'Tệp lớn hơn giới hạn'", async () => {
    const { codec } = fakeCodec(2000, 2000, 5 * MB + 1);
    const error = await failure(prepareLabImage(original, "a.jpg", codec));
    expect(error.photoError.kind).toBe("too-large");
  });

  it("đúng 5 MB vẫn gửi được", async () => {
    const { codec } = fakeCodec(2000, 2000, 5 * MB);
    await expect(prepareLabImage(original, "a.jpg", codec)).resolves.toMatchObject({ fileName: "a.jpg" });
  });

  it("canvas không xuất được hoặc ảnh 0 px thì báo không mở được, vẫn giải phóng ảnh gốc", async () => {
    const noBlob = fakeCodec(800, 600, null);
    expect((await failure(prepareLabImage(original, "a.jpg", noBlob.codec))).photoError.kind).toBe("invalid-file");
    expect(noBlob.release).toHaveBeenCalledOnce();
    const empty = fakeCodec(0, 0, 10);
    expect((await failure(prepareLabImage(original, "a.jpg", empty.codec))).photoError.kind).toBe("invalid-file");
    expect(empty.release).toHaveBeenCalledOnce();
  });
});

describe("browserImageCodec: ca cần trình duyệt", () => {
  it.todo("ảnh chụp dọc có EXIF Orientation 6 ra JPEG đứng đúng chiều (createImageBitmap imageOrientation from-image)");
  it.todo("PNG có vùng trong suốt ra JPEG nền trắng, không nền đen");
  it.todo("createImageBitmap không nhận định dạng thì thử thẻ <img>; object URL được thu hồi kể cả khi lỗi");
  it.todo("canvas về 0×0 sau khi xuất để trình duyệt giải phóng bộ nhớ");
});
