import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { ApiException } from "../common/api-exception.js";
import {
  LAB_CONSENT_MESSAGE,
  LAB_FILE_MISSING_MESSAGE,
  LAB_FILE_TYPE_MESSAGE,
  LAB_IMAGE_TOO_LARGE_MESSAGE,
  LAB_PDF_TOO_LARGE_MESSAGE,
  LAB_PDF_TOO_MANY_PAGES_MESSAGE,
  LAB_PDF_UNREADABLE_MESSAGE,
  assertConsent,
  assertValidLabFile,
  countPdfPages,
  sniffLabFile,
} from "./lab-extract-file.js";

const MB = 1024 * 1024;
const JPEG_HEAD = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const PNG_HEAD = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const WEBP_HEAD = Buffer.concat([Buffer.from("RIFF"), Buffer.from([0, 0, 0, 0]), Buffer.from("WEBPVP8 ")]);

function pdfWithPages(pages: number): Buffer {
  const objects = Array.from({ length: pages }, (_, i) => `${i + 3} 0 obj\n<< /Type /Page /Parent 2 0 R >>\nendobj\n`);
  return Buffer.from(
    `%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Count ${pages} /Kids [] >>\nendobj\n${objects.join("")}%%EOF\n`,
    "latin1",
  );
}

/** PDF 1.5: các đối tượng trang nằm trong object stream nén Flate. */
function pdfWithCompressedPages(pages: number): Buffer {
  const inner = Array.from({ length: pages }, () => "<< /Type /Page /Parent 2 0 R >>").join("\n");
  const compressed = deflateSync(Buffer.from(inner, "latin1"));
  return Buffer.concat([
    Buffer.from("%PDF-1.5\n7 0 obj\n<< /Type /ObjStm /N 3 /First 20 /Filter /FlateDecode /Length 1 >>\nstream\n", "latin1"),
    compressed,
    Buffer.from("\nendstream\nendobj\n%%EOF\n", "latin1"),
  ]);
}

function expectBadRequest(fn: () => unknown, message: string) {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ApiException);
    const api = error as ApiException;
    expect(api.getStatus()).toBe(400);
    expect(api.getResponse()).toMatchObject({ error: { code: "VALIDATION_FAILED", message } });
    return;
  }
  throw new Error("lẽ ra phải ném 400");
}

