import { describe, it } from "vitest";

describe("validateNewPassword", () => {
  it.todo("mật khẩu mới trống: 'Nhập mật khẩu mới.'; nhập lại trống: 'Nhập lại mật khẩu mới.'");
  it.todo("'matkhau12' chưa đạt quy tắc: câu WEAK_PASSWORD");
  it.todo("'bienhoa2026x' và nhập lại 'bienhoa2026X': 'Mật khẩu nhập lại chưa khớp.' (phân biệt hoa thường)");
  it.todo("đạt quy tắc và khớp: không có lỗi nào");
});

describe("errorsFromNewPasswordState", () => {
  it.todo("'weak-password' gán lỗi cho ô mật khẩu mới; 'mismatch' gán lỗi cho ô nhập lại; kind khác trả {}");
});

describe("NewPasswordFields", () => {
  it.todo("Enter ở ô mật khẩu mới chuyển con trỏ sang ô nhập lại, không gửi biểu mẫu");
  it.todo("autoComplete='off' áp cho cả hai ô khi Admin đặt mật khẩu cho người khác");
  it.todo("ô mật khẩu mới aria-describedby gồm id lỗi (nếu có) rồi id chỉ báo độ mạnh");
});

describe("UsernameHint", () => {
  it.todo("có email thì dựng input ẩn autocomplete='username' readOnly; không có email thì không dựng gì");
});
