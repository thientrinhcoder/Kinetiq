import { HabitImpactListResponseSchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { dateOf, dayNumber } from "./day-index.js";
import {
  habitImpacts,
  type HabitImpactDayInput,
  type HabitImpactEntryInput,
  type HabitImpactItemInput,
  type HabitImpactMorningInput,
} from "./habit-impact.js";

const TODAY = "2026-12-15";
const USER = "u-thien";
const BIA = "5d0b2f6e-8a41-4c3e-9b7d-2f1a6c8e4b01";
const shift = (date: string, days: number) => dateOf(dayNumber(date) + days);

const item = (over: Partial<HabitImpactItemInput> = {}): HabitImpactItemInput => ({
  id: BIA,
  key: null,
  name: "Bia",
  category: "tracking",
  kind: "quantity",
  enabled: true,
  isPrivate: false,
  archived: false,
  createdOn: "2026-01-05",
  ...over,
});

/**
 * 28 ngày đã ghi kết thúc ở hôm qua, 7 ngày có Bia (mỗi ngày thứ tư). Sáng sau ngày có Bia HRV quanh 40 ms, sáng sau
 * ngày không có quanh 49 ms; Hồi phục, Giấc ngủ bằng nhau ở hai nhóm.
 */
function beerFixture() {
  const days: HabitImpactDayInput[] = [];
  const entries: HabitImpactEntryInput[] = [];
  const mornings: HabitImpactMorningInput[] = [];
  for (let i = 0; i < 28; i++) {
    const date = shift(TODAY, -28 + i);
    const beer = i % 4 === 0;
    days.push({ date, status: "filled" });
    if (beer) entries.push({ date, itemId: BIA });
    const wobble = (i % 3) - 1;
    mornings.push({ date: shift(date, 1), recovery: 62 + wobble, hrv: beer ? 40 : 49 + wobble, sleep: 78 + wobble });
  }
  return { days, entries, mornings };
}

describe("habitImpacts", () => {
  it("thường: Bia 7 lần có, 21 lần không, HRV thấp hơn 9 ms, khoảng tin cậy không chứa 0 thì clear và câu có 'liên quan tới'", () => {
    const result = habitImpacts({ userId: USER, today: TODAY, items: [item()], ...beerFixture() });
    expect(HabitImpactListResponseSchema.parse(result)).toEqual(result);
    const [bia] = result.items;
    expect(bia).toMatchObject({ withCount: 7, withoutCount: 21 });
    const hrv = bia!.metrics.hrv;
    expect(hrv).toMatchObject({ status: "clear", delta: -9, withCount: 7, withoutCount: 21, unit: "ms" });
    if (hrv.status === "clear") expect(hrv.ci95[1]).toBeLessThan(0);
    expect(bia!.metrics.recovery.status).toBe("unclear");
    expect(bia!.sentence).toBe("Bia liên quan tới HRV sáng hôm sau thấp hơn trung bình 9 ms (7 lần có, 21 lần không).");
  });

  it("cùng đầu vào gọi hai lần cho cùng khoảng tin cậy", () => {
    const input = { userId: USER, today: TODAY, items: [item()], ...beerFixture() };
    expect(habitImpacts(input)).toEqual(habitImpacts(input));
  });

  it("riêng tư: mục is_private không có trong kết quả; bật lại hiển thị thì có", () => {
    const fixture = beerFixture();
    expect(habitImpacts({ userId: USER, today: TODAY, items: [item({ isPrivate: true })], ...fixture }).items).toEqual([]);
    expect(habitImpacts({ userId: USER, today: TODAY, items: [item({ isPrivate: false })], ...fixture }).items).toHaveLength(1);
  });

  it("hiệu năng: 60 mục × 90 ngày chạy dưới 300 ms", () => {
    const items = Array.from({ length: 60 }, (_, k) =>
      item({ id: `5d0b2f6e-8a41-4c3e-9b7d-${String(k).padStart(12, "0")}`, name: `Thói quen ${k + 1}` }),
    );
    const days: HabitImpactDayInput[] = [];
    const entries: HabitImpactEntryInput[] = [];
    const mornings: HabitImpactMorningInput[] = [];
    for (let i = 0; i < 90; i++) {
      const date = shift(TODAY, -89 + i);
      days.push({ date, status: "filled" });
      items.forEach((it, k) => {
        if ((i + k) % 3 === 0) entries.push({ date, itemId: it.id });
      });
      mornings.push({ date: shift(date, 1), recovery: 50 + (i % 30), hrv: 35 + (i % 20), sleep: 60 + (i % 25) });
    }
    const input = { userId: USER, today: TODAY, items, days, entries, mornings };
    habitImpacts(input); // làm nóng JIT
    const start = performance.now();
    const result = habitImpacts(input);
    expect(performance.now() - start).toBeLessThan(300);
    expect(result.items).toHaveLength(60);
  });

  it.todo("biên: đúng 5 mẫu Có và 5 mẫu Không thì được tính (không còn insufficient)");
  it.todo("biên: 4 mẫu Có thì insufficient, withCount = 4, không có delta, không có ci95");
  it.todo("biên: ngày skipped không vào nhóm Không, withoutCount không đổi khi thêm ngày skipped");
  it.todo("biên: ngày chưa ghi (không có dòng journal_days) không vào nhóm nào");
  it.todo("biên: ngày filled trước ngày tạo mục không vào nhóm Không");
  it.todo("biên: ngày filled đúng ngày tạo mục (createdOn) vào nhóm Không khi không có entry");
  it.todo("biên: entry ngày D nhưng sáng D + 1 chưa có điểm thì bỏ mẫu đó; withCount của mục vẫn đếm ngày D");
  it.todo("biên: sáng D + 1 thiếu HRV nhưng có Hồi phục thì chỉ HRV mất mẫu");
  it.todo("biên: nhật ký hôm nay chưa có sáng mai nên không vào mẫu của chỉ số nào");
  it.todo("biên: ngày ngoài cửa sổ 90 ngày bị bỏ, from là hôm nay lùi 89 ngày");
  it.todo("unclear: |Δ| = 2 điểm Hồi phục (dưới ngưỡng 5) dù khoảng tin cậy không chứa 0");
  it.todo("unclear: đủ mẫu nhưng khoảng tin cậy chứa 0");
  it.todo("không mục nào clear thì sentence là null");
  it.todo("hai chỉ số clear: câu nói về chỉ số có |Δ| chia ngưỡng lớn hơn");
  it.todo("bỏ mục sick, kiểu scale, kiểu note, mục đã tắt và mục đã lưu trữ");
  it.todo("đổi userId, itemId hoặc today thì hạt giống khác (khoảng tin cậy có thể khác) nhưng delta giữ nguyên");
  it.todo("mọi kết quả qua HabitImpactListResponseSchema");
  it.todo("lỗi: today sai dạng YYYY-MM-DD thì ném RangeError tiếng Việt");
});
