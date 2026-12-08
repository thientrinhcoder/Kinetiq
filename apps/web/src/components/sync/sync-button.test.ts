import { describe, it } from "vitest";

describe("SyncButton", () => {
  describe("idle", () => {
    it.todo("hiện 'Cập nhật lúc 14:02' và nút phụ 'Đồng bộ ngay' có biểu tượng RefreshCw; bấm gọi onSync một lần");
    it.todo("lastSucceededAt null: hiện 'Chưa đồng bộ lần nào', nút vẫn bấm được");
    it.todo("lastSucceededAt ở ngày khác: hiện 'Cập nhật lúc 22:45, 07/12/2026'");
  });
  describe("running", () => {
    it.todo("nút 'Đang đồng bộ…' có vòng xoay, aria-busy, chặn bấm lặp nhưng giữ focus");
    it.todo("dòng trạng thái giữ 'Cập nhật lúc 14:02' của dữ liệu đang hiện");
    it.todo("vùng sống đọc 'Đang đồng bộ dữ liệu Garmin…'");
  });
  describe("cooldown", () => {
    it.todo("retryAfterSec 252: nút 'Thử lại sau 04:12' có biểu tượng đồng hồ, aria-disabled, bấm không gọi onSync");
    it.todo("số đếm lùi mỗi giây 04:12 → 04:11, chữ số tabular-nums nên nút không đổi bề rộng");
    it.todo("có dòng phụ 'Đồng bộ thủ công cách nhau 5 phút.'");
    it.todo("vùng sống đọc một lần 'Bạn vừa đồng bộ. Có thể đồng bộ lại sau 4 phút 12 giây.', không đọc từng nhịp đếm");
    it.todo("về 00:00: gọi onCooldownEnd một lần, nút trở lại 'Đồng bộ ngay' bấm được, vùng sống đọc 'Đã có thể đồng bộ lại.'");
    it.todo("nút đang focus khi chuyển running → cooldown thì vẫn giữ focus (aria-disabled, không dùng disabled)");
  });
  describe("failed", () => {
    it.todo("hiện khối lỗi role='alert' tiêu đề 'Chưa đồng bộ được' và lời từ máy chủ, biểu tượng chấm than (không chỉ dựa vào màu đỏ)");
    it.todo("nút đổi thành 'Thử lại', bấm gọi onSync");
    it.todo("có retryAfterSec > 0: nút 'Thử lại sau 03:45' aria-disabled tới khi hết giờ rồi thành 'Thử lại'");
    it.todo("lần thử lại thất bại tiếp: khối lỗi được chèn lại sau running nên trình đọc màn hình đọc lại");
  });
  describe("bố cục và trợ năng", () => {
    it.todo("mọi nút cao ≥ 44px, rộng ≥ 44px");
    it.todo("không cuộn ngang ở 402×874 và 430×932, kể cả dòng 'Cập nhật lúc 22:45, 07/12/2026' với nút 'Thử lại sau 04:12'");
    it.todo("giảm chuyển động: vòng xoay đứng yên, chữ 'Đang đồng bộ…' vẫn mang trạng thái");
    it.todo("không gọi fetch hay API nào");
  });
});
