import { describe, it } from "vitest";

describe("cn", () => {
  it.todo("giữ cả cỡ chữ token và màu chữ: cn('text-footnote', 'text-text') giữ hai lớp");
  it.todo("lớp cỡ chữ sau thắng lớp trước: cn('text-body', 'text-caption') chỉ còn 'text-caption'");
  it.todo("lớp màu sau thắng lớp trước: cn('text-text-muted', 'text-text') chỉ còn 'text-text'");
  it.todo("bỏ qua giá trị false, null, undefined từ điều kiện");
});
