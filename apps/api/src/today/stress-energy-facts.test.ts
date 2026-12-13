import { describe, it } from "vitest";

describe("getStressEnergy", () => {
  it.todo("hôm nay đủ dữ liệu: stressYesterday, energy, breathing, energyAt1400 khớp TodayResponse cùng ngày");
  it.todo("ngày đã qua: energy.current là số cuối ngày, energyAt1400 lấy từ chuỗi của ngày đó");
  it.todo("luật thở bật: breathing có breathingAt và breathingWindow, trùng recommendation.facts.stress");
  it.todo("nền Căng thẳng còn học: breathing null, không ném lỗi");
  it.todo("chuỗi chưa tới 14:00: energyAt1400 null");
  it.todo("người chưa có dữ liệu tự tính: mọi trường null, date vẫn có, kết quả qua StressEnergyFactsSchema");
  it.todo("kết quả chỉ chứa số và cờ, không có câu văn");
  it.todo("lỗi: dòng derived_days của người khác không bao giờ xuất hiện (RLS)");
});
