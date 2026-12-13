import { ExtractLabResultsResponseSchema } from "@kinetiq/contracts";
import { extractLabResultsFixture } from "@kinetiq/contracts/fixtures";
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "./client";
import { defineEndpoint } from "./endpoints";

const upload = defineEndpoint<typeof extractLabResultsFixture, FormData>({
  method: "POST",
  path: "/api/me/lab-results/extract",
  response: ExtractLabResultsResponseSchema,
});

describe("createApiClient: thân FormData", () => {
  it("gửi nguyên FormData, không đặt Content-Type để trình duyệt tự thêm boundary", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(extractLabResultsFixture)));
    const client = createApiClient({ baseUrl: "", fetch: fetchMock });
    const form = new FormData();
    form.set("consent", "true");

    const result = await client.call(upload, { body: form });

    expect(result.items).toHaveLength(extractLabResultsFixture.items.length);
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.body).toBe(form);
    expect(new Headers(init?.headers).has("Content-Type")).toBe(false);
  });

  it("thân thường vẫn là JSON có Content-Type application/json", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(extractLabResultsFixture)));
    const client = createApiClient({ baseUrl: "", fetch: fetchMock });
    const json = defineEndpoint<typeof extractLabResultsFixture, { a: number }>({
      method: "POST",
      path: "/api/x",
      response: ExtractLabResultsResponseSchema,
    });
    await client.call(json, { body: { a: 1 } });
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.body).toBe('{"a":1}');
    expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
  });
});
