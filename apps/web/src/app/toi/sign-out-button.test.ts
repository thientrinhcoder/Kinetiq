import { describe, it } from "vitest";

describe("SignOutButton trong /toi", () => {
  describe("ca thường", () => {
    it.todo("hiện nút secondary 'Đăng xuất' toàn chiều rộng có biểu tượng LogOut");
    it.todo("bấm 'Đăng xuất' thì nút thành 'Đang đăng xuất…' và chặn bấm lặp");
    it.todo("đăng xuất xong chuyển về '/dang-nhap' không kèm tiep, Back không quay lại '/toi'");
    it.todo("sau khi đăng xuất, mở lại '/toi' thì bị chuyển về '/dang-nhap?tiep=%2Ftoi'");
  });
  describe("ca lỗi", () => {
    it.todo("mất mạng: hiện 'Bạn đang ngoại tuyến', vẫn ở '/toi', phiên giữ nguyên");
    it.todo("máy chủ 500: hiện 'Đã có lỗi xảy ra. Vui lòng thử lại sau.', bấm lại được");
    it.todo("máy chủ trả 401 vì phiên đã hết thì vẫn coi là đã đăng xuất và về '/dang-nhap'");
  });
});
