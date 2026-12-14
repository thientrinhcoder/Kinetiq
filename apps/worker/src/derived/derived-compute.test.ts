import { describe, expect, it } from "vitest";
import { computeDerived, restingHrBaseline, shiftDate, vnMidnight, type DerivedDataset } from "./derived-compute.js";

const MIN = 60_000;
const D = "2026-12-10";

/** Mẫu nhịp tim 62 mỗi 2 phút từ 04:00 ngày `first` tới 04:00 ngày `last + 1`, hồ sơ có HRmax và nhịp nghỉ, không giấc ngủ. */
function dataset(first: string, last: string): DerivedDataset {
  const samples: { ts: Date; bpm: number }[] = [];
  const from = vnMidnight(first) + 4 * 60 * MIN;
  const to = vnMidnight(shiftDate(last, 1)) + 4 * 60 * MIN;
  for (let t = from; t <= to; t += 2 * MIN) samples.push({ ts: new Date(t), bpm: 62 });
  return {
    dataUntil: new Date(to + 60 * MIN),
    profile: { birthYear: 1988, sleepNeedBaseMin: null, hrMaxBpm: 184, hrRestBpm: 55 },
    sleeps: new Map(),
    naps: [],
    activities: [],
    samples,
    restingHr: [],
    dailyMaxHr: new Map(),
    recovery: new Map(),
    sleepNeedMin: new Map(),
  };
}

// Test case cho phần tính thuần của Căng thẳng và Năng lượng theo ngày. Thân test chưa viết; kiểm chứng
// bằng manual test 224, 231 và lệnh `derived:recompute`.
describe("derivedWindow", () => {
  it.todo("cửa sổ ngày D từ sleep_start giấc chính D tới sleep_start giấc chính D + 1");
  it.todo("thiếu giấc chính D thì đầu cửa sổ là 04:00 D; thiếu giấc D + 1 thì cuối là 04:00 D + 1");
  it.todo("ngày chưa hết: cuối cửa sổ cắt ở lần đồng bộ cuối, closed false; đã tới giờ ngủ thì closed true");
  it.todo("giờ ngủ D + 1 trước đầu cửa sổ (dữ liệu lệch): cửa sổ rỗng, không ném lỗi");
});

describe("stressDatesFor", () => {
  it.todo("mỗi ngày đổi P cho P và P + 1 (phần đêm thuộc cửa sổ Căng thẳng ngày sau), tăng dần, không trùng");
  it.todo("bỏ ngày sau hôm nay");
});

describe("computeDerived: Căng thẳng", () => {
  it.todo("chỉ tính ngày trong stressDates; ngày khác không có trong kết quả Căng thẳng");
  it.todo("ngày không có mẫu nhịp tim trong cửa sổ: null (xoá dòng cũ), không bao giờ ghi 0");
  it.todo("không chọn được nhịp nghỉ hoặc HRmax: null");
  it.todo("nền nhịp nghỉ dưới 7 ngày dùng hr_rest_used của hồ sơ, calibration learning (hiển thị Tạm tính)");
  it.todo("giấc ngủ trưa từ day_series kind nap được loại khỏi Căng thẳng lúc thức");
  it.todo("hoạt động kết thúc trong 30 phút trước đầu cửa sổ vẫn loại mẫu đầu cửa sổ");
  it.todo("đầu ra không qua StressDaySchema: không ghi ngày đó, ghi vào invalid kèm lỗi đầu tiên, các ngày khác vẫn ghi");
});

describe("computeDerived: chỉ Căng thẳng (stressOnly)", () => {
  const first = shiftDate(D, -2);
  const plan = { begin: first, today: shiftDate(D, 1), startCarry: null, stressDates: new Set([D]) };

  it("chỉ ghi Căng thẳng của ngày trong stressDates, không tính Năng lượng", () => {
    const out = computeDerived(dataset(first, shiftDate(D, 1)), { ...plan, stressOnly: true });
    expect([...out.stress.keys()]).toEqual([D]);
    expect(out.stress.get(D)).not.toBeNull();
    expect(out.energy.size).toBe(0);
    expect(out.invalid).toEqual([]);
  });

  it("Căng thẳng của ngày đó bằng bản tính cả Năng lượng: hai luồng cho cùng số", () => {
    const data = dataset(first, shiftDate(D, 1));
    const only = computeDerived(data, { ...plan, stressOnly: true }).stress.get(D);
    const both = computeDerived(data, plan);
    expect(both.energy.size).toBeGreaterThan(0);
    expect(only).toEqual(both.stress.get(D));
  });

  it("ngày không có mẫu nhịp tim: null để xoá dòng cũ, không ghi 0", () => {
    const empty = { ...dataset(first, shiftDate(D, 1)), samples: [] };
    const out = computeDerived(empty, { ...plan, stressOnly: true });
    expect(out.stress.get(D)).toBeNull();
  });
});

