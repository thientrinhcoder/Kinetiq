import { describe, it } from "vitest";

// Test case cho Căng thẳng (Spec §16). Thân test chưa viết; kiểm chứng bằng `pnpm --filter @kinetiq/scoring stress-energy:demo`.
describe("stressScore", () => {
  it.todo("x 0,0615 (nhịp 62, nền 54, HRmax 184) cho S 9,8, làm tròn 10, dải Nghỉ");
  it.todo("x 0,1846 (nhịp 78) cho S 65,7, làm tròn 66, dải Vừa");
  it.todo("x dưới 0,04 cho S 0; x từ 0,26 trở lên cho S 100");
  it.todo("biên: S làm tròn đúng 25 vào dải Nghỉ, đúng 26 vào dải Thấp");
});

describe("stressSeries", () => {
  it.todo("tạo một bước mỗi 2 phút, canh theo mốc 2 phút, phút tính từ 00:00 giờ Việt Nam của ngày D");
  it.todo("hr_s là trung vị 5 mẫu quanh bước: một gai 200 bpm giữa các mẫu 62 vẫn cho 62");
  it.todo("bỏ mẫu ngoài 30–230 bpm; bước chỉ có mẫu bị bỏ là không đo");
  it.todo("bước không có mẫu của chính nó là không đo dù bước bên cạnh có mẫu");
  it.todo("nhịp 95 (x 0,3154) là vận động, không có S");
  it.todo("biên: x đúng 0,30 (nhịp 93) là vận động; nhịp 92 được tính với S chặn 100");
  it.todo("bước trong hoạt động đã ghi là vận động và có cờ inActivity");
  it.todo("biên: mẫu ở phút 0 và phút 30 sau khi hoạt động kết thúc bị loại, phút 32 được tính");
  it.todo("hoạt động kết thúc trước đầu khoảng tính vẫn loại 30 phút sau nó");
  it.todo("bước trong giấc ngủ chính có trạng thái sleep và vẫn có S để tính sleepAvg");
  it.todo("bước trong ngủ trưa có trạng thái nap, không vào thống kê");
  it.todo("cùng đầu vào cho cùng chuỗi");
  it.todo("lỗi: HRmax không lớn hơn nhịp nghỉ thì ném RangeError");
  it.todo("lỗi: khoảng tính, giấc ngủ hoặc ngủ trưa có end trước start thì ném RangeError");
  it.todo("lỗi: hoạt động thời lượng âm hoặc ngày sai dạng thì ném RangeError");
  it.todo("lỗi: khoảng tính vượt phạm vi phút −1440 … 2880 của ngày D thì ném RangeError");
});

describe("resolveDerivedHr", () => {
  it.todo("nền nhịp nghỉ đủ 14 ngày: dùng μ_rhr, giai đoạn full, không tạm tính");
  it.todo("nền 7–13 ngày: dùng μ_rhr, giai đoạn provisional, gắn Tạm tính");
  it.todo("nền dưới 7 ngày: dùng hr_rest_used của hồ sơ, giai đoạn learning, gắn Tạm tính");
  it.todo("nền dưới 7 ngày và hồ sơ thiếu hoặc ngoài 30–110: dùng trung vị các đêm đã có");
  it.todo("thiếu HRmax, thiếu cả nhịp nghỉ, hoặc HRmax không lớn hơn nhịp nghỉ thì hr null");
});

describe("stressDay", () => {
  it.todo("avg là trung bình S các bước được tính lúc thức, không gồm ngủ, ngủ trưa, vận động");
  it.todo("max là trung bình trượt 30 phút lớn nhất");
  it.todo("15 bước liền toàn 100 cho max đúng 100, không vượt thang vì sai số cộng dồn");
  it.todo("max không bao giờ nhỏ hơn avg của cùng ngày");
  it.todo("sleepAvg chỉ lấy giấc ngủ chính, báo riêng, không gộp vào avg");
  it.todo("thời gian theo dải Nghỉ, Thấp, Vừa, Cao, vận động, không đo tính bằng số bước × 120 giây");
  it.todo("biên: độ phủ đúng 60% giờ thức không gắn lowWear; 58% gắn lowWear");
  it.todo("biên: đồng bộ 06:10 ngay sau giờ dậy 06:08, mọi bước nằm trong giấc ngủ: coveragePct 0, lowWear false");
  it.todo("không có bước được tính thì avg, max, band null và độ phủ 0");
  it.todo("series có null ở bước không được tính; gaps gộp bước liền nhau cùng loại sleep, activity, unmeasured");
  it.todo("kết quả parse được bằng StressDaySchema");
  it.todo("lỗi: updatedAt không hợp lệ hoặc ngày sai dạng thì ném RangeError");
});
