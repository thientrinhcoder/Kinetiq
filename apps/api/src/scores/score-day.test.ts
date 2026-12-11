import { describe, it } from "vitest";

describe("pickAlgoVersion", () => {
  it.todo("['1.0.0', '1.1.0'] với current '1.1.0' trả '1.1.0'");
  it.todo("['1.0.0'] với current '1.1.0' trả '1.0.0'");
  it.todo("so semver theo số: ['1.9.0', '1.10.0'] với current '2.0.0' trả '1.10.0'");
  it.todo("biên: danh sách rỗng trả null");
});

describe("calibrationFor", () => {
  it.todo("không có dòng, 5 ngày có dữ liệu: learning 5/14");
  it.todo("không có dòng, 20 ngày: learning, daysCollected chặn ở 14");
  it.todo("dòng recovery full, 11 ngày: full 14/14");
  it.todo("dòng recovery provisional, 9 ngày: provisional 9/14; 3 ngày thì kẹp lên 7");
  it.todo("không có dòng recovery (thiếu HRV), 15 ngày: full theo số ngày");
  it.todo("dòng recovery confidence null (thiếu HRV), 15 ngày: chọn giai đoạn theo số ngày, full 14/14, không ném lỗi");
  it.todo("dòng recovery confidence null, 9 ngày: provisional 9/14");
  it.todo("biên: số ngày âm hoặc lẻ được cắt về số nguyên không âm");
});

describe("toScoreRow", () => {
  it.todo("dòng có value và confidence 'full': giữ nguyên");
  it.todo("biên: value null và confidence null (ngày không tính được Hồi phục) được nhận, không ném lỗi");
  it.todo("lỗi: confidence 'high' ném lỗi không hợp lệ");
});
