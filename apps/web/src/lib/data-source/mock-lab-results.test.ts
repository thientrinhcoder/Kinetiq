import { LabResultSchema } from "@kinetiq/contracts";
import { labResultListFixture } from "@kinetiq/contracts/fixtures";
import { describe, expect, it } from "vitest";
import { isApiClientError } from "@/lib/api";
import { createMockDataSource } from "./mock";
import type { MockScenario } from "./config";

// Mỗi test dùng một kịch bản riêng: kho dữ liệu giả lập giữ ở mức module theo kịch bản.
let scenarioIndex = 0;
const SCENARIOS: MockScenario[] = ["ready", "learning", "provisional", "alert", "sync-failed", "sync-running", "sync-cooldown", "sync-stuck", "garmin-backfilling"];
function freshSource(scenario?: MockScenario) {
  const chosen = scenario ?? SCENARIOS[scenarioIndex++ % SCENARIOS.length] ?? "ready";
  return createMockDataSource({ scenario: chosen });
}

describe("createMockDataSource xét nghiệm", () => {
  describe("ca thường", () => {
    it("getLabResults trả các dòng của fixture, ngày khám mới nhất trước, qua schema của hợp đồng", async () => {
      const results = await freshSource("ready").getLabResults();
      expect(results).toHaveLength(labResultListFixture.results.length);
      expect(results.map((result) => result.measuredOn)).toEqual([...results.map((result) => result.measuredOn)].sort().reverse());
      for (const result of results) expect(LabResultSchema.safeParse(result).success).toBe(true);
    });

    it("createLabResults thêm các dòng, tính outOfRange từ khoảng tham chiếu, giữ source", async () => {
      const source = freshSource("learning");
      const before = await source.getLabResults();
      const created = await source.createLabResults({
        measuredOn: "2026-12-10",
        labName: "Medlatec",
        source: "manual",
        items: [
          { analyte: "glucose_fasting", value: 7.2, unit: "mmol/L", refLow: 3.9, refHigh: 6.4 },
          { analyte: "hdl_c", value: 1.3, unit: "mmol/L", refLow: 1.03 },
          { analyte: "other", name: "Vitamin D (25-OH)", value: 24, unit: "ng/mL" },
        ],
      });
      expect(created.map((result) => result.outOfRange)).toEqual([true, false, null]);
      expect(created.every((result) => result.source === "manual" && result.labName === "Medlatec")).toBe(true);
      expect(new Set(created.map((result) => result.id)).size).toBe(3);
      const after = await source.getLabResults();
      expect(after).toHaveLength(before.length + 3);
      expect(after[0]?.measuredOn).toBe("2026-12-10");
    });

    it("updateLabResult gộp trường đã gửi và tính lại outOfRange", async () => {
      const source = freshSource("provisional");
      const target = (await source.getLabResults()).find((result) => result.analyte === "ldl_c");
      expect(target?.outOfRange).toBe(true);
      const updated = await source.updateLabResult(target?.id ?? "", { value: 3.1 });
      expect(updated).toMatchObject({ value: 3.1, outOfRange: false, unit: target?.unit });
      expect((await source.getLabResults()).find((result) => result.id === target?.id)?.value).toBe(3.1);
    });

    it("deleteLabResult bỏ đúng một dòng", async () => {
      const source = freshSource("alert");
      const before = await source.getLabResults();
      await source.deleteLabResult(before[0]?.id ?? "");
      const after = await source.getLabResults();
      expect(after).toHaveLength(before.length - 1);
      expect(after.some((result) => result.id === before[0]?.id)).toBe(false);
    });
  });

  describe("ca biên", () => {
    it("trả bản sao: sửa kết quả trả về không làm hỏng fixture dùng chung", async () => {
      const results = await freshSource("sync-failed").getLabResults();
      const first = results[0];
      if (first) first.value = 999;
      expect(labResultListFixture.results.some((result) => result.value === 999)).toBe(false);
    });

    it("trạng thái giữ ở mức module theo kịch bản: hai nguồn cùng kịch bản thấy cùng dữ liệu", async () => {
      await createMockDataSource({ scenario: "sync-stuck" }).deleteLabResult(
        (await createMockDataSource({ scenario: "sync-stuck" }).getLabResults())[0]?.id ?? "",
      );
      const again = await createMockDataSource({ scenario: "sync-stuck" }).getLabResults();
      expect(again).toHaveLength(labResultListFixture.results.length - 1);
    });

    it("kịch bản khác nhau không dùng chung dữ liệu", async () => {
      expect(await createMockDataSource({ scenario: "sync-running" }).getLabResults()).toHaveLength(
        labResultListFixture.results.length,
      );
    });
  });

  describe("ca lỗi", () => {
    it("sửa hoặc xoá dòng không có ném ApiClientError http 404", async () => {
      const source = freshSource("garmin-backfilling");
      const missing = "00000000-0000-4000-8000-00000000ffff";
      for (const attempt of [() => source.updateLabResult(missing, { value: 1 }), () => source.deleteLabResult(missing)]) {
        const error = await attempt().catch((caught: unknown) => caught);
        expect(isApiClientError(error) && error.status).toBe(404);
      }
    });

    it("kịch bản rate-limited, unauthorized, offline: mọi hàm xét nghiệm ném lỗi như các hàm khác", async () => {
      const kinds = { "rate-limited": "rate_limited", unauthorized: "unauthorized", offline: "network" } as const;
      for (const [scenario, kind] of Object.entries(kinds)) {
        const source = createMockDataSource({ scenario: scenario as MockScenario });
        const error = await source.getLabResults().catch((caught: unknown) => caught);
        expect(isApiClientError(error) && error.kind).toBe(kind);
      }
    });
  });
});
