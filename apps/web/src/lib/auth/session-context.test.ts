import { describe, it } from "vitest";

describe("SessionProvider và AuthGate", () => {
  describe("ca thường", () => {
    it.todo("mở app lần đầu gọi getSession đúng một lần");
    it.todo("trang cần đăng nhập hiện 'Đang kiểm tra phiên đăng nhập…' cho tới khi có kết quả");
    it.todo("đăng nhập thành công cập nhật phiên và AuthGate chuyển tới tiep hoặc '/'");
    it.todo("signOut thành công đặt phiên signed-out và chuyển về '/dang-nhap'");
    it.todo("chuyển hướng dùng router.replace nên nút Back không quay lại trang bị chặn");
  });
  describe("ca biên", () => {
    it.todo("app quay về từ nền (visibilitychange) thì kiểm lại phiên");
    it.todo("đang đăng nhập mà kiểm lại thấy anonymous thì phiên thành expired và màn đăng nhập hiện 'Phiên đăng nhập đã hết…'");
    it.todo("trang /thu-* hiện ngay khi chưa có kết quả kiểm phiên");
  });
  describe("ca lỗi", () => {
    it.todo("mất mạng khi kiểm phiên: hiện 'Bạn đang ngoại tuyến', bấm 'Thử lại' kiểm lại phiên");
    it.todo("máy chủ lỗi khi kiểm phiên: hiện trạng thái lỗi, không đá người dùng về màn đăng nhập");
    it.todo("đăng xuất khi mất mạng: giữ phiên, nút đăng xuất báo ngoại tuyến");
    it.todo("service worker trả trang /offline cho '/chi-so' khi mất mạng: AuthGate dựng trang ngoại tuyến như máy chủ, không lỗi hydrate React #418");
    it.todo("có mạng lại, bấm 'Thử lại' của trang ngoại tuyến đang mang địa chỉ '/chi-so' thì tải lại và hiện nội dung '/chi-so'");
    it.todo("đang ở '/toi', cookie phiên bị xoá rồi quay lại tab: chuyển tới '/dang-nhap?tiep=%2Ftoi&ly-do=het-phien' và hiện 'Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.'");
  });
});
