import "reflect-metadata";
import type { AddressInfo } from "node:net";
import { Module, type CanActivate, type ExecutionContext, type INestApplication } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, NestFactory } from "@nestjs/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiExceptionFilter } from "../common/api-exception.filter.js";
import { LabExtractController } from "./lab-extract.controller.js";
import { LAB_FILE_TOO_LARGE_MESSAGE } from "./lab-extract-file.js";
import { LAB_UPLOAD_MALFORMED_MESSAGE, LabExtractUploadInterceptor } from "./lab-extract-upload.interceptor.js";
import { LabExtractService } from "./lab-extract.service.js";

const MB = 1024 * 1024;
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);

const extract = vi.fn();
const status = vi.fn();

class FakeSessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    context.switchToHttp().getRequest<{ authSession: unknown }>().authSession = { user: { id: "u-lan", role: "member" } };
    return true;
  }
}

@Module({
  controllers: [LabExtractController],
  providers: [
    LabExtractUploadInterceptor,
    { provide: LabExtractService, useValue: { extract, status } },
    { provide: APP_GUARD, useClass: FakeSessionGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
class TestModule {}

let app: INestApplication;
let base: string;

beforeAll(async () => {
  app = await NestFactory.create(TestModule, { logger: false });
  app.setGlobalPrefix("api");
  await app.listen(0, "127.0.0.1");
  base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api/me/lab-results/extract`;
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  extract.mockReset();
  status.mockReset();
});

function form(parts: Record<string, string | Blob>, fileName = "phieu-lan.jpg"): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(parts)) {
    if (typeof value === "string") data.append(key, value);
    else data.append(key, value, fileName);
  }
  return data;
}

describe("POST /api/me/lab-results/extract (multipart)", () => {
  it("nhận tệp ở trường file và consent, giữ tệp trong bộ nhớ rồi trả 200 với kết quả của service", async () => {
    const result = { measuredOn: null, labName: null, items: [], remainingToday: 9 };
    extract.mockResolvedValue(result);
    const response = await fetch(base, { method: "POST", body: form({ file: new Blob([JPEG], { type: "image/jpeg" }), consent: "true" }) });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(result);
    const [session, file, fields] = extract.mock.calls[0] as [unknown, { buffer: Buffer; size: number; path?: string }, { consent: string }];
    expect(session).toEqual({ user: { id: "u-lan", role: "member" } });
    expect(Buffer.isBuffer(file.buffer) && file.buffer.equals(JPEG)).toBe(true);
    expect(file.size).toBe(JPEG.length);
    expect(file.path).toBeUndefined();
    expect(fields.consent).toBe("true");
  });

  it("biên: PDF 10 MB đúng được chuyển tới service, tệp 10 MB + 1 byte bị chặn từ multer bằng 400 tiếng Việt", async () => {
    extract.mockResolvedValue({ measuredOn: null, labName: null, items: [], remainingToday: 9 });
    const ok = await fetch(base, { method: "POST", body: form({ file: new Blob([Buffer.alloc(10 * MB)]), consent: "true" }) });
    expect(ok.status).toBe(200);
    extract.mockClear();
    const tooBig = await fetch(base, { method: "POST", body: form({ file: new Blob([Buffer.alloc(10 * MB + 1)]), consent: "true" }) });
    expect(tooBig.status).toBe(400);
    expect(await tooBig.json()).toMatchObject({
      error: { code: "VALIDATION_FAILED", message: LAB_FILE_TOO_LARGE_MESSAGE, details: [{ path: "file" }] },
    });
    expect(extract).not.toHaveBeenCalled();
  });

  it("lỗi: gửi tệp ở trường khác (photo) hoặc hai tệp thì 400 câu tiếng Việt, không tới service", async () => {
    const wrongField = await fetch(base, { method: "POST", body: form({ photo: new Blob([JPEG]), consent: "true" }) });
    expect(wrongField.status).toBe(400);
    expect(await wrongField.json()).toMatchObject({ error: { code: "VALIDATION_FAILED", message: LAB_UPLOAD_MALFORMED_MESSAGE } });

    const data = form({ file: new Blob([JPEG]), consent: "true" });
    data.append("file", new Blob([JPEG]), "phieu-2.jpg");
    const twoFiles = await fetch(base, { method: "POST", body: data });
    expect(twoFiles.status).toBe(400);
    expect(extract).not.toHaveBeenCalled();
  });

  it("lỗi: thân multipart hỏng (thiếu boundary) thì 400, không phải 500", async () => {
    const response = await fetch(base, {
      method: "POST",
      headers: { "content-type": "multipart/form-data" },
      body: "rác",
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "VALIDATION_FAILED" } });
  });

  it("yêu cầu JSON (không có tệp) vẫn tới service để báo thiếu tệp và đồng ý bằng câu tiếng Việt", async () => {
    extract.mockImplementation(() => Promise.reject(new Error("service tự kiểm")));
    await fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId: "u-khac" }) });
    const [, file, fields] = extract.mock.calls[0] as [unknown, unknown, Record<string, unknown>];
    expect(file).toBeUndefined();
    expect(fields).toEqual({ userId: "u-khac" });
  });
});

describe("GET /api/me/lab-results/extract/status", () => {
  it("trả trạng thái của service", async () => {
    status.mockResolvedValue({ enabled: false, dailyLimit: 10, remainingToday: 10 });
    const response = await fetch(`${base}/status`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ enabled: false, dailyLimit: 10, remainingToday: 10 });
  });
});
