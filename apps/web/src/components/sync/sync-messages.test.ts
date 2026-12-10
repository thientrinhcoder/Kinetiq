import { describe, it } from "vitest";

describe("describeLastSync", () => {
  it.todo("thành công trong cùng ngày giờ Việt Nam: 'Cập nhật lúc 14:02'");
  it.todo("thành công ở ngày khác: 'Cập nhật lúc 22:45, 07/12/2026'");
  it.todo("so ngày theo Asia/Ho_Chi_Minh: 23:30 giờ VN hôm qua (16:30Z) vẫn là ngày khác dù cùng ngày UTC");
  it.todo("null → 'Chưa đồng bộ lần nào'; chuỗi ISO hỏng → 'Chưa đồng bộ lần nào'");
});

describe("syncAnnouncement", () => {
  it.todo("sang running: 'Đang đồng bộ dữ liệu Garmin…'");
  it.todo("running → idle: 'Đồng bộ xong. Cập nhật lúc 14:05.'");
  it.todo("sang cooldown 252 giây: 'Bạn vừa đồng bộ. Có thể đồng bộ lại sau 4 phút 12 giây.'");
  it.todo("cooldown hết giờ → idle: 'Đã có thể đồng bộ lại.'");
  it.todo("sang failed: chuỗi rỗng, vì khối lỗi role='alert' tự đọc");
  it.todo("không nhắc mã lỗi thô hay chữ tiếng Anh");
});