describe("restingHrBaseline: nền nhịp nghỉ bỏ ngày ốm", () => {
  // Đợt ốm 9 đêm ngay trước D, nhịp nghỉ 70; 8 đêm khoẻ trước đó, nhịp nghỉ 55.
  const sickDays = Array.from({ length: 9 }, (_, i) => shiftDate(D, -(i + 1)));
  const rows = [
    ...Array.from({ length: 8 }, (_, i) => ({ date: shiftDate(D, -(i + 10)), bpm: 55 })),
    ...sickDays.map((date) => ({ date, bpm: 70 })),
    { date: shiftDate(D, -25), bpm: null },
    { date: shiftDate(D, -26), bpm: 250 },
  ];
  const sick = new Set(sickDays);

  it("không có nhật ký: giữ mọi giá trị hợp lệ, bỏ null và ngoài khoảng như trước", () => {
    const out = restingHrBaseline(rows, new Set());
    expect(out).toHaveLength(17);
    expect(out.every((v) => v.value === 55 || v.value === 70)).toBe(true);
  });

  it("ngày ghi Ốm / mệt không vào chuỗi nền", () => {
    const out = restingHrBaseline(rows, sick);
    expect(out).toHaveLength(8);
    expect(out.some((v) => sick.has(v.date))).toBe(false);
  });

  it("Căng thẳng ngày D: không có nhật ký thì y hệt trước; bỏ đêm ốm thì nền thấp hơn nên Căng thẳng khác", () => {
    const base = dataset(shiftDate(D, -1), shiftDate(D, 1));
    const plan = { begin: D, today: D, startCarry: null, stressDates: new Set([D]), stressOnly: true };
    const legacy = rows.filter((r) => r.bpm !== null && r.bpm <= 200).map((r) => ({ date: r.date, value: r.bpm! }));
    const before = computeDerived({ ...base, restingHr: legacy }, plan).stress.get(D);
    const noJournal = computeDerived({ ...base, restingHr: restingHrBaseline(rows, new Set()) }, plan).stress.get(D);
    const sickOut = computeDerived({ ...base, restingHr: restingHrBaseline(rows, sick) }, plan).stress.get(D);
    expect(noJournal).toEqual(before);
    expect(sickOut).not.toBeNull();
    // Nền gồm đêm ốm có trung vị 70 nên mẫu 62 rơi dưới nền; bỏ đêm ốm thì nền 55 và Căng thẳng cao hơn.
    expect(sickOut!.avg).not.toBeNull();
    expect(sickOut!.avg!).toBeGreaterThan(noJournal!.avg ?? 0);
  });
});

describe("computeDerived: Năng lượng tuần tự", () => {
  it.todo("startCarry null: chuỗi bắt đầu E = 50 ở ngày đầu có mẫu, ba ngày đầu calibrating 0/3, 1/3, 2/3, ngày 4 ready");
  it.todo("startCarry có: ngày begin bắt đầu từ số dư đã lưu, không đặt lại 50");
  it.todo("ngày không mẫu giữa chuỗi: tính trong bộ nhớ (rút 2/giờ, đếm khoảng thiếu) nhưng không ghi");
  it.todo("thiếu mẫu quá 24 giờ liên tục qua nhiều ngày: đặt lại E = 50 và hiệu chỉnh lại ba ngày");
  it.todo("Hồi phục và nhu cầu ngủ lấy từ scores ngày D; thiếu Hồi phục dùng 50, thiếu nhu cầu ngủ dùng nền theo tuổi");
  it.todo("ngày chưa hết: atBed null, current là E tại lần đồng bộ cuối; số dư vẫn lưu cho lần tính sau");
  it.todo("dữ liệu về muộn ngày D: mọi ngày D … hôm nay được tính lại, ngày trước D giữ nguyên");
  it.todo("đầu ra không qua EnergyDaySchema: không ghi ngày đó nhưng số dư vẫn chuyển sang ngày sau");
});
