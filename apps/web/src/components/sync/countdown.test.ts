import { describe, it } from "vitest";

describe("formatCountdown", () => {
  it.todo("252 giây → '04:12'; 300 → '05:00'; 59 → '00:59'; 1 → '00:01'");
  it.todo("số giây lẻ làm tròn lên: 251,2 → '04:12', không bao giờ hiện '00:00' khi còn chờ");
  it.todo("0, số âm, NaN, Infinity → '00:00'");
  it.todo("từ 100 phút trở lên vẫn đúng dạng phút:giây: 6000 → '100:00'");
});

describe("describeCountdown", () => {
  it.todo("252 → '4 phút 12 giây'; 300 → '5 phút'; 45 → '45 giây' (lời cho trình đọc màn hình)");
  it.todo("số giây lẻ làm tròn lên như formatCountdown; 0 hoặc không hợp lệ → '0 giây'");
});

describe("remainingSeconds", () => {
  it.todo("vừa nhận trạng thái: trả nguyên tổng (252)");
  it.todo("sau 1,5 giây: 251 (làm tròn lên); sau 252 giây: 0; quá hạn vẫn 0, không âm");
  it.todo("đồng hồ máy lùi (now < startedAt) không vượt tổng ban đầu");
});
