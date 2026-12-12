import { describe, it } from "vitest";

describe("cyclePhaseView", () => {
  it.todo("cycle.phase ok 'follicular' hiện 'Nang noãn', tiêu đề 'Giai đoạn chu kỳ hôm nay'");
  it.todo("ngày cũ: 'Giai đoạn chu kỳ ngày 01/12'");
  it.todo("no_data, unsupported, không theo dõi chu kỳ hay Garmin trả 204: trả null, không khối trống, không 'Thiết bị không hỗ trợ'");
  it.todo("giá trị lạ hiện 'Chưa có bản dịch', không chữ thô tiếng Anh");
  it.todo("câu đọc 'Giai đoạn chu kỳ hôm nay: nang noãn.'");
});

describe("lớp chu kỳ trên biểu đồ xu hướng", () => {
  it.todo("chỉ vẽ khi TrendResponse.cycle có phần tử; thẻ cao thêm dải 12");
  it.todo("không có cycle thì không dải, không chữ gợi ý chu kỳ");
  it.todo("không đổi cảnh báo lệch nền, dải nền hay mục tiêu theo giai đoạn chu kỳ");
});
