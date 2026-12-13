import { extractLabResultsFixture, labResultListFixture } from "@kinetiq/contracts/fixtures";
import { describe, expect, it } from "vitest";
import { endpoints } from "./endpoints";

describe("endpoints xét nghiệm", () => {
  it("labResults là GET /api/me/lab-results, phản hồi nhận fixture", () => {
    expect(endpoints.labResults).toMatchObject({ method: "GET", path: "/api/me/lab-results" });
    expect(endpoints.labResults.response.safeParse(labResultListFixture).success).toBe(true);
  });

  it("createLabResults là POST /api/me/lab-results, thân tối đa 40 dòng", () => {
    expect(endpoints.createLabResults).toMatchObject({ method: "POST", path: "/api/me/lab-results" });
    const item = { analyte: "ldl_c", value: 3.1, unit: "mmol/L" } as const;
    const request = (count: number) => ({
      measuredOn: "2026-12-05",
      source: "manual" as const,
      items: Array.from({ length: count }, () => item),
    });
    expect(endpoints.createLabResults.request?.safeParse(request(40)).success).toBe(true);
    expect(endpoints.createLabResults.request?.safeParse(request(41)).success).toBe(false);
  });

  it("updateLabResult(id) là PATCH /api/me/lab-results/<id>, mã hoá id", () => {
    expect(endpoints.updateLabResult("abc")).toMatchObject({ method: "PATCH", path: "/api/me/lab-results/abc" });
    expect(endpoints.updateLabResult("a/b").path).toBe("/api/me/lab-results/a%2Fb");
    expect(endpoints.updateLabResult("abc").request?.safeParse({}).success).toBe(false);
  });

  it("deleteLabResult(id) là DELETE, nhận thân rỗng (204)", () => {
    const endpoint = endpoints.deleteLabResult("abc");
    expect(endpoint).toMatchObject({ method: "DELETE", path: "/api/me/lab-results/abc" });
    expect(endpoint.response.safeParse(undefined).success).toBe(true);
  });

  it("labExtractStatus là GET .../extract/status; extractLabResults là POST .../extract nhận fixture", () => {
    expect(endpoints.labExtractStatus).toMatchObject({ method: "GET", path: "/api/me/lab-results/extract/status" });
    expect(endpoints.labExtractStatus.response.safeParse({ enabled: true, dailyLimit: 10, remainingToday: 8 }).success).toBe(true);
    expect(endpoints.extractLabResults).toMatchObject({ method: "POST", path: "/api/me/lab-results/extract" });
    expect(endpoints.extractLabResults.response.safeParse(extractLabResultsFixture).success).toBe(true);
  });
});
