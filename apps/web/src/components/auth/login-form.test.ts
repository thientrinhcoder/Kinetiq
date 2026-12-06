import { describe, it } from "vitest";

describe("LoginForm", () => {
  describe("ca thường", () => {
    it.todo("hiện dấu Kinetiq, h1 'Đăng nhập', ô Email, ô Mật khẩu, nút 'Đăng nhập', nút 'Đăng nhập bằng passkey'");
    it.todo("có dòng 'Quên mật khẩu? Nhờ Admin đặt lại cho bạn.'");
    it.todo("ô email có type='email', inputMode='email', autocomplete='username webauthn', enterKeyHint='next'");
    it.todo("ô mật khẩu có autocomplete='current-password', enterKeyHint='go'");
    it.todo("Enter ở ô email chuyển con trỏ sang ô mật khẩu, không gửi biểu mẫu");
    it.todo("gửi với 'lan.nguyen@gmail.com ' gọi onSubmit với email đã bỏ khoảng trắng và mật khẩu nguyên văn");
    it.todo("bấm nút passkey gọi onPasskey");
    it.todo("headingLevel=2 đổi tiêu đề thành h2 cho trang thử");
  });
  describe("trạng thái", () => {
    it.todo("submitting: nút 'Đang đăng nhập…' có aria-busy, chặn gửi lặp; nút passkey vô hiệu");
    it.todo("passkey-pending: nút passkey 'Đang chờ passkey…', nút đăng nhập vô hiệu");
    it.todo("invalid-credentials: thông báo role='alert' 'Email hoặc mật khẩu không đúng.' không chỉ ra ô nào sai");
    it.todo("invalid-credentials với attemptsLeft=1: thêm dòng 'Còn 1 lần thử trước khi tài khoản bị khoá 15 phút.' và biểu tượng tam giác");
    it.todo("locked 690 giây: 'Tài khoản tạm khoá do nhập sai nhiều lần. Thử lại sau 12 phút.' và nút đăng nhập vô hiệu");
    it.todo("locked: số phút giảm theo đồng hồ, tính lại khi app quay về từ nền (visibilitychange)");
    it.todo("locked về 0: gọi onLockExpired đúng một lần, nút đăng nhập dùng lại được, hiện 'Đã hết thời gian khoá…'");
    it.todo("passkey-cancelled: thông báo 'Đã huỷ đăng nhập bằng passkey.' role='status'");
    it.todo("passkey-unsupported: thông báo 'Thiết bị này chưa hỗ trợ passkey. Hãy đăng nhập bằng mật khẩu.' và nút passkey vô hiệu");
    it.todo("offline: thông báo 'Bạn đang ngoại tuyến' kèm biểu tượng WifiOff, vẫn cho bấm 'Đăng nhập' để thử lại");
    it.todo("unavailable: thông báo role='alert' 'Đã có lỗi xảy ra. Vui lòng thử lại sau.', vẫn cho bấm 'Đăng nhập'");
    it.todo("session-expired: thông báo 'Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.'");
  });
  describe("ca lỗi phía giao diện", () => {
    it.todo("email trống: lỗi 'Nhập email của bạn.' dưới ô, con trỏ về ô email, không gọi onSubmit");
    it.todo("mật khẩu trống: lỗi 'Nhập mật khẩu.', con trỏ về ô mật khẩu");
    it.todo("gõ lại vào ô có lỗi thì lỗi của ô đó biến mất");
  });
  describe("focus và trợ năng", () => {
    it.todo("state đổi sang invalid-credentials sau khi gửi: con trỏ về ô mật khẩu và chọn sẵn chữ");
    it.todo("mở trang ở sẵn trạng thái lỗi thì không giành focus (useOnStateChange bỏ qua lần dựng đầu)");
    it.todo("form có aria-labelledby trỏ tới tiêu đề và aria-busy khi đang gửi");
    it.todo("đường kẻ 'hoặc' aria-hidden; mọi nút cao ≥ 44px");
    it.todo("không cuộn ngang ở 402×874 và 430×932");
  });
});
