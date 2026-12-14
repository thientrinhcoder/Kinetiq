import { describe, expect, it } from "vitest";
import { TEST_TOLERANCE } from "./params/v1.js";
import { computeRecovery, type RecoveryBaselines, type RecoveryInput } from "./recovery.js";
import type { BaselineStats } from "./types.js";
import { validateDay, type DayValidationInput } from "./validate.js";

// Người dùng mẫu Spec §13: đủ 28 ngày; nền ln(HRV) μ = ln(58), σ = 0,10; nhịp nghỉ μ = 54, σ = 2,0;
// nhịp thở μ = 14,6, σ = 0,4. Dựng thẳng `BaselineStats`, không dựng chuỗi 28 ngày.
const full = (mu: number, sigma: number): BaselineStats => ({ n: 28, stage: "full", mu, sigma });
const SPEC_BASELINES: RecoveryBaselines = {
  lnHrv: full(Math.log(58), 0.1),
  restingHr: full(54, 2.0),
  respiration: full(14.6, 0.4),
};

/** Đầu vào Hồi phục từ số đo một đêm, đi qua `validateDay` như lớp gọi thật. */
function nightInput(
  night: { hrvMs: number | null; rhr: number | null; resp: number | null; asleepMin?: number | null },
  sleepPct: number | null,
  extra: Partial<RecoveryInput> = {},
): RecoveryInput {
  const raw: DayValidationInput = {
    mainSleep: night.asleepMin === null ? null : { asleepMin: night.asleepMin ?? 432 },
    hrvNightMs: night.hrvMs,
    restingHrBpm: night.rhr,
    respirationBrpm: night.resp,
  };
  return { day: validateDay(raw), baselines: SPEC_BASELINES, sleepPct, ...extra };
}

const closeTo = (actual: number | null, expected: number) => {
  expect(actual).not.toBeNull();
  expect(Math.abs(actual! - expected)).toBeLessThanOrEqual(TEST_TOLERANCE.recovery);
};

describe("computeRecovery: test vector Spec §13", () => {
  it("ngày bình thường: HRV 61, nhịp nghỉ 53, Giấc ngủ 92%, nhịp thở 14,5 → 75,7, hiển thị 76%, dải xanh", () => {
    const r = computeRecovery(nightInput({ hrvMs: 61, rhr: 53, resp: 14.5 }, 92));
    closeTo(r.value, 75.7);
    expect(Math.round(r.value!)).toBe(76);
    expect(r.band).toBe("green");
    expect(r.stage).toBe("full");
    expect(r.cap).toBeNull();
    expect(r.z).toBeCloseTo(0.447, 2);

    const byKey = Object.fromEntries(r.components.map((c) => [c.key, c]));
    expect(byKey.hrv!.z).toBeCloseTo(0.504, 2);
    expect(byKey.hrv!.value).toBe(61);
    expect(byKey.hrv!.unit).toBe("ms");
    expect(byKey.hrv!.baseline).toBeCloseTo(58, 6);
    expect(byKey.resting_hr!.z).toBeCloseTo(0.5, 6);
    expect(byKey.resting_hr!.baseline).toBe(54);
    expect(byKey.sleep!.z).toBeCloseTo(0.467, 3);
    expect(byKey.respiration!.z).toBe(0);
    // Σ phần đóng góp = Z vì đủ bốn thành phần, Σw = 1.
    const sum = r.components.reduce((s, c) => s + (c.contribution ?? 0), 0);
    expect(sum).toBeCloseTo(r.z!, 10);
  });

  it("HRV giảm: HRV 49, nhịp nghỉ 57, Giấc ngủ 82%, nhịp thở 15,2 → 14,7, hiển thị 15%, dải đỏ", () => {
    const r = computeRecovery(nightInput({ hrvMs: 49, rhr: 57, resp: 15.2 }, 82));
    closeTo(r.value, 14.7);
    expect(Math.round(r.value!)).toBe(15);
    expect(r.band).toBe("red");
    expect(r.z).toBeCloseTo(-1.298, 2);

    const byKey = Object.fromEntries(r.components.map((c) => [c.key, c]));
    expect(byKey.hrv!.z).toBeCloseTo(-1.686, 2);
    expect(byKey.resting_hr!.z).toBeCloseTo(-1.5, 6);
    expect(byKey.sleep!.z).toBeCloseTo(-0.2, 6);
    expect(byKey.respiration!.z).toBeCloseTo(-0.5, 6);
    // Chỉ một dấu hiệu (z_hrv ≤ −1,0) nên không áp trần 40.
    expect(r.cap).toBeNull();
    expect(r.flags).not.toContain("cap_illness_signs");
  });
});

