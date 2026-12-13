import { describe, it } from "vitest";

describe("SelectField", () => {
  describe("ca thường", () => {
    it.todo("label nối với select qua htmlFor và id tự sinh bằng useId");
    it.todo("ô cao 48px, chữ 16px, viền border-strong, mũi tên ChevronDown aria-hidden bên phải");
    it.todo("children là các option; đổi lựa chọn gọi onChange với giá trị mới");
    it.todo("required thêm chữ '(bắt buộc)' vào nhãn");
  });
  describe("ca biên", () => {
    it.todo("vô hiệu: chữ và nhãn text-subtle, viền border, không bấm được");
    it.todo("nhãn rất dài không đẩy mũi tên ra ngoài ô (đệm phải đủ cho biểu tượng)");
  });
  describe("ca lỗi", () => {
    it.todo("có error thì select aria-invalid='true', viền danger, biểu tượng và chữ lỗi");
    it.todo("aria-describedby trỏ tới cả lỗi và gợi ý, lỗi đứng trước");
  });
});
