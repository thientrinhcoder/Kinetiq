import { describe, it } from "vitest";

// Test case cho `recommend()` (Spec §10). Thân test chưa viết; kiểm chứng bằng `pnpm --filter @kinetiq/scoring recommend:demo`.
describe("recommend: tập luyện (§10.2)", () => {
  it.todo("ốm: driver illness, nghỉ hoàn toàn, Strain mục tiêu tối đa 8,0");
  it.todo("mỗi cảnh báo hrv_low_streak, rhr_high_streak, resp_high: Strain mục tiêu tối đa 8,0 và nêu chuỗi số");
  it.todo("đỏ: đi bộ vùng 1 và giãn cơ, Strain mục tiêu tối đa 10,0");
  it.todo("vàng: vùng 2, Strain mục tiêu lấy theo khoảng đầu vào");
  it.todo("xanh, ACWR ≤ 1,3: buổi chất lượng, nêu môn tập nhiều nhất trong 28 ngày");
  it.todo("xanh, ACWR > 1,3: vùng 2 dài thay vì cường độ cao");
  it.todo("≥ 2 ngày liên tiếp Strain ≥ 14 ở dải xanh: ngày nhẹ, Strain mục tiêu tối đa 12,0");
  it.todo("≥ 2 ngày liên tiếp Strain ≥ 14 ở dải vàng: giữ driver dải vàng, Strain mục tiêu không quá 12,0");
  it.todo("biên: ACWR đúng 1,3 là xanh thường, 1,31 là xanh tải cao");
  it.todo("biên: Strain đúng 14 tính vào chuỗi, 13,9 thì không; ngày thiếu Strain cắt chuỗi");
  it.todo("môn tập không có tên tiếng Việt thì không nêu tên môn");
});

describe("recommend: giấc ngủ (§10.3)", () => {
  it.todo("nêu giờ nên đi ngủ và nhu cầu ngủ theo dạng 7g30p");
  it.todo("nợ ngủ > 60 phút: lên giường sớm hơn 30 phút trong 3 đêm");
  it.todo("biên: nợ ngủ đúng 60 phút không gợi ý, 61 phút có gợi ý");
  it.todo("độ đều < 70: nêu số phút lệch trung bình và giữ giờ dậy cố định");
  it.todo("biên: độ đều đúng 70 không gợi ý, 69 có gợi ý");
});

describe("recommend: hồi phục (§10.4)", () => {
  it.todo("hrv_low_streak: giãn cơ 15 phút, không tập cường độ cao, nêu chuỗi HRV dạng 58 → 49 ms");
  it.todo("dải đỏ do giấc ngủ (z_sleep âm nhất): gợi ý ngủ trưa 20 phút trước 15:00");
  it.todo("dải đỏ không do giấc ngủ: không gợi ý ngủ trưa");
  it.todo("biên: z HRV đúng −1,0 trong 3 ngày thì bật cảnh báo");
});

describe("recommend: dinh dưỡng, nước (§10.5)", () => {
  it.todo("nước = 30 ml × cân nặng + 600 ml × giờ vận động, hiển thị dạng 2.550 ml");
  it.todo("hạn cà phê = giờ ngủ − 8 giờ, hạn ăn tối = giờ ngủ − 3 giờ");
  it.todo("giờ ngủ sau nửa đêm cho hạn cùng ngày dương lịch");
  it.todo("không cân nặng: bỏ dòng nước và ghi facts.skipped");
  it.todo("không gợi ý calo, thực đơn, thực phẩm bổ sung, liều lượng");
});

describe("recommend: thứ tự ưu tiên (§10.1)", () => {
  it.todo("ốm thắng cảnh báo HRV, cảnh báo HRV thắng dải đỏ");
  it.todo("cảnh báo thứ tự HRV, nhịp nghỉ, nhịp thở khi nhiều cảnh báo cùng bật");
  it.todo("dải đỏ thắng chuỗi Strain cao; chuỗi Strain cao thắng tải cao ở dải xanh");
});

describe("recommend: thiếu đầu vào và lỗi", () => {
  it.todo("không có Hồi phục: status insufficient_data, driver none, headline Chưa đủ dữ liệu để gợi ý");
  it.todo("thiếu cân nặng, giờ ngủ, tải, Strain mục tiêu: bỏ luật và ghi facts.skipped kèm lý do");
  it.todo("luôn ghi facts.skipped cho Căng thẳng, Năng lượng và thói quen");
  it.todo("ném RangeError khi Hồi phục ngoài 0–100, dải không khớp điểm, cân nặng không dương, giờ ngủ sai dạng");
  it.todo("kết quả luôn hợp lệ với RecommendationSchema; headline ≤ 36 ký tự, dòng đầu ≤ 70 ký tự");
});

describe("recommend: tính xác định", () => {
  it.todo("cùng đầu vào hai lần cho cùng JSON");
  it.todo("không đổi đầu vào của người gọi");
});
