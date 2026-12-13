import { describe, expect, it } from "vitest";
import { SourceError } from "../health-source.js";
import { GarminPersonalApiAdapter } from "./personal-api-adapter.js";

const API_KEY = "key-bi-mat-cua-nguoi-dung";
const credentials = { apiKey: API_KEY, previouslyActive: true };
const window = { from: "2026-12-05", to: "2026-12-05" };

type Failure = number | "network";

/** Đường dẫn bắt đầu bằng `prefix` lỗi theo `failure`; mọi đường dẫn khác trả 200 rỗng. */
function adapterFailing(prefix: string, failure: Failure) {
  const warnings: string[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    if (init?.method === "POST") return new Response("token-value", { status: 200 });
    if (url.pathname.startsWith(prefix)) {
      if (failure === "network") throw new TypeError(`fetch failed ${String(input)}`);
      return new Response("", { status: failure });
    }
    return new Response("[]", { status: 200 });
  };
  const adapter = new GarminPersonalApiAdapter({
    baseUrl: "http://garmin.test",
    fetch,
    minIntervalMs: 0,
    sleep: async () => undefined,
    warn: (message) => warnings.push(message),
  });
  return { adapter, warnings };
}

const VO2 = "/metrics-service/metrics/maxmet/";
const FITNESS_AGE = "/fitnessage-service/";
const REQUIRED = "/usersummary-service/";

describe("fetchWindow: endpoint phụ lỗi", () => {
  it.each([
    ["vo2max", VO2],
    ["fitness-age", FITNESS_AGE],
  ])("%s lỗi 5xx thì bỏ qua, ghi cảnh báo không lộ key hay URL, endpoint khác vẫn đủ", async (key, prefix) => {
    const { adapter, warnings } = adapterFailing(prefix, 504);
    const endpoints = (await adapter.fetchWindow(credentials, window)).map((p) => p.endpoint);
    expect(endpoints).toContain("daily-summaries");
    expect(endpoints).not.toContain(key);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(key);
    expect(warnings[0]).toContain("UPSTREAM_UNAVAILABLE");
    expect(warnings[0]).not.toContain(API_KEY);
    expect(warnings[0]).not.toContain("garmin.test");
    expect(warnings[0]).not.toContain(prefix);
  });

  it("lỗi mạng hoặc hết giờ ở vo2max cũng chỉ bỏ endpoint đó, không lộ URL trong cảnh báo", async () => {
    const { adapter, warnings } = adapterFailing(VO2, "network");
    const endpoints = (await adapter.fetchWindow(credentials, window)).map((p) => p.endpoint);
    expect(endpoints).not.toContain("vo2max");
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).not.toContain("garmin.test");
  });

  it.each([
    ["vo2max", VO2],
    ["fitness-age", FITNESS_AGE],
  ])("429 ở %s vẫn dừng cả lần kéo, không ghi cảnh báo bỏ qua", async (_key, prefix) => {
    const { adapter, warnings } = adapterFailing(prefix, 429);
    const err = await adapter.fetchWindow(credentials, window).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SourceError);
    expect((err as SourceError).code).toBe("RATE_LIMITED");
    expect(warnings).toEqual([]);
  });

  it.each([
    ["vo2max", VO2],
    ["fitness-age", FITNESS_AGE],
  ])("401 ở %s (khoá bị từ chối) vẫn dừng cả lần kéo", async (_key, prefix) => {
    const { adapter, warnings } = adapterFailing(prefix, 401);
    const err = await adapter.fetchWindow(credentials, window).catch((e: unknown) => e);
    expect((err as SourceError).code).toBe("KEY_EXPIRED");
    expect(warnings).toEqual([]);
  });

  it("endpoint bắt buộc lỗi 5xx vẫn dừng cả lần kéo và không ghi cảnh báo bỏ qua", async () => {
    const { adapter, warnings } = adapterFailing(REQUIRED, 504);
    const err = await adapter.fetchWindow(credentials, window).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SourceError);
    expect((err as SourceError).code).toBe("UPSTREAM_UNAVAILABLE");
    expect(warnings).toEqual([]);
  });
});
