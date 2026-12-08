import { describe, it } from "vitest";

describe("cn", () => {
  it.todo("giữ cả cỡ chữ token và màu chữ: cn('text-footnote', 'text-text') giữ hai lớp");
  it.todo("lớp cỡ chữ sau thắng lớp trước: cn('text-body', 'text-caption') chỉ còn 'text-caption'");
  it.todo("lớp màu sau thắng lớp trước: cn('text-text-muted', 'text-text') chỉ còn 'text-text'");
  it.todo("bỏ qua giá trị false, null, undefined từ điều kiện");
  it.todo("khoảng cách token sau thua lớp truyền vào: cn('min-w-touch px-3', 'min-w-44') chỉ còn 'px-3 min-w-44' (nút đồng bộ rộng 176px)");
  it.todo("hai lớp khác nhóm cùng token không bị xoá: cn('min-h-touch min-w-touch h-11') giữ cả ba");
});
