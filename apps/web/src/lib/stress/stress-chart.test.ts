import type { StressPoint } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { buildStressChart, segmentPath, type ChartBox } from "./stress-chart";

const BOX: ChartBox = { width: 338, height: 188, padding: { top: 8, right: 8, bottom: 40, left: 28 } };

/** Ô 10 phút bắt đầu `HH:mm` giờ Việt Nam của ngày 05/12/2026. */
const point = (hhmm: string, value: number | null): StressPoint => ({
  ts: new Date(`2026-12-05T${hhmm}:00+07:00`).toISOString(),
  value,
  state: value === null ? "motion" : "scored",
});

describe("buildStressChart", () => {
  it("chuỗi rỗng thì không có biểu đồ", () => {
    expect(buildStressChart([], BOX)).toBeNull();
  });

  it("trục X phủ từ giờ tròn trước ô đầu tới giờ tròn sau ô cuối, giờ Việt Nam", () => {
    const chart = buildStressChart([point("06:10", 30), point("22:20", 40)], BOX)!;
    expect(chart.startLabel).toBe("06:00");
    expect(chart.endLabel).toBe("23:00");
    expect(chart.plot).toEqual({ left: 28, right: 330, top: 8, bottom: 148 });
  });

  it("ngày dài hơn 14 giờ: mốc cách nhau 4 giờ; ngắn hơn 8 giờ: cách nhau 2 giờ", () => {
    const long = buildStressChart([point("06:10", 30), point("22:20", 40)], BOX)!;
    expect(long.ticks.map((t) => t.label)).toEqual(["08:00", "12:00", "16:00", "20:00"]);
    const short = buildStressChart([point("08:00", 30), point("13:50", 40)], BOX)!;
    expect(short.ticks.map((t) => t.label)).toEqual(["08:00", "10:00", "12:00", "14:00"]);
  });

  it("y: 0 ở đáy vùng vẽ, 100 ở đỉnh, giá trị ngoài thang bị kẹp", () => {
    const chart = buildStressChart([point("06:00", 0)], BOX)!;
    expect(chart.yFor(0)).toBe(148);
    expect(chart.yFor(100)).toBe(8);
    expect(chart.yFor(50)).toBe(78);
    expect(chart.yFor(-5)).toBe(148);
    expect(chart.yFor(130)).toBe(8);
  });

  it("các ô liên tiếp nối một nét; ô vận động hoặc khoảng hở ngắt nét", () => {
    const chart = buildStressChart(
      [point("06:00", 10), point("06:10", 20), point("06:20", null), point("06:30", 30), point("07:00", 40), point("07:10", 50)],
      BOX,
    )!;
    expect(chart.segments.map((s) => s.map((p) => p.value))).toEqual([[10, 20], [30], [40, 50]]);
    expect(chart.motion).toHaveLength(1);
  });

  it("điểm nằm giữa ô 10 phút; vạch vận động rộng đúng một ô", () => {
    const chart = buildStressChart([point("06:00", 10), point("06:10", null), point("07:00", 20)], BOX)!;
    const [first] = chart.segments[0]!;
    const motion = chart.motion[0]!;
    // Trục 06:00–08:00 (120 phút) trên 302 đơn vị; một ô 10 phút rộng 25,17.
    expect(motion.width).toBeCloseTo(302 / 12, 6);
    expect(first!.x).toBeCloseTo(28 + (5 / 120) * 302, 6);
  });

  it("ts hỏng thì không dựng biểu đồ thay vì vẽ sai", () => {
    expect(buildStressChart([{ ts: "không phải ngày", value: 10, state: "scored" }], BOX)).toBeNull();
  });
});

describe("segmentPath", () => {
  it("một điểm không có đường; hai điểm trở lên là M…L…", () => {
    expect(segmentPath([{ x: 1, y: 2, value: 3 }])).toBeNull();
    expect(
      segmentPath([
        { x: 1, y: 2, value: 3 },
        { x: 4.55, y: 6, value: 7 },
      ]),
    ).toBe("M1.0 2.0 L4.5 6.0");
  });
});
