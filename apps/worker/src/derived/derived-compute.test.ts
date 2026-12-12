import { describe, it } from "vitest";

// Test case cho phần tính thuần của Căng thẳng và Năng lượng theo ngày. Thân test chưa viết; kiểm chứng
// bằng manual test 224, 231 và lệnh `derived:recompute`.
describe("derivedWindow", () => {
  it.todo("cửa sổ ngày D từ sleep_start giấc chính D tới sleep_start giấc chính D + 1");
  it.todo("thiếu giấc chính D thì đầu cửa sổ là 04:00 D; thiếu giấc D + 1 thì cuối là 04:00 D + 1");
  it.todo("ngày chưa hết: cuối cửa sổ cắt ở lần đồng bộ cuối, closed false; đã tới giờ ngủ thì closed true");
  it.todo("giờ ngủ D + 1 trước đầu cửa sổ (dữ liệu lệch): cửa sổ rỗng, không ném lỗi");
});

describe("stressDatesFor", () => {
  it.todo("mỗi ngày đổi P cho P và P + 1 (phần đêm thuộc cửa sổ Căng thẳng ngày sau), tăng dần, không trùng");
  it.todo("bỏ ngày sau hôm nay");
});

describe("computeDerived: Căng thẳng", () => {
  it.todo("chỉ tính ngày trong stressDates; ngày khác không có trong kết quả Căng thẳng");
  it.todo("ngày không có mẫu nhịp tim trong cửa sổ: null (xoá dòng cũ), không bao giờ ghi 0");
  it.todo("không chọn được nhịp nghỉ hoặc HRmax: null");
  it.todo("nền nhịp nghỉ dưới 7 ngày dùng hr_rest_used của hồ sơ, calibration learning (hiển thị Tạm tính)");
  it.todo("giấc ngủ trưa từ day_series kind nap được loại khỏi Căng thẳng lúc thức");
  it.todo("hoạt động kết thúc trong 30 phút trước đầu cửa sổ vẫn loại mẫu đầu cửa sổ");
  it.todo("max lệch trên 100 hoặc dưới avg chỉ do sai số số thực (dưới một phần tỷ) được nắn về biên trước khi kiểm schema");
  it.todo("đầu ra không qua StressDaySchema: không ghi ngày đó, ghi vào invalid kèm lỗi đầu tiên, các ngày khác vẫn ghi");
});

describe("computeDerived: Năng lượng tuần tự", () => {
  it.todo("startCarry null: chuỗi bắt đầu E = 50 ở ngày đầu có mẫu, ba ngày đầu calibrating 0/3, 1/3, 2/3, ngày 4 ready");
  it.todo("startCarry có: ngày begin bắt đầu từ số dư đã lưu, không đặt lại 50");
  it.todo("ngày không mẫu giữa chuỗi: tính trong bộ nhớ (rút 2/giờ, đếm khoảng thiếu) nhưng không ghi");
  it.todo("thiếu mẫu quá 24 giờ liên tục qua nhiều ngày: đặt lại E = 50 và hiệu chỉnh lại ba ngày");
  it.todo("Hồi phục và nhu cầu ngủ lấy từ scores ngày D; thiếu Hồi phục dùng 50, thiếu nhu cầu ngủ dùng nền theo tuổi");
  it.todo("ngày chưa hết: atBed null, current là E tại lần đồng bộ cuối; số dư vẫn lưu cho lần tính sau");
  it.todo("dữ liệu về muộn ngày D: mọi ngày D … hôm nay được tính lại, ngày trước D giữ nguyên");
  it.todo("đầu ra không qua EnergyDaySchema: không ghi ngày đó nhưng số dư vẫn chuyển sang ngày sau");
});
