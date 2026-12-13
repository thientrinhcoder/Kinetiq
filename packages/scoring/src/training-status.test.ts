import { describe, expect, it } from "vitest";
import { ewmaLambda, ewmaSeries } from "./ewma.js";
import {
  classifyTrainingStatus,
  computeTrainingStatus,
  dayLoad,
  resolveSessionLoad,
  stabilizeLabels,
  trainingAcwr,
  vo2Trend,
  type TrainingDay,
  type TrainingSession,
  type TrainingStatusLabel,
  type Vo2Trend,
} from "./training-status.js";

const DAY = 86_400_000;
const shift = (date: string, n: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const D = "2026-12-08";

describe("EWMA tải và ACWR (Spec §19.5)", () => {
  it("A = 52,0, C = 47,966, ACWR = 1,084 khi hôm qua A = 40, C = 45 và hôm nay L = 88", () => {
    const a = ewmaLambda(7) * 88 + (1 - ewmaLambda(7)) * 40;
    const c = ewmaLambda(28) * 88 + (1 - ewmaLambda(28)) * 45;
    expect(a).toBeCloseTo(52.0, 3);
    expect(c).toBeCloseTo(47.966, 3);
    expect(trainingAcwr(a, c)).toBeCloseTo(1.084, 3);
  });

  it("sàn mãn tính 10: A = 5, C = 4 cho ACWR 0,5", () => {
    expect(trainingAcwr(5, 4)).toBe(0.5);
  });

  it("chuỗi đủ dài cho đúng EWMA của ewma.ts", () => {
    const loads = [0, 60, 0, 45, 90, 0, 0, 30, 0, 75, 0, 0, 20, 55, 0, 0, 80, 0, 40, 0, 0, 35, 0, 60, 0, 0, 25, 0, 70, 0, 50];
    const days: TrainingDay[] = loads.map((load, i) => ({
      date: shift("2026-11-01", i),
      sessions: load > 0 ? [session(`s${i}`, shift("2026-11-01", i), load)] : [],
      hrvStatus: "BALANCED",
    }));
    const result = computeTrainingStatus({ days, vo2Max: [] });
    expect(result.acute).toBeCloseTo(ewmaSeries(loads, 7).at(-1)!, 10);
    expect(result.chronic).toBeCloseTo(ewmaSeries(loads, 28).at(-1)!, 10);
    expect(result.chainDays).toBe(31);
  });
});

function session(id: string, date: string, load: number | null, source: TrainingSession["source"] = "garmin"): TrainingSession {
  return { id, type: "running", name: null, date, load, source };
}

describe("classifyTrainingStatus (Spec §19.2, §19.5)", () => {
  const base = { chainDays: 40, validSessions14d: 6 };
  const rows: [number, string | null, Vo2Trend, TrainingStatusLabel, number][] = [
    [52.0 / 47.966, "BALANCED", "up", "productive", 7],
    [30 / 36, "BALANCED", "flat", "maintaining", 6],
    [20 / 36, "BALANCED", "flat", "recovery", 5],
    [20 / 36, "BALANCED", "down", "detraining", 4],
    [12 / 36, "BALANCED", "unknown", "detraining", 4],
    [60 / 36, "BALANCED", "unknown", "overreaching", 2],
    [50 / 36, "LOW", "unknown", "overreaching", 2],
    [50 / 36, "BALANCED", "unknown", "productive", 7],
    [38 / 36, "BALANCED", "down", "unproductive", 3],
    [34 / 36, "POOR", "unknown", "unproductive", 3],
    [5 / 10, "BALANCED", "flat", "recovery", 5],
  ];
  it.each(rows)("ACWR %f, HRV %s, VO2 %s cho %s (luật %i)", (acwr, hrvStatus, vo2, label, rule) => {
    expect(classifyTrainingStatus({ acwr, hrvStatus, vo2Trend: vo2, ...base })).toEqual({ label, rule });
  });

  it("chỉ 2 buổi hợp lệ trong 14 ngày thì chưa đủ dữ liệu dù ACWR 1,667", () => {
    expect(classifyTrainingStatus({ acwr: 60 / 36, hrvStatus: "BALANCED", vo2Trend: "unknown", chainDays: 40, validSessions14d: 2 })).toEqual({
      label: "insufficient_data",
      rule: 1,
    });
  });

  it("chuỗi 27 ngày thì chưa đủ dữ liệu, 28 ngày thì xếp nhãn", () => {
    const args = { acwr: 1.1, hrvStatus: null, vo2Trend: "flat" as const, validSessions14d: 5 };
    expect(classifyTrainingStatus({ ...args, chainDays: 27 }).label).toBe("insufficient_data");
    expect(classifyTrainingStatus({ ...args, chainDays: 28 }).label).toBe("productive");
  });

  describe("biên (HRV BALANCED, VO2 đi ngang trừ khi nêu)", () => {
    const at = (acwr: number, hrvStatus: string | null = "BALANCED", vo2: Vo2Trend = "flat") =>
      classifyTrainingStatus({ acwr, hrvStatus, vo2Trend: vo2, ...base }).label;
    it("0,5 là Phục hồi, 0,5 kèm VO2 giảm là Giảm sút", () => {
      expect(at(18 / 36)).toBe("recovery");
      expect(at(18 / 36, "BALANCED", "down")).toBe("detraining");
      expect(at(0.499)).toBe("detraining");
    });
    it("0,8 là Duy trì, 1,0 là Hiệu quả", () => {
      expect(at(40 / 50)).toBe("maintaining");
      expect(at(36 / 36)).toBe("productive");
    });
    it("1,3 kèm HRV LOW là Không hiệu quả, 1,5 là Hiệu quả", () => {
      expect(at(65 / 50, "LOW")).toBe("unproductive");
      expect(at(54 / 36)).toBe("productive");
    });
    it("HRV UNBALANCED hoặc thiếu không bị coi là xấu", () => {
      expect(at(1.4, "UNBALANCED")).toBe("productive");
      expect(at(1.4, null)).toBe("productive");
    });
  });
});

describe("vo2Trend (Spec §19.5)", () => {
  const m = (offset: number, value: number) => ({ date: shift(D, offset), value });
  it("47,2 (D−24), 46,8 (D−10), 46,5 (D−2) cho Δ −0,7: giảm", () => {
    const r = vo2Trend([m(-24, 47.2), m(-10, 46.8), m(-2, 46.5)], D);
    expect(r).toMatchObject({ trend: "down", delta: -0.7 });
    expect(r.first?.value).toBe(47.2);
    expect(r.last?.value).toBe(46.5);
  });
  it("47,0 (D−20), 47,3 (D−3) cho +0,3: đi ngang", () => {
    expect(vo2Trend([m(-20, 47.0), m(-3, 47.3)], D)).toMatchObject({ trend: "flat", delta: 0.3 });
  });
  it("hai lần đo cách 3 ngày hoặc một lần đo là không rõ", () => {
    expect(vo2Trend([m(-12, 46.0), m(-9, 47.0)], D).trend).toBe("unknown");
    expect(vo2Trend([m(-5, 46.5)], D).trend).toBe("unknown");
    expect(vo2Trend([], D)).toEqual({ trend: "unknown", delta: null, first: null, last: null });
  });
  it("đúng ±0,5 là tăng hoặc giảm; D−27 còn trong cửa sổ, D−28 đã ra ngoài", () => {
    expect(vo2Trend([m(-20, 47.0), m(-3, 47.5)], D).trend).toBe("up");
    expect(vo2Trend([m(-20, 47.5), m(-3, 47.0)], D).trend).toBe("down");
    expect(vo2Trend([m(-27, 47.0), m(-3, 47.5)], D).trend).toBe("up");
    expect(vo2Trend([m(-28, 47.0), m(-3, 47.5)], D).trend).toBe("unknown");
  });
  it("số đo thật 16/11 51,7 và 08/12 53,1 cho tăng 1,4", () => {
    expect(vo2Trend([{ date: "2026-11-16", value: 51.7 }, { date: "2026-12-08", value: 53.1 }], "2026-12-08")).toMatchObject({ trend: "up", delta: 1.4 });
  });
  it("bỏ lần đo sau ngày tính và giá trị không dương", () => {
    expect(vo2Trend([m(-20, 47.0), m(1, 50), m(-3, 0)], D).trend).toBe("unknown");
  });
});

describe("stabilizeLabels (Spec §19.3, 2 ngày)", () => {
  const D1: TrainingStatusLabel = "maintaining";
  const E: TrainingStatusLabel = "productive";
  const N: TrainingStatusLabel = "insufficient_data";
  it("Duy trì, Duy trì, Hiệu quả, Hiệu quả, Hiệu quả, Duy trì cho Duy trì, Duy trì, Duy trì, Hiệu quả, Hiệu quả, Hiệu quả", () => {
    expect(stabilizeLabels([D1, D1, E, E, E, D1])).toEqual([D1, D1, D1, E, E, E]);
  });
  it("Chưa đủ dữ liệu đi qua ngay cả hai chiều", () => {
    expect(stabilizeLabels([N, N, E, D1, D1])).toEqual([N, N, E, E, D1]);
    expect(stabilizeLabels([E, E, D1, N])).toEqual([E, E, E, N]);
  });
  it("chuỗi rỗng và một ngày", () => {
    expect(stabilizeLabels([])).toEqual([]);
    expect(stabilizeLabels([E])).toEqual([E]);
  });
});

describe("resolveSessionLoad và dayLoad (Spec §19.1)", () => {
  it("ưu tiên Training Load của nguồn kể cả bằng 0", () => {
    expect(resolveSessionLoad(0, 55)).toEqual({ load: 0, source: "garmin" });
    expect(resolveSessionLoad(81.2, null)).toEqual({ load: 81.2, source: "garmin" });
  });
  it("thiếu thì dùng TRIMP, thiếu cả hai thì bỏ", () => {
    expect(resolveSessionLoad(null, 40.3)).toEqual({ load: 40.3, source: "trimp" });
    expect(resolveSessionLoad(undefined, 0)).toEqual({ load: 0, source: "trimp" });
    expect(resolveSessionLoad(null, null)).toEqual({ load: null, source: "missing" });
    expect(resolveSessionLoad(-3, null)).toEqual({ load: null, source: "missing" });
  });
  it("tải ngày cộng mọi buổi có tải, bỏ buổi thiếu, kể cả buổi dưới ngưỡng hợp lệ", () => {
    expect(dayLoad({ sessions: [session("a", D, 3.6), session("b", D, 40), session("c", D, null, "missing")] })).toBeCloseTo(43.6, 10);
  });
});

describe("computeTrainingStatus", () => {
  /** 40 ngày, mỗi 2 ngày một buổi tải `load`. */
  function chain(load: (i: number) => number, hrv = "BALANCED", n = 40): TrainingDay[] {
    return Array.from({ length: n }, (_, i) => {
      const date = shift("2026-10-01", i);
      const l = load(i);
      return { date, sessions: l > 0 ? [session(`s${i}`, date, l)] : [], hrvStatus: hrv };
    });
  }

  it("tải đều đặn cho Hiệu quả với ACWR gần 1", () => {
    const r = computeTrainingStatus({ days: chain((i) => (i % 2 === 1 ? 60 : 0)), vo2Max: [] });
    expect(r.label).toBe("productive");
    expect(r.rawLabel).toBe("productive");
    expect(r.rule).toBe(7);
    expect(r.acwr).toBeGreaterThan(0.95);
    expect(r.acwr).toBeLessThan(1.2);
    expect(r.validSessions14d).toBe(7);
  });

  it("tải tăng vọt ở tuần cuối cho Quá tải; nhãn chỉ đổi sau 2 ngày", () => {
    const days = chain((i) => (i >= 34 ? 150 : i % 3 === 0 ? 40 : 0), "BALANCED", 40);
    const last = computeTrainingStatus({ days, vo2Max: [] });
    expect(last.rawLabel).toBe("overreaching");
    const prev = computeTrainingStatus({ days: days.slice(0, -1), vo2Max: [] });
    const now = computeTrainingStatus({ days, vo2Max: [] });
    // Nếu hôm trước thô khác hôm nay thì hiển thị hôm nay giữ nhãn hôm trước.
    if (prev.rawLabel !== now.rawLabel) expect(now.label).toBe(prev.label);
    else expect(now.label).toBe(now.rawLabel);
  });

  it("chuỗi ngắn hơn 28 ngày là Chưa đủ dữ liệu, vẫn có ACWR", () => {
    const r = computeTrainingStatus({ days: chain((i) => (i % 2 === 1 ? 60 : 0), "BALANCED", 20), vo2Max: [] });
    expect(r.label).toBe("insufficient_data");
    expect(r.rule).toBe(1);
    expect(r.acwr).toBeGreaterThan(0);
  });

  it("nhãn thô và hiển thị khác nhau khi nhãn mới mới 1 ngày", () => {
    // Hôm nay tải về 0 nên ACWR tụt; hôm trước vẫn Hiệu quả.
    const days = chain((i) => (i % 2 === 1 ? 60 : 0));
    const steady = computeTrainingStatus({ days, vo2Max: [] });
    const dropped = days.map((d, i) => (i >= 36 ? { ...d, sessions: [] } : d));
    const r = computeTrainingStatus({ days: dropped, vo2Max: [] });
    const before = computeTrainingStatus({ days: dropped.slice(0, -1), vo2Max: [] });
    expect(steady.label).toBe("productive");
    expect(r.rawLabel).not.toBe("productive");
    // Kết quả thô hôm nay khác hôm qua thì nhãn hiển thị giữ nhãn hôm qua.
    expect(before.rawLabel).not.toBe(r.rawLabel);
    expect(r.label).toBe(before.label);
  });

  it("buổi liệt kê là buổi 7 ngày cuối, mới nhất trước, kèm nguồn tải và cờ", () => {
    const days = chain((i) => (i % 2 === 1 ? 60 : 0));
    days[38] = { ...days[38]!, sessions: [session("trimp-buoi", days[38]!.date, 42, "trimp"), session("thieu", days[38]!.date, null, "missing")] };
    const r = computeTrainingStatus({ days, vo2Max: [] });
    expect(r.sessions.map((s) => s.id)).toEqual(["s39", "thieu", "trimp-buoi", "s37", "s35", "s33"]);
    expect(r.flags).toEqual(expect.arrayContaining(["session_load_missing", "trimp_fallback_used"]));
  });

  it("HRV Status hôm nay và VO2 max đi vào kết quả", () => {
    const days = chain((i) => (i % 2 === 1 ? 60 : 0), "LOW");
    const r = computeTrainingStatus({ days, vo2Max: [{ date: shift(days.at(-1)!.date, -20), value: 52 }, { date: shift(days.at(-1)!.date, -2), value: 51 }] });
    expect(r).toMatchObject({ hrvStatus: "LOW", hrvBad: true, rule: 3, label: "unproductive" });
    expect(r.vo2.trend).toBe("down");
  });

  it("lỗi: chuỗi rỗng, ngày không liền nhau, tải âm", () => {
    expect(() => computeTrainingStatus({ days: [], vo2Max: [] })).toThrow(RangeError);
    const days = chain(() => 10, "BALANCED", 3);
    expect(() => computeTrainingStatus({ days: [days[0]!, days[2]!], vo2Max: [] })).toThrow(/liền nhau/);
    expect(() => computeTrainingStatus({ days: [{ ...days[0]!, sessions: [session("x", days[0]!.date, -1)] }], vo2Max: [] })).toThrow(RangeError);
  });

  it("nhãn của ngày cuối không đổi khi thêm ngày cũ hơn 112 ngày vào đầu chuỗi (chỉ phần dư khởi tạo < 0,3%)", () => {
    const long = chain((i) => (i % 2 === 1 ? 60 : 0), "BALANCED", 200);
    const cut = long.slice(-113);
    const a = computeTrainingStatus({ days: long, vo2Max: [] });
    const b = computeTrainingStatus({ days: cut, vo2Max: [] });
    expect(b.label).toBe(a.label);
    expect(Math.abs(a.acwr - b.acwr)).toBeLessThan(0.01);
  });
});
