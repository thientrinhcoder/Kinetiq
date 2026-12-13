import type { Energy } from "@kinetiq/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EnergyRing } from "./energy-ring";

const base: Energy = {
  value: 84,
  max: 85,
  min: 28,
  band: "full",
  source: "garmin",
  asOf: "2026-12-12T14:02:00+07:00",
  final: false,
};

const render = (energy: Energy) => renderToStaticMarkup(createElement(EnergyRing, { energy, date: "2026-12-12" }));

describe("EnergyRing: màu cung và nhãn theo dải", () => {
  it.each([
    [100, "full", "energy-full"],
    [60, "ok", "energy-ok"],
    [30, "low", "energy-low"],
    [10, "drained", "energy-drained"],
  ] as const)("%i → cung và nhãn dùng token %s", (value, band, token) => {
    const html = render({ ...base, value, band });
    expect(html).toContain(`stroke-${token}`);
    expect(html).toContain(`text-${token}`);
    expect(html).not.toContain("recovery-");
  });
});

describe("EnergyRing", () => {
  it("hôm nay: số 84, cung xanh lá đậm, nhãn Dồi dào, giờ lấy số chỉ nằm trong lời đọc", () => {
    const html = render(base);
    expect(html).toContain(">84<");
    expect(html).toContain("stroke-energy-full");
    expect(html).toContain("Năng lượng");
    expect(html).toContain("Dồi dào");
    expect(html).toContain("Garmin lúc 14:02");
    expect(html).not.toContain("Garmin ·");
    expect(html).not.toContain("text-caption text-text-muted");
    expect(html).toContain('data-state="full"');
  });

  it("cung dài đúng value / 100 chu vi", () => {
    const html = render({ ...base, value: 25, band: "drained" });
    const circumference = 2 * Math.PI * 52;
    expect(html).toContain(`--ring-offset:${circumference * 0.75}`);
  });

  it("ngày đã qua: không có dòng phụ, lời đọc nói mức cuối ngày", () => {
    const html = render({ ...base, value: 40, band: "low", final: true });
    expect(html).toContain("mức cuối ngày");
    expect(html).not.toContain(">Cuối ngày<");
    expect(html).not.toContain("Garmin ·");
    expect(html).toContain("stroke-energy-low");
    expect(html).toContain("Đang cạn");
  });

  it("asOf khác ngày của vòng: lời đọc nêu cả ngày, không có dòng phụ", () => {
    const html = render({ ...base, asOf: "2026-12-11T16:19:00+07:00" });
    expect(html).toContain("Garmin lúc 16:19 ngày 11/12");
    expect(html).not.toContain(">Garmin");
  });

  it("giá trị 0: không vẽ cung, dải Cần nghỉ", () => {
    const html = render({ ...base, value: 0, band: "drained" });
    expect(html).toContain(">0<");
    expect(html).not.toContain("animate-ring-fill");
    expect(html).toContain("Cần nghỉ");
  });

  it("giá trị 100: vòng đầy", () => {
    const html = render({ ...base, value: 100, max: 100, band: "full" });
    expect(html).toContain(">100<");
    expect(html).toContain("--ring-offset:0");
  });

  it("thiếu số: hiện —, không cung, không nhãn dải", () => {
    const html = render({ ...base, value: null, max: null, min: null, band: null, asOf: null });
    expect(html).toContain(">—<");
    expect(html).not.toContain("animate-ring-fill");
    expect(html).not.toContain("Garmin");
    expect(html).not.toContain("Dồi dào");
    expect(html).toContain("Năng lượng: chưa có dữ liệu");
    expect(html).toContain('data-state="unscored"');
  });

  it("không phải liên kết", () => {
    expect(render(base)).not.toContain("<a ");
  });
});
