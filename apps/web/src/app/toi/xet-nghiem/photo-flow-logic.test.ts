import { LAB_EXTRACT_LIMITS, type ExtractLabResultsResponse } from "@kinetiq/contracts";
import { extractLabResultsFixture } from "@kinetiq/contracts/fixtures";
import { describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/lib/api";
import { createMockDataSource, type DataSource } from "@/lib/data-source";
import {
  cancelNotice,
  classifyPickedFile,
  countRowsNeedingReview,
  formatFileSize,
  initialPhotoFlowState,
  jpegFileName,
  photoError,
  photoErrorFromFailure,
  photoFlowReducer,
  readLabSheet,
  reviewSummaryLines,
  scaledSize,
  type PhotoFlowEvent,
  type PhotoFlowState,
} from "./photo-flow-logic";

const MB = 1024 * 1024;

function run(state: PhotoFlowState, ...events: PhotoFlowEvent[]): PhotoFlowState {
  return events.reduce(photoFlowReducer, state);
}

const ready = (consented = false) =>
  run(initialPhotoFlowState(consented), { type: "status", enabled: true, remaining: 8 });

describe("scaledSize: thu nhỏ ảnh", () => {
  it("ảnh 4032×3024 thu cạnh dài về 2.000, giữ tỉ lệ", () => {
    expect(scaledSize(4032, 3024)).toEqual({ width: 2000, height: 1500 });
  });
  it("ảnh dọc 3024×4032 thu cạnh dài (chiều cao) về 2.000", () => {
    expect(scaledSize(3024, 4032)).toEqual({ width: 1500, height: 2000 });
  });
  it("ảnh đã nhỏ hơn hoặc bằng 2.000 px giữ nguyên", () => {
    expect(scaledSize(1600, 1200)).toEqual({ width: 1600, height: 1200 });
    expect(scaledSize(2000, 900)).toEqual({ width: 2000, height: 900 });
  });
  it("ảnh rất dẹt không về 0 px", () => {
    expect(scaledSize(40_000, 10)).toEqual({ width: 2000, height: 1 });
  });
  it("giới hạn lấy từ hợp đồng", () => {
    expect(LAB_EXTRACT_LIMITS.maxImageEdgePx).toBe(2000);
  });
});

describe("classifyPickedFile: kiểm trước khi gửi", () => {
  it("nhận JPEG, PNG, WebP, HEIC theo MIME", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]) {
      expect(classifyPickedFile({ name: "phieu", type, size: 2 * MB }).kind).toBe("image");
    }
  });
  it("MIME trống thì xét phần mở rộng (HEIC trên vài máy Android)", () => {
    expect(classifyPickedFile({ name: "IMG_0412.HEIC", type: "", size: MB }).kind).toBe("image");
    expect(classifyPickedFile({ name: "phieu.pdf", type: "", size: MB }).kind).toBe("pdf");
  });
  it("ảnh gốc lớn hơn 5 MB vẫn nhận (sẽ thu nhỏ rồi mới kiểm)", () => {
    expect(classifyPickedFile({ name: "a.jpg", type: "image/jpeg", size: 12 * MB }).kind).toBe("image");
  });
  it("PDF tối đa 10 MB; lớn hơn là 'Tệp lớn hơn giới hạn'", () => {
    expect(classifyPickedFile({ name: "a.pdf", type: "application/pdf", size: 10 * MB }).kind).toBe("pdf");
    const over = classifyPickedFile({ name: "a.pdf", type: "application/pdf", size: 10 * MB + 1 });
    expect(over.kind === "error" && over.error.kind).toBe("too-large");
  });
  it("tệp khác (GIF, Word, rỗng) là 'Chưa mở được tệp này'", () => {
    for (const file of [
      { name: "a.gif", type: "image/gif", size: 10 },
      { name: "a.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", size: 10 },
      { name: "a.jpg", type: "image/jpeg", size: 0 },
    ]) {
      const picked = classifyPickedFile(file);
      expect(picked.kind === "error" && picked.error.title).toBe("Chưa mở được tệp này");
    }
  });
});

