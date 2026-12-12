import { describe, it } from "vitest";

describe("loginStateForFailure", () => {
  it.todo("INVALID_CREDENTIALS attemptsRemaining 3 thành { kind: 'invalid-credentials', attemptsLeft: 3 }");
  it.todo("INVALID_CREDENTIALS attemptsRemaining 1 thành attemptsLeft 1 để hiện 'Còn 1 lần thử…'");
  it.todo("INVALID_CREDENTIALS không có attemptsRemaining thành invalid-credentials không kèm attemptsLeft");
  it.todo("ACCOUNT_LOCKED retryAfterSeconds 690 thành { kind: 'locked', retryAfterSeconds: 690 }");
  it.todo("offline thành { kind: 'offline' }");
  it.todo("unavailable và mã lạ như FORBIDDEN thành { kind: 'unavailable' }");
});

describe("loginStateForPasskey", () => {
  it.todo("cancelled thành { kind: 'passkey-cancelled' }");
  it.todo("unsupported thành { kind: 'passkey-unsupported' }");
  it.todo("offline thành { kind: 'offline' }");
  it.todo("failed, unavailable và rejected thành { kind: 'unavailable' }, không bao giờ là invalid-credentials");
});

describe("màn /dang-nhap", () => {
  describe("ca thường", () => {
    it.todo("mở '/dang-nhap' hiện LoginForm trạng thái idle với 'Đăng nhập bằng passkey' là nút chính và 'Đăng nhập bằng mật khẩu' bên dưới, không có thanh điều hướng đáy");
    it.todo("tiêu đề tab là 'Đăng nhập · Kinetiq'");
    it.todo("Admin gửi admin@kinetiq.local với mật khẩu đúng bằng 'Đăng nhập bằng mật khẩu': nút 'Đang đăng nhập…' rồi chuyển về '/'");
    it.todo("mở '/dang-nhap?tiep=%2Fchi-so' rồi đăng nhập đúng thì chuyển về '/chi-so'");
    it.todo("tài khoản cũ lan.tran@kinetiq.local còn mật khẩu tạm đăng nhập thì chuyển sang '/doi-mat-khau'");
    it.todo("thành viên mới tạo (hasPasskey false) không có mật khẩu: đăng nhập bằng mật khẩu nhận 'Email hoặc mật khẩu không đúng.', không lộ rằng tài khoản chưa có mật khẩu");
    it.todo("thành viên chưa có passkey mà đã có phiên (vừa mở link mời) mở '/dang-nhap' thì chuyển sang '/moi' thay vì '/'");
    it.todo("đã đăng nhập mà mở '/dang-nhap' thì chuyển về '/'");
  });

  describe("sai mật khẩu và khoá", () => {
    it.todo("sai lần 1: khối đỏ 'Email hoặc mật khẩu không đúng.', con trỏ về ô mật khẩu, email giữ nguyên");
    it.todo("sai lần 4: thêm dòng 'Còn 1 lần thử trước khi tài khoản bị khoá 15 phút.'");
    it.todo("sai lần 5: 'Tài khoản tạm khoá do nhập sai nhiều lần. Thử lại sau 15 phút.' và nút 'Đăng nhập bằng mật khẩu' vô hiệu");
    it.todo("máy chủ trả retryAfterSeconds 690 thì hiện '12 phút' (làm tròn lên)");
    it.todo("hết thời gian khoá: hiện 'Đã hết thời gian khoá. Bạn có thể đăng nhập lại.', nút 'Đăng nhập bằng mật khẩu' bấm được, không về idle khiến thông báo biến mất");
    it.todo("hết khoá rồi gửi lại: thông báo hết khoá được thay bằng kết quả lần gửi mới");
  });

  describe("ca biên", () => {
    it.todo("'/dang-nhap?ly-do=het-phien' hiện 'Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.'");
    it.todo("'/dang-nhap?ly-do=khac' không hiện thông báo phiên hết");
    it.todo("'/dang-nhap?tiep=%2F%2Fevil.example.com' đăng nhập đúng thì về '/', không ra trang ngoài");
    it.todo("PASSWORD_CHANGE_REQUIRED khi đăng nhập thì đọc lại phiên và chuyển sang '/doi-mat-khau'");
    it.todo("khoảng đệm đáy dùng --safe-bottom, nút cuối không sát thanh Home ở 402×874 và 430×932");
  });

  describe("ca lỗi", () => {
    it.todo("mất mạng khi gửi: 'Bạn đang ngoại tuyến', nút 'Đăng nhập bằng mật khẩu' vẫn bấm được để thử lại");
    it.todo("trình duyệt báo offline trước khi gửi thì không gọi API, hiện ngay khối ngoại tuyến");
    it.todo("có mạng lại (sự kiện online) thì bỏ khối ngoại tuyến");
    it.todo("máy chủ 500: 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'");
  });

  describe("đăng nhập bằng passkey", () => {
    it.todo("bấm 'Đăng nhập bằng passkey': nút 'Đang chờ passkey…', nút 'Đăng nhập bằng mật khẩu' vô hiệu, mở hộp thoại hệ thống");
    it.todo("chọn passkey hợp lệ: gọi GET /api/me một lần rồi chuyển về '/'");
    it.todo("mở '/dang-nhap?tiep=%2Fchi-so' rồi đăng nhập passkey thì chuyển về '/chi-so'");
    it.todo("passkey của người có mustChangePassword thì chuyển sang '/doi-mat-khau'");
    it.todo("tài khoản đang khoá vì sai mật khẩu 5 lần vẫn đăng nhập passkey được");
    it.todo("thành viên sau khi đổi máy: dùng link mời mới tạo passkey ở '/moi', rồi đăng nhập passkey ở '/dang-nhap' như bình thường");
    it.todo("huỷ hộp thoại: 'Đã huỷ đăng nhập bằng passkey.', nút passkey bấm lại được");
    it.todo("trình duyệt không có WebAuthn: 'Thiết bị này chưa hỗ trợ passkey. Hãy đăng nhập bằng mật khẩu.' và nút passkey vô hiệu");
    it.todo("chế độ mock: bấm nút passkey hiện trạng thái passkey-unsupported, không gọi API");
    it.todo("navigator.onLine false khi bấm: khối ngoại tuyến, không mở hộp thoại");
    it.todo("máy chủ từ chối xác minh (passkey đã bị xoá): 'Đã có lỗi xảy ra. Vui lòng thử lại sau.'");
    it.todo("xác minh xong nhưng GET /api/me lỗi mạng: khối ngoại tuyến, không chuyển trang");
  });

  describe("gợi ý passkey trong ô email (conditional UI)", () => {
    it.todo("ô email có autocomplete 'username webauthn'");
    it.todo("trình duyệt hỗ trợ conditional mediation: mở yêu cầu nền mediation 'conditional' khi vào trang");
    it.todo("không hỗ trợ conditional mediation: không gọi generate-authenticate-options khi vào trang");
    it.todo("chọn passkey từ gợi ý: đăng nhập và chuyển hướng như bấm nút");
    it.todo("bấm nút passkey: huỷ yêu cầu nền và chờ nó kết thúc trước khi mở hộp thoại, không có lỗi 'request already pending'");
    it.todo("huỷ hộp thoại từ nút: mở lại yêu cầu nền để lần chạm ô email sau vẫn có gợi ý");
    it.todo("rời trang: huỷ yêu cầu nền, kết quả về sau không đổi state");
    it.todo("yêu cầu nền thất bại (xác minh khuôn mặt không đạt): hiện thông báo, không tự mở lại yêu cầu nền để tránh lặp");
    it.todo("yêu cầu nền bị huỷ không hiện thông báo 'Đã huỷ đăng nhập bằng passkey.'");
    it.todo("yêu cầu nền bị trình duyệt từ chối NotSupportedError (không có authenticator nền tảng): không hiện 'Thiết bị này chưa hỗ trợ passkey…', nút passkey vẫn bấm được");
    it.todo("'/dang-nhap?tiep=%2Ftoi&ly-do=het-phien' khi gợi ý nền bị từ chối vẫn giữ 'Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.'");
  });
});

describe("không có lối đăng ký công khai", () => {
  it.todo("màn '/dang-nhap' không có liên kết hay nút nào chứa chữ 'Đăng ký' hoặc 'Tạo tài khoản'");
  it.todo("chỉ có dòng 'Đổi máy hoặc mất passkey? Nhờ Admin tạo link mời mới cho bạn.' để lấy lại quyền vào, không có liên kết 'Quên mật khẩu'");
  it.todo("không có liên kết tới '/dang-ky' hay '/api/auth/sign-up'");
});
