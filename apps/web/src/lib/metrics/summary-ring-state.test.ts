import { describe, it } from "vitest";

describe("summaryRingState", () => {
  it.todo("không điểm khi đang học cho learning kèm số ngày đã có");
  it.todo("không điểm ngoài giai đoạn học cho unscored, không chip");
  it.todo("có điểm khi nền 7–13 ngày cho provisional");
  it.todo("có điểm khi nền đủ cho full");
});

describe("learningWithValue", () => {
  it.todo("có điểm và đang học cho learning để thẻ thêm chip Đang học cơ thể bạn (5/14 ngày)");
  it.todo("không điểm hoặc không còn học cho null");
});
