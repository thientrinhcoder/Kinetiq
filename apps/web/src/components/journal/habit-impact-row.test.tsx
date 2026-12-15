import { HabitImpactSchema, type HabitImpact } from "@kinetiq/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { hasCausalWording } from "./habit-impact-logic";
import { HabitImpactRow } from "./habit-impact-row";

const base = {
  itemId: "00000000-0000-4000-8000-000000000001",
  category: "activity",
  kind: "check",
} as const;

const clear: HabitImpact = HabitImpactSchema.parse({
  ...base,
  name: "Bia",
  withCount: 7,
  withoutCount: 21,
  metrics: {
    recovery: { status: "unclear", withCount: 7, withoutCount: 21, unit: "point" },
    hrv: { status: "clear", withCount: 7, withoutCount: 21, unit: "ms", delta: -9.3, ci95: [-14.1, -4.2] },
    sleep: { status: "unclear", withCount: 7, withoutCount: 20, unit: "point" },
  },
  sentence: "Bia liên quan tới HRV sáng hôm sau thấp hơn trung bình 9 ms (7 lần có, 21 lần không).",
});

const unclear: HabitImpact = HabitImpactSchema.parse({
  ...base,
  name: "Giãn cơ",
  withCount: 7,
  withoutCount: 13,
  metrics: {
    recovery: { status: "unclear", withCount: 7, withoutCount: 12, unit: "point" },
    hrv: { status: "unclear", withCount: 7, withoutCount: 12, unit: "ms" },
    sleep: { status: "unclear", withCount: 7, withoutCount: 12, unit: "point" },
  },
  sentence: null,
});

const insufficient: HabitImpact = HabitImpactSchema.parse({
  ...base,
  name: "Cà phê",
  withCount: 3,
  withoutCount: 17,
  metrics: {
    recovery: { status: "insufficient", withCount: 3, withoutCount: 16, unit: "point" },
    hrv: { status: "insufficient", withCount: 3, withoutCount: 16, unit: "ms" },
    sleep: { status: "insufficient", withCount: 3, withoutCount: 16, unit: "point" },
  },
  sentence: null,
});

const render = (item: HabitImpact) => renderToStaticMarkup(<HabitImpactRow item={item} />);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("thẻ một thói quen", () => {
  it("hàng đầu hiện `Có 7 lần · Không 21 lần`", () => {
    expect(text(render(clear))).toContain("Có 7 lần · Không 21 lần");
  });

  it("clear: câu `liên quan tới`, Δ kèm đơn vị, khoảng tin cậy, mũi tên ẩn với trình đọc", () => {
    const html = render(clear);
    expect(html).toContain('data-status="clear"');
    expect(text(html)).toContain("liên quan tới HRV sáng hôm sau");
    expect(text(html)).toContain("Thấp hơn 9 ms");
    expect(text(html)).toContain("Khoảng tin cậy 95%: −14 đến −4 ms · 7 lần có, 21 lần không");
    expect(html).toMatch(/<svg[^>]*lucide-trending-down[^>]*aria-hidden="true"/);
  });

  it("unclear: huy hiệu và câu dao động thường ngày, không có dòng chỉ số", () => {
    const html = render(unclear);
    expect(text(html)).toContain("Chưa thấy liên quan rõ");
    expect(html).not.toContain("<dl");
    expect(text(html)).toContain("Có 7 lần · Không 13 lần");
  });

  it("insufficient: `3/5 lần` cùng thanh tiến độ có aria-valuenow, không có số Δ", () => {
    const html = render(insufficient);
    expect(text(html)).toContain("3/5 lần");
    expect(text(html)).toContain("Cần ít nhất 5 lần có Cà phê để so");
    expect(html).toMatch(/role="progressbar"[^>]*aria-valuemin="0"[^>]*aria-valuemax="5"[^>]*aria-valuenow="3"/);
    expect(html).toContain('aria-label="Cà phê: 3 trên 5 lần có"');
    expect(text(html)).not.toMatch(/Cao hơn|Thấp hơn|Khoảng tin cậy/);
  });

  it("không trạng thái nào có chữ nói nhân quả", () => {
    for (const item of [clear, unclear, insufficient]) expect(hasCausalWording(text(render(item)))).toBe(false);
  });

  it("mỗi thẻ là section có h2 trỏ bằng aria-labelledby", () => {
    const html = render(clear);
    expect(html).toMatch(/<section aria-labelledby="thoi-quen-[^"]+"/);
    expect(html).toMatch(/<h2 id="thoi-quen-[^"]+"/);
  });

  it.todo("tên thói quen dài xuống dòng, số lần bên phải không xuống dòng (không cuộn ngang ở 402 và 430)");
  it.todo("Cao hơn/Thấp hơn không tô xanh, đỏ; chiều mũi tên và chữ mang nghĩa");
});