describe("tên và cỡ tệp", () => {
  it("jpegFileName đổi phần mở rộng thành .jpg", () => {
    expect(jpegFileName("IMG_0412.HEIC")).toBe("IMG_0412.jpg");
    expect(jpegFileName("phieu-kham-05-12.png")).toBe("phieu-kham-05-12.jpg");
    expect(jpegFileName("anh")).toBe("anh.jpg");
    expect(jpegFileName(".jpg")).toBe("phieu-kham.jpg");
  });
  it("formatFileSize viết kiểu Việt Nam", () => {
    expect(formatFileSize(1.2 * MB)).toBe("1,2 MB");
    expect(formatFileSize(850 * 1024)).toBe("850 KB");
    expect(formatFileSize(10)).toBe("1 KB");
  });
});

describe("photoErrorFromFailure: ánh xạ lỗi", () => {
  const api = (status: number, code: ApiClientError["code"], serverMessage?: string) =>
    new ApiClientError({ kind: status === 429 ? "rate_limited" : "http", status, code, serverMessage });

  it("AbortError (người dùng bấm Huỷ) không phải lỗi", () => {
    expect(photoErrorFromFailure(new DOMException("huỷ", "AbortError"))).toBeNull();
  });
  it("429 hết lượt: nút chính Nhập tay, phụ Về Kết quả xét nghiệm, mô tả là câu của API", () => {
    const message = "Bạn đã dùng hết 10 lượt đọc phiếu hôm nay, hãy nhập tay hoặc thử lại ngày mai.";
    expect(photoErrorFromFailure(api(429, "RATE_LIMITED", message))).toEqual({
      kind: "quota",
      title: "Đã hết lượt đọc hôm nay",
      description: message,
      primary: "manual",
      secondary: "back-to-list",
    });
  });
  it("503 FEATURE_DISABLED là 'Chưa bật đọc phiếu khám'; 503 khác là dịch vụ tạm lỗi có Thử lại", () => {
    expect(photoErrorFromFailure(api(503, "FEATURE_DISABLED", "Tính năng…"))?.kind).toBe("disabled");
    const down = photoErrorFromFailure(api(503, "SERVICE_UNAVAILABLE", "Dịch vụ đọc phiếu đang tạm lỗi. Lượt này không bị trừ."));
    expect(down).toMatchObject({ kind: "unavailable", primary: "retry", secondary: "manual" });
    expect(down?.description).toBe("Dịch vụ đọc phiếu đang tạm lỗi. Lượt này không bị trừ.");
  });
  it("400 phân loại theo câu: không đọc được, quá lớn, sai loại", () => {
    expect(photoErrorFromFailure(api(400, "VALIDATION_FAILED", "Chưa đọc được phiếu này. Ảnh có thể bị mờ…"))).toMatchObject({
      kind: "unreadable",
      primary: "retake",
    });
    expect(photoErrorFromFailure(api(400, "VALIDATION_FAILED", "Ảnh lớn hơn 5 MB. Hãy chụp lại…"))?.kind).toBe("too-large");
    expect(photoErrorFromFailure(api(400, "VALIDATION_FAILED", "PDF có hơn 10 trang. Hãy chọn…"))?.kind).toBe("too-large");
    expect(photoErrorFromFailure(api(400, "VALIDATION_FAILED", "Kinetiq chỉ đọc ảnh JPEG…"))).toMatchObject({
      kind: "invalid-file",
      primary: "pick-again",
    });
    expect(photoErrorFromFailure(api(400, "VALIDATION_FAILED", "Chưa đọc được số trang của PDF này."))?.kind).toBe(
      "invalid-file",
    );
  });
  it("413 là tệp quá lớn; mất mạng là 'Chưa gửi được phiếu' có Thử lại", () => {
    expect(photoErrorFromFailure(api(413, undefined))?.kind).toBe("too-large");
    expect(photoErrorFromFailure(new ApiClientError({ kind: "network" }))).toMatchObject({
      kind: "network",
      title: "Chưa gửi được phiếu",
      primary: "retry",
    });
  });
  it("500 hoặc lệch hợp đồng dùng câu mặc định, không lộ câu nội bộ", () => {
    const error = photoErrorFromFailure(api(500, "INTERNAL", "stack trace"));
    expect(error?.description).toBe("Lượt này không bị trừ. Hãy thử lại sau ít phút hoặc nhập tay.");
  });
  it("mọi màn lỗi đều có Nhập tay và đúng một nút chính", () => {
    const kinds = ["unreadable", "quota", "too-large", "invalid-file", "unavailable", "disabled", "network"] as const;
    for (const kind of kinds) {
      const error = photoError(kind);
      expect([error.primary, error.secondary]).toContain("manual");
      expect(error.primary).not.toBe(error.secondary);
    }
  });
});

