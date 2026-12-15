import { describe, it } from "vitest";

describe("HabitImpactsController", () => {
  it.todo("GET /api/me/journal/habit-impacts trả 200 { windowDays: 90, from, to, items }, mỗi mục có withCount, withoutCount");
  it.todo("mục có 3 lần ghi trả status insufficient ở cả ba chỉ số, không có delta");
  it.todo("mục riêng tư không có trong danh sách");
  it.todo("lỗi: không có phiên đăng nhập thì 401");
  it.todo("lỗi: đang dùng mật khẩu tạm thì 403 PASSWORD_CHANGE_REQUIRED");
  it.todo("biên: query mang userId của người khác bị bỏ qua, vẫn chỉ trả thói quen của người gọi");
});
