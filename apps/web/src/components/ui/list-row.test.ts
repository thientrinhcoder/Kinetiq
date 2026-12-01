import { describe, it } from "vitest";

describe("ListRow", () => {
  describe("ca thường", () => {
    it.todo("có href thì render Link, có onClick thì render button type='button', không có thì div");
    it.todo("dòng bấm được có mũi tên ChevronRight; dòng tĩnh không có");
    it.todo("value như '58 ms' dùng font-numeric tabular-nums");
    it.todo("cao tối thiểu 56px nên vượt vùng chạm 44px");
  });
  describe("trạng thái", () => {
    it.todo("nhấn đổi nền surface-pressed, không thu nhỏ vì dòng nằm sát nhau; demoState='pressed' vẽ tĩnh");
    it.todo("focus vẽ outline vào trong (-outline-offset-2) để không bị ListGroup cắt");
    it.todo("disabled chỉ áp dụng cho bản button; chữ text-subtle, không thu khi nhấn");
  });
  describe("ca biên", () => {
    it.todo("tiêu đề dài xuống dòng, giá trị và mũi tên không bị đẩy ra ngoài");
    it.todo("có cả value lẫn trailing thì hai phần xếp chồng bên phải");
    it.todo("kiểu không cho truyền cả href lẫn onClick cùng lúc");
  });
  describe("trợ năng", () => {
    it.todo("biểu tượng trái và mũi tên aria-hidden");
    it.todo("tên đọc của dòng gồm tiêu đề, mô tả và giá trị theo thứ tự hiển thị");
  });
});

describe("ListGroup", () => {
  it.todo("render ul có aria-label khi truyền label");
  it.todo("đường kẻ giữa các dòng dùng màu border");
});