describe("photoFlowReducer: chọn bước", () => {
  it("chưa đồng ý trong phiên thì vào bước đồng ý; đã đồng ý thì vào thẳng chọn cách lấy phiếu", () => {
    expect(ready(false).step.name).toBe("consent");
    expect(ready(true).step).toEqual({ name: "choose", notice: null });
  });
  it("cờ đồng ý đọc lại từ phiên trước khi có trạng thái thì bỏ qua bước đồng ý", () => {
    const state = run(initialPhotoFlowState(false), { type: "consent-restored" }, { type: "status", enabled: true, remaining: 8 });
    expect(state.step.name).toBe("choose");
  });
  it("tính năng tắt khi mở thẳng ?cach=chup thì ra màn 'Chưa bật đọc phiếu khám'", () => {
    const state = run(initialPhotoFlowState(true), { type: "status", enabled: false, remaining: 10 });
    expect(state.step.name === "error" && state.step.error.kind).toBe("disabled");
  });
  it("không hỏi được trạng thái thì vẫn cho đi tiếp", () => {
    const state = run(initialPhotoFlowState(false), { type: "status", enabled: null, remaining: null });
    expect(state.step.name).toBe("consent");
    expect(state.remaining).toBeNull();
  });
  it("Đồng ý → chọn → chuẩn bị → đọc → soát, cập nhật lượt còn lại", () => {
    const state = run(
      ready(),
      { type: "consent" },
      { type: "prepare", fileName: "IMG_0412.HEIC" },
      { type: "send", fileName: "IMG_0412.jpg", size: 1.2 * MB },
    );
    expect(state.consented).toBe(true);
    expect(state.step).toEqual({ name: "reading", fileName: "IMG_0412.jpg", sizeLabel: "1,2 MB", slow: false });
    const slow = run(state, { type: "slow" });
    expect(slow.step.name === "reading" && slow.step.slow).toBe(true);
    const review = run(slow, { type: "result", result: extractLabResultsFixture });
    expect(review.step.name).toBe("review");
    expect(review.remaining).toBe(extractLabResultsFixture.remainingToday);
  });
  it("đọc ra 0 dòng không vào bước soát mà ra 'Chưa đọc được phiếu này'", () => {
    const empty: ExtractLabResultsResponse = { measuredOn: null, labName: null, items: [], remainingToday: 6 };
    const state = run(ready(true), { type: "send", fileName: "a.jpg", size: 10 }, { type: "result", result: empty });
    expect(state.step.name === "error" && state.step.error.title).toBe("Chưa đọc được phiếu này");
    expect(state.remaining).toBe(6);
  });
  it("Huỷ khi đang đọc về bước chọn, lượt vẫn tính: 'hôm nay bạn còn 7 lượt'", () => {
    const state = run(ready(true), { type: "send", fileName: "a.jpg", size: 10 }, { type: "cancel" });
    expect(state.step).toEqual({
      name: "choose",
      notice: "Đã huỷ đọc phiếu. Lượt này vẫn được tính, hôm nay bạn còn 7 lượt.",
    });
    expect(state.remaining).toBe(7);
  });
  it("Huỷ khi chưa biết số lượt thì bỏ vế sau; huỷ lúc đang chuẩn bị ảnh thì chưa gửi gì", () => {
    const unknown = run(
      initialPhotoFlowState(true),
      { type: "status", enabled: null, remaining: null },
      { type: "send", fileName: "a.jpg", size: 10 },
      { type: "cancel" },
    );
    expect(unknown.step).toEqual({ name: "choose", notice: "Đã huỷ đọc phiếu. Lượt này vẫn được tính." });
    const preparing = run(ready(true), { type: "prepare", fileName: "a.jpg" }, { type: "cancel" });
    expect(preparing.step).toEqual({ name: "choose", notice: "Đã huỷ đọc phiếu." });
    expect(preparing.remaining).toBe(8);
  });
  it("Huỷ khi còn 0 lượt không xuống số âm", () => {
    expect(cancelNotice(true, 0)).toBe("Đã huỷ đọc phiếu. Lượt này vẫn được tính, hôm nay bạn còn 0 lượt.");
    const state = run(
      initialPhotoFlowState(true),
      { type: "status", enabled: true, remaining: 0 },
      { type: "send", fileName: "a.jpg", size: 10 },
      { type: "cancel" },
    );
    expect(state.remaining).toBe(0);
  });
  it("429 đặt lượt còn lại về 0; Nhập tay mở biểu mẫu trống", () => {
    const state = run(ready(true), { type: "fail", error: photoError("quota") });
    expect(state.remaining).toBe(0);
    expect(run(state, { type: "manual" }).step).toEqual({ name: "manual" });
  });
  it("sự kiện lạc bước bị bỏ qua (slow khi không đọc, consent khi đã ở bước chọn)", () => {
    const choose = ready(true);
    expect(run(choose, { type: "slow" })).toBe(choose);
    expect(run(choose, { type: "consent" })).toBe(choose);
    expect(run(choose, { type: "status", enabled: false, remaining: 0 })).toBe(choose);
  });
});

