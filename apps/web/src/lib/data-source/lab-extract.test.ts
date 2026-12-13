import { ExtractLabResultsResponseSchema, LAB_EXTRACT_LIMITS } from "@kinetiq/contracts";
import { extractLabResultsFixture } from "@kinetiq/contracts/fixtures";
import { describe, expect, it, vi } from "vitest";
import { createApiClient, isApiClientError } from "@/lib/api";
import { buildLabExtractForm, createApiDataSource } from "./api";
import type { MockScenario } from "./config";
import { createMockDataSource, MOCK_LAB_EXTRACT_REMAINING } from "./mock";

const upload = () => ({ file: new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" }), fileName: "phieu-kham-05-12.jpg" });

describe("buildLabExtractForm", () => {
  it("đặt tệp ở trường file với tên tệp và consent đúng chuỗi true", async () => {
    const form = buildLabExtractForm(upload());
    expect(form.get("consent")).toBe("true");
    const file = form.get("file");
    expect(file).toBeInstanceOf(Blob);
    expect((file as File).name).toBe("phieu-kham-05-12.jpg");
    expect((file as File).size).toBe(4);
    expect([...form.keys()].sort()).toEqual(["consent", "file"]);
  });
});

describe("createApiDataSource đọc phiếu", () => {
  it("extractLabResults gửi POST multipart tới /api/me/lab-results/extract kèm signal, trả kết quả đã parse", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(extractLabResultsFixture)));
    const source = createApiDataSource(createApiClient({ baseUrl: "", fetch: fetchMock }));
    const controller = new AbortController();

    const result = await source.extractLabResults(upload(), { signal: controller.signal });

    expect(ExtractLabResultsResponseSchema.safeParse(result).success).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/me/lab-results/extract");
    expect(init?.method).toBe("POST");
    expect(init?.signal).toBe(controller.signal);
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.body as FormData).get("consent")).toBe("true");
  });

  it("huỷ bằng AbortController ném lại AbortError, không bọc thành lỗi mạng", async () => {
    const fetchMock = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    );
    const source = createApiDataSource(createApiClient({ baseUrl: "", fetch: fetchMock }));
    const controller = new AbortController();
    const pending = source.extractLabResults(upload(), { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("503 FEATURE_DISABLED giữ mã và câu tiếng Việt của API", async () => {
    const body = { error: { code: "FEATURE_DISABLED", message: "Tính năng đọc phiếu khám chưa được bật trên Kinetiq này. Bạn vẫn nhập tay được." } };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status: 503 }));
    const source = createApiDataSource(createApiClient({ baseUrl: "", fetch: fetchMock }));
    const error: unknown = await source.extractLabResults(upload()).catch((caught: unknown) => caught);
    expect(isApiClientError(error) && error.code).toBe("FEATURE_DISABLED");
    expect(isApiClientError(error) && error.serverMessage).toBe(body.error.message);
  });

  it("getLabExtractStatus gọi GET /api/me/lab-results/extract/status", async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ enabled: false, dailyLimit: 10, remainingToday: 10 })),
    );
    const source = createApiDataSource(createApiClient({ baseUrl: "", fetch: fetchMock }));
    await expect(source.getLabExtractStatus()).resolves.toEqual({ enabled: false, dailyLimit: 10, remainingToday: 10 });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/me/lab-results/extract/status");
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe("GET");
  });
});

describe("createMockDataSource đọc phiếu", () => {
  const fast = (scenario: MockScenario) => createMockDataSource({ scenario, labExtractMs: 5 });

  it("mặc định bật, còn 8 lượt; đọc xong trả fixture và trừ một lượt", async () => {
    const source = fast("garmin-invalid");
    expect(await source.getLabExtractStatus()).toEqual({
      enabled: true,
      dailyLimit: LAB_EXTRACT_LIMITS.dailyQuota,
      remainingToday: MOCK_LAB_EXTRACT_REMAINING,
    });
    const result = await source.extractLabResults(upload());
    expect(result.items).toEqual(extractLabResultsFixture.items);
    expect(result.remainingToday).toBe(MOCK_LAB_EXTRACT_REMAINING - 1);
    expect((await source.getLabExtractStatus()).remainingToday).toBe(MOCK_LAB_EXTRACT_REMAINING - 1);
  });

  it("huỷ giữa chừng ném AbortError và lượt vẫn bị tính", async () => {
    const source = createMockDataSource({ scenario: "garmin-needs-reauth", labExtractMs: 10_000 });
    const before = (await source.getLabExtractStatus()).remainingToday;
    const controller = new AbortController();
    const pending = source.extractLabResults(upload(), { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect((await source.getLabExtractStatus()).remainingToday).toBe(before - 1);
  });

  it("không lưu gì: danh sách kết quả xét nghiệm không đổi sau khi đọc", async () => {
    const source = fast("garmin-backfilling");
    const before = await source.getLabResults();
    await source.extractLabResults(upload());
    expect(await source.getLabResults()).toEqual(before);
  });

  it("lab-extract-off: status enabled false, gửi thì 503 FEATURE_DISABLED", async () => {
    const source = fast("lab-extract-off");
    expect((await source.getLabExtractStatus()).enabled).toBe(false);
    await expect(source.extractLabResults(upload())).rejects.toMatchObject({ status: 503, code: "FEATURE_DISABLED" });
  });

  it("lab-extract-quota: còn 0 lượt, gửi thì 429 với câu hết lượt", async () => {
    const source = fast("lab-extract-quota");
    expect((await source.getLabExtractStatus()).remainingToday).toBe(0);
    await expect(source.extractLabResults(upload())).rejects.toMatchObject({
      status: 429,
      kind: "rate_limited",
      serverMessage: "Bạn đã dùng hết 10 lượt đọc phiếu hôm nay, hãy nhập tay hoặc thử lại ngày mai.",
    });
  });

  it("lab-extract-down: 503 SERVICE_UNAVAILABLE và hoàn lượt", async () => {
    const source = fast("lab-extract-down");
    const before = (await source.getLabExtractStatus()).remainingToday;
    await expect(source.extractLabResults(upload())).rejects.toMatchObject({ status: 503, code: "SERVICE_UNAVAILABLE" });
    expect((await source.getLabExtractStatus()).remainingToday).toBe(before);
  });

  it("lab-extract-unreadable: 400 có details path file; lab-extract-empty: 200 với items rỗng", async () => {
    await expect(fast("lab-extract-unreadable").extractLabResults(upload())).rejects.toMatchObject({
      status: 400,
      details: [{ path: "file" }],
    });
    const empty = await fast("lab-extract-empty").extractLabResults(upload());
    expect(empty.items).toEqual([]);
  });

  it("kịch bản offline: lỗi mạng như mọi hàm khác", async () => {
    await expect(fast("offline").extractLabResults(upload())).rejects.toMatchObject({ kind: "network" });
  });
});
