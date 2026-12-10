import { describe, it } from "vitest";

describe("handler history-backfill", () => {
  it.todo("đăng ký với localConcurrency 3: ba người kết nối cùng lúc được nạp song song, người thứ tư chờ một chỗ trống");
  it.todo("hai job của cùng một người không bao giờ chạy cùng lúc (id cố định <user>:garmin:backfill)");
  it.todo("job { userId, source: garmin } chạy runHistoryBackfill với database của worker và hoàn tất khi tiến độ done");
  it.todo("HANDLERS có history-backfill; worker kiểm hàng đợi history-backfill tồn tại trước khi work");
  it.todo("biên: tiến độ đã done thì job hoàn tất ngay, không gọi nguồn");
  it.todo("biên: worker bị SIGKILL giữa khúc 2 thì heartbeat dừng, pg-boss thử lại job và job tiếp từ khúc 2");
  it.todo("lỗi: khúc lỗi thì ném 'Nạp lịch sử dừng ở 7/28 ngày: …' để pg-boss thử lại, log không chứa key hay token");
  it.todo("lỗi: hết 5 lần thử thì job failed; kết nối lại thành công thì API retry đúng job đó");
});
