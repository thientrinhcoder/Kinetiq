import { describe, it } from "vitest";

describe("resolveScreenParams", () => {
  it.todo("không có tham số: ngày là hôm nay, khoảng 30, không chuyển hướng");
  it.todo("?ngay=2026-11-20&khoang=7: trả ngày 2026-11-20 và khoảng 7");
  it.todo("?ngay= bằng hôm nay: hợp lệ, không chuyển hướng");
  it.todo("?ngay=2099-01-01 (tương lai): chuyển hướng về route không có ?ngay=");
  it.todo("?ngay=2026-02-30 (không có trên lịch) và ?ngay=abc: chuyển hướng về route không có ?ngay=");
  it.todo("?ngay lặp hai lần: chuyển hướng");
  it.todo("?ngay sai kèm ?khoang=7: href chuyển hướng giữ khoang=7");
  it.todo("?ngay sai kèm ?khoang=14 hoặc ?khoang=abc: href chuyển hướng bỏ khoang");
  it.todo("?khoang=14, ?khoang=abc, ?khoang=30.5: về 30, không chuyển hướng");
  it.todo("?khoang lặp: lấy giá trị đầu");
});

describe("screenHref", () => {
  it.todo("hôm nay và khoảng 30: chỉ route, không có query");
  it.todo("ngày khác hôm nay: thêm ?ngay=");
  it.todo("khoảng 7 hoặc 90: thêm khoang=, thứ tự ngay rồi khoang");
  it.todo("route gốc /chi-so cho liên kết quay lại vẫn mang ngay và khoang");
});
