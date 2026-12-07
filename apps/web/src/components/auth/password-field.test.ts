import { describe, it } from "vitest";

describe("PasswordField", () => {
  describe("ca thường", () => {
    it.todo("mặc định type='password', nút cuối ô có nhãn 'Hiện mật khẩu' và aria-pressed=false");
    it.todo("bấm nút: type='text', nhãn đổi thành 'Ẩn mật khẩu', aria-pressed=true, biểu tượng EyeOff");
    it.todo("bấm lần nữa trở lại type='password' mà giữ nguyên giá trị đã gõ");
    it.todo("chạm nút hiện/ẩn chặn pointerdown nên ô vẫn giữ focus và bàn phím iOS không đóng");
    it.todo("có prop visible thì ô theo prop; bấm nút gọi onVisibleChange với giá trị đảo");
    it.todo("tắt autoCapitalize, autoCorrect, spellCheck để iOS không sửa mật khẩu");
  });
  describe("ca lỗi", () => {
    it.todo("error hiện dưới ô qua TextField, input aria-invalid='true'");
  });
  describe("trợ năng", () => {
    it.todo("nút hiện/ẩn 44×44, nằm trong khung ô cao 48px, không đè chữ");
    it.todo("disabled thì cả ô và nút hiện/ẩn đều vô hiệu");
  });
});
