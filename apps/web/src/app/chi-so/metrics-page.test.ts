import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DateStepper } from "@/components/today/date-stepper";
import MetricsPage from "./page";

describe("trang Chỉ số", () => {
  const html = renderToStaticMarkup(createElement(MetricsPage));

  it("Căng thẳng là liên kết tới /chi-so/cang-thang, không còn nằm trong mục Sắp có", () => {
    expect(html).toContain('href="/chi-so/cang-thang"');
    const stressRow = html.slice(html.indexOf("Căng thẳng") - 400, html.indexOf("Căng thẳng") + 200);
    expect(stressRow).toContain("<a ");
    // Hai mục còn chờ vẫn là "Sắp có"; "Mức gắng sức" đã thành "Tập luyện".
    expect(html.match(/Sắp có/g)).toHaveLength(2);
    expect(html).not.toContain("Mức gắng sức");
  });

  it("Tập luyện là liên kết tới /chi-so/tap-luyen", () => {
    expect(html).toContain('href="/chi-so/tap-luyen"');
    const row = html.slice(html.indexOf("Tập luyện") - 400, html.indexOf("Tập luyện") + 200);
    expect(row).toContain("<a ");
    expect(row).not.toContain("Sắp có");
  });

  it("Giấc ngủ vẫn là liên kết", () => {
    expect(html).toContain('href="/chi-so/giac-ngu"');
  });
});

describe("DateStepper dùng cho trang khác Hôm nay", () => {
  const render = (props: Partial<Parameters<typeof DateStepper>[0]> = {}) =>
    renderToStaticMarkup(
      createElement(DateStepper, {
        date: "2026-12-05",
        today: "2026-12-13",
        headingId: "tieu-de-ngay",
        hrefFor: (d: string) => `/chi-so/cang-thang?ngay=${d}`,
        heading: "h2",
        ...props,
      }),
    );

  it("liên kết ngày trước và ngày sau theo hrefFor, nhãn là h2 khi màn đã có h1", () => {
    const html = render();
    expect(html).toContain('href="/chi-so/cang-thang?ngay=2026-12-04"');
    expect(html).toContain('href="/chi-so/cang-thang?ngay=2026-12-06"');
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
