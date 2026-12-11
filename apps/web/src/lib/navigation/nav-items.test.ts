import { describe, it } from "vitest";

describe("NAV_ITEMS", () => {
  it.todo("có đúng năm mục theo thứ tự Hôm nay, Chỉ số, Trợ lý, Nhật ký, Tôi");
  it.todo("đường dẫn lần lượt là /, /chi-so, /tro-ly, /nhat-ky, /toi");
  it.todo("mỗi mục có nhãn chữ tiếng Việt không rỗng, không chỉ dựa vào biểu tượng");
});

describe("getActiveNavHref", () => {
  describe("ca thường", () => {
    it.todo("'/' trả về '/' (Hôm nay)");
    it.todo("'/chi-so' trả về '/chi-so'");
    it.todo("'/tro-ly', '/nhat-ky', '/toi' trả về chính mục đó");
  });

  describe("trang con và ca biên", () => {
    it.todo("'/chi-so/giac-ngu' trả về '/chi-so', không trả về '/'");
    it.todo("'/chi-so/giac-ngu/2026-11-14' (nhiều cấp) vẫn trả về '/chi-so'");
    it.todo("dấu gạch chéo cuối '/chi-so/' vẫn trả về '/chi-so'");
    it.todo("'/' chỉ khớp chính xác: '/chi-so' không làm mục Hôm nay sáng");
    it.todo("tiền tố trùng một phần như '/chi-sounds' hay '/toi-uu' không khớp mục nào");
    it.todo("màn giải thích điểm '/diem/2026-12-01/hoi-phuc' và '/diem/2026-12-01/strain?mau=thap' làm mục Hôm nay sáng");
    it.todo("'/diem' không có ngày và '/diemx/…' không khớp mục nào");
    it.todo("bỏ qua chuỗi truy vấn và hash: '/nhat-ky?ngay=2026-11-14#dem' trả về '/nhat-ky'");
  });

  describe("ca lỗi", () => {
    it.todo("đường dẫn không thuộc năm tuyến như '/cai-dat-an' trả về null, không mục nào sáng");
    it.todo("chuỗi rỗng trả về null");
    it.todo("pathname null (lúc chưa có router) trả về null, không ném lỗi");
  });
});

describe("thanh điều hướng đáy", () => {
  it.todo("mục đang chọn có aria-current=\"page\", các mục khác không có thuộc tính này");
  it.todo("ở /chi-so/giac-ngu mục Chỉ số mang aria-current=\"page\"");
  it.todo("mục đang chọn khác mục thường cả bằng độ đậm chữ và vạch chỉ báo, không chỉ bằng màu");
  it.todo("mỗi mục có vùng chạm tối thiểu 44×44 pt");
  it.todo("thanh đáy cao --tabbar-height cộng safe-area-inset-bottom");
  it.todo("thanh đáy có nhãn 'Điều hướng chính' cho trình đọc màn hình, biểu tượng aria-hidden");
  it.todo("prefers-reduced-motion: reduce tắt hiệu ứng chuyển màu của mục");
  it.todo("trên màn rộng thanh đáy giới hạn trong cột 480px, căn giữa");
});
