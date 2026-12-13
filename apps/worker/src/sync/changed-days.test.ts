import type { NormalizedBodyMeasurement, NormalizedGarminData } from "@kinetiq/sources";
import { describe, expect, it } from "vitest";
import { changedPhysiologicalDays } from "./changed-days.js";

describe("physiologicalDateOf", () => {
  it.todo("10/11 07:30 giờ Việt Nam, giờ dậy 10/11 là 06:10: thuộc ngày 10/11");
  it.todo("10/11 05:00 giờ Việt Nam, giờ dậy 10/11 là 06:10: thuộc ngày 09/11");
  it.todo("không có giấc ngủ chính ngày 10/11: mốc 04:00, 03:59 thuộc 09/11 và 04:00 thuộc 10/11");
  it.todo("10/11 23:59 thuộc 10/11 dù chưa biết giờ dậy 11/11");
});

describe("physiologicalDatesOfSpan", () => {
  it.todo("buổi tập 18:00–19:00 ngày 10/11 chỉ chạm 10/11");
  it.todo("buổi tập 23:30 ngày 10/11 dài 7.200 giây (kết thúc 01:30 ngày 11/11, trước mốc 04:00) chỉ chạm 10/11");
  it.todo("buổi tập 03:00–05:00 ngày 11/11, mốc 04:00: chạm 10/11 và 11/11");
  it.todo("buổi thời lượng 0 chỉ chạm ngày của giờ bắt đầu");
  it.todo("kết thúc đúng giờ dậy (nửa mở) không chạm ngày sau");
});

describe("changedPhysiologicalDays", () => {
  it.todo("before và after giống hệt, không xoá dòng: trả mảng rỗng");
  it.todo("before rỗng (đồng bộ lần đầu): mọi ngày có dữ liệu trong after");
  it.todo("chỉ khác rawPayloadId (cùng giá trị từ payload cửa sổ khác): không tính là đổi");
  it.todo("daily_metrics ngày 10/11 đổi bước chân: trả ['2026-11-10']");
  it.todo("giấc ngủ 10/11 đổi Sleep Score, giữ giờ dậy: chỉ 10/11");
  it.todo("giấc ngủ 10/11 đổi giờ dậy: 09/11 và 10/11 (ranh giới ngày sinh lý dời)");
  it.todo("giấc ngủ 10/11 đổi giờ đi ngủ (23:30 thành 23:50), giữ giờ dậy: 09/11 và 10/11 (cửa sổ Strain 09/11 cắt ở giờ ngủ)");
  it.todo("ngủ 23:30 ngày 10/11 dậy 06:10 ngày 11/11: mẫu nhịp tim 23:45 ngày 10/11 đổi đánh dấu 10/11 (ngày sinh lý chứa nó)");
  it.todo("giấc ngủ chính 10/11 mới xuất hiện hoặc biến mất: 09/11 và 10/11");
  it.todo("mẫu nhịp tim 10/11 14:00 đổi nhịp: 10/11; mẫu 10/11 02:00 (trước giờ dậy) đổi: 09/11");
  it.todo("mẫu nhịp tim chỉ có ở before (bị xoá) được tính theo giờ dậy của before");
  it.todo("buổi tập đổi giờ bắt đầu từ 10/11 sang 11/11: cả hai ngày");
  it.todo("buổi tập qua nửa đêm (23:00 10/11 – 05:00 11/11, giờ dậy 11/11 06:00) chỉ chạm 10/11");
  it.todo("buổi tập mới chỉ có ở after: các ngày nó chạm");
  it.todo("removed (dòng bị xoá khỏi bảng) cộng thêm ngày của chúng; giấc ngủ bị xoá thêm ngày trước");
  it.todo("kết quả tăng dần, không trùng, dạng YYYY-MM-DD");
  it.todo("không đọc đồng hồ hay môi trường: cùng đầu vào cho cùng đầu ra");
});

describe("tính lại 28 ngày khi hồ sơ nhịp tim đổi", () => {
  it.todo("hrProfileChanged: HRmax 186 → 184 là đổi; chỉ đổi nhịp nghỉ hoặc LTHR của Garmin là không đổi");
  it.todo("hrProfileChanged: chưa có dòng trước, nay có hồ sơ là đổi; lần này không ghi hồ sơ (after null) là không đổi");
  it.todo("recentDays('2026-12-11') trả 28 ngày 2026-11-14 … 2026-12-11 tăng dần");
  it.todo("mergeDays gộp ngày dữ liệu đổi với 28 ngày hồ sơ, tăng dần, không trùng");
});

describe("changedPhysiologicalDays: bảng chỉ số mở rộng", () => {
  it.todo("chuỗi day_series của ngày D đổi điểm thì D có trong kết quả");
  it.todo("chi tiết buổi tập mới (chi tiết vừa kéo) đánh dấu ngày sinh lý của giờ bắt đầu buổi");
  it.todo("fitness_metrics, body_measurements, cycle_days đổi đánh dấu đúng ngày của dòng");
  it.todo("dòng bị xoá ở bảng mở rộng (removed) cũng đánh dấu ngày của nó");
  it.todo("không đổi gì ở cả chín bảng thì kết quả rỗng");
});

describe("changedPhysiologicalDays: lần cân", () => {
  const empty = (): NormalizedGarminData => ({
    dailyMetrics: [],
    sleeps: [],
    hrSamples: [],
    activities: [],
    daySeries: [],
    activityDetails: [],
    fitnessMetrics: [],
    bodyMeasurements: [],
    cycleDays: [],
  });
  const weighIn = (measureDate: string, weightKg: number | null, bodyFatPct: number | null = null): NormalizedBodyMeasurement => ({
    measureDate,
    rawPayloadId: "raw-1",
    measuredAt: null,
    weightKg,
    bmi: null,
    bodyFatPct,
    bodyWaterPct: null,
    boneMassKg: null,
    muscleMassKg: null,
    visceralFat: null,
    metabolicAge: null,
    physiqueRating: null,
  });

  it("lần cân mới ngày 10/12 đánh dấu 10/12 tới hôm nay (cân nặng của bài không tạ các ngày sau)", () => {
    const after = { ...empty(), bodyMeasurements: [weighIn("2026-12-10", 68.4)] };
    expect(changedPhysiologicalDays({ before: empty(), after, through: "2026-12-13" })).toEqual([
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
  });

  it("chỉ đổi tỷ lệ mỡ, giữ cân nặng: không lan về sau", () => {
    const before = { ...empty(), bodyMeasurements: [weighIn("2026-12-10", 68.4, 22)] };
    const after = { ...empty(), bodyMeasurements: [weighIn("2026-12-10", 68.4, 22.5)] };
    expect(changedPhysiologicalDays({ before, after, through: "2026-12-13" })).toEqual(["2026-12-10", "2026-12-11"]);
  });
});
