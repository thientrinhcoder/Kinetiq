import { Logger } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiException } from "../common/api-exception.js";
import { LabExtractReadError, type LabExtractClaudeReader, type LabExtraction } from "./lab-extract-claude.reader.js";
import type { LabExtractConfig } from "./lab-extract.config.js";
import { LAB_CONSENT_MESSAGE, LAB_FILE_MISSING_MESSAGE } from "./lab-extract-file.js";
import type { LabExtractUsageService } from "./lab-extract-usage.service.js";
import {
  LAB_EXTRACT_DISABLED_MESSAGE,
  LAB_EXTRACT_UNAVAILABLE_MESSAGE,
  LAB_EXTRACT_UNREADABLE_MESSAGE,
  LabExtractService,
  labExtractRateLimitedMessage,
} from "./lab-extract.service.js";

const session = { user: { id: "u-minh-anh", role: "member" } };
const config: LabExtractConfig = { apiKey: "khoa-gia", model: "claude-sonnet-5-5", dailyLimit: 10 };
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 1, 2, 3]);
const file = { buffer: JPEG, size: JPEG.length };

const GLUCOSE = {
  analyte: "glucose_fasting" as const,
  name: null,
  value: 5.8,
  unit: "mmol/L",
  refLow: 3.9,
  refHigh: 6.4,
  refText: "3,9 - 6,4",
  rawText: "Glucose (đói) 5,8 mmol/L 3,9 - 6,4",
  confidence: "high" as const,
};
const EXTRACTION: LabExtraction = { measuredOn: "2026-12-05", labName: "Phòng khám Đa khoa Quốc tế Thu Cúc", items: [GLUCOSE] };

function setup(options: { enabled?: boolean; consume?: number | null; read?: () => Promise<LabExtraction> } = {}) {
  const reader = {
    enabled: options.enabled ?? true,
    read: vi.fn(options.read ?? (() => Promise.resolve(EXTRACTION))),
  };
  const usage = {
    consume: vi.fn().mockResolvedValue(options.consume === undefined ? 9 : options.consume),
    release: vi.fn().mockResolvedValue(undefined),
    remaining: vi.fn().mockResolvedValue(7),
  };
  const service = new LabExtractService(
    reader as unknown as LabExtractClaudeReader,
    usage as unknown as LabExtractUsageService,
    config,
  );
  return { service, reader, usage };
}

async function failureOf(promise: Promise<unknown>): Promise<ApiException> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiException);
  return error as ApiException;
}

function expectError(error: ApiException, status: number, code: string, message: string) {
  expect(error.getStatus()).toBe(status);
  expect(error.getResponse()).toMatchObject({ error: { code, message } });
}

