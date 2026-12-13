import { describe, it } from "vitest";

describe("Badge", () => {
  it.todo("mặc định tone 'neutral', size 'md' (cao 28px, text-footnote)");
  it.todo("size 'sm' cao 24px, text-caption");
  it.todo("chữ dài bị cắt bằng truncate nhưng có đệm dọc để dấu chồng không bị xén");
  it.todo("icon được bọc aria-hidden");
  it.todo("tone 'attention' dùng nền attention-soft và chữ attention (9,28:1), không dùng màu hồi phục");
  it.todo("tone 'attention' luôn đi kèm biểu tượng và chữ ở nơi dùng, màu không là tín hiệu duy nhất");
});

describe("RecoveryBadge", () => {
  describe("ca thường", () => {
    it.todo("level 'good' hiện biểu tượng dấu tích và chữ 'Hồi phục tốt'");
    it.todo("level 'fair' hiện biểu tượng gạch ngang và chữ 'Hồi phục vừa'");
    it.todo("level 'low' hiện biểu tượng chấm than trong tam giác và chữ 'Cần nghỉ ngơi'");
    it.todo("appearance 'solid' dùng nền màu đặc và chữ on-status");
    it.todo("children ghi đè chữ nhưng vẫn giữ biểu tượng");
  });
  describe("trợ năng", () => {
    it.todo("màu không là tín hiệu duy nhất: mọi mức luôn có cả biểu tượng lẫn chữ");
  });
});

describe("getRecoveryLevel", () => {
  it.todo("67 và 100 cho 'good'");
  it.todo("66 và 34 cho 'fair'");
  it.todo("33 và 0 cho 'low'");
  it.todo("số lẻ như 66,5 cho 'fair', không làm tròn lên 'good'");
});
