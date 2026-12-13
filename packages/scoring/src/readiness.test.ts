import { describe, expect, it } from "vitest";
import {
  computeReadiness,
  loadScore,
  readinessBand,
  recoveryTime,
  recoveryTimeScore,
  sleepDebtScore,
  stressZScore,
  type RecoverySession,
} from "./readiness.js";

const HOUR = 3_600_000;
const WAKE = new Date("2026-12-13T00:00:00Z");

/** Buổi kết thúc `hoursAgo` giờ trước lúc thức dậy. */
function session(id: string, load: number, hoursAgo: number): RecoverySession {
  return { id, type: "running", name: null, endAt: new Date(WAKE.getTime() - hoursAgo * HOUR), load, source: "garmin" };
}

describe("thời gian hồi phục (Spec §20.3, §20.7)", () => {
  it("test vector: võ tải 90 xong 14 giờ trước, chạy tải 60 xong 20 giờ trước -> 24 giờ", () => {
    const result = recoveryTime([session("vo", 90, 14), session("chay", 60, 20)], WAKE);
    expect(result.hours).toBeCloseTo(24, 9);
    expect(result.sessions.map((s) => [s.id, s.needHours, s.remainingHours])).toEqual([
      ["vo", 36, 22],
      ["chay", 24, 4],
    ]);
  });

  it("một buổi tải 40 xong 18 giờ trước: cần 16, còn 0, không có buổi nào được liệt kê", () => {
    expect(recoveryTime([session("a", 40, 18)], WAKE)).toEqual({ hours: 0, sessions: [] });
    expect(recoveryTimeScore(0)).toBe(100);
  });

  it("một buổi tải 90 xong 6 giờ trước: còn 30 giờ, điểm 37,5", () => {
    const { hours } = recoveryTime([session("a", 90, 6)], WAKE);
    expect(hours).toBeCloseTo(30, 9);
    expect(recoveryTimeScore(hours)).toBeCloseTo(37.5, 9);
  });

  it("một buổi tải 200 xong 1 giờ trước: cần tối đa 72, còn 71, điểm kẹp ở 0", () => {
    const { hours, sessions } = recoveryTime([session("a", 200, 1)], WAKE);
    expect(sessions[0]!.needHours).toBe(72);
    expect(hours).toBeCloseTo(71, 9);
    expect(recoveryTimeScore(hours)).toBe(0);
  });

  it("hai buổi còn 30 và 30 giờ: 30 + 0,5 × 30 = 45 giờ, điểm 6,25", () => {
    const { hours } = recoveryTime([session("a", 90, 6), session("b", 90, 6)], WAKE);
    expect(hours).toBeCloseTo(45, 9);
    expect(recoveryTimeScore(hours)).toBeCloseTo(6.25, 9);
  });

  it("hai buổi mỗi buổi còn 72 giờ: 108 giờ kẹp trần 96", () => {
    const { hours } = recoveryTime([session("a", 200, 0), session("b", 200, 0)], WAKE);
    expect(hours).toBe(96);
  });

  it("không có buổi nào: 0 giờ", () => {
    expect(recoveryTime([], WAKE)).toEqual({ hours: 0, sessions: [] });
  });

  it("bỏ buổi kết thúc sau lúc thức dậy, buổi quá 5 ngày và buổi có tải sai", () => {
    const later: RecoverySession = { ...session("sau", 150, 0), endAt: new Date(WAKE.getTime() + HOUR) };
    const old = session("cu", 300, 5 * 24 + 1);
    const negative = session("am", -5, 1);
    const nan = session("nan", Number.NaN, 1);
    expect(recoveryTime([later, old, negative, nan], WAKE).hours).toBe(0);
  });

  it("ném RangeError khi giờ thức dậy không hợp lệ", () => {
    expect(() => recoveryTime([], new Date("không phải ngày"))).toThrow(RangeError);
  });
});

