import { HabitImpactSchema, type HabitImpact, type HabitMetricImpact, type JournalItem } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import {
  FORBIDDEN_CAUSAL_WORDS,
  HABIT_EMPTY_DESCRIPTIONS,
  HABIT_EMPTY_TITLE,
  HABIT_STATUS_LABELS,
  UNCLEAR_DESCRIPTION,
  computedAtLabel,
  habitCardStatus,
  habitCountsLabel,
  habitEntryDescription,
  habitImpactEmptyKind,
  habitImpactIntro,
  habitMetricView,
  habitProgress,
  hasCausalWording,
  sortHabitImpacts,
  windowRangeLabel,
} from "./habit-impact-logic";

const insufficient = (withCount: number, withoutCount: number, unit: "point" | "ms" = "point"): HabitMetricImpact => ({
  status: "insufficient",
  withCount,
  withoutCount,
  unit,
});
const unclear = (withCount: number, withoutCount: number, unit: "point" | "ms" = "point"): HabitMetricImpact => ({
  status: "unclear",
  withCount,
  withoutCount,
  unit,
});

let seq = 0;
/** Dựng một thói quen và kiểm bằng schema hợp đồng, để ca thử không lệch luật của API. */
function habit(
  name: string,
  counts: [number, number],
  metrics: Partial<HabitImpact["metrics"]>,
  sentence: string | null = null,
): HabitImpact {
  seq += 1;
  const [withCount, withoutCount] = counts;
  return HabitImpactSchema.parse({
    itemId: `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
    name,
    category: "activity",
    kind: "check",
    withCount,
    withoutCount,
    metrics: {
      recovery: metrics.recovery ?? insufficient(Math.min(withCount, 4), withoutCount),
      hrv: metrics.hrv ?? insufficient(Math.min(withCount, 4), withoutCount, "ms"),
      sleep: metrics.sleep ?? insufficient(Math.min(withCount, 4), withoutCount),
    },
    sentence,
  });
}

const stretching = habit(
  "Giãn cơ",
  [12, 43],
  {
    recovery: { status: "clear", withCount: 12, withoutCount: 41, unit: "point", delta: 7.2, ci95: [3.1, 10.8] },
    hrv: unclear(12, 43, "ms"),
    sleep: unclear(12, 43),
  },
  "Những ngày giãn cơ đi kèm Hồi phục sáng hôm sau cao hơn trung bình 7 điểm.",
);
const coffee = habit(
  "Cà phê",
  [21, 34],
  {
    recovery: unclear(21, 34),
    hrv: { status: "clear", withCount: 20, withoutCount: 33, unit: "ms", delta: -6.4, ci95: [-9.2, -3.1] },
    sleep: unclear(21, 34),
  },
  "Những ngày uống cà phê liên quan tới HRV sáng hôm sau thấp hơn trung bình 6 ms.",
);
const magnesium = habit("Magie", [9, 46], { recovery: unclear(9, 46), hrv: unclear(9, 46, "ms"), sleep: unclear(9, 46) });
const zinc = habit("Kẽm", [3, 52], {});
const water = habit("Nước", [55, 0], {
  recovery: insufficient(55, 0),
  hrv: insufficient(55, 0, "ms"),
  sleep: insufficient(55, 0),
});

describe("số lần Có và Không", () => {
  it("mỗi thói quen hiện `Có 7 lần · Không 21 lần`", () => {
    expect(habitCountsLabel(7, 21)).toBe("Có 7 lần · Không 21 lần");
  });
  it("số lớn có dấu chấm hàng nghìn, số 0 vẫn hiện", () => {
    expect(habitCountsLabel(0, 1200)).toBe("Có 0 lần · Không 1.200 lần");
  });
});

describe("trạng thái của thẻ", () => {
  it("có một chỉ số clear thì thẻ là clear", () => {
    expect(habitCardStatus(stretching)).toBe("clear");
  });
  it("không có clear nhưng có unclear thì thẻ là unclear", () => {
    expect(habitCardStatus(magnesium)).toBe("unclear");
  });
  it("cả ba chỉ số insufficient thì thẻ là insufficient", () => {
    expect(habitCardStatus(zinc)).toBe("insufficient");
  });
  it.todo("một chỉ số unclear, hai chỉ số insufficient (sáng hôm sau thiếu HRV) thì thẻ là unclear");
});

describe("dòng chỉ số", () => {
  it("clear tăng hiện `Cao hơn 7 điểm` kèm khoảng tin cậy và số mẫu của chỉ số", () => {
    const view = habitMetricView(stretching.metrics.recovery);
    expect(view).toEqual({
      status: "clear",
      direction: "up",
      headline: "Cao hơn 7 điểm",
      detail: "Khoảng tin cậy 95%: 3 đến 11 điểm · 12 lần có, 41 lần không",
    });
  });
  it("clear giảm hiện `Thấp hơn 6 ms`, khoảng tin cậy dùng dấu trừ U+2212", () => {
    const view = habitMetricView(coffee.metrics.hrv);
    expect(view.headline).toBe("Thấp hơn 6 ms");
    expect(view.status === "clear" && view.detail).toBe("Khoảng tin cậy 95%: −9 đến −3 ms · 20 lần có, 33 lần không");
  });
  it("unclear hiện `Chưa thấy liên quan rõ`, không có số", () => {
    expect(habitMetricView(magnesium.metrics.hrv)).toEqual({ status: "unclear", headline: "Chưa thấy liên quan rõ" });
  });
  it("insufficient hiện `3/5 lần` theo nhóm ít hơn, không có Δ", () => {
    expect(habitMetricView(zinc.metrics.recovery)).toEqual({ status: "insufficient", headline: "3/5 lần" });
    expect(habitMetricView(water.metrics.sleep).headline).toBe("0/5 lần");
  });
  it.todo("Δ làm tròn nửa lên: 6,5 điểm hiện `Cao hơn 7 điểm` (theo formatNumber)");
});

describe("tiến độ của thẻ đang thu thập", () => {
  it("nhóm Có dưới 5: `Cần ít nhất 5 lần có Kẽm để so`, `3/5 lần`, thanh 3 trên 5", () => {
    expect(habitProgress(zinc)).toMatchObject({
      group: "with",
      value: 3,
      max: 5,
      label: "Cần ít nhất 5 lần có Kẽm để so",
      valueText: "3/5 lần",
      ariaLabel: "Kẽm: 3 trên 5 lần có",
    });
  });
  it("nhóm Không dưới 5: `Cần ít nhất 5 ngày không ghi Nước để so`, `0/5 lần`", () => {
    expect(habitProgress(water)).toMatchObject({
      group: "without",
      value: 0,
      label: "Cần ít nhất 5 ngày không ghi Nước để so",
      valueText: "0/5 lần",
    });
  });
  it("cả hai nhóm dưới 5 thì dùng câu và số của nhóm Có", () => {
    const both = habit("Xông hơi", [2, 3], {});
    expect(habitProgress(both)).toMatchObject({ group: "with", value: 2, missing: 5 });
  });
  it.todo("số ngày ở hàng đầu đủ 5 nhưng sáng hôm sau thiếu số đo thì tiến độ theo số mẫu của chỉ số");
});

describe("thứ tự thẻ", () => {
  it("clear (rõ nhất trước), rồi unclear, rồi insufficient còn thiếu ít trước", () => {
    const sorted = sortHabitImpacts([water, zinc, magnesium, coffee, stretching]);
    // Cà phê |6,4|/3 ms > Giãn cơ |7,2|/5 điểm. Kẽm thiếu 2 lần, Nước thiếu 5 lần.
    expect(sorted.map((item) => item.name)).toEqual(["Cà phê", "Giãn cơ", "Magie", "Kẽm", "Nước"]);
  });
  it("cùng hạng giữ thứ tự danh mục của API", () => {
    const a = habit("Massage", [9, 40], { recovery: unclear(9, 40), hrv: unclear(9, 40, "ms"), sleep: unclear(9, 40) });
    expect(sortHabitImpacts([magnesium, a]).map((item) => item.name)).toEqual(["Magie", "Massage"]);
  });
  it("không đổi mảng gốc", () => {
    const input = [zinc, stretching];
    sortHabitImpacts(input);
    expect(input.map((item) => item.name)).toEqual(["Kẽm", "Giãn cơ"]);
  });
});

describe("mô tả màn, chân màn, dòng lối vào", () => {
  it("khoảng cửa sổ gộp năm khi trùng: `16/09–14/12/2026`", () => {
    expect(windowRangeLabel("2026-09-16", "2026-12-14")).toBe("16/09–14/12/2026");
  });
  it("cửa sổ vắt qua năm ghi năm ở cả hai đầu", () => {
    expect(windowRangeLabel("2026-11-03", "2027-01-31")).toBe("03/11/2026–31/01/2027");
  });
  it("mô tả nói rõ đây là liên quan, không phải nguyên nhân", () => {
    expect(habitImpactIntro(90, "2026-09-17", "2026-12-15")).toBe(
      "So Hồi phục, HRV và Giấc ngủ sáng hôm sau giữa ngày có và ngày không có thói quen, trong 90 ngày " +
        "(17/09–15/12/2026). Đây là liên quan, không phải nguyên nhân. Mục riêng tư không được phân tích.",
    );
  });
  it("chân màn theo giờ Việt Nam lúc nhận phản hồi", () => {
    expect(computedAtLabel(new Date("2026-12-15T00:40:00Z"))).toBe(
      "Tính lúc 07:40, 15/12/2026. Kết quả đổi khi bạn ghi thêm nhật ký.",
    );
  });
  it("dòng lối vào đếm thói quen rõ, hoặc báo chưa rõ, hoặc chưa đủ dữ liệu", () => {
    expect(habitEntryDescription([stretching, coffee, zinc])).toBe("2 thói quen có liên quan rõ");
    expect(habitEntryDescription([magnesium, zinc])).toBe("Chưa thấy thói quen nào liên quan rõ");
    expect(habitEntryDescription([zinc])).toBe("Chưa có thói quen nào đủ dữ liệu");
    expect(habitEntryDescription([])).toBe("Chưa có thói quen nào đủ dữ liệu");
  });
});

describe("trạng thái trống", () => {
  const catalogItem = (over: Partial<JournalItem>): JournalItem => ({
    id: "00000000-0000-4000-8000-000000000999",
    key: null,
    name: "Rượu bia",
    category: "supplement",
    kind: "check",
    defaultAmount: null,
    unit: null,
    enabled: true,
    isPrivate: true,
    sortOrder: 0,
    archived: false,
    ...over,
  });
  it("không có mục nào được xét thì trống, câu chung", () => {
    expect(habitImpactEmptyKind([], [])).toBe("no-journal");
    expect(habitImpactEmptyKind([], null)).toBe("no-journal");
  });
  it("mọi mục đang ghi đều riêng tư thì nói rõ lý do", () => {
    expect(habitImpactEmptyKind([], [catalogItem({}), catalogItem({ key: "sick", isPrivate: false })])).toBe("all-private");
  });
  it("có mục nhưng chưa có ngày nhật ký nào trong cửa sổ thì vẫn là trống", () => {
    const none = habit("Giãn cơ", [0, 0], { recovery: insufficient(0, 0), hrv: insufficient(0, 0, "ms"), sleep: insufficient(0, 0) });
    expect(habitImpactEmptyKind([none], null)).toBe("no-journal");
  });
  it("có ít nhất một ngày đã ghi thì hiện thẻ, không trống", () => {
    expect(habitImpactEmptyKind([water], null)).toBeNull();
  });
  it.todo("mục riêng tư đã tắt hoặc đã lưu trữ không làm màn thành `all-private`");
});

describe("câu chữ không nói nhân quả", () => {
  it("phát hiện từ cấm theo ranh giới chữ, không bắt nhầm `độ`, `dò`, `vị`", () => {
    expect(hasCausalWording("Cà phê gây ra HRV thấp")).toBe(true);
    expect(hasCausalWording("HRV thấp do cà phê")).toBe(true);
    expect(hasCausalWording("Vì uống cà phê")).toBe(true);
    expect(hasCausalWording("cường độ, dò tìm, vị đắng, dao động")).toBe(false);
  });
  it("mọi chữ tĩnh của màn không chứa từ cấm", () => {
    const statics = [
      ...Object.values(HABIT_STATUS_LABELS),
      UNCLEAR_DESCRIPTION,
      HABIT_EMPTY_TITLE,
      ...Object.values(HABIT_EMPTY_DESCRIPTIONS),
      habitImpactIntro(90, "2026-09-17", "2026-12-15"),
      computedAtLabel(new Date("2026-12-15T00:40:00Z")),
      habitProgress(zinc).label,
      habitProgress(water).label,
      habitEntryDescription([stretching]),
      habitEntryDescription([magnesium]),
      habitEntryDescription([zinc]),
    ];
    for (const text of statics) expect(hasCausalWording(text), text).toBe(false);
    expect(FORBIDDEN_CAUSAL_WORDS).toContain("gây ra");
  });
});
