import { describe, it } from "vitest";

describe("cardStateForAdd và cardStateForRemove", () => {
  it.todo("thêm bị huỷ thành add-cancelled, không hỗ trợ thành unsupported, mất mạng thành offline");
  it.todo("thêm lỗi khác (failed, unavailable, rejected) thành add-failed");
  it.todo("xoá mất mạng thành offline, lỗi khác thành delete-failed");
  it.todo("xoá bị rejected LAST_PASSKEY thành last-passkey, không phải delete-failed");
});

describe("PasskeySection", () => {
  describe("ca thường", () => {
    it.todo("đang tải danh sách: 'Đang tải passkey…' role='status'");
    it.todo("có hai passkey 'iPhone' và 'Mac': PasskeyCard liệt kê đủ, mỗi dòng chỉ hiện 'Thêm ngày 06/12/2026'");
    it.todo("chưa có passkey: 'Chưa có passkey nào' và nút 'Thêm passkey'");
    it.todo("bấm 'Thêm passkey' trên iPhone: gửi tên 'iPhone', nút 'Đang chờ passkey…', xong thì tải lại danh sách");
    it.todo("thêm xong gọi refresh() một lần để /api/me trả hasPasskey: true trong phiên");
    it.todo("xoá có xác nhận: bấm thùng rác, 'Xoá passkey', dòng biến mất và con trỏ về nút 'Thêm passkey'");
    it.todo("Admin xoá passkey cuối cùng được (còn mật khẩu): gọi refresh() để hasPasskey thành false");
    it.todo("Admin thấy mô tả 'Đăng nhập bằng Face ID hoặc Touch ID thay cho mật khẩu.' và xác nhận xoá nhắc 'Mật khẩu vẫn dùng bình thường.'");
    it.todo("member thấy mô tả 'Bạn đăng nhập Kinetiq bằng Face ID hoặc vân tay. Thêm passkey trên máy mới để dùng được ở đó.' và xác nhận xoá nhắc 'Hãy chắc là bạn còn passkey khác.', không nhắc mật khẩu");
  });
  describe("ca biên", () => {
    it.todo("trình duyệt không có WebAuthn: 'Thiết bị này chưa hỗ trợ passkey.' và nút thêm vô hiệu, danh sách vẫn hiện và vẫn xoá được");
    it.todo("dựng trên máy chủ coi như hỗ trợ để không lệch hydrate");
    it.todo("bấm 'Thêm passkey' hai lần liên tiếp chỉ mở một hộp thoại");
    it.todo("chế độ mock: danh sách rỗng và trạng thái unsupported");
  });
  describe("ca lỗi", () => {
    it.todo("người dùng huỷ hộp thoại: 'Đã huỷ thêm passkey.', danh sách giữ nguyên");
    it.todo("member xoá passkey cuối cùng, máy chủ trả 400 LAST_PASSKEY: 'Bạn cần giữ ít nhất một passkey để đăng nhập.' kèm gợi ý thêm passkey trên máy mới trước, dòng còn nguyên, hasPasskey vẫn true");
    it.todo("máy chủ từ chối đăng ký: 'Chưa thêm được passkey. Hãy thử lại sau ít phút.'");
    it.todo("xoá lỗi máy chủ: 'Chưa xoá được passkey. Hãy thử lại sau ít phút.', dòng còn nguyên");
    it.todo("navigator.onLine false khi bấm thêm hoặc xoá: khối ngoại tuyến, không gọi API");
    it.todo("tải danh sách lỗi 500: 'Chưa tải được danh sách passkey' với nút 'Thử lại'; bấm thì 'Đang thử lại…' rồi tải lại");
    it.todo("tải danh sách khi mất mạng: khối 'Bạn đang ngoại tuyến'");
    it.todo("rời trang khi đang tải danh sách thì không cập nhật state");
  });
});
