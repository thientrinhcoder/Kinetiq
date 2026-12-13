import type { StressDay } from "@kinetiq/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildChartLabel, garminQualifierLabel } from "./stress-copy";
import { StressDayView } from "./stress-day-view";

const at = (hhmm: string) => new Date(`2026-12-05T${hhmm}:00+07:00`).toISOString();

const day: StressDay = {
  date: "2026-12-05",
  algoVersion: "1.3.0",
  kinetiq: {
    value: 45.4,
    band: "low",
    confidence: "full",
    max: 78.6,
    sleepAvg: 11.2,
    durationSec: { rest: 18_000, low: 14_400, medium: 7_200, high: 3_600, activity: 2_400, uncategorized: 10_800 },
    coverage: 0.874,
    scoredSamples: 2_100,
    hrRestBpm: 51,
    hrMaxBpm: 188,
    series: [
      { ts: at("06:10"), value: 12, state: "scored" },
      { ts: at("06:20"), value: 30, state: "scored" },
      { ts: at("06:30"), value: null, state: "motion" },
      { ts: at("12:00"), value: 82, state: "scored" },
    ],
    flags: [],
  },
  garmin: {
    avg: 38,
    maxLevel: 97,
    qualifier: "balanced",
    durationSec: { rest: 17_400, low: 15_000, medium: 5_400, high: 1_800, activity: 3_600, uncategorized: 9_600 },
  },
};

const render = (value: StressDay) => renderToStaticMarkup(createElement(StressDayView, { day: value }));

describe("StressDayView", () => {
  it("có đường S(t), thanh thời gian theo mức và số Garmin phụ; nhãn 'Ước tính từ nhịp tim'", () => {
    const html = render(day);
    expect(html).toContain("Ước tính từ nhịp tim");
    expect(html).toContain('data-slot="stress-chart"');
    expect(html).toContain('data-slot="stress-durations"');
    expect(html).toContain('data-slot="stress-garmin"');
    expect(html).toContain("Số của Garmin, để đối chiếu");
    expect(html).toContain("Cân bằng");
  });

  it("số tóm tắt làm tròn, dải xếp theo số đã làm tròn (45,4 → 45, Thấp), kèm cao nhất và khi ngủ", () => {
    const html = render(day);
    expect(html).toMatch(/data-slot="stress-value"[^>]*>45</);
    expect(html).toContain('data-band="low"');
    expect(html).toContain(">Thấp<");
    expect(html).toContain(">79<");
    expect(html).toContain(">11<");
    expect(html).toContain("87%");
  });

  it("thời gian theo mức hiện cả Kinetiq và Garmin cạnh nhau, định dạng giờ phút", () => {
    const html = render(day);
    expect(html).toContain("5 giờ");
    expect(html).toContain("4 giờ 50 phút");
    expect(html).toContain("4 giờ");
    expect(html).toContain("4 giờ 10 phút");
    expect(html).toContain("Vận động");
    expect(html).toContain("Không đo");
  });

  it("có ô vận động thì ghi chú vạch xám; không có thì không nhắc", () => {
    expect(render(day)).toContain("Vạch xám dưới trục");
    const noMotion = { ...day, kinetiq: { ...day.kinetiq!, series: day.kinetiq!.series.filter((p) => p.state === "scored") } };
    expect(render(noMotion)).not.toContain("Vạch xám");
  });

  it("cờ provisional và low_wear_coverage hiện chip; cờ khác không", () => {
    const html = render({ ...day, kinetiq: { ...day.kinetiq!, flags: ["provisional", "low_wear_coverage", "default_profile_used"] } });
    expect(html).toContain("Tạm tính");
    expect(html).toContain("Thiếu dữ liệu đeo");
    expect(html).not.toContain("default_profile_used");
  });

  it("ngày chưa có dòng điểm: trạng thái trống, không có đường hay thanh; số Garmin vẫn hiện", () => {
    const html = render({ ...day, kinetiq: null });
    expect(html).toContain("Chưa có căng thẳng cho ngày này");
    expect(html).not.toContain('data-slot="stress-chart"');
    expect(html).not.toContain('data-slot="stress-durations"');
    expect(html).toContain('data-slot="stress-garmin"');
  });

  it("không tính được (thiếu nhịp nghỉ nền): hiện —, giải thích lý do, không có dải", () => {
    const html = render({
      ...day,
      kinetiq: { ...day.kinetiq!, value: null, band: null, confidence: null, max: null, sleepAvg: null, series: [], flags: ["stress_not_computable"] },
    });
    expect(html).toMatch(/data-slot="stress-value"[^>]*>—</);
    expect(html).toContain("Chưa đủ nhịp tim nghỉ nền");
    expect(html).not.toContain("data-band=");
    expect(html).toContain("Chưa có đoạn nào trong ngày đủ điều kiện để tính.");
  });

  it("Garmin chưa trả số: báo rõ, không bịa số", () => {
    const html = render({
      ...day,
      garmin: {
        avg: null,
        maxLevel: null,
        qualifier: null,
        durationSec: { rest: null, low: null, medium: null, high: null, activity: null, uncategorized: null },
      },
    });
    expect(html).toContain("Garmin chưa trả số căng thẳng cho ngày này.");
  });
});

describe("stress-copy", () => {
  it("nhãn Garmin: biết thì dịch, lạ thì bỏ", () => {
    expect(garminQualifierLabel("very_stressful")).toBe("Rất căng thẳng");
    expect(garminQualifierLabel("UNKNOWN")).toBeNull();
    expect(garminQualifierLabel(null)).toBeNull();
  });

  it("lời đọc của đường: khoảng giờ, trung bình kèm mức, cao nhất, nguồn", () => {
    expect(buildChartLabel(day.kinetiq!)).toBe(
      "Đường căng thẳng trong ngày, từ 06:10 đến 12:10, trung bình 45, mức Thấp, cao nhất 79, ước tính từ nhịp tim",
    );
  });
});
