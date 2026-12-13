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

describe("seed:days: giấc ngủ trưa, vùng nhịp tim và bản thô tách buổi tập", () => {
  it.todo("khoảng 30% số ngày có đúng một giấc ngủ trưa từ 13:00 tới 14:30 giờ Việt Nam, kéo dài 20 đến 40 phút");
  it.todo("sleeps.nap_seconds bằng tổng các giấc của ngày và bằng 0 khi ngày không có giấc ngủ trưa nào");
  it.todo("day_series loại nap chỉ ghi giấc đã kết thúc trước thời điểm hiện tại; không có giấc thì không ghi dòng");
  it.todo("mỗi buổi tập có vùng nhịp tim 1 đến 5 khớp tổng thời lượng và các vùng của chuỗi hoạt động");
  it.todo("mỗi buổi tập có một raw_payloads kiểu activity-detail với splitSummaries gồm dòng INTERVAL_ACTIVE và dòng theo loại đoạn");
  it.todo("chạy lại cùng seed và end ghi đè đúng raw_payloads cũ, id không đổi, activity_details trỏ đúng bản thô");
  it.todo("hai người dùng cùng seed và cùng ngày có hai raw_payloads khác id, không đụng khoá chính");});
