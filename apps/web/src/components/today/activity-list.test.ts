import { describe, it } from "vitest";

describe("ActivityList", () => {
  it.todo("sắp theo startAt; dòng 'Chạy bộ · 06:10 · 45p' và giá trị Strain '11,4' kèm chữ 'Strain'");
  it.todo("tiêu đề lấy name, không có name thì nhãn loại; loại lạ → 'Buổi tập' với biểu tượng Timer");
  it.todo("strain null → '—' màu text-subtle; câu đọc 'chưa có điểm Strain'");
  it.todo("activities rỗng → một dòng 'Chưa có hoạt động'; hôm nay và ngày cũ có mô tả khác nhau");
  it.todo("mỗi buổi là một li trong ul có aria-label; biểu tượng aria-hidden");
});
