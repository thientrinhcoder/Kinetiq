import { EnergySchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { buildEnergy } from "./energy.js";

const NOW = new Date("2026-12-12T07:30:00Z"); // 14:30 ngày 12/12 giờ Việt Nam
const SYNC = new Date("2026-12-12T07:02:00Z");

describe("buildEnergy", () => {
  it("hôm nay: lấy mức hiện tại, cao nhất, thấp nhất, asOf là lần đồng bộ, chưa final", () => {
    const energy = buildEnergy("2026-12-12", { latest: 84, max: 85, min: 28 }, SYNC, NOW);
    expect(energy).toEqual({
      value: 84,
      max: 85,
      min: 28,
      band: "full",
      source: "garmin",
      asOf: "2026-12-12T07:02:00.000Z",
      final: false,
    });
    expect(EnergySchema.safeParse(energy).success).toBe(true);
  });

  it("ngày đã qua: final là true", () => {
    expect(buildEnergy("2026-12-11", { latest: 40, max: 85, min: 28 }, SYNC, NOW).final).toBe(true);
  });

  it("ranh giới ngày theo giờ Việt Nam: 00:30 ngày 13/12 (17:30Z ngày 12) thì 12/12 đã qua", () => {
    const lateNow = new Date("2026-12-12T17:30:00Z");
    expect(buildEnergy("2026-12-12", { latest: 10, max: 10, min: 10 }, SYNC, lateNow).final).toBe(true);
    expect(buildEnergy("2026-12-13", { latest: 10, max: 10, min: 10 }, SYNC, lateNow).final).toBe(false);
  });

  it.each([
    [0, "drained"],
    [25, "drained"],
    [26, "low"],
    [50, "low"],
    [51, "ok"],
    [75, "ok"],
    [76, "full"],
    [100, "full"],
  ] as const)("biên dải: %i là %s", (latest, band) => {
    expect(buildEnergy("2026-12-12", { latest, max: 100, min: 0 }, SYNC, NOW).band).toBe(band);
  });

  it("không có dòng hoặc mức hiện tại null: mọi số và asOf là null, band null", () => {
    const none = { value: null, max: null, min: null, band: null, source: "garmin", asOf: null };
    expect(buildEnergy("2026-12-12", undefined, SYNC, NOW)).toMatchObject({ ...none, final: false });
    expect(buildEnergy("2026-12-11", { latest: null, max: 80, min: 20 }, SYNC, NOW)).toMatchObject({ ...none, final: true });
  });

  it("chưa có lần đồng bộ nào: có số nhưng asOf null", () => {
    expect(buildEnergy("2026-12-12", { latest: 60, max: 70, min: 30 }, null, NOW).asOf).toBeNull();
  });

  it("số lẻ hoặc ngoài thang được làm tròn và kẹp; max/min thiếu thì null", () => {
    const energy = buildEnergy("2026-12-12", { latest: 75.6, max: 130, min: null }, SYNC, NOW);
    expect(energy).toMatchObject({ value: 76, max: 100, min: null, band: "full" });
  });
});
