import { describe, it } from "vitest";

describe("/thu-diem-dai", () => {
  it.todo("trả 200, có đúng một h1 'Dải điểm' và robots noindex");
  it.todo("mở được khi chưa đăng nhập (đường /thu-*) và không nằm trong thanh điều hướng đáy");
  it.todo("thẻ Hồi phục hiện 0 và 33 'Cần nghỉ ngơi', 34 và 66 'Hồi phục vừa', 67 và 100 'Hồi phục tốt'");
  it.todo("thẻ Giấc ngủ hiện 69 'Thiếu', 70 và 84 'Đủ', 85 và 100 'Tối ưu'");
  it.todo("thẻ Strain hiện '5,9' Ít vận động, '6,0' Nhẹ, '10,0' Vừa, '14,0' Cao, '18,0' và '21,0' Rất cao");
  it.todo("giá trị lẻ ghi 'làm tròn': 66,5 → 67 xanh, 84,5 → 85 Tối ưu, 9,96 → 10,0 Vừa");
  it.todo("giá trị thiếu hiện '—' và chip 'Chưa có điểm'");
  it.todo("mọi chip dải có biểu tượng và chữ; không có dải nào chỉ phân biệt bằng màu");
  it.todo("không cuộn ngang ở 402×874 và 430×932");
});
