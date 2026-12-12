import { todayLearningFixture, todayReadyFixture } from "@kinetiq/contracts/fixtures";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ScoreRow } from "./score-row";

const render = (today: Parameters<typeof ScoreRow>[0]["today"]) =>
  renderToStaticMarkup(createElement(ScoreRow, { date: today.date, today }));

describe("hàng bốn vòng", () => {
  it("một hàng bốn cột: Hồi phục, Giấc ngủ, Strain, Năng lượng", () => {
    const html = render(todayReadyFixture);
    expect(html).toContain("grid-cols-4");
    const order = ["recovery", "sleep", "strain", "energy"].map((kind) => html.indexOf(`data-score="${kind}"`));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("ba vòng điểm là liên kết tới màn giải thích, vòng Năng lượng không phải liên kết", () => {
    const html = render(todayReadyFixture);
    expect(html.match(/<a /g)).toHaveLength(3);
    expect(html).toContain("/diem/2026-12-01/hoi-phuc");
    expect(html).not.toMatch(/<a [^>]*>(?:(?!<\/a>).)*data-score="energy"/s);
  });

  it("hiện Năng lượng 68, Garmin · 14:02 từ fixture", () => {
    const html = render(todayReadyFixture);
    expect(html).toContain("Garmin · 14:02");
    expect(html).toContain("Ổn");
  });

  it("ngày không có Body Battery: vòng Năng lượng hiện — còn ba vòng kia giữ nguyên", () => {
    const html = render({ ...todayReadyFixture, energy: todayLearningFixture.energy });
    expect(html).toContain("Năng lượng: chưa có dữ liệu");
    expect(html).toContain("Hồi phục");
  });
});
