import { describe, it } from "vitest";

describe("sanitizeNextPath: chống open redirect cho ?tiep=", () => {
  describe("ca thường", () => {
    it.todo("'/chi-so' được nhận nguyên");
    it.todo("'/chi-so/giac-ngu?ngay=2026-12-06' giữ cả đường con và truy vấn");
    it.todo("'/' được nhận");
  });
  describe("ca biên và tấn công", () => {
    it.todo("'//evil.example.com' bị từ chối");
    it.todo("'/\\\\evil.example.com' (gạch chéo ngược) bị từ chối");
    it.todo("'https://evil.example.com' bị từ chối");
    it.todo("'javascript:alert(1)' bị từ chối");
    it.todo("'chi-so' không bắt đầu bằng '/' bị từ chối");
    it.todo("chuỗi rỗng, null hoặc undefined trả null");
    it.todo("đường có ký tự điều khiển như '/\\t/evil.example.com' bị từ chối");
    it.todo("'/dang-nhap?tiep=/toi' bị từ chối để không quay vòng về màn đăng nhập");
  });
});

describe("signInHref", () => {
  it.todo("'/chi-so' cho '/dang-nhap?tiep=%2Fchi-so'");
  it.todo("'/chi-so?ngay=2026-12-06' mã hoá cả truy vấn trong tiep");
  it.todo("'/' cho '/dang-nhap' không kèm tiep");
  it.todo("lý do het-phien thêm 'ly-do=het-phien'");
});

describe("isPublicPath", () => {
  it.todo("'/dang-nhap' là công khai");
  it.todo("'/moi' là công khai: thành viên mở link mời khi chưa đăng nhập");
  it.todo("'/moi/abc' không phải trang công khai; chỉ đúng '/moi' mới được");
  it.todo("'/offline' là công khai");
  it.todo("'/thu-dang-nhap', '/thu-pwa', '/thu-thanh-phan' là công khai");
  it.todo("'/', '/chi-so', '/toi', '/doi-mat-khau' cần đăng nhập");
  it.todo("'/thuoc' không bắt đầu bằng '/thu-' nên cần đăng nhập");
});

describe("needsPasskey", () => {
  it.todo("member chưa có passkey (hasPasskey false, mustChangePassword false) cần tạo passkey");
  it.todo("member đã có passkey không cần");
  it.todo("admin chưa có passkey không cần: Admin vẫn vào bằng mật khẩu (banner gợi ý ở /toi)");
  it.todo("member còn mustChangePassword (tài khoản cũ) không cần: đổi mật khẩu tạm ở '/doi-mat-khau' trước");
});

describe("resolveRoute: quyết định chặn tuyến", () => {
  describe("chưa đăng nhập", () => {
    it.todo("vào '/chi-so' chuyển về '/dang-nhap?tiep=%2Fchi-so'");
    it.todo("vào '/' chuyển về '/dang-nhap'");
    it.todo("vào '/doi-mat-khau' chuyển về màn đăng nhập kèm tiep");
    it.todo("vào '/thu-dang-nhap' vẫn hiện trang");
    it.todo("vào '/moi' vẫn hiện trang để mở link mời, không chuyển về '/dang-nhap'");
    it.todo("vào '/dang-nhap' hiện màn đăng nhập");
    it.todo("phiên vừa hết (expired) thì chuyển về màn đăng nhập kèm 'ly-do=het-phien'");
    it.todo("vừa bấm Đăng xuất (signed-out) thì chuyển về '/dang-nhap' không kèm tiep");
  });
  describe("đã đăng nhập", () => {
    it.todo("vào '/dang-nhap' chuyển về '/'");
    it.todo("vào '/dang-nhap?tiep=%2Fchi-so' chuyển về '/chi-so'");
    it.todo("vào '/dang-nhap?tiep=%2F%2Fevil.example.com' chuyển về '/' thay vì trang ngoài");
    it.todo("vào '/toi' hiện trang");
  });
  describe("needsPasskey (thành viên chưa có passkey)", () => {
    it.todo("vào '/' chuyển về '/moi'");
    it.todo("vào '/chi-so' chuyển về '/moi', không giữ đường cũ");
    it.todo("vào '/toi' chuyển về '/moi' để tạo passkey trước");
    it.todo("vào '/dang-nhap' chuyển về '/moi', bỏ qua tiep");
    it.todo("vào '/moi' hiện trang, không quay vòng");
    it.todo("vào '/thu-pwa' vẫn hiện trang công khai");
    it.todo("member đã có passkey vào '/' hiện trang bình thường");
    it.todo("admin chưa có passkey vào '/' hiện trang bình thường");
  });
  describe("mustChangePassword", () => {
    it.todo("vào '/' chuyển về '/doi-mat-khau'");
    it.todo("vào '/dang-nhap?tiep=%2Fchi-so' chuyển về '/doi-mat-khau', bỏ qua tiep");
    it.todo("vào '/doi-mat-khau' hiện trang, không quay vòng");
    it.todo("vào '/moi' vẫn hiện trang công khai");
    it.todo("mustChangePassword đi trước needsPasskey: member vừa chưa có passkey vừa còn mật khẩu tạm đi '/doi-mat-khau', không phải '/moi'");
    it.todo("vào '/thu-pwa' vẫn hiện trang công khai");
  });
  describe("chưa biết phiên", () => {
    it.todo("đang tải phiên ở trang cần đăng nhập thì chờ, không hiện nội dung");
    it.todo("đang tải phiên ở '/dang-nhap' vẫn hiện biểu mẫu");
    it.todo("mất mạng khi kiểm phiên ở trang cần đăng nhập thì hiện trạng thái ngoại tuyến có nút thử lại");
    it.todo("máy chủ lỗi khi kiểm phiên thì hiện trạng thái lỗi có nút thử lại, không chuyển về đăng nhập");
  });
});

describe("resolveRoute với '/quan-tri'", () => {
  it.todo("chưa đăng nhập: chuyển '/dang-nhap?tiep=%2Fquan-tri'");
  it.todo("đăng nhập xong từ '/dang-nhap?tiep=%2Fquan-tri' thì quay về '/quan-tri'");
  it.todo("tài khoản còn mustChangePassword: chuyển '/doi-mat-khau'");
  it.todo("Admin và member đều được hiện trang; phân quyền nằm ở màn /quan-tri");
  it.todo("'/quan-tri' không phải trang công khai (isPublicPath trả false)");
});
