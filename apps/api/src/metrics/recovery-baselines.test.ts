import { baselineDeviation } from "@kinetiq/scoring";
import { describe, expect, it } from "vitest";
import { deviationInputsFrom, type DeviationMetricRow, type DeviationSleepRow } from "./recovery-baselines.js";
import { lastDays } from "../today/today-date.js";

describe("readDeviationInputs", () => {
  it.todo("đọc HRV, nhịp nghỉ, nhịp thở, thời gian ngủ từ 28 ngày trước from đến to, qua validateDay");
  it.todo("ngày thiếu số đo là null, không phải 0");
  it.todo("đọc ngày ốm bằng readSickDates trong cùng transaction, trên đúng khoảng [from − 28, to]");
});

describe("bandsOf và toMetricBaseline", () => {
  it.todo("mức nền HRV 54,3 ± 5,72 ms trả low 48,87, high 60,32, làm tròn 2 chữ số");
  it.todo("chưa đủ ngày để tính mức nền: band là null");
});

describe("alertMessage", () => {
  it.todo("HRV thấp 3 ngày liên tiếp: câu có khoảng (17/11–19/11/2026)");
  it.todo("nhịp nghỉ cao: câu có +n bpm, n = làm tròn(min chuỗi − mức nền)");
  it.todo("nhịp thở khi ngủ cao: câu cố định theo mẫu");
  it.todo("illness ngày xem là hôm nay: 'Hôm nay có 3 chỉ số cùng lệch khỏi mức nền. Nên ưu tiên nghỉ ngơi.'");
  it.todo("illness ngày khác: 'Ngày 09/12 có 3 chỉ số cùng lệch khỏi mức nền.'");
});

describe("readRecoveryDeviation", () => {
  it.todo("lịch sử 90 ngày từ to−89 đến to, sự kiện mới nhất trước, kèm câu ghi chú không phải chẩn đoán");
  it.todo("chỉ một đêm lệch: không có cảnh báo nào");
  it.todo("HRV thấp 3 đêm liên tiếp: có cảnh báo hrv_low_streak ở đêm thứ ba");
  it.todo("cảnh báo illness có signCount 2–4; cảnh báo khác không có signCount");
});

describe("readBandsAt", () => {
  it.todo("trả band của HRV, nhịp nghỉ, nhịp thở tại ngày kết thúc xu hướng");
});

/** 29 ngày tới 11/12/2026 quanh HRV 58 ms, nhịp nghỉ 54, nhịp thở 14,6; `override` ghi đè từng ngày. */
function rows(override: Record<string, Partial<{ hrv: number | null; rhr: number | null; resp: number | null }>> = {}) {
  const metrics: DeviationMetricRow[] = [];
  const nights: DeviationSleepRow[] = [];
  lastDays("2026-12-11", 29).forEach((date, i) => {
    const o = override[date] ?? {};
    const swing = i % 2 === 0 ? -1 : 1;
    metrics.push({ date, hrv: o.hrv === undefined ? 58 + 3 * swing : o.hrv, rhr: o.rhr === undefined ? 54 + swing : o.rhr });
    nights.push({ date, asleepSeconds: 7 * 3600 + 12 * 60, resp: o.resp === undefined ? 14.6 + 0.3 * swing : o.resp });
  });
  return { metrics, nights };
}

describe("deviationInputsFrom: ngày ốm theo nhật ký", () => {
  const D = "2026-12-11";
  const sickDay = "2026-12-05";
  const outlier = { hrv: 25, rhr: 70, resp: 19 };

  it("không có nhật ký: sickDates rỗng cho kết quả y hệt khi không truyền", () => {
    const { metrics, nights } = rows();
    expect(deviationInputsFrom(metrics, nights, new Set())).toEqual(deviationInputsFrom(metrics, nights));
  });

  it("ngày ốm 05/12 (HRV 25, nhịp nghỉ 70, nhịp thở 19) vẫn giữ số đo nhưng không vào nền", () => {
    const { metrics, nights } = rows({ [sickDay]: outlier });
    const day = deviationInputsFrom(metrics, nights, new Set([sickDay])).find((d) => d.date === sickDay)!;
    expect(day.hrvNightMs).toBe(25);
    expect(day.restingHrBpm).toBe(70);
    expect(day.baseline).toEqual({ lnHrv: null, restingHr: null, respiration: null });
  });

  it("dải nền ngày 11/12 bỏ ngày ốm: như khi ngày đó không có số đo, khác khi ngày đó được tính", () => {
    const sick = rows({ [sickDay]: outlier });
    const missing = rows({ [sickDay]: { hrv: null, rhr: null, resp: null } });
    const bands = (inputs: ReturnType<typeof deviationInputsFrom>) =>
      baselineDeviation({ from: D, to: D, days: inputs })[0]!.bands;
    const sickBands = bands(deviationInputsFrom(sick.metrics, sick.nights, new Set([sickDay])));
    expect(sickBands).toEqual(bands(deviationInputsFrom(missing.metrics, missing.nights)));
    expect(bands(deviationInputsFrom(sick.metrics, sick.nights))).not.toEqual(sickBands);
  });
  it.todo("SpO2 khi ngủ 89 rồi 88 hai đêm liền: lịch sử cảnh báo màn Hồi phục có spo2_low như màn Hôm nay");
  it.todo("SpO2 không vào nền: dải HRV, nhịp nghỉ, nhịp thở không đổi khi thêm SpO2");
});
