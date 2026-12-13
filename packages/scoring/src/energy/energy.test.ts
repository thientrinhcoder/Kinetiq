import { describe, it } from "vitest";

// Test case cho Năng lượng (Spec §17). Thân test chưa viết; kiểm chứng bằng `pnpm --filter @kinetiq/scoring stress-energy:demo`.
describe("sleepChargePerHour", () => {
  it.todo("nhu cầu 7g45p, Hồi phục 72 cho nạp_ngủ 8,877 điểm/giờ");
  it.todo("Hồi phục thiếu dùng R = 50: nhu cầu 7g30p cho 8,0 điểm/giờ");
  it.todo("lỗi: nhu cầu ngủ 0, âm hoặc không phải số thì ném RangeError");
  it.todo("lỗi: Hồi phục ngoài 0–100 thì ném RangeError");
});

describe("energySeries", () => {
  it.todo("test vector: E lúc đi ngủ 30,0, ngủ 7,2 giờ lên 93,9");
  it.todo("test vector: thức 10 giờ S 40 xuống 57,9; chạy 1 giờ x 0,60 xuống 43,9");
  it.todo("test vector: thức 5 giờ S 30 xuống 27,9; nghỉ 0,8 giờ S 20 lên 29,1");
  it.todo("30 phút sau hoạt động vẫn rút theo S khi x dưới 0,30");
  it.todo("ngủ trưa nạp 0,5 × nạp_ngủ");
  it.todo("biên: S 25 liên tục đúng 20 phút nạp +1,5/giờ cho cả chuỗi; 18 phút thì rút theo S");
  it.todo("biên: S 26 liên tục 20 phút vẫn rút theo S");
  it.todo("vận động theo x không cần hoạt động ghi: x đúng 0,30 rút 8,0 điểm/giờ");
  it.todo("không có mẫu nhịp tim: rút 2,0 điểm/giờ và đánh dấu ước tính");
  it.todo("chặn trong 5–100; charged, drained chỉ cộng phần thay đổi thật sau khi chặn");
  it.todo("ngày đầu tiên (không có số dư) bắt đầu E = 50, giai đoạn calibrating 0/3");
  it.todo("mang số dư sang ngày sau; ngày thứ tư sau khởi tạo là ready 3/3");
  it.todo("biên: thiếu mẫu đúng 24 giờ không đặt lại");
  it.todo("biên: thiếu mẫu 24 giờ 2 phút đặt lại E = 50 tại mẫu đầu tiên trở lại và hiệu chỉnh lại từ 0");
  it.todo("khoảng thiếu mẫu nối qua hai ngày được cộng dồn qua số dư");
  it.todo("cùng đầu vào cho cùng kết quả");
  it.todo("lỗi: số dư ngoài 5–100, phút thiếu âm hoặc số ngày không nguyên thì ném RangeError");
});

describe("energyDay", () => {
  it.todo("atWake là E tại giờ dậy của giấc ngủ chính; null khi không có giấc ngủ chính hoặc chưa dậy");
  it.todo("atBed là E cuối khoảng khi đã tới giờ đi ngủ; null khi ngày chưa khép");
  it.todo("min là E nhỏ nhất ở các bước thức, không tính lúc ngủ và ngủ trưa");
  it.todo("test vector: charged 65,1, drained 66,0, min 27,9, at_bed hiển thị 29");
  it.todo("series lấy E mỗi 10 phút theo giờ Việt Nam");
  it.todo("band theo dải của current: 29 là Đang cạn");
  it.todo("gaps chỉ có loại unmeasured ở các bước ước tính");
  it.todo("khoảng tính rỗng cho current, charged, drained, band null");
  it.todo("kết quả parse được bằng EnergyDaySchema");
});
