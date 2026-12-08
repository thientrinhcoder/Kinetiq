import { describe, it } from "vitest";

describe("worker: tiến trình chính", () => {
  it.todo("startWorker khởi động boss, kiểm hàng đợi rồi đăng ký handler cho sync-user (ưu tiên job thủ công) và recompute-scores");
  it.todo("handler mặc định ném 'chưa có handler' để job ở trạng thái failed, không lặng lẽ đánh dấu xong");
  it.todo("SIGTERM: ngừng lấy job, chờ job đang chạy tối đa 30 giây, đóng pool rồi thoát mã 0");
  it.todo("stop() gọi hai lần chỉ tắt boss một lần");
  it.todo("lỗi: thiếu KINETIQ_DATABASE_URL thì thoát mã 1 với thông báo tiếng Việt");
  it.todo("lỗi: schema pgboss chưa cài hoặc thiếu hàng đợi thì thoát mã 1 và chỉ lệnh queue:migrate");
});
