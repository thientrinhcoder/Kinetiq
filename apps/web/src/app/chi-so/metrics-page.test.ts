import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DateStepper } from "@/components/today/date-stepper";
import MetricsPage from "./page";

/** Mọi `href` trong cây phần tử React của trang (trang là server component bất đồng bộ, nên không render ra HTML được trong test). */
function hrefsOf(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((child) => hrefsOf(child, out));
  else if (node !== null && typeof node === "object" && "props" in node) {
    const props = (node as { props: Record<string, unknown> }).props;
    if (typeof props.href === "string") out.push(props.href);
    hrefsOf(props.children, out);
  }
  return out;
}

describe("trang Chỉ số", () => {
  it("mục Tập luyện trỏ /chi-so/tap-luyen; bảy mục chi tiết, Căng thẳng là màn /chi-so/stress", async () => {
    const tree = await MetricsPage({ searchParams: Promise.resolve({}) } as Parameters<typeof MetricsPage>[0]);
    const hrefs = hrefsOf(tree);
    expect(hrefs).toContain("/chi-so/tap-luyen");
    expect(hrefs.filter((h) => h.startsWith("/chi-so/stress"))).toHaveLength(1);
    expect(hrefs.some((h) => h.startsWith("/chi-so/giac-ngu"))).toBe(true);
    expect(hrefs.some((h) => h.includes("cang-thang"))).toBe(false);
  });
});

describe("DateStepper dùng cho trang khác Hôm nay", () => {
  const render = (props: Partial<Parameters<typeof DateStepper>[0]> = {}) =>
    renderToStaticMarkup(
      createElement(DateStepper, {
        date: "2026-12-05",
        today: "2026-12-13",
        headingId: "tieu-de-ngay",
        hrefFor: (d: string) => `/chi-so/tap-luyen?ngay=${d}`,
        heading: "h2",
        ...props,
      }),
    );

  it("liên kết ngày trước và ngày sau theo hrefFor, nhãn là h2 khi màn đã có h1", () => {
    const html = render();
    expect(html).toContain('href="/chi-so/tap-luyen?ngay=2026-12-04"');
    expect(html).toContain('href="/chi-so/tap-luyen?ngay=2026-12-06"');
    expect(html).toContain("<h2");
    expect(html).not.toContain("<h1");
    expect(html).toContain("Thứ Bảy, 05/12");
  });

  it("mặc định vẫn là h1 và liên kết về màn Hôm nay", () => {
    const html = render({ hrefFor: undefined, heading: undefined });
    expect(html).toContain("<h1");
    expect(html).toContain('href="/?ngay=2026-12-04"');
  });
});
