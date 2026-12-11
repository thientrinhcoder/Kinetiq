// Test case của `today-p95.mjs`. `tools/perf` chưa là gói pnpm nên không có bộ chạy test; các ca này là
// đặc tả cho tới khi script được đưa vào một gói có vitest.
import { describe, it } from "vitest";

describe("today-p95: tham số", () => {
  it.todo("--url và --cookie-file đủ: requests 500, concurrency 10, warmup 50 là mặc định");
  it.todo("đọc --requests 500 --concurrency 10 --warmup 50 thành số");
  it.todo("biên: --warmup 0 được nhận, --requests 0 và --concurrency 0 bị từ chối");
  it.todo("lỗi: thiếu --url hoặc --cookie-file thì ném lỗi kèm cách dùng");
  it.todo("lỗi: --url không phải http(s) hoặc không phải URL thì bị từ chối");
});

describe("today-p95: cookie và số đo", () => {
  it.todo("tệp cookie có dòng 'kinetiq.session_token=abc' thì dùng nguyên dòng đó làm header Cookie");
  it.todo("tệp cookie có tiền tố 'Cookie: ' thì bỏ tiền tố; tệp rỗng thì ném lỗi");
  it.todo("giá trị cookie không bao giờ được in ra màn hình hay nằm trong thông báo lỗi");
  it.todo("percentile nearest-rank: 100 mẫu 1..100 cho p50 là 50, p95 là 95, p99 là 99");
  it.todo("biên: một mẫu duy nhất cho mọi phân vị bằng mẫu đó; mảng rỗng ném RangeError");
  it.todo("phản hồi 429 hoặc lỗi mạng được đếm vào non-2xx và script thoát mã 1");
  it.todo("các request khởi động không nằm trong số đo");
});
