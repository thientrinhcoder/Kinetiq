import { describe, expect, it } from "vitest";
import { evaluateAlerts } from "./alerts.js";

// Test case cho `evaluateAlerts` (Spec §9). Thân test chưa viết; kiểm chứng bằng `pnpm --filter @kinetiq/scoring recommend:demo`.
describe("evaluateAlerts: hrv_low_streak", () => {
  it.todo("bật khi z HRV của 3 ngày liên tiếp đều ≤ −1,0 và trả chuỗi HRV theo ms");
  it.todo("biên: z HRV đúng −1,0 cả 3 ngày thì bật");
  it.todo("biên: z HRV −0,99 ở một ngày thì không bật");
  it.todo("không bật khi chuỗi chỉ có 2 ngày thấp liên tiếp");
  it.todo("bỏ qua và ghi lý do khi một ngày trong chuỗi thiếu HRV");
  it.todo("bỏ qua và ghi lý do khi nền HRV còn ở giai đoạn học");
  it.todo("không bật khi các ngày không liền nhau hoặc chuỗi không kết thúc đúng ngày đang xét");
});

describe("evaluateAlerts: rhr_high_streak", () => {
  it.todo("bật khi nhịp tim nghỉ ≥ μ + max(2σ, 5) trong 3 ngày liên tiếp");
  it.todo("biên: nhịp tim nghỉ đúng μ + max(2σ, 5) thì bật, thấp hơn 1 bpm thì không");
  it.todo("dùng ngưỡng 5 bpm khi 2σ nhỏ hơn 5, dùng 2σ khi 2σ lớn hơn 5");
  it.todo("bỏ qua và ghi lý do khi thiếu số đo hoặc nền chưa đủ");
});

describe("evaluateAlerts: resp_high", () => {
  it.todo("bật khi nhịp thở ≥ μ + 1,5 nhịp/phút trong 2 đêm liên tiếp");
  it.todo("biên: nhịp thở đúng μ + 1,5 thì bật, thấp hơn 0,1 thì không");
  it.todo("không bật khi chỉ 1 đêm cao");
  it.todo("bỏ qua và ghi lý do khi thiếu số đo hoặc nền chưa đủ");
});

describe("evaluateAlerts: illness và thứ tự", () => {
  it.todo("thêm cảnh báo illness không kèm chuỗi số khi cờ dấu hiệu ốm bật");
  it.todo("trả cảnh báo theo thứ tự illness, hrv_low_streak, rhr_high_streak, resp_high");
  it.todo("không trả rhr_very_high, spo2_low, temp_high và không có lời khuyên đi khám");
  it.todo("cùng đầu vào cho cùng kết quả");
});

describe("evaluateAlerts: mức khuyên đi khám", () => {
  const stats = { n: 28, stage: "full" as const, mu: 52, sigma: 2 };
  const baselines = { lnHrv: { ...stats, mu: Math.log(60), sigma: 0.1 }, restingHr: stats, respiration: { ...stats, mu: 15, sigma: 0.5 } };
  const day = (date: string, restingHrBpm: number, spo2SleepAvgPct: number | null) => ({
    date,
    hrvMs: 60,
    restingHrBpm,
    respirationBrpm: 15,
    spo2SleepAvgPct,
  });
  const run = (readings: ReturnType<typeof day>[]) =>
    evaluateAlerts({ date: "2026-12-11", recentReadings: readings, baselines, illnessSigns: false });

  it("rhr_very_high bật khi nhịp tim nghỉ ≥ μ + 10 ba ngày liền, đứng trước rhr_high_streak", () => {
    const r = run([day("2026-12-09", 62, 95), day("2026-12-10", 63, 95), day("2026-12-11", 66, 95)]);
    expect(r.alerts.map((a) => a.code)).toEqual(["rhr_very_high", "rhr_high_streak"]);
    expect(r.alerts[0]).toEqual({ code: "rhr_very_high", series: [62, 63, 66], unit: "bpm", baseline: 52 });
  });

  it("biên: một ngày chỉ μ + 9 thì không bật rhr_very_high", () => {
    const r = run([day("2026-12-09", 62, 95), day("2026-12-10", 61, 95), day("2026-12-11", 66, 95)]);
    expect(r.alerts.map((a) => a.code)).not.toContain("rhr_very_high");
  });

  it("spo2_low bật khi SpO2 khi ngủ dưới 90% hai đêm cuối, đứng đầu danh sách, đơn vị pct", () => {
    const r = run([day("2026-12-09", 52, 95), day("2026-12-10", 52, 89), day("2026-12-11", 52, 88)]);
    expect(r.alerts[0]).toEqual({ code: "spo2_low", series: [89, 88], unit: "pct", baseline: null });
  });

  it("biên: SpO2 đúng 90% không bật; thiếu một đêm thì ghi skipped", () => {
    expect(run([day("2026-12-09", 52, 95), day("2026-12-10", 52, 90), day("2026-12-11", 52, 88)]).alerts).toEqual([]);
    const missing = run([day("2026-12-09", 52, 95), day("2026-12-10", 52, null), day("2026-12-11", 52, 88)]);
    expect(missing.skipped.map((s) => s.rule)).toContain("spo2_low");
  });

  it("temp_high luôn ghi skipped vì chưa có số đo nhiệt độ da", () => {
    const r = run([day("2026-12-09", 52, 95), day("2026-12-10", 52, 95), day("2026-12-11", 52, 95)]);
    expect(r.skipped.find((s) => s.rule === "temp_high")?.reason).toBe("Chưa có số đo nhiệt độ da");
  });
});