describe("sniffLabFile", () => {
  it("nhận JPEG, PNG, WebP và PDF theo chữ ký đầu tệp", () => {
    expect(sniffLabFile(JPEG_HEAD)).toBe("image/jpeg");
    expect(sniffLabFile(PNG_HEAD)).toBe("image/png");
    expect(sniffLabFile(WEBP_HEAD)).toBe("image/webp");
    expect(sniffLabFile(pdfWithPages(1))).toBe("application/pdf");
  });

  it("từ chối tệp khác: văn bản, GIF, tệp rỗng và RIFF không phải WebP", () => {
    expect(sniffLabFile(Buffer.from("xin chào"))).toBeNull();
    expect(sniffLabFile(Buffer.from("GIF89a....."))).toBeNull();
    expect(sniffLabFile(Buffer.alloc(0))).toBeNull();
    expect(sniffLabFile(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WAVEfmt ")]))).toBeNull();
  });
});

describe("countPdfPages", () => {
  it("đếm đối tượng trang, không đếm /Type /Pages", () => {
    expect(countPdfPages(pdfWithPages(3))).toBe(3);
    expect(countPdfPages(pdfWithPages(10))).toBe(10);
  });

  it("đếm cả trang nằm trong object stream nén", () => {
    expect(countPdfPages(pdfWithCompressedPages(4))).toBe(4);
  });

  it("biên: stream hỏng hoặc PDF không có trang thì trả 0 thay vì ném lỗi", () => {
    const broken = Buffer.from("%PDF-1.5\n7 0 obj\n<< /Type /ObjStm /Filter /FlateDecode >>\nstream\n\u0001\u0002\u0003\nendstream\nendobj\n", "latin1");
    expect(countPdfPages(broken)).toBe(0);
    expect(countPdfPages(Buffer.from("%PDF-1.4\n"))).toBe(0);
  });

  it("biên: object stream bung ra quá lớn bị bỏ qua, không làm cạn bộ nhớ", () => {
    const bomb = deflateSync(Buffer.alloc(20 * MB, 0x20));
    const file = Buffer.concat([
      Buffer.from("%PDF-1.5\n7 0 obj\n<< /Type /ObjStm /Filter /FlateDecode >>\nstream\n", "latin1"),
      bomb,
      Buffer.from("\nendstream\nendobj\n", "latin1"),
    ]);
    expect(countPdfPages(file)).toBe(0);
  });
});

describe("assertValidLabFile", () => {
  const file = (buffer: Buffer, size = buffer.length) => ({ buffer, size });

  it("nhận ảnh JPEG, PNG, WebP và PDF 10 trang", () => {
    expect(assertValidLabFile(file(JPEG_HEAD))).toBe("image/jpeg");
    expect(assertValidLabFile(file(PNG_HEAD))).toBe("image/png");
    expect(assertValidLabFile(file(WEBP_HEAD))).toBe("image/webp");
    expect(assertValidLabFile(file(pdfWithPages(10)))).toBe("application/pdf");
  });

  it("biên: ảnh đúng 5 MB được nhận, 5 MB + 1 byte bị từ chối", () => {
    expect(assertValidLabFile(file(JPEG_HEAD, 5 * MB))).toBe("image/jpeg");
    expectBadRequest(() => assertValidLabFile(file(JPEG_HEAD, 5 * MB + 1)), LAB_IMAGE_TOO_LARGE_MESSAGE);
  });

  it("biên: PDF đúng 10 MB được nhận, 10 MB + 1 byte bị từ chối", () => {
    expect(assertValidLabFile(file(pdfWithPages(2), 10 * MB))).toBe("application/pdf");
    expectBadRequest(() => assertValidLabFile(file(pdfWithPages(2), 10 * MB + 1)), LAB_PDF_TOO_LARGE_MESSAGE);
  });

  it("PDF 11 trang bị từ chối, PDF không đếm được trang bị từ chối", () => {
    expectBadRequest(() => assertValidLabFile(file(pdfWithPages(11))), LAB_PDF_TOO_MANY_PAGES_MESSAGE);
    expectBadRequest(() => assertValidLabFile(file(Buffer.from("%PDF-1.4\n"))), LAB_PDF_UNREADABLE_MESSAGE);
  });

  it("lỗi: không có tệp hoặc tệp rỗng thì 400 câu thiếu tệp", () => {
    expectBadRequest(() => assertValidLabFile(undefined), LAB_FILE_MISSING_MESSAGE);
    expectBadRequest(() => assertValidLabFile(file(Buffer.alloc(0))), LAB_FILE_MISSING_MESSAGE);
  });

  it("lỗi: tệp văn bản đổi đuôi thành .jpg vẫn bị từ chối vì chữ ký không khớp", () => {
    expectBadRequest(() => assertValidLabFile(file(Buffer.from("không phải ảnh"))), LAB_FILE_TYPE_MESSAGE);
  });

  it("lỗi 400 mang details với path file để màn hình đặt câu cạnh ô chọn tệp", () => {
    try {
      assertValidLabFile(undefined);
    } catch (error) {
      expect((error as ApiException).getResponse()).toMatchObject({
        error: { details: [{ path: "file", message: LAB_FILE_MISSING_MESSAGE }] },
      });
    }
  });
});

describe("assertConsent", () => {
  it('chỉ nhận consent đúng chuỗi "true"', () => {
    expect(() => assertConsent({ consent: "true" })).not.toThrow();
  });

  it.each([undefined, null, {}, { consent: "false" }, { consent: true }, { consent: "TRUE" }, { consent: "" }, "true"])(
    "lỗi: thân %j thì 400 câu đồng ý",
    (fields) => {
      expectBadRequest(() => assertConsent(fields), LAB_CONSENT_MESSAGE);
    },
  );
});