describe("điểm từng thành phần (Spec §20.2)", () => {
  it("tải: 100 tới 1,3; 70 ở 1,42; 50 ở 1,5; 0 từ 2,0; tải thấp không bị trừ", () => {
    expect(loadScore(0.5)).toBe(100);
    expect(loadScore(1.3)).toBe(100);
    expect(loadScore(1.42)).toBeCloseTo(70, 9);
    expect(loadScore(1.5)).toBeCloseTo(50, 9);
    expect(loadScore(1.75)).toBeCloseTo(25, 9);
    expect(loadScore(2)).toBe(0);
    expect(loadScore(3)).toBe(0);
  });

  it("nợ ngủ: 100 khi không nợ, 44,167 ở 33,5 phút, 0 từ 60 phút", () => {
    expect(sleepDebtScore(0)).toBe(100);
    expect(sleepDebtScore(33.5)).toBeCloseTo(44.1667, 4);
    expect(sleepDebtScore(60)).toBe(0);
    expect(sleepDebtScore(90)).toBe(0);
  });

  it("căng thẳng: 100 × Φ(−z); z = −0,5 cho 69,146", () => {
    expect(stressZScore(-0.5)).toBeCloseTo(69.146, 2);
    expect(stressZScore(0)).toBeCloseTo(50, 5);
    expect(stressZScore(3)).toBeLessThan(0.2);
  });

  it("dải theo điểm đã làm tròn: 79,5 làm tròn thành 80", () => {
    expect(readinessBand(79.4)).toBe("ready");
    expect(readinessBand(79.5)).toBe("very_ready");
    expect(readinessBand(60)).toBe("ready");
    expect(readinessBand(59.4)).toBe("moderate");
    expect(readinessBand(39.5)).toBe("moderate");
    expect(readinessBand(39.4)).toBe("low");
  });
});

describe("computeReadiness (Spec §20.2, §20.7)", () => {
  const vector = { recovery: 76, sleepScore: 85, sleepDebtMin: 33.5, acwr: 1.42, recoveryHours: 24, stressZ: -0.5 };

  it("test vector: đủ sáu thành phần cho 65,631, dải Sẵn sàng", () => {
    const r = computeReadiness(vector);
    expect(r.value).toBeCloseTo(65.631, 2);
    expect(r.band).toBe("ready");
    expect(r.missing).toEqual([]);
    expect(r.parts.map((p) => [p.key, Math.round(p.score * 1000) / 1000])).toEqual([
      ["recovery", 76],
      ["sleep_score", 85],
      ["sleep_debt", 44.167],
      ["load", 70],
      ["recovery_time", 50],
      ["stress", 69.146],
    ]);
    expect(r.parts.reduce((s, p) => s + p.share, 0)).toBeCloseTo(1, 12);
    expect(r.parts.reduce((s, p) => s + p.contribution, 0)).toBeCloseTo(r.value!, 12);
  });

  it("thiếu căng thẳng hôm qua: chia lại trọng số, 65,241 và ghi thành phần thiếu", () => {
    const r = computeReadiness({ ...vector, stressZ: null });
    expect(r.value).toBeCloseTo(65.241, 2);
    expect(r.missing).toEqual(["stress"]);
    expect(r.parts.find((p) => p.key === "recovery")!.share).toBeCloseTo(0.3 / 0.9, 12);
  });

  it("không có Hồi phục: không có điểm dù đủ thành phần khác", () => {
    const r = computeReadiness({ ...vector, recovery: null });
    expect(r).toMatchObject({ value: null, band: null, reason: "no_recovery", parts: [] });
    expect(r.missing).toContain("recovery");
  });

  it("chỉ còn 3 thành phần: không có điểm; đủ 4 thì có", () => {
    const three = computeReadiness({ recovery: 76, sleepScore: null, sleepDebtMin: null, acwr: null, recoveryHours: 0, stressZ: 0.5 });
    expect(three).toMatchObject({ value: null, reason: "too_few_components" });
    const four = computeReadiness({ recovery: 76, sleepScore: 85, sleepDebtMin: null, acwr: null, recoveryHours: 0, stressZ: 0.5 });
    expect(four.value).not.toBeNull();
    expect(four.parts).toHaveLength(4);
    expect(four.missing).toEqual(["sleep_debt", "load"]);
  });

  it("giá trị không hữu hạn coi như thiếu, không làm điểm thành NaN", () => {
    const r = computeReadiness({ ...vector, sleepScore: Number.NaN, acwr: Number.POSITIVE_INFINITY });
    expect(Number.isFinite(r.value)).toBe(true);
    expect(r.missing).toEqual(["sleep_score", "load"]);
  });

  it("Sleep Score ngoài 0–100 bị kẹp", () => {
    const r = computeReadiness({ ...vector, sleepScore: 140 });
    expect(r.parts.find((p) => p.key === "sleep_score")!.score).toBe(100);
  });

  it("điểm luôn nằm trong 0–100 ở các cực", () => {
    const worst = computeReadiness({ recovery: 1, sleepScore: 0, sleepDebtMin: 60, acwr: 3, recoveryHours: 96, stressZ: 3 });
    const best = computeReadiness({ recovery: 99, sleepScore: 100, sleepDebtMin: 0, acwr: 1, recoveryHours: 0, stressZ: -3 });
    expect(worst.value!).toBeGreaterThanOrEqual(0);
    expect(worst.value!).toBeLessThan(5);
    expect(worst.band).toBe("low");
    expect(best.value!).toBeLessThanOrEqual(100);
    expect(best.value!).toBeGreaterThan(95);
    expect(best.band).toBe("very_ready");
  });
});
