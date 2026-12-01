import { describe, it } from "vitest";

describe("Card", () => {
  describe("ca thường", () => {
    it.todo("mặc định nền surface, bo rounded-lg, đệm p-4, các phần tử con cách nhau gap-3");
    it.todo("variant 'raised' dùng surface-raised, 'outline' dùng viền border trên nền bg");
    it.todo("CardTitle mặc định là h3 với text-headline; as='h2' đổi cấp tiêu đề");
    it.todo("CardFooter dùng text-caption text-text-subtle cho mốc 'Cập nhật lúc 14:02'");
  });
  describe("thẻ bấm được (cardVariants interactive)", () => {
    it.todo("cardVariants({ interactive: true }) thêm vòng focus, thu khi nhấn và nền surface-pressed khi nhấn");
    it.todo("data-demo-state='pressed' và 'focus' vẽ tĩnh hai trạng thái");
    it.todo("vô hiệu (button disabled hoặc aria-disabled) chuyển chữ sang text-subtle và không thu khi nhấn");
  });
  describe("ca biên", () => {
    it.todo("thẻ có min-w-0 nên nội dung dài không đẩy khung rộng quá 370px");
  });
  describe("trợ năng", () => {
    it.todo("Card thường không có role và không nhận focus");
  });
});