describe("tóm tắt màn soát", () => {
  it("fixture có 1 dòng cần soát: thêm câu tô vàng và số lượt còn lại", () => {
    expect(countRowsNeedingReview(extractLabResultsFixture)).toBe(1);
    expect(reviewSummaryLines(extractLabResultsFixture)).toEqual([
      "Kinetiq đọc được 3 chỉ số. Hãy so từng dòng với phiếu rồi bấm Lưu.",
      "1 dòng tô vàng chưa đọc chắc: hãy nhập giá trị theo phiếu hoặc bỏ dòng đó.",
      "Còn 7 lượt đọc phiếu hôm nay.",
    ]);
  });
  it("không có dòng cần soát thì chỉ hai câu", () => {
    const sure = { ...extractLabResultsFixture, items: extractLabResultsFixture.items.filter((item) => item.confidence === "high") };
    expect(reviewSummaryLines(sure)).toEqual([
      "Kinetiq đọc được 2 chỉ số. Hãy so từng dòng với phiếu rồi bấm Lưu.",
      "Còn 7 lượt đọc phiếu hôm nay.",
    ]);
  });
  it("chỉ số nhiều đơn vị mà thiếu đơn vị cũng tính là cần soát", () => {
    const first = extractLabResultsFixture.items[0];
    if (!first) throw new Error("fixture thiếu dòng");
    const noUnit = { ...extractLabResultsFixture, items: [{ ...first, unit: null }] };
    expect(countRowsNeedingReview(noUnit)).toBe(1);
  });
});

describe("readLabSheet: gửi, huỷ, không tự lưu", () => {
  const upload = { file: new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }), fileName: "a.jpg" };

  it("đọc xong trả sự kiện result; không bao giờ gọi lưu", async () => {
    const createLabResults = vi.fn();
    const source = {
      extractLabResults: vi.fn(async () => extractLabResultsFixture),
      createLabResults,
    } satisfies Pick<DataSource, "extractLabResults"> & { createLabResults: unknown };
    const event = await readLabSheet(source, upload, new AbortController().signal);
    expect(event).toEqual({ type: "result", result: extractLabResultsFixture });
    expect(createLabResults).not.toHaveBeenCalled();
  });

  it("truyền signal xuống DataSource; huỷ thì trả null, mock vẫn trừ lượt", async () => {
    const source = createMockDataSource({ scenario: "alert", labExtractMs: 10_000 });
    const before = (await source.getLabExtractStatus()).remainingToday;
    const controller = new AbortController();
    const pending = readLabSheet(source, upload, controller.signal);
    controller.abort();
    await expect(pending).resolves.toBeNull();
    expect((await source.getLabExtractStatus()).remainingToday).toBe(before - 1);
  });

  it("lỗi API thành sự kiện fail đã ánh xạ; 401 gọi onUnauthorized", async () => {
    const onUnauthorized = vi.fn();
    const failing = (error: unknown) => ({ extractLabResults: vi.fn(async () => Promise.reject(error)) });
    const quota = await readLabSheet(
      failing(new ApiClientError({ kind: "rate_limited", status: 429, code: "RATE_LIMITED", serverMessage: "Hết lượt." })),
      upload,
      new AbortController().signal,
    );
    expect(quota).toMatchObject({ type: "fail", error: { kind: "quota", description: "Hết lượt." } });
    await readLabSheet(
      failing(new ApiClientError({ kind: "unauthorized", status: 401 })),
      upload,
      new AbortController().signal,
      onUnauthorized,
    );
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
});

