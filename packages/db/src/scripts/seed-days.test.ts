import { describe, it } from "vitest";

describe("seed:days: tham số", () => {
  it.todo("--email lan@kinetiq.local --days 90 --seed 7: đọc đủ ba giá trị, end null, recompute true");
  it.todo("bỏ dấu -- đầu tiên mà pnpm chuyển vào argv");
  it.todo("--end 2026-12-11 và --no-recompute được nhận");
  it.todo("lỗi: thiếu --email, --days hoặc --seed thì ném lỗi kèm cách dùng");
  it.todo("lỗi: --days 0, 401, 'abc', '9.5' bị từ chối; biên --days 1 và 400 được nhận");
  it.todo("lỗi: --seed 'x' hoặc --end 2026-02-30 bị từ chối");
});

describe("seed:days: từ chối môi trường", () => {
  it.todo("NODE_ENV=production bị từ chối dù database tên kinetiq_e4_today");
  it.todo("database 'kinetiq' (bản chính) và 'postgres' bị từ chối; 'kinetiq_e4_today' và 'kinetiq_e4_qa' được nhận");
  it.todo("lỗi: KINETIQ_DATABASE_URL sai dạng báo lỗi mà không in chuỗi kết nối (có mật khẩu)");
});

describe("seed:days: sinh dữ liệu", () => {
  it.todo("cùng seed, days, end cho cùng dữ liệu từng byte; khác seed cho dữ liệu khác");
  it.todo("90 ngày: 90 daily_metrics, 90 sleeps, hr_samples 2 phút một mẫu, khoảng 4 buổi tập mỗi tuần");
  it.todo("HRV 25–110 ms, nhịp nghỉ 40–80 bpm, giấc ngủ 5,5–9 giờ, mọi số hợp lệ với CHECK của bảng");
  it.todo("mẫu nhịp tim và buổi tập sau thời điểm hiện tại bị bỏ khi end là hôm nay");
  it.todo("chạy lại cùng tham số ghi đè dòng cũ, không tạo dòng trùng");
  it.todo("lỗi: email không tồn tại thì dừng, không ghi gì; lỗi giữa chừng thì rollback cả transaction");
});
