import { describe, it } from "vitest";

describe("formatDuration (đầu vào là phút)", () => {
  describe("ca thường", () => {
    it.todo("432 phút hiển thị '7g12p'");
    it.todo("45 phút hiển thị '45p', không có phần giờ");
    it.todo("phút lẻ một chữ số được thêm số 0: 425 phút hiển thị '7g05p'");
    it.todo("tròn giờ vẫn ghi phút: 480 phút hiển thị '8g00p'");
    it.todo("trên 24 giờ không đổi sang ngày: 1530 phút hiển thị '25g30p'");
  });

  describe("ca biên", () => {
    it.todo("0 phút hiển thị '0p'");
    it.todo("59 phút hiển thị '59p', 60 phút hiển thị '1g00p'");
    it.todo("làm tròn tới phút gần nhất: 44,5 phút hiển thị '45p', 44,4 phút hiển thị '44p'");
    it.todo("làm tròn đẩy sang giờ mới: 59,6 phút hiển thị '1g00p', không phải '60p'");
  });

  describe("ca lỗi", () => {
    it.todo("số âm như -5 phút hiển thị '—' thay vì '-5p'");
    it.todo("NaN, Infinity, null hoặc undefined hiển thị '—'");
  });
});

describe("formatDurationDelta (chênh thời lượng, đầu vào là phút)", () => {
  it.todo("12 phút hiển thị '+12p'");
  it.todo("-65 phút hiển thị '−1g05p' với dấu trừ U+2212");
  it.todo("làm tròn về 0: 0,4 và -0,4 đều hiển thị '0p', không có dấu");
  it.todo("-42 phút hiển thị '−42p' (chênh giấc ngủ so với nền)");
  it.todo("NaN, Infinity, null hoặc undefined hiển thị '—'");
});
