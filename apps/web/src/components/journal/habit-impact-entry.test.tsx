import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HabitImpactEntry } from "./habit-impact-entry";

describe("dòng lối vào Thói quen và sức khoẻ", () => {
  it("luôn là liên kết tới /nhat-ky/thoi-quen", () => {
    for (const state of [{ status: "loading" }, { status: "error" }] as const) {
      const html = renderToStaticMarkup(<HabitImpactEntry state={state} />);
      expect(html).toContain('href="/nhat-ky/thoi-quen"');
      expect(html).toContain("Thói quen và sức khoẻ");
    }
  });

  it("chưa có mục nào được xét thì mô tả `Chưa có thói quen nào đủ dữ liệu`", () => {
    const html = renderToStaticMarkup(<HabitImpactEntry state={{ status: "ready", items: [] }} />);
    expect(html).toContain("Chưa có thói quen nào đủ dữ liệu");
  });

  it.todo("có hai thói quen rõ thì mô tả `2 thói quen có liên quan rõ`");
});
