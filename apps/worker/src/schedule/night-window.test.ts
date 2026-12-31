import { describe, it } from "vitest";

describe("nextNightStart", () => {
  it.todo("15:00 ngày 31/12 giờ Việt Nam: đêm 31/12, từ 23:00 tới 00:29 tuỳ người");
  it.todo("vừa chạy xong lúc 23:40 với giờ riêng 23:10: hẹn 23:10 đêm hôm sau, không chạy hai phần một đêm");
  it.todo("cùng một người luôn cùng số phút lệch");
});

describe("nightRunAt", () => {
  it.todo("02:15 giờ Việt Nam thì giữ nguyên; 05:00 và 14:00 thì dời tới đêm kế tiếp");
});
