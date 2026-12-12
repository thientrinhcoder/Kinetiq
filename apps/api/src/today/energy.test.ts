import { EnergySchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { buildEnergy } from "./energy.js";

const FETCHED = new Date("2026-12-12T07:02:00Z"); // 14:02 ngày 12/12 giờ Việt Nam
const row = (latest: number | null, max: number | null = 100, min: number | null = 0, fetchedAt: Date | null = FETCHED) => ({
  latest,
  max,
  min,
  fetchedAt,
});

describe("buildEnergy", () => {
  it("lấy mức hiện tại, cao nhất, thấp nhất; asOf là thời điểm dữ liệu của dòng, chưa final", () => {
    const energy = buildEnergy("2026-12-12", row(84, 85, 28));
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

  it("final theo thời điểm lấy dữ liệu: 23:59 ngày D thì false, 00:00 ngày D+1 giờ Việt Nam thì true", () => {
    const at2359 = new Date("2026-12-11T16:59:00Z"); // 23:59 ngày 11/12
    const at0000 = new Date("2026-12-11T17:00:00Z"); // 00:00 ngày 12/12
    expect(buildEnergy("2026-12-11", row(40, 85, 28, at2359)).final).toBe(false);
    expect(buildEnergy("2026-12-11", row(40, 85, 28, at0000)).final).toBe(true);
  });

  it("ngày đã qua nhưng dữ liệu lấy trong chính ngày đó (16:10 ngày 11/12) thì chưa final", () => {
    const energy = buildEnergy("2026-12-11", row(40, 85, 28, new Date("2026-12-11T09:10:00Z")));
    expect(energy.final).toBe(false);
    expect(energy.asOf).toBe("2026-12-11T09:10:00.000Z");
  });

  it("dữ liệu lấy sau khi ngày đóng thì final", () => {
    expect(buildEnergy("2026-12-11", row(40, 85, 28, new Date("2026-12-12T02:00:00Z"))).final).toBe(true);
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
    expect(buildEnergy("2026-12-12", row(latest)).band).toBe(band);
  });

  it("không có dòng: mọi số, band và asOf là null, chưa final", () => {
    expect(buildEnergy("2026-12-12", undefined)).toEqual({
      value: null,
      max: null,
      min: null,
      band: null,
      source: "garmin",
      asOf: null,
      final: false,
    });
  });

  it("mức hiện tại null: asOf null dù dòng có thời điểm; final vẫn theo thời điểm lấy", () => {
    const energy = buildEnergy("2026-12-11", row(null, 80, 20, new Date("2026-12-12T02:00:00Z")));
    expect(energy).toMatchObject({ value: null, max: null, min: null, band: null, asOf: null, final: true });
  });

  it("không biết thời điểm dữ liệu: có số nhưng asOf null, chưa final", () => {
    expect(buildEnergy("2026-12-12", row(60, 70, 30, null))).toMatchObject({ asOf: null, final: false });
  });

  it("số lẻ hoặc ngoài thang được làm tròn và kẹp; max/min thiếu thì null", () => {
    const energy = buildEnergy("2026-12-12", row(75.6, 130, null));
    expect(energy).toMatchObject({ value: 76, max: 100, min: null, band: "full" });
  });
});
