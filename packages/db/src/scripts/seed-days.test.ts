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

describe("seed:days: chỉ số mở rộng", () => {
  it.todo("thêm chỉ số mở rộng không đổi daily_metrics, sleeps, hr_samples, activities cũ của cùng seed");
  it.todo("mỗi ngày có cột mở rộng daily_metrics (tầng, calo, nước, stress theo mức, Body Battery, SpO2, nhu cầu ngủ) và sleeps");
  it.todo("mỗi ngày có day_series hrv, spo2 trong giấc ngủ và body_battery 15 phút một điểm, phút tính từ 00:00 giờ Việt Nam");
  it.todo("mỗi buổi tập có đúng một activity_details; chạy có running dynamics, đạp xe có công suất, tập tạ có strength_sets");
  it.todo("VO2 max sau buổi chạy hay đạp xe, tuổi thể lực mỗi bảy ngày, cân nặng mỗi ba ngày tính bằng kg");
  it.todo("cycle_days liên tục với chu kỳ 28 ngày từ 03/10/2026, giai đoạn hợp CHECK của bảng");
  it.todo("điểm Body Battery, lần cân sau thời điểm hiện tại bị bỏ khi end là hôm nay");
});
