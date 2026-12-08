import { describe, it } from "vitest";

describe("recordFailedSignIn: đếm lần sai mật khẩu", () => {
  it.todo("lần sai đầu tiên của lan.tran@kinetiq.local đặt failed_login_count = 1, mở cửa sổ now(), trả attemptsRemaining 4");
  it.todo("lần sai thứ 4 trong cửa sổ 15 phút trả attemptsRemaining 1");
  it.todo("lần sai thứ 5 trong cửa sổ đặt locked_until = now() + 15 phút và trả locked với retryAfterSeconds 900");
  it.todo("biên: lần sai sau khi cửa sổ đã quá đúng 15 phút bắt đầu cửa sổ mới với count 1");
  it.todo("biên: lần sai ngay sau khi hết khoá bắt đầu cửa sổ mới với count 1, locked_until về null");
  it.todo("biên: email \" Lan.Tran@Kinetiq.Local \" được chuẩn hoá và đếm chung với lan.tran@kinetiq.local");
  it.todo("email không có tài khoản được đếm trong login_throttle với đúng attemptsRemaining 4, 3, 2, 1 rồi khoá như tài khoản thật");
  it.todo("không ghi gì vào bảng user khi email không có tài khoản");
  it.todo("dọn dòng login_throttle của email khác đã hết cửa sổ và hết khoá; giữ dòng đang khoá");
  it.todo("song song: 5 lần sai cùng lúc cho một email cho đúng count 5 và đúng một lần khoá, không mất lần đếm");
  it.todo("song song: lần sai chen vào khi tài khoản vừa bị khoá giữ nguyên locked_until, không kéo dài khoá");
  it.todo("lỗi: mất kết nối database thì ném lỗi, không trả attemptsRemaining giả");
});

describe("findActiveLock: kiểm khoá trước khi kiểm mật khẩu", () => {
  it.todo("trả retryAfterSeconds làm tròn lên theo đồng hồ Postgres khi locked_until > now(), ví dụ 690");
  it.todo("trả undefined khi chưa từng sai hoặc locked_until đã qua");
  it.todo("tìm thấy khoá của email lạ trong login_throttle");
  it.todo("biên: locked_until đúng bằng now() được coi là hết khoá");
});

describe("resetFailedSignIns: đặt lại bộ đếm", () => {
  it.todo("đăng nhập thành công đưa failed_login_count về 0, failed_login_window_start và locked_until về null");
  it.todo("biên: không ghi gì khi bộ đếm đã sạch (không đổi updated_at)");
});
