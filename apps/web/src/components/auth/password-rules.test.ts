import { describe, it } from "vitest";

describe("checkPassword", () => {
  describe("ca thường", () => {
    it.todo("'bienhoa2026x' (12 ký tự, có chữ và số) đạt cả ba điều kiện, ok = true");
    it.todo("PASSWORD_MIN_LENGTH là 10 theo quy tắc 4 trong docs/auth-account-rules.md");
  });
  describe("ca biên", () => {
    it.todo("đúng 10 ký tự 'matkhau123' đạt độ dài; 9 ký tự 'matkhau12' không đạt");
    it.todo("chữ có dấu 'Nguyễn' tính là chữ cái; 'ệ' gõ dựng sẵn hay tổ hợp đều đếm là một ký tự");
    it.todo("chỉ chữ số '0901234567' thiếu chữ cái; chỉ chữ 'matkhaumoiday' thiếu chữ số");
    it.todo("chuỗi rỗng: cả ba điều kiện đều false");
    it.todo("khoảng trắng được tính vào độ dài như ký tự thường");
  });
});

describe("lockMinutes", () => {
  it.todo("690 giây hiển thị 12 phút (làm tròn lên)");
  it.todo("900 giây là 15 phút; 61 giây là 2 phút; 1 giây là 1 phút");
  it.todo("0, số âm hoặc NaN trả 0");
});

describe("AUTH_MESSAGES", () => {
  it.todo("các câu có trong bảng mã lỗi của docs/auth-account-rules.md trùng nguyên văn");
  it.todo("accountLocked(12) là 'Tài khoản tạm khoá do nhập sai nhiều lần. Thử lại sau 12 phút.'");
  it.todo("invalidCredentials + ' ' + lastTryHint bằng đúng invalidCredentialsLastTry");
});