describe("LabExtractService.extract", () => {
  it("đọc thành công: trả các dòng kèm remainingToday lấy từ lượt vừa tính", async () => {
    const { service, usage, reader } = setup({ consume: 9 });
    const result = await service.extract(session, file, { consent: "true" });
    expect(result).toEqual({ ...EXTRACTION, remainingToday: 9 });
    expect(reader.read).toHaveBeenCalledWith(JPEG, "image/jpeg");
    expect(usage.release).not.toHaveBeenCalled();
  });

  it("lượt được tính trước khi gọi Claude", async () => {
    const order: string[] = [];
    const { service, usage, reader } = setup();
    usage.consume.mockImplementation(() => {
      order.push("tính lượt");
      return Promise.resolve(9);
    });
    reader.read.mockImplementation(() => {
      order.push("gọi Claude");
      return Promise.resolve(EXTRACTION);
    });
    await service.extract(session, file, { consent: "true" });
    expect(order).toEqual(["tính lượt", "gọi Claude"]);
  });

  it("hết lượt: 429 RATE_LIMITED với câu 10 lượt và không gọi Claude", async () => {
    const { service, reader } = setup({ consume: null });
    const error = await failureOf(service.extract(session, file, { consent: "true" }));
    expectError(error, 429, "RATE_LIMITED", "Bạn đã dùng hết 10 lượt đọc phiếu hôm nay, hãy nhập tay hoặc thử lại ngày mai.");
    expect(reader.read).not.toHaveBeenCalled();
  });

  it("câu hết lượt theo giới hạn cấu hình", () => {
    expect(labExtractRateLimitedMessage(3)).toBe("Bạn đã dùng hết 3 lượt đọc phiếu hôm nay, hãy nhập tay hoặc thử lại ngày mai.");
  });

  it("thiếu khoá: 503 FEATURE_DISABLED, không tính lượt, không gọi Claude", async () => {
    const { service, usage, reader } = setup({ enabled: false });
    const error = await failureOf(service.extract(session, file, { consent: "true" }));
    expectError(error, 503, "FEATURE_DISABLED", LAB_EXTRACT_DISABLED_MESSAGE);
    expect(usage.consume).not.toHaveBeenCalled();
    expect(reader.read).not.toHaveBeenCalled();
  });

  it("tệp hoặc đồng ý sai thì 400 và không tính lượt, kể cả khi tính năng tắt", async () => {
    const { service, usage } = setup({ enabled: false });
    expectError(await failureOf(service.extract(session, file, {})), 400, "VALIDATION_FAILED", LAB_CONSENT_MESSAGE);
    expectError(await failureOf(service.extract(session, undefined, { consent: "true" })), 400, "VALIDATION_FAILED", LAB_FILE_MISSING_MESSAGE);
    expect(usage.consume).not.toHaveBeenCalled();
  });

  it("Claude lỗi hoặc quá 30 giây: 503 SERVICE_UNAVAILABLE và trả lại lượt", async () => {
    const { service, usage } = setup({ read: () => Promise.reject(new LabExtractReadError("unavailable", 529)) });
    const error = await failureOf(service.extract(session, file, { consent: "true" }));
    expectError(error, 503, "SERVICE_UNAVAILABLE", LAB_EXTRACT_UNAVAILABLE_MESSAGE);
    expect(usage.release).toHaveBeenCalledTimes(1);
  });

  it("Claude trả kết quả không dùng được: 503 và trả lại lượt", async () => {
    const { service, usage } = setup({ read: () => Promise.reject(new LabExtractReadError("bad_output")) });
    expectError(await failureOf(service.extract(session, file, { consent: "true" })), 503, "SERVICE_UNAVAILABLE", LAB_EXTRACT_UNAVAILABLE_MESSAGE);
    expect(usage.release).toHaveBeenCalledTimes(1);
  });

  it("Claude từ chối chính tệp (PDF khoá, ảnh hỏng): 400 câu không đọc được và trả lại lượt", async () => {
    const { service, usage } = setup({ read: () => Promise.reject(new LabExtractReadError("unreadable", 400)) });
    const error = await failureOf(service.extract(session, file, { consent: "true" }));
    expectError(error, 400, "VALIDATION_FAILED", LAB_EXTRACT_UNREADABLE_MESSAGE);
    expect(usage.release).toHaveBeenCalledTimes(1);
  });

  it("lỗi bất ngờ trong lúc đọc cũng thành 503 chứ không lộ lỗi nội bộ", async () => {
    const { service } = setup({ read: () => Promise.reject(new Error("HbA1c 6,1 của Nguyễn Minh Anh")) });
    const error = await failureOf(service.extract(session, file, { consent: "true" }));
    expectError(error, 503, "SERVICE_UNAVAILABLE", LAB_EXTRACT_UNAVAILABLE_MESSAGE);
    expect(JSON.stringify(error.getResponse())).not.toContain("6,1");
  });

  it("trả lượt thất bại thì vẫn ném lỗi gốc của Claude, không nuốt thành lỗi khác", async () => {
    const { service, usage } = setup({ read: () => Promise.reject(new LabExtractReadError("unavailable")) });
    usage.release.mockRejectedValue(new Error("mất kết nối database"));
    expectError(await failureOf(service.extract(session, file, { consent: "true" })), 503, "SERVICE_UNAVAILABLE", LAB_EXTRACT_UNAVAILABLE_MESSAGE);
  });

  it("biên: phiếu không có dòng nào (items rỗng) vẫn trả 200 và giữ lượt đã tính", async () => {
    const { service, usage } = setup({ read: () => Promise.resolve({ measuredOn: null, labName: null, items: [] }) });
    const result = await service.extract(session, file, { consent: "true" });
    expect(result).toEqual({ measuredOn: null, labName: null, items: [], remainingToday: 9 });
    expect(usage.release).not.toHaveBeenCalled();
  });

  it("huỷ hay ngắt kết nối không hoàn lượt: lượt chỉ được trả khi Claude lỗi", async () => {
    // Service không nhận tín hiệu huỷ nào; người dùng bỏ đi thì handler vẫn chạy hết và lượt còn nguyên.
    const { service, usage } = setup();
    await service.extract(session, file, { consent: "true" });
    expect(usage.release).not.toHaveBeenCalled();
  });
});

