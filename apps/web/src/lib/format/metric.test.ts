import { describe, it } from "vitest";

describe("formatMetricValue theo mục danh mục", () => {
  describe("ca thường", () => {
    it.todo("ms: hrv.night_avg 58 hiển thị '58 ms'");
    it.todo("bpm: hr.resting 54 hiển thị '54 nhịp/phút'");
    it.todo("brpm: sleep.resp_avg 14,2 hiển thị '14,2 nhịp thở/phút' (một chữ số thập phân)");
    it.todo("steps: activity_day.steps 8432 hiển thị '8.432 bước'");
    it.todo("percent: sleep.efficiency 93 hiển thị '93%' viết liền");
    it.todo("integer có đơn vị: recovery.score 72 với đơn vị '%' hiển thị '72%'; sleep.awake_count 3 hiển thị '3 lần'");
    it.todo("integer không đơn vị: sleep.score 84 hiển thị '84'");
    it.todo("decimal1 có đơn vị: body.weight 64,2 hiển thị '64,2 kg'");
    it.todo("decimal2: load.acwr 1,09 hiển thị '1,09'");
    it.todo("clock: sleep.start -30 hiển thị '23:30'");
    it.todo("distance: workout.distance 7420 hiển thị '7,4 km'");
    it.todo("pace: workout.speed_avg 3,01 hiển thị '5:32/km'");
  });

  describe("thời lượng đọc đúng đơn vị của danh mục", () => {
    it.todo("đơn vị phút: sleep.asleep 372 hiển thị '6g12p'");
    it.todo("đơn vị giây: stress.self_duration.rest 20280 giây hiển thị '5g38p', không phải '338g00p'");
    it.todo("đơn vị giây làm tròn tới phút: 150 giây hiển thị '3p'");
  });

  describe("ca lỗi", () => {
    it.todo("null, NaN hoặc Infinity hiển thị '—' và không kèm đơn vị");
    it.todo("định dạng label, series, list không định dạng số mà hiển thị '—'");
    it.todo("quãng đường âm hiển thị '—'");
  });
});

describe("formatMetricParts", () => {
  it.todo("tách số và đơn vị: hrv.night_avg 58 cho { text: '58', unit: 'ms' }");
  it.todo("thời lượng và mốc giờ không có đơn vị riêng: { text: '7g12p', unit: null }");
  it.todo("giá trị thiếu cho { text: '—', unit: null }");
});

describe("formatMetricRange", () => {
  it.todo("ms: 48,6 tới 60,1 hiển thị '49–60 ms'");
  it.todo("clock: 1320 tới 1380 hiển thị '22:00–23:00'; -20 tới 420 hiển thị '23:40–07:00'");
  it.todo("decimal1 không đơn vị: strain.target 11,1 tới 14,1 hiển thị '11,1–14,1'");
  it.todo("duration: 420 tới 480 phút hiển thị '7g00p–8g00p'");
  it.todo("một đầu thiếu hiển thị '—'");
});

describe("formatMetricDelta", () => {
  it.todo("ms: 4 hiển thị '+4 ms'; bpm: -2 hiển thị '−2 nhịp/phút'");
  it.todo("brpm: 0,2 hiển thị '+0,2 nhịp thở/phút'");
  it.todo("duration phút: -42 hiển thị '−42p'; -65 hiển thị '−1g05p'");
  it.todo("duration giây: -3900 giây hiển thị '−1g05p'");
  it.todo("clock tính theo phút: 25 hiển thị '+25p'");
  it.todo("làm tròn về 0 không có dấu: 0,3 ms hiển thị '0 ms'");
  it.todo("không hợp lệ hiển thị '—'");
});