describe("computeRecovery: không phụ thuộc thiết bị", () => {
  it("cùng dữ liệu gắn nhãn Cirqa và Fenix cho cùng điểm", () => {
    const night = { hrvMs: 61, rhr: 53, resp: 14.5 };
    const devices = [
      { device: "Cirqa", input: nightInput(night, 92) },
      { device: "Fenix", input: nightInput(night, 92) },
    ];
    const [cirqa, fenix] = devices.map((d) => computeRecovery(d.input));
    expect(cirqa!.value).not.toBeNull();
    expect(fenix).toEqual(cirqa);
    expect(Math.round(fenix!.value!)).toBe(76);
  });
});

describe("computeRecovery: trần an toàn Spec §4.3", () => {
  it("≥ 2 dấu hiệu sắp ốm trong ngày: trần 40, cờ cap_illness_signs", () => {
    // HRV rất tốt (z kẹp +3) nhưng nhịp nghỉ 59 ≥ 54 + max(2·2, 5) và nhịp thở 16,3 ≥ 14,6 + 1,5.
    // z_rr = −max(0, 3 − 1) = −2 (z kẹp ±3 trước khi trừ 1σ).
    // Z = 0,5·3 + 0,25·(−2,5) + 0,15·1 + 0,10·(−2) = 0,825 → 100·Φ(1,075) ≈ 85,9 trước trần.
    const r = computeRecovery(nightInput({ hrvMs: 80, rhr: 59, resp: 16.3 }, 100));
    expect(r.cap).toBe(40);
    expect(r.value).toBe(40);
    expect(r.band).toBe("yellow");
    expect(r.flags).toContain("cap_illness_signs");
    expect(r.z).toBeCloseTo(0.825, 6);
  });
});

describe("computeRecovery: các ca còn lại", () => {
  it.todo("chỉ một dấu hiệu sắp ốm thì không áp trần 40");
  it("nhật ký đánh dấu ốm/mệt (journalSick) áp trần 50 và cờ cap_journal_sick", () => {
    const r = computeRecovery(nightInput({ hrvMs: 61, rhr: 53, resp: 14.5 }, 92, { journalSick: true }));
    expect(r.value).toBe(50);
    expect(r.cap).toBe(50);
    expect(r.flags).toContain("cap_journal_sick");
    const plain = computeRecovery(nightInput({ hrvMs: 61, rhr: 53, resp: 14.5 }, 92, { journalSick: false }));
    expect(plain.cap).toBeNull();
    expect(plain.flags).not.toContain("cap_journal_sick");
  });
  it.todo("vừa ốm theo nhật ký vừa có ≥ 2 dấu hiệu thì lấy trần thấp hơn (40) và gắn cả hai cờ");
  it.todo("điểm trước trần thấp hơn trần thì giữ nguyên điểm nhưng vẫn ghi trần và cờ");
  it.todo("thiếu HRV đêm qua: value null, band null, cờ missing_hrv");
  it.todo("HRV ngoài 10–250 ms: value null, cờ missing_hrv");
  it.todo("không có giấc ngủ chính: value null, cờ no_main_sleep và missing_hrv");
  it.todo("giấc ngủ chính dưới 180 phút: value null, cờ main_sleep_too_short và missing_hrv");
  it.todo("nền HRV đang học (n < 7): value null, stage learning");
  it.todo("nền HRV tạm tính (n 7–13): có điểm, stage provisional, cờ provisional");
  it.todo("nền nhịp nghỉ tạm tính còn HRV đủ: stage provisional, cờ provisional");
  it.todo("nền nhịp nghỉ đang học: bỏ thành phần nhịp nghỉ, cờ rhr_component_skipped, Σw chỉ trên thành phần hợp lệ");
  it.todo("nhịp nghỉ ngoài 30–110: bỏ thành phần, cờ rhr_component_skipped, contribution chia cho Σw còn lại");
  it.todo("thiếu nhịp thở: bỏ thành phần, cờ respiration_component_skipped");
  it.todo("thiếu Giấc ngủ % (sleepPct null): bỏ thành phần giấc ngủ, vẫn có điểm");
  it.todo("nhịp thở thấp hơn nền không được cộng điểm (z_rr = 0)");
  it.todo("nhịp thở cao hơn nền dưới 1σ không bị phạt (z_rr = 0)");
  it.todo("z mỗi thành phần kẹp trong ±3; z_sleep kẹp ±3 với Giấc ngủ 20%");
  it.todo("điểm kẹp trong 1–99 ở Z rất cao và rất thấp");
  it.todo("dải xếp trên số đã làm tròn: 66,5 hiện 67% và vào dải xanh; 33,5 hiện 34% và vào dải vàng");
  it.todo("sleepPct âm, NaN hoặc vô hạn: ném RangeError");
  it.todo("illnessSigns: z_hrv ≤ −1,0 là một dấu hiệu dù chưa đủ chuỗi 3 ngày");
  it.todo("illnessSigns: nhịp nghỉ ≥ μ + max(2σ, 5) là một dấu hiệu, dùng 5 khi 2σ nhỏ hơn");
  it.todo("illnessSigns: nhịp thở ≥ μ + 1,5 là một dấu hiệu");
  it.todo("baseline của HRV trả về ms (e^μ), nhịp nghỉ trả về nhịp/phút");
});
