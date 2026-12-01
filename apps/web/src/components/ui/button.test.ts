import { describe, it } from "vitest";

describe("Button", () => {
  describe("ca thường", () => {
    it.todo("mặc định là variant 'primary', size 'default', type='button' để không vô tình gửi biểu mẫu");
    it.todo("variant 'primary' dùng bg-action text-on-action; 'secondary' có viền border-strong; 'ghost' nền trong suốt; 'danger' chữ danger trên recovery-low-soft");
    it.todo("size 'default' cao 48px (h-12), size 'sm' cao đúng 44px (h-touch) nên vùng chạm không dưới 44×44");
    it.todo("prop icon hiện trước chữ và biểu tượng không nhận sự kiện con trỏ");
    it.todo("className truyền vào được gộp bằng cn, lớp sau thắng lớp trước");
  });
  describe("trạng thái", () => {
    it.todo("nhấn: có active:scale-(--press-scale) và đổi nền theo biến thể");
    it.todo("focus bàn phím: focus-visible vẽ outline 2px màu focus, cách mép 2px");
    it.todo("demoState='pressed' và 'focus' đặt data-demo-state để trang trưng bày vẽ tĩnh");
    it.todo("vô hiệu: thuộc tính disabled, nền surface-raised, chữ text-subtle, không dùng opacity");
    it.todo("vô hiệu không thu nhỏ khi nhấn (disabled:active:scale-100)");
  });
  describe("đang xử lý", () => {
    it.todo("loading đặt aria-busy='true' và aria-disabled='true' nhưng không đặt disabled để giữ focus");
    it.todo("loading thay biểu tượng bằng Spinner và hiện loadingText nếu có, ví dụ 'Đang đồng bộ…'");
    it.todo("loading không có loadingText thì giữ nguyên chữ nút");
    it.todo("bấm khi đang loading không gọi onClick và chặn gửi biểu mẫu");
  });
  describe("ca biên", () => {
    it.todo("chữ dài như 'Kiểm tra kết nối Garmin' không làm nút tràn khung 370px khi đặt w-full");
    it.todo("buttonVariants dùng được trong thành phần máy chủ để tô Link như nút");
  });
  describe("trợ năng", () => {
    it.todo("nút chỉ có chữ được đọc đúng tên bằng chữ hiển thị");
    it.todo("Spinner luôn aria-hidden, trạng thái được nói bằng chữ và aria-busy");
    it.todo("khi prefers-reduced-motion, Spinner đứng yên và nút không thu nhỏ khi nhấn");
  });
});
