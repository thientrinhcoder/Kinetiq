import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JournalHistory } from "./journal-history";

function render(openDate: string): string {
  return renderToStaticMarkup(
    <JournalHistory
      state={{
        status: "ready",
        days: [
          { date: "2026-12-14", status: "empty", entries: [] },
          { date: "2026-12-13", status: "skipped", entries: [] },
          { date: "2026-12-12", status: "filled", entries: [] },
        ],
      }}
      items={[]}
      journalDate="2026-12-14"
      openDate={openDate}
      onRetry={() => {}}
    />,
  );
}

function currentLinks(html: string): string[] {
  return (html.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? []).map((tag) => /href="([^"]+)"/.exec(tag)?.[1] ?? "");
}

describe("lịch sử 14 ngày", () => {
  it("chỉ dòng của ngày đang mở mang aria-current=\"page\"", () => {
    expect(currentLinks(render("2026-12-12"))).toEqual(["/nhat-ky?ngay=2026-12-12"]);
    expect(currentLinks(render("2026-12-13"))).toEqual(["/nhat-ky?ngay=2026-12-13"]);
  });

  it("ngày đang mở nằm ngoài 14 ngày thì không dòng nào là hiện tại", () => {
    expect(currentLinks(render("2026-11-01"))).toEqual([]);
  });
});
