import { describe, it } from "vitest";

describe("ChoiceGroup", () => {
  describe("ca thường", () => {
    it.todo("là fieldset có legend hiển thị; mỗi lựa chọn là input radio thật cùng name trong label");
    it.todo("mỗi lựa chọn cao tối thiểu 48px và bấm vào cả hàng đổi lựa chọn");
    it.todo("lựa chọn đang chọn vẽ chấm text trong vòng 20px; chưa chọn chỉ có viền border-strong");
    it.todo("mũi tên lên xuống đổi lựa chọn và gọi onChange");
    it.todo("details của lựa chọn đang chọn hiện ngay dưới nó, thụt vào, trong cùng fieldset");
  });
  describe("ca biên", () => {
    it.todo("đổi sang lựa chọn khác thì details của lựa chọn cũ biến mất khỏi DOM");
    it.todo("readOnly: bấm không đổi lựa chọn, không gọi onChange, không đổi màu");
    it.todo("disabled: cả nhóm chữ text-subtle và không bấm được");
    it.todo("focus bàn phím vẽ vòng focus vào trong quanh cả hàng");
  });
  describe("ca lỗi", () => {
    it.todo("có error thì hiện biểu tượng và chữ lỗi, aria-describedby của fieldset trỏ tới lỗi trước gợi ý");
  });
});
