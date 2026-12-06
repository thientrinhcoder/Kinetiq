import { describe, it } from "vitest";

describe("loginStateForFailure", () => {
  it.todo("INVALID_CREDENTIALS attemptsRemaining 3 thành { kind: 'invalid-credentials', attemptsLeft: 3 }");
  it.todo("INVALID_CREDENTIALS attemptsRemaining 1 thành attemptsLeft 1 để hiện 'Còn 1 lần thử…'");
  it.todo("INVALID_CREDENTIALS không có attemptsRemaining thành invalid-credentials không kèm attemptsLeft");
  it.todo("ACCOUNT_LOCKED retryAfterSeconds 690 thành { kind: 'locked', retryAfterSeconds: 690 }");
  it.todo("offline thành { kind: 'offline' }");
  it.todo("unavailable và mã lạ như FORBIDDEN thành { kind: 'unavailable' }");
});

describe("màn /dang-nhap", () => {
  describe("ca thường", () => {
    it.todo("mở '/dang-nhap' hiện LoginForm trạng thái idle, không có thanh điều hướng đáy");
    it.todo("tiêu đề tab là 'Đăng nhập · Kinetiq'");
    it.todo("gửi admin@kinetiq.local với mật khẩu đúng: nút 'Đang đăng nhập…' rồi chuyển về '/'");
    it.todo("mở '/dang-nhap?tiep=%2Fchi-so' rồi đăng nhập đúng thì chuyển về '/chi-so'");
    it.todo("đăng nhập lan.tran@kinetiq.local bằng mật khẩu tạm thì chuyển sang '/doi-mat-khau'");
    it.todo("đã đăng nhập mà mở '/dang-nhap' thì chuyển về '/'");
  });

  describe("sai mật khẩu và khoá", () => {
    it.todo("sai lần 1: khối đỏ 'Email hoặc mật khẩu không đúng.', con trỏ về ô mật khẩu, email giữ nguyên");
    it.todo("sai lần 4: thêm dòng 'Còn 1 lần thử trước khi tài khoản bị khoá 15 phút.'");
    it.todo("sai lần 5: 'Tài khoản tạm khoá do nhập sai nhiều lần. Thử lại sau 15 phút.' và nút Đăng nhập vô hiệu");
    it.todo("máy chủ trả retryAfterSeconds 690 thì hiện '12 phút' (làm tròn lên)");
    it.todo("hết thời gian khoá: hiện 'Đã hết thời gian khoá…', trạng thái về idle, nút Đăng nhập bấm được");
  });

  describe("ca biên", () => {
    it.todo("'/dang-nhap?ly-do=het-phien' hiện 'Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.'");
    it.todo("'/dang-nhap?ly-do=khac' không hiện thông báo phiên hết");
    it.todo("'/dang-nhap?tiep=%2F%2Fevil.example.com' đăng nhập đúng thì về '/', không ra trang ngoài");
    it.todo("PASSWORD_CHANGE_REQUIRED khi đăng nhập thì đọc lại phiên và chuyển sang '/doi-mat-khau'");
    it.todo("bấm nút passkey không gọi API, không đổi trạng thái");
    it.todo("khoảng đệm đáy dùng --safe-bottom, nút cuối không sát thanh Home ở 402×874 và 430×932");
  });

  describe("ca lỗi", () => {
    it.todo("mất mạng khi gửi: 'Bạn đang ngoại tuyến', nút Đăng nhập vẫn bấm được để thử lại");
    it.todo("trình duyệt báo offline trước khi gửi thì không gọi API, hiện ngay khối ngoại tuyến");
    it.todo("có mạng lại (sự kiện online) thì bỏ khối ngoại tuyến");
    it.todo("máy chủ 500: 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'");
  });
});
