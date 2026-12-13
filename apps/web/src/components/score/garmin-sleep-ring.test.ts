import type { GarminSleepScore } from "@kinetiq/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GarminSleepRing } from "./garmin-sleep-ring";

const render = (sleep: GarminSleepScore) => renderToStaticMarkup(createElement(GarminSleepRing, { sleep }));

describe("GarminSleepRing", () => {
  it("có số: số 84, cung tím, nhãn Tốt, nguồn Garmin chỉ nằm trong lời đọc và không có dòng phụ", () => {
    const html = render({ value: 84, band: "good", source: "garmin" });
    expect(html).toContain(">84<");
    expect(html).toContain("stroke-sleep");
    expect(html).toContain("Giấc ngủ");
    expect(html).toContain("Tốt");
    expect(html).toContain("Giấc ngủ 84 phần trăm, mức Tốt, Garmin");
    expect(html).not.toContain(">Garmin<");
    expect(html).not.toContain("text-caption text-text-muted");
    expect(html).toContain('data-state="good"');
    expect(html).not.toMatch(/Độ tin cậy thấp|Tạm tính|Đang học|Thiếu dữ liệu đeo/);
  });

  it.each([
    [95, "Rất tốt"],
    [84, "Tốt"],
    [65, "Khá"],
    [40, "Kém"],
  ] as const)("%i hiện nhãn %s, vẫn cung và chữ màu tím", (value, label) => {
    const band = value >= 90 ? "excellent" : value >= 80 ? "good" : value >= 60 ? "fair" : "poor";
    const html = render({ value, band, source: "garmin" });
    expect(html).toContain(label);
    expect(html).toContain("text-sleep");
    expect(html).not.toContain("recovery-");
  });

  it("cung dài đúng value / 100 chu vi", () => {
    const circumference = 2 * Math.PI * 52;
    expect(render({ value: 25, band: "poor", source: "garmin" })).toContain(`--ring-offset:${circumference * 0.75}`);
  });

  it("chưa có số: hiện —, không cung, không nhãn dải", () => {
    const html = render({ value: null, band: null, source: "garmin" });
    expect(html).toContain(">—<");
    expect(html).not.toContain("animate-ring-fill");
    expect(html).not.toContain("Garmin");
    expect(html).toContain("Giấc ngủ: chưa có dữ liệu");
    expect(html).toContain('data-state="unscored"');
  });

  it("không phải liên kết", () => {
    expect(render({ value: 84, band: "good", source: "garmin" })).not.toContain("<a ");
  });
});
