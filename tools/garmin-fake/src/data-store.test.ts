import { describe, it } from "vitest";

describe("SpikeDataStore", () => {
  it.todo("thư mục dữ liệu không tồn tại thì ném lỗi tiếng Việt nhắc GARMIN_FAKE_DATA_DIR");
  it.todo("endpoint theo ngày trả 200 với JSON của đúng ngày");
  it.todo("endpoint theo ngày tìm cả trong history/<N>d khi bản kéo chính không có ngày đó");
  it.todo("ngày không có tệp trả 204 không thân, như Garmin với đêm không đeo");
  it.todo("endpoint khoảng lọc phần tử theo calendarDate, date hoặc startTimeLocal trong [start, end]");
  it.todo("endpoint khoảng gộp nhiều tệp và bỏ phần tử trùng ngày");
  it.todo("giữ vỏ phản hồi { data: [...] } của daily-summaries khi lọc");
  it.todo("phần tử VO2 max lọc theo generic.calendarDate, thiếu generic thì theo cycling.calendarDate");
  it.todo("khoảng ngoài dữ liệu đã lưu trả 200 với mảng rỗng");
  it.todo("start sau end hoặc ngày sai dạng trả 400");
  it.todo("tìm hoạt động trả mới nhất trước và phân trang theo offset, limit");
  it.todo("chi tiết hoạt động không có tệp trả 404");
  it.todo("sleep-summaries: phần tử ngày chỉ có ngủ trưa (không có calendarDate) lấy ngày từ dailyNapDTOS[0].calendarDate, không bị lọc mất");
  it.todo("đọc mỗi tệp một lần rồi dùng bộ nhớ đệm");
});

describe("SpikeDataStore.staticEndpoint", () => {
  it.todo("đọc <endpoint>/static.json và trả 200 kèm JSON đã lưu");
  it.todo("biên: không có static.json thì trả 204");
});
