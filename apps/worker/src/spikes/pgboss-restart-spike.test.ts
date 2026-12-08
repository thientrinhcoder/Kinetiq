import { describe, it } from "vitest";

describe("spike #43: pg-boss khởi động lại không chạy trùng", () => {
  it.todo("cron '* * * * *' tz Asia/Ho_Chi_Minh sinh đúng một job tick mỗi mốc, tạo trong phút của mốc");
  it.todo("lịch 'MM HH * * *' theo giờ Việt Nam bắn đúng thời điểm UTC (HH−7)");
  it.todo("SIGKILL giữa lúc gửi: job tick treo hết hạn, worker mới thử lại, mỗi <user>:<mốc> vẫn đúng một job");
  it.todo("SIGTERM rồi chạy lại giữa giờ: không mốc nào có hai job tick, không khoá nào có hai job đồng bộ");
  it.todo("đối chứng: hàng đợi chỉ dùng singletonKey (policy standard) có khoá trùng sau SIGKILL");
  it.todo("dừng qua mốc thưa hơn 60 giây: missed 'once' bù đúng một job, missed 'skip' bỏ mất mốc");
  it.todo("lỗi: thiếu KINETIQ_DATABASE_URL hoặc chưa chạy queue:migrate thì thoát mã 1");
});
