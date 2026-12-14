import type { JournalItem } from "@kinetiq/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JournalScaleInput } from "./journal-scale-input";

const energy: JournalItem = {
  id: "nang-luong",
  key: "energy",
  name: "Năng lượng",
  category: "tracking",
  kind: "scale",
  defaultAmount: null,
  unit: null,
  isPrivate: false,
  enabled: true,
  archived: false,
  sortOrder: 9,
};

function render(error?: string, value: number | null = null): string {
  return renderToStaticMarkup(
    <ul>
      <JournalScaleInput item={energy} value={value} onChange={() => {}} readOnly={false} error={error} />
    </ul>,
  );
}

describe("thang 1–5 khi có lỗi", () => {
  it("mọi radio mang aria-invalid để form focus được ô lỗi đầu tiên như các trường khác", () => {
    const html = render("Chọn từ 1 đến 5.");
    const radios = html.match(/<input[^>]*type="radio"[^>]*>/g) ?? [];
    expect(radios).toHaveLength(5);
    expect(radios.every((radio) => radio.includes('aria-invalid="true"'))).toBe(true);
    expect(html).toContain("Chọn từ 1 đến 5.");
  });

  it("không có lỗi thì không gắn aria-invalid", () => {
    expect(render(undefined, 4)).not.toContain("aria-invalid");
  });
});
