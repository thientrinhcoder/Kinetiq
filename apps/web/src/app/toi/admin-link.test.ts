import { describe, it } from "vitest";

describe("AdminLink: lối vào '/quan-tri' trong '/toi'", () => {
  describe("ca thường", () => {
    it.todo("Admin thấy dòng 'Quản trị gia đình' với mô tả 'Thêm thành viên và xem tài khoản trong gia đình.'");
    it.todo("bấm dòng mở '/quan-tri'");
    it.todo("dòng nằm sau thẻ 'Hồ sơ và gia đình', trước khối Passkey");
  });
  describe("ca biên", () => {
    it.todo("vùng chạm của dòng cao ≥ 56 px (tối thiểu 44 pt) và rộng hết cột");
    it.todo("biểu tượng aria-hidden; trình đọc màn hình đọc 'Quản trị gia đình' trong nhóm 'Quản trị'");
  });
  describe("ca lỗi và phân quyền", () => {
    it.todo("member không thấy dòng 'Quản trị gia đình' và trang không có liên kết nào tới '/quan-tri'");
    it.todo("chưa có phiên (đang tải, ngoại tuyến) thì không vẽ dòng");
  });
});
