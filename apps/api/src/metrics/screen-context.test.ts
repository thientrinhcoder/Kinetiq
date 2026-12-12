import { describe, it } from "vitest";

describe("readDataDays", () => {
  it.todo("đếm ngày có daily_metrics hoặc sleeps trong 28 ngày trước ngày xem, không tính ngày xem");
  it.todo("first là ngày nhỏ nhất của daily_metrics và sleeps; null khi chưa có dữ liệu");
});

describe("readScreenContext", () => {
  it.todo("trả calibration, updatedAt ISO và scoreDay của ngày xem cho cùng người dùng");
  it.todo("hasAnyData false khi người dùng mới chưa đồng bộ");
});

describe("hasChronicHistory", () => {
  it.todo("dữ liệu từ 14/09/2026: ngày 11/10/2026 (ngày thứ 28) đủ, 10/10/2026 chưa đủ");
  it.todo("firstDataDate null luôn chưa đủ");
});