describe("luồng chụp phiếu: ca cần trình duyệt", () => {
  describe("ca thường", () => {
    it.todo("bước A hiện nguyên văn LAB_EXTRACT_CONSENT_TEXT, focus vào tiêu đề 'Đọc số từ phiếu khám'; Đồng ý ghi sessionStorage kinetiq.lab-consent=1");
    it.todo("mở lại ?cach=chup trong cùng phiên thì vào thẳng bước B; đóng app (phiên mới) thì hỏi lại");
    it.todo("Chụp ảnh mở input có capture=environment, Chọn tệp mở input không capture, cả hai accept image/*,application/pdf");
    it.todo("ảnh 4032×3024 JPEG 3,8 MB gửi đi là JPEG 2000×1500 chất lượng 0,85, tên đổi đuôi .jpg");
    it.todo("PDF 2 trang 1,1 MB gửi nguyên tệp, không qua canvas");
    it.todo("bước D: h1 'Soát kết quả', khối tóm tắt role=status đọc 'Kinetiq đọc được 3 chỉ số…', dòng Triglycerid tô vàng có 'Trên phiếu: Triglycerid 2,?1 mmol/L < 1,7'");
    it.todo("bỏ dòng HbA1c rồi nhập 2,1 cho Triglycerid, bấm 'Lưu 2 kết quả' gửi POST /api/me/lab-results source photo, về danh sách với dải 'Đã lưu 2 kết quả của lần khám 05/12/2026.'");
  });
  describe("ca biên", () => {
    it.todo("sau 20 giây chưa xong, mô tả đổi thành 'Phiếu này lâu hơn thường lệ. Kinetiq vẫn đang đọc.'");
    it.todo("Huỷ khi đang đọc: về bước B, dải 'Đã huỷ đọc phiếu. Lượt này vẫn được tính, hôm nay bạn còn 7 lượt.'");
    it.todo("rời bước D bằng '‹ Kết quả xét nghiệm' hỏi 'Bỏ kết quả vừa đọc?'; Tiếp tục soát ở lại, Bỏ kết quả về danh sách không lưu gì");
    it.todo("không có ảnh nào trong localStorage, IndexedDB hay Cache Storage sau cả luồng; object URL dự phòng bị thu hồi ngay sau khi giải mã");
    it.todo("chọn lại đúng tệp vừa chọn vẫn kích hoạt đọc (ô chọn tệp được xoá giá trị)");
    it.todo("rời trang khi đang đọc huỷ yêu cầu (AbortController) và bỏ tệp đang giữ");
  });
  describe("ca lỗi", () => {
    it.todo("HEIC trên Chrome máy tính không giải mã được: 'Chưa mở được tệp này', mô tả kết thúc 'Hãy chọn ảnh JPEG hoặc chụp lại.', nút Chọn tệp khác mở ngay ô chọn tệp");
    it.todo("PDF 12 MB: 'Tệp lớn hơn giới hạn' trước khi gửi, không tốn lượt");
    it.todo("429: 'Đã hết lượt đọc hôm nay' với câu của API, nút chính Nhập tay mở biểu mẫu trống, nút phụ Về Kết quả xét nghiệm");
    it.todo("503 SERVICE_UNAVAILABLE: Thử lại gửi lại đúng tệp đang giữ, không bắt chọn lại");
    it.todo("503 FEATURE_DISABLED hoặc status enabled false: 'Chưa bật đọc phiếu khám', nút Nhập tay");
    it.todo("màn lỗi role=alert nhận focus ở tiêu đề; nút xếp dọc, chính trên phụ");
  });
});
