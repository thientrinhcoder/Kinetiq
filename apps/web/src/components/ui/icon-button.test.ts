import { describe, it } from "vitest";

describe("IconButton", () => {
  describe("ca thường", () => {
    it.todo("prop label bắt buộc ở mức kiểu; thiếu label thì typecheck báo lỗi");
    it.todo("label được đặt vào aria-label và title của button");
    it.todo("kích thước luôn 44×44 (size-touch), bo tròn hoàn toàn");
    it.todo("mặc định variant 'ghost'; có thêm 'secondary' có viền và 'primary' nền action");
  });
  describe("trạng thái", () => {
    it.todo("nhấn đổi nền sang surface-pressed (ghost, secondary) hoặc text-muted (primary) và thu 0,97");
    it.todo("focus bàn phím vẽ outline 2px màu focus");
    it.todo("vô hiệu: biểu tượng chuyển text-subtle, không giảm opacity");
    it.todo("loading thay biểu tượng bằng Spinner, đặt aria-busy và không gọi onClick");
  });
  describe("trợ năng", () => {
    it.todo("biểu tượng bên trong luôn aria-hidden để trình đọc chỉ đọc label");
    it.todo("không truyền được aria-label trực tiếp, chỉ qua label, tránh hai nguồn tên");
  });
});
