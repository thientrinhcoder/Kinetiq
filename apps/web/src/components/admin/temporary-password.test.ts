import { describe, it } from "vitest";

describe("generateTemporaryPassword", () => {
  describe("ca thường", () => {
    it.todo("trả dạng 'xxxx-xxxx-xxxx', 14 ký tự, chỉ chữ thường, số 2–9 và gạch ngang");
    it.todo("kết quả luôn đạt checkPassword: ≥ 10 ký tự, có chữ cái, có chữ số");
    it.todo("hai lần gọi liên tiếp cho hai mật khẩu khác nhau");
  });
  describe("ca biên", () => {
    it.todo("không chứa ký tự dễ nhầm 0, o, 1, l, i");
    it.todo("nguồn ngẫu nhiên chỉ cho chữ cái thì sinh lại cho tới khi có chữ số");
    it.todo("byte ≥ giới hạn lấy mẫu bị bỏ, không làm lệch phân bố ký tự");
  });
  describe("ca lỗi", () => {
    it.todo("trình duyệt không có crypto.getRandomValues thì ném lỗi, không rơi về Math.random");
  });
});
