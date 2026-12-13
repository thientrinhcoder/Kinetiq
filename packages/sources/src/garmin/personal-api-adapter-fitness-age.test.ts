import { describe, expect, it } from "vitest";
import { SourceError } from "../health-source.js";
import { GarminPersonalApiAdapter } from "./personal-api-adapter.js";

const FITNESS_AGE_BODY = { chronologicalAge: 39, fitnessAge: 33.9, lastUpdated: "2026-11-29T00:00:00.0" };

interface Plan {
  /** Mã trả cho đường dẫn fitness-age; mặc định 200. */
  fitnessAgeStatus?: number;
  fitnessAgeBody?: unknown;
  /** Đường dẫn khác trả mã này (mặc định 204: ngày không có dữ liệu). */
  otherStatus?: number;
}

function adapterWith(plan: Plan = {}) {
  const paths: string[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    if (init?.method === "POST") return new Response("token-value", { status: 200 });
    paths.push(url.pathname + url.search);
    if (url.pathname.startsWith("/fitnessage-service/")) {
      const status = plan.fitnessAgeStatus ?? 200;
      return status === 200
        ? new Response(JSON.stringify(plan.fitnessAgeBody ?? FITNESS_AGE_BODY), { status })
        : new Response("", { status });
    }
    const status = plan.otherStatus ?? 204;
    return new Response(status === 204 ? null : "[]", { status });
  };
  const adapter = new GarminPersonalApiAdapter({
    baseUrl: "http://garmin.test",
    fetch,
    minIntervalMs: 0,
    sleep: async () => undefined,
  });
  return { adapter, paths };
}

const credentials = { apiKey: "key-for-test", previouslyActive: true };

describe("GarminPersonalApiAdapter.fetchWindow: fitness-age", () => {
  it("gọi đúng một lần cho ngày cuối cửa sổ, payload mang cửa sổ của lần kéo", async () => {
    const { adapter, paths } = adapterWith();
    const payloads = await adapter.fetchWindow(credentials, { from: "2026-12-01", to: "2026-12-05" });
    expect(paths.filter((p) => p.startsWith("/fitnessage-service/"))).toEqual(["/fitnessage-service/fitnessage/v2/2026-12-05"]);
    const fitness = payloads.filter((p) => p.endpoint === "fitness-age");
    expect(fitness).toEqual([
      { endpoint: "fitness-age", windowStart: "2026-12-01", windowEnd: "2026-12-05", payload: FITNESS_AGE_BODY },
    ]);
  });

  it("Garmin trả 204 hoặc object rỗng thì không có payload fitness-age, endpoint khác vẫn đủ", async () => {
    const empty = adapterWith({ fitnessAgeStatus: 204 });
    expect((await empty.adapter.fetchWindow(credentials, { from: "2026-12-05", to: "2026-12-05" })).map((p) => p.endpoint)).not.toContain(
      "fitness-age",
    );
    const emptyObject = adapterWith({ fitnessAgeBody: {} });
    expect(
      (await emptyObject.adapter.fetchWindow(credentials, { from: "2026-12-05", to: "2026-12-05" })).map((p) => p.endpoint),
    ).not.toContain("fitness-age");
  });

  it("Garmin lỗi 504 ở fitness-age thì bỏ qua endpoint này, các endpoint khác vẫn được trả", async () => {
    const { adapter } = adapterWith({ fitnessAgeStatus: 504, otherStatus: 200 });
    const payloads = await adapter.fetchWindow(credentials, { from: "2026-12-05", to: "2026-12-05" });
    const keys = payloads.map((p) => p.endpoint);
    expect(keys).toContain("daily-summaries");
    expect(keys).not.toContain("fitness-age");
  });

  it("429 ở fitness-age vẫn dừng cả lần kéo với RATE_LIMITED", async () => {
    const { adapter } = adapterWith({ fitnessAgeStatus: 429 });
    const err = await adapter.fetchWindow(credentials, { from: "2026-12-05", to: "2026-12-05" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SourceError);
    expect((err as SourceError).code).toBe("RATE_LIMITED");
  });

  it("lỗi 504 ở endpoint bắt buộc vẫn ném UPSTREAM_UNAVAILABLE", async () => {
    const { adapter } = adapterWith({ otherStatus: 504 });
    const err = await adapter.fetchWindow(credentials, { from: "2026-12-05", to: "2026-12-05" }).catch((e: unknown) => e);
    expect((err as SourceError).code).toBe("UPSTREAM_UNAVAILABLE");
  });
});
