import { describe, it } from "vitest";

describe("useCountdown", () => {
  it.todo("lần dựng đầu trả đúng tổng số giây, không chờ nhịp đồng hồ đầu tiên");
  it.todo("giảm 1 mỗi giây theo đồng hồ máy (Date.now), không cộng dồn setInterval");
  it.todo("tính lại ngay khi app quay về từ nền (visibilitychange), vì iOS dừng bộ hẹn giờ của PWA ở nền");
  it.todo("về 0 thì gọi onEnd đúng một lần và dừng bộ hẹn giờ");
  it.todo("nhận đối tượng nguồn mới thì bắt đầu lại từ tổng mới; cùng tham chiếu thì không bắt đầu lại");
  it.todo("tổng không có hoặc ≤ 0 thì trả 0, không tạo bộ hẹn giờ");
  it.todo("gỡ thành phần thì xoá bộ hẹn giờ và bỏ nghe visibilitychange");
});
