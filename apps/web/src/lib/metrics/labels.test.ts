import { describe, it } from "vitest";

describe("translateLabel", () => {
  it.todo("BALANCED của hrv.vendor_status dịch thành 'Cân bằng'");
  it.todo("không phân biệt hoa thường và bỏ khoảng trắng hai đầu: ' follicular ' của cycle.phase dịch thành 'Nang noãn'");
  it.todo("cùng khoá khác mã dịch khác nhau: LOW của sleep.breathing_disruption là 'Thấp', LACTATE_THRESHOLD của workout.te_label là 'Ngưỡng lactate'");
  it.todo("giá trị Garmin lạ (SOMETHING_NEW) trả 'Chưa có bản dịch', không hiện chữ thô tiếng Anh");
  it.todo("mã không có bảng dịch (fitness.training_status) trả 'Chưa có bản dịch'");
  it.todo("nhãn null, undefined hoặc chuỗi rỗng trả 'Chưa có bản dịch'");
  it.todo("onMissing được gọi đúng một lần với mã và giá trị thô khi không dịch được, không gọi khi dịch được");
  it.todo("khoá kế thừa như 'toString' hay '__proto__' không được coi là bản dịch");
  it.todo("type sự kiện Body Battery của energy.vendor_events: SLEEP 'Ngủ', NAP 'Ngủ trưa', ACTIVITY 'Vận động', RECOVERY 'Nghỉ ngơi', STRESS 'Stress'");
  it.todo("type sự kiện Body Battery lạ (MEDITATION) trả 'Chưa có bản dịch'");
});

describe("nhãn dải", () => {
  it.todo("STRESS_BAND_LABELS_VI có đúng bốn khoá của STRESS_BANDS: Nghỉ, Thấp, Vừa, Cao");
  it.todo("ENERGY_BAND_LABELS_VI có đúng bốn khoá của ENERGY_BANDS: Dồi dào, Ổn, Đang cạn, Cần nghỉ");
  it.todo("STRESS_EXTRA_LABELS_VI cộng STRESS_BANDS khớp đúng khoá của StressDurations");
  it.todo("STATUS_LABELS_VI có đúng ba khoá của MetricStatus; no_data là 'Không có dữ liệu', unsupported là 'Thiết bị không hỗ trợ'");
});

describe("một nguồn với từ điển", () => {
  it.todo("node docs/design/metric-dictionary.mjs --check đọc LABELS_VI từ tệp này và báo LỆCH khi một nhãn fixture chưa có bản dịch");
  it.todo("mọi mã định dạng label của METRIC_CATALOG có bảng dịch, trừ fitness.training_status và device.model");
  it.todo("--check báo LỆCH khi một type sự kiện Body Battery trong fixture màn Stress chưa có bản dịch");
  it.todo("metric-dictionary.md §5 có bảng energy.vendor_events (trường type) sinh từ LABELS_VI");
});