describe("LabExtractService.status", () => {
  it("báo bật, giới hạn mỗi ngày và số lượt còn lại, không tính lượt", async () => {
    const { service, usage } = setup();
    expect(await service.status(session)).toEqual({ enabled: true, dailyLimit: 10, remainingToday: 7 });
    expect(usage.consume).not.toHaveBeenCalled();
  });

  it("thiếu khoá thì enabled false", async () => {
    expect((await setup({ enabled: false }).service.status(session)).enabled).toBe(false);
  });
});

describe("riêng tư: log không chứa nội dung phiếu", () => {
  const lines: string[] = [];
  const capture = (message: unknown, ...rest: unknown[]) => {
    lines.push([message, ...rest].map((part) => (typeof part === "string" ? part : JSON.stringify(part))).join(" "));
  };

  beforeEach(() => {
    lines.length = 0;
    Logger.overrideLogger({ log: capture, warn: capture, error: capture, debug: capture, verbose: capture });
  });
  afterEach(() => {
    Logger.overrideLogger(["log", "warn", "error"]);
  });

  const SECRETS = ["5,8", "5.8", "Glucose", "Thu Cúc", "Nguyễn Minh Anh", "phieu-kham-minh-anh.jpg", "3,9 - 6,4", "khoa-gia"];

  it("đọc thành công: log chỉ có mã người dùng, kích thước, thời gian và số dòng", async () => {
    const { service } = setup();
    await service.extract(session, { ...file, originalname: "phieu-kham-minh-anh.jpg" } as typeof file, { consent: "true" });
    const output = lines.join("\n");
    expect(output).toMatch(/user=u-minh-anh size=\d+B ms=\d+ items=1/);
    for (const secret of SECRETS) expect(output).not.toContain(secret);
  });

  it("Claude lỗi: log mã lỗi nhưng không có thông điệp của SDK (có thể chứa nội dung phiếu)", async () => {
    const { service } = setup({
      read: () => Promise.reject(Object.assign(new LabExtractReadError("unavailable", 500), { message: "Glucose 5,8 của Nguyễn Minh Anh" })),
    });
    await failureOf(service.extract(session, file, { consent: "true" }));
    const output = lines.join("\n");
    expect(output).toMatch(/kind=unavailable upstream=500/);
    for (const secret of SECRETS) expect(output).not.toContain(secret);
  });

  it("lỗi bất ngờ: log kind=internal, không log thông điệp lỗi", async () => {
    const { service } = setup({ read: () => Promise.reject(new Error("Glucose 5,8 của Nguyễn Minh Anh")) });
    await failureOf(service.extract(session, file, { consent: "true" }));
    const output = lines.join("\n");
    expect(output).toContain("kind=internal");
    for (const secret of SECRETS) expect(output).not.toContain(secret);
  });
});

describe("đọc phiếu khám: kiểm cần database hoặc khoá thật (chạy ở kiểm tay và isolation:check)", () => {
  it.todo("thường: Nguyễn Minh Anh gửi ảnh JPEG 2 MB kèm consent=true thì 200, remainingToday 9 và bảng lab_extract_usage có một dòng ngày 13/12/2026 với count 1");
  it.todo("thường: sau lượt thứ 10 trong ngày, lượt thứ 11 nhận 429 RATE_LIMITED và count vẫn là 10");
  it.todo("biên: hai yêu cầu của cùng một người tới cùng lúc ở lượt thứ 10 thì đúng một yêu cầu qua, yêu cầu kia nhận 429");
  it.todo("biên: 00:00 giờ Việt Nam sang ngày mới thì bộ đếm của ngày cũ không cộng dồn");
  it.todo("biên: người dùng bấm Huỷ giữa chừng thì lượt vẫn bị tính; Claude trả 529 thì lượt được hoàn");
  it.todo("lỗi: người A không đọc, không sửa được dòng lab_extract_usage của người B (RLS); Admin đọc được nhưng không ghi được dòng của người khác");
  it.todo("lỗi: không đặt ANTHROPIC_API_KEY thì POST nhận 503 FEATURE_DISABLED và GET status trả enabled false");
});
