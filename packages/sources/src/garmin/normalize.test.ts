import { describe, expect, it } from "vitest";
import { normalizeGarmin, type GarminRawPayloadRow } from "./normalize.js";

describe("normalizeGarmin: tất định", () => {
  it.todo("cùng mảng raw_payloads cho cùng đầu ra, kể cả khi đảo thứ tự phần tử đầu vào");
  it.todo("đầu ra sắp theo khoá chống trùng: metric_date, sleep_date, ts, rồi start_at và source_activity_id");
  it.todo("không đọc đồng hồ hệ thống hay biến môi trường: kết quả không đổi khi đổi giờ máy");
  it.todo("hai payload cùng fetched_at được xếp ổn định theo endpoint, window_start, id");
  it.todo("mảng rỗng cho bốn mảng rỗng");
  it.todo("endpoint lạ (ví dụ body-battery) bị bỏ qua, không ném lỗi");
  it.todo("payload không phải object hay mảng (chuỗi, null) không sinh dòng, không ném lỗi");
});

describe("normalizeGarmin: giấc ngủ chính", () => {
  it.todo("ngủ qua nửa đêm 23:30–06:10 giờ Việt Nam gắn sleep_date là ngày thức dậy");
  it.todo("sleep_start, sleep_end là timestamptz UTC lấy từ sleepStartTimestampGMT, sleepEndTimestampGMT dạng mili giây");
  it.todo("sleepEndTimestampGMT lúc 16:59:59 UTC (23:59:59 giờ Việt Nam) gắn đúng ngày lịch Việt Nam, 17:00:00 UTC sang ngày sau");
  it.todo("sleepTimeSeconds null (đêm không đeo) thì không có dòng sleeps");
  it.todo("giờ dậy không sau giờ ngủ thì bỏ dòng thay vì vi phạm ràng buộc sleep_end > sleep_start");
  it.todo("giai đoạn ngủ, số lần thức, nhịp thở, SpO2, Sleep Score lấy nguyên như Garmin trả");
  it.todo("averageSpO2Value vắng thì avg_spo2_pct là null, không phải 0");
  it.todo("napTimeSeconds của ngày có giấc ngủ chính lưu vào sleeps.nap_seconds, daily_metrics.nap_seconds để null");
  it.todo("sleep-daily cùng ngày đồng bộ hai lần với giờ ngủ khác nhau: một dòng, mọi cột theo bản kéo sau");
});

describe("normalizeGarmin: ngủ trưa của ngày không có giấc ngủ chính", () => {
  it.todo("sleepTimeSeconds null và napTimeSeconds 5.580 cho daily_metrics.nap_seconds = 5580 của calendarDate, không có dòng sleeps");
  it.todo("sleepTimeSeconds và napTimeSeconds đều null thì không sinh dòng daily_metrics từ sleep-daily");
  it.todo("napTimeSeconds = 0 khi không có giấc ngủ chính được lưu là 0 (giá trị của nguồn, không phải trường vắng)");
  it.todo("napTimeSeconds âm bị bỏ, không vi phạm ràng buộc nap_seconds >= 0");
  it.todo("ngày chỉ có ngủ trưa vẫn gộp với daily-summaries cùng ngày thành một dòng daily_metrics");
});

describe("normalizeGarmin: daily_metrics", () => {
  it.todo("daily-summaries cho bước chân, phút cường độ, stress trung bình, Body Battery cao/thấp/gần nhất theo calendarDate");
  it.todo("một payload daily-summaries cho khoảng 3 ngày sinh ba dòng, mỗi ngày một dòng");
  it.todo("nhịp nghỉ, thấp nhất, cao nhất lấy từ heart-rate-daily; thiếu thì lấy từ daily-summaries");
  it.todo("HRV đêm lấy hrvSummary.lastNightAvg, metric_date là ngày Việt Nam của sleepEndTimestampGMT trong hrv-daily");
  it.todo("hrv-daily không có sleepEndTimestampGMT thì dùng hrvSummary.calendarDate");
  it.todo("trường vắng (không có khoá hoặc null) để null, không gán 0");
  it.todo("giá trị thực như 131.0 được làm tròn cho cột integer");
  it.todo("ngày mà mọi trường đều null thì không có dòng daily_metrics");
  it.todo("raw_payload_id ưu tiên daily-summaries, rồi heart-rate-daily, hrv-daily, sleep-daily");
  it.todo("hai payload daily-summaries chồng ngày: ngày chung lấy giá trị của payload kéo sau");
  it.todo("không cộng, không lấy trung bình giữa hai payload hay hai thiết bị");
});

describe("normalizeGarmin: hr_samples", () => {
  it.todo("mỗi cặp [ts, nhịp] của heartRateValues thành một dòng, ts đổi từ mili giây sang timestamptz");
  it.todo("mẫu có nhịp null bị bỏ");
  it.todo("mẫu nhịp 0 hoặc âm bị bỏ, không vi phạm ràng buộc bpm > 0");
  it.todo("mẫu ngoài 30–230 nhịp/phút vẫn lưu, tầng tính điểm lọc");
  it.todo("hai payload cùng có ts 05:32 với giá trị khác nhau: giữ một dòng, giá trị của payload kéo sau");
  it.todo("phần tử không phải mảng hai giá trị bị bỏ qua");
  it.todo("raw_payload_id của mẫu là payload heart-rate-daily đã cho giá trị được giữ");
});

describe("normalizeGarmin: activities", () => {
  it.todo("mỗi activityId một dòng, source_activity_id là chuỗi của activityId");
  it.todo("startTimeGMT dạng '2026-11-14 02:56:26' không có hậu tố được hiểu là UTC");
  it.todo("thiếu startTimeGMT thì dùng beginTimestamp mili giây");
  it.todo("distance = 0 (tập sức mạnh) giữ 0; distance vắng là null");
  it.todo("hrTimeInZone_1..5 lưu nguyên vào hr_zone_1_seconds..hr_zone_5_seconds");
  it.todo("buổi thiếu activityId, giờ bắt đầu hay duration bị bỏ");
  it.todo("activityType.typeKey vắng thì activity_type là 'unknown'");
  it.todo("hai buổi chồng nhau từ hai thiết bị đều được lưu, không gộp (gộp lúc đọc là việc của luồng gộp thiết bị)");
  it.todo("cùng activityId trong hai payload: dòng theo payload kéo sau");
});

describe("normalizeGarmin: payload theo khoảng kéo sau thay payload cũ chồng ngày", () => {
  it.todo("buổi tập ngày 11/11 có ở payload 10–12/11 nhưng vắng ở payload 11–13/11 kéo sau thì không có dòng activities");
  it.todo("buổi tập ngày 10/11 chỉ có ở payload 10–12/11 vẫn giữ khi payload kéo sau là 11–13/11 (ngoài cửa sổ của payload sau)");
  it.todo("ngày của buổi tập theo startTimeLocal; thiếu startTimeLocal thì theo ngày Việt Nam của startTimeGMT");
  it.todo("daily-summaries: ngày 11/11 vắng ở payload kéo sau phủ 11/11 thì không lấy giá trị từ payload cũ");
  it.todo("endpoint theo ngày (sleep-daily, hrv-daily, heart-rate-daily) không bị ảnh hưởng bởi quy tắc này");
  it.todo("hai payload cùng fetched_at: payload có window_start sau được coi là kéo sau (thứ tự ổn định)");
});

describe("normalizeGarmin: lọc theo khoảng ngày", () => {
  it.todo("range 2026-11-10..2026-11-12 chỉ giữ metric_date, sleep_date trong khoảng, gồm hai đầu");
  it.todo("hr_samples và activities giữ theo ngày lịch Việt Nam của ts, start_at: 00:00 ngày đầu tới trước 00:00 ngày sau ngày cuối");
  it.todo("payload daily-summaries phủ rộng hơn khoảng không sinh dòng ngoài khoảng");
  it.todo("không truyền range thì giữ mọi dòng");
});

describe("parseGarminInstant", () => {
  it.todo("số mili giây epoch đổi thẳng thành Date");
  it.todo("chuỗi '2026-11-10T23:10:15.0' không có hậu tố hiểu là UTC");
  it.todo("chuỗi có hậu tố Z hoặc +07:00 giữ đúng múi giờ ghi trong chuỗi");
  it.todo("chuỗi sai hình thức, NaN, Infinity, null trả null");
});

describe("vietnamDateOf, vietnamDayBounds", () => {
  it.todo("2026-11-10T17:00:00Z là ngày 2026-11-11 giờ Việt Nam");
  it.todo("khoảng 2026-11-10..2026-11-12 là [2026-11-09T17:00:00Z, 2026-11-12T17:00:00Z)");
});

describe("normalizeGarminHrProfile", () => {
  it.todo("chọn bộ sport = DEFAULT dù bộ RUNNING đứng trước trong mảng");
  it.todo("không có DEFAULT thì chọn bộ chung (sport null hoặc thiếu)");
  it.todo("chỉ có bộ theo môn (RUNNING, CYCLING) thì trả null: không dùng vùng của một môn cho cả ngày");
  it.todo("đổi maxHeartRateUsed, restingHeartRateUsed, lactateThresholdHeartRateUsed, zone1Floor..zone5Floor sang cột bpm, làm tròn số thực 172.0");
  it.todo("rawPayloadId là id của dòng raw_payloads đã chọn");
  it.todo("nhiều dòng heart-rate-zones: dòng có fetchedAt mới nhất thắng; hoà thì theo windowStart rồi id");
  it.todo("bỏ qua dòng của endpoint khác (sleep-daily, heart-rate-daily)");
  it.todo("biên: trường vắng thành null, không thành 0");
  it.todo("biên: HRmax 99 hoặc 241, nhịp nghỉ 24 hoặc 121, LTHR 79 hoặc 241 ngoài khoảng hợp lý thì thành null");
  it.todo("biên: mốc vùng không tăng dần (zone3Floor ≤ zone2Floor) thì cả năm mốc thành null, HRmax giữ nguyên");
  it.todo("lỗi: payload không phải mảng (object, chuỗi, null) thì trả null, không ném");
});

function raw(partial: Partial<GarminRawPayloadRow> & Pick<GarminRawPayloadRow, "endpoint" | "payload">): GarminRawPayloadRow {
  return {
    id: partial.id ?? `${partial.endpoint}-${partial.windowStart ?? "2026-11-10"}`,
    windowStart: "2026-11-10",
    windowEnd: "2026-11-12",
    fetchedAt: "2026-11-13T00:00:00Z",
    ...partial,
  };
}

const STRESS_DAY = {
  calendarDate: "2026-11-10",
  stress: {
    avgLevel: 26,
    maxLevel: 79,
    qualifier: "balanced",
    restDurationInMillis: 39360000,
    activityDurationInMillis: 6540000,
    uncategorizedDurationInMillis: 8580000,
    lowStressDurationInMillis: 26400000,
    mediumStressDurationInMillis: 5460000,
    highStressDurationInMillis: 60000,
  },
};

describe("normalizeGarmin: calo và mục tiêu phút cường độ", () => {
  const day = (extra: Record<string, unknown>) => ({ calendarDate: "2026-12-11", ...extra });
  const run = (item: Record<string, unknown>) =>
    normalizeGarmin([raw({ endpoint: "daily-summaries", payload: { data: [item] } })]).dailyMetrics;

  it("lấy tổng, vận động, nghỉ và mục tiêu tuần từ daily-summaries", () => {
    const [row] = run(
      day({
        calories: { burnedTotal: 2005, burnedActive: 95, burnedResting: 1910 },
        intensityMinutes: { goal: 300, moderate: 30, vigorous: 43 },
      }),
    );
    expect(row).toMatchObject({
      caloriesTotal: 2005,
      caloriesActive: 95,
      caloriesResting: 1910,
      intensityMinutesGoal: 300,
      intensityMinutesModerate: 30,
      intensityMinutesVigorous: 43,
    });
  });

  it("làm tròn số thực, giữ 0 là giá trị của nguồn", () => {
    const [row] = run(day({ calories: { burnedTotal: 2005.4, burnedActive: 0, burnedResting: 1910 }, intensityMinutes: { goal: 150.0 } }));
    expect(row).toMatchObject({ caloriesTotal: 2005, caloriesActive: 0, intensityMinutesGoal: 150 });
  });

  it("trường vắng, âm hay mục tiêu bằng 0 thành null, không thành 0", () => {
    const [row] = run(day({ steps: { value: 1 }, calories: { burnedTotal: -1, burnedActive: "abc" }, intensityMinutes: { goal: 0, moderate: 5 } }));
    expect(row?.caloriesTotal).toBeNull();
    expect(row?.caloriesActive).toBeNull();
    expect(row?.caloriesResting).toBeNull();
    expect(row?.intensityMinutesGoal).toBeNull();
    expect(row?.intensityMinutesModerate).toBe(5);
  });
});

describe("normalizeGarmin: thời gian theo mức stress", () => {
  it("đổi mili giây sang giây và lấy stress cao nhất, nhãn mức", () => {
    const { dailyMetrics } = normalizeGarmin([raw({ endpoint: "daily-summaries", payload: { data: [STRESS_DAY] } })]);
    expect(dailyMetrics).toHaveLength(1);
    expect(dailyMetrics[0]).toMatchObject({
      metricDate: "2026-11-10",
      stressAvg: 26,
      stressMaxLevel: 79,
      stressRestSeconds: 39360,
      stressLowSeconds: 26400,
      stressMediumSeconds: 5460,
      stressHighSeconds: 60,
      stressActivitySeconds: 6540,
      stressUncategorizedSeconds: 8580,
      stressQualifier: "balanced",
    });
  });

  it("trường vắng, âm hay ngoài khoảng thành null, không thành 0", () => {
    const { dailyMetrics } = normalizeGarmin([
      raw({
        endpoint: "daily-summaries",
        payload: {
          data: [
            {
              calendarDate: "2026-11-10",
              stress: { avgLevel: 20, maxLevel: -1, restDurationInMillis: -5, qualifier: "  ", lowStressDurationInMillis: "abc" },
            },
            { calendarDate: "2026-11-11", stress: { avgLevel: 30, maxLevel: 101 } },
          ],
        },
      }),
    ]);
    for (const row of dailyMetrics) {
      expect(row.stressMaxLevel).toBeNull();
      expect(row.stressRestSeconds).toBeNull();
      expect(row.stressLowSeconds).toBeNull();
      expect(row.stressHighSeconds).toBeNull();
      expect(row.stressQualifier).toBeNull();
    }
  });

  it("thời gian bằng 0 là giá trị của nguồn, giữ 0", () => {
    const { dailyMetrics } = normalizeGarmin([
      raw({
        endpoint: "daily-summaries",
        payload: { data: [{ calendarDate: "2026-11-10", stress: { highStressDurationInMillis: 0 } }] },
      }),
    ]);
    expect(dailyMetrics[0]?.stressHighSeconds).toBe(0);
  });

  it("payload daily-summaries kéo sau thắng cho ngày chung", () => {
    const later = { ...STRESS_DAY, stress: { ...STRESS_DAY.stress, highStressDurationInMillis: 600000 } };
    const { dailyMetrics } = normalizeGarmin([
      raw({ id: "old", endpoint: "daily-summaries", payload: { data: [STRESS_DAY] }, fetchedAt: "2026-11-11T00:00:00Z" }),
      raw({ id: "new", endpoint: "daily-summaries", payload: { data: [later] }, fetchedAt: "2026-11-12T00:00:00Z" }),
    ]);
    expect(dailyMetrics).toHaveLength(1);
    expect(dailyMetrics[0]).toMatchObject({ stressHighSeconds: 600, rawPayloadId: "new" });
  });
});

describe("normalizeGarmin: Training Load từng buổi", () => {
  const activity = (activityId: number, load: unknown) => ({
    activityId,
    startTimeGMT: "2026-11-10 02:56:26",
    startTimeLocal: "2026-11-10 09:56:26",
    duration: 3600,
    activityTrainingLoad: load,
  });

  it("lưu activityTrainingLoad nguyên giá trị", () => {
    const { activities } = normalizeGarmin([raw({ endpoint: "activities-search", payload: [activity(1, 88.89472961425781)] })]);
    expect(activities[0]?.trainingLoad).toBeCloseTo(88.8947, 4);
  });

  it("vắng, sai kiểu hoặc âm thì null", () => {
    const { activities } = normalizeGarmin([
      raw({ endpoint: "activities-search", payload: [activity(1, undefined), activity(2, "9"), activity(3, -4)] }),
    ]);
    expect(activities.map((a) => a.trainingLoad)).toEqual([null, null, null]);
  });

  it("Training Load 0 giữ 0", () => {
    const { activities } = normalizeGarmin([raw({ endpoint: "activities-search", payload: [activity(1, 0)] })]);
    expect(activities[0]?.trainingLoad).toBe(0);
  });
});

describe("normalizeGarmin: VO2 max theo ngày", () => {
  const entry = (calendarDate: string, precise: unknown, value: unknown) => ({
    generic: { calendarDate, vo2MaxPreciseValue: precise, vo2MaxValue: value, sport: "RUNNING", subSport: "GENERIC" },
    cycling: null,
  });

  it("mỗi phần tử generic thành một dòng theo calendarDate, sắp theo ngày", () => {
    const { vo2Max } = normalizeGarmin([
      raw({ endpoint: "vo2max", payload: [entry("2026-11-11", 52, 52), entry("2026-11-10", 50.8, 51)] }),
    ]);
    expect(vo2Max).toEqual([
      { metricDate: "2026-11-10", rawPayloadId: "vo2max-2026-11-10", vo2MaxPrecise: 50.8, vo2MaxValue: 51 },
      { metricDate: "2026-11-11", rawPayloadId: "vo2max-2026-11-10", vo2MaxPrecise: 52, vo2MaxValue: 52 },
    ]);
  });

  it("bỏ phần tử thiếu ngày, thiếu cả hai giá trị hay giá trị không dương; chỉ có một giá trị thì giữ", () => {
    const { vo2Max } = normalizeGarmin([
      raw({
        endpoint: "vo2max",
        payload: [
          { cycling: null },
          entry("2026-11-10", null, null),
          entry("2026-11-11", 0, -3),
          entry("2026-11-12", 51.5, undefined),
        ],
      }),
    ]);
    expect(vo2Max).toEqual([
      { metricDate: "2026-11-12", rawPayloadId: "vo2max-2026-11-10", vo2MaxPrecise: 51.5, vo2MaxValue: null },
    ]);
  });

  it("payload không phải mảng không sinh dòng, không ném lỗi", () => {
    expect(normalizeGarmin([raw({ endpoint: "vo2max", payload: { generic: {} } })]).vo2Max).toEqual([]);
    expect(normalizeGarmin([raw({ endpoint: "vo2max", payload: null })]).vo2Max).toEqual([]);
  });

  it("payload kéo sau phủ ngày đó thay bản cũ; ngày ngoài cửa sổ của bản sau vẫn giữ", () => {
    const { vo2Max } = normalizeGarmin([
      raw({
        id: "old",
        endpoint: "vo2max",
        windowStart: "2026-11-01",
        windowEnd: "2026-11-10",
        fetchedAt: "2026-11-10T00:00:00Z",
        payload: [entry("2026-11-02", 50, 50), entry("2026-11-09", 51, 51)],
      }),
      raw({
        id: "new",
        endpoint: "vo2max",
        windowStart: "2026-11-05",
        windowEnd: "2026-11-14",
        fetchedAt: "2026-11-14T00:00:00Z",
        payload: [entry("2026-11-12", 52, 52)],
      }),
    ]);
    expect(vo2Max.map((v) => [v.metricDate, v.rawPayloadId])).toEqual([
      ["2026-11-02", "old"],
      ["2026-11-12", "new"],
    ]);
  });

  it("range lọc theo metricDate", () => {
    const { vo2Max } = normalizeGarmin(
      [raw({ endpoint: "vo2max", payload: [entry("2026-11-09", 50, 50), entry("2026-11-10", 51, 51)] })],
      { range: { from: "2026-11-10", to: "2026-11-10" } },
    );
    expect(vo2Max.map((v) => v.metricDate)).toEqual(["2026-11-10"]);
  });
});

describe("normalizeGarmin: tuổi thể lực theo ngày kéo", () => {
  const payload = (over: Record<string, unknown> = {}) => ({
    chronologicalAge: 39,
    fitnessAge: 33.881994966081095,
    achievableFitnessAge: 33.61797198028732,
    previousFitnessAge: 33.4,
    components: { rhr: { value: 50, stale: false } },
    lastUpdated: "2026-11-29T00:00:00.0",
    ...over,
  });
  const fitnessRaw = (body: unknown, over: Partial<GarminRawPayloadRow> = {}) =>
    raw({ endpoint: "fitness-age", windowStart: "2026-12-01", windowEnd: "2026-12-01", payload: body, ...over });

  it("một dòng ở ngày cuối cửa sổ, tuổi thể lực làm tròn một chữ số, ngày tính lấy từ lastUpdated", () => {
    const { fitnessAge } = normalizeGarmin([fitnessRaw(payload())]);
    expect(fitnessAge).toEqual([
      {
        metricDate: "2026-12-01",
        rawPayloadId: "fitness-age-2026-12-01",
        fitnessAge: 33.9,
        chronologicalAge: 39,
        previousFitnessAge: 33.4,
        sourceUpdatedDate: "2026-11-29",
      },
    ]);
  });

  it("thiếu previousFitnessAge và lastUpdated thì hai cột đó null, không gán 0", () => {
    const { fitnessAge } = normalizeGarmin([
      fitnessRaw(payload({ previousFitnessAge: undefined, lastUpdated: undefined })),
    ]);
    expect(fitnessAge[0]).toMatchObject({ previousFitnessAge: null, sourceUpdatedDate: null });
  });

  it("bỏ payload thiếu tuổi thể lực hay tuổi thật, hoặc tuổi ngoài khoảng hợp lý", () => {
    const bodies = [
      payload({ fitnessAge: undefined }),
      payload({ chronologicalAge: undefined }),
      payload({ fitnessAge: 0 }),
      payload({ fitnessAge: 130 }),
      payload({ chronologicalAge: 0 }),
      null,
      [],
      "x",
    ];
    for (const body of bodies) expect(normalizeGarmin([fitnessRaw(body)]).fitnessAge).toEqual([]);
  });

  it("tuổi trước ngoài khoảng thành null nhưng dòng vẫn giữ", () => {
    const { fitnessAge } = normalizeGarmin([fitnessRaw(payload({ previousFitnessAge: -1 }))]);
    expect(fitnessAge[0]?.previousFitnessAge).toBeNull();
  });

  it("payload có cửa sổ nhiều ngày không sinh dòng vì không có ngày kéo xác định", () => {
    expect(normalizeGarmin([fitnessRaw(payload(), { windowEnd: "2026-12-05" })]).fitnessAge).toEqual([]);
  });

  it("cùng ngày kéo hai lần: bản kéo sau thay bản trước; nhiều ngày sắp theo ngày", () => {
    const { fitnessAge } = normalizeGarmin([
      fitnessRaw(payload({ fitnessAge: 34 }), { id: "a", fetchedAt: "2026-12-01T01:00:00Z" }),
      fitnessRaw(payload({ fitnessAge: 33 }), { id: "b", fetchedAt: "2026-12-01T02:00:00Z" }),
      fitnessRaw(payload(), { id: "c", windowStart: "2026-11-30", windowEnd: "2026-11-30" }),
    ]);
    expect(fitnessAge.map((v) => [v.metricDate, v.rawPayloadId, v.fitnessAge])).toEqual([
      ["2026-11-30", "c", 33.9],
      ["2026-12-01", "b", 33],
    ]);
  });

  it("range lọc theo metricDate", () => {
    const { fitnessAge } = normalizeGarmin([fitnessRaw(payload())], { range: { from: "2026-12-02", to: "2026-12-10" } });
    expect(fitnessAge).toEqual([]);
  });
});

describe("normalizeGarmin: HRV Status", () => {
  const night = (status: unknown) => ({
    sleepEndTimestampGMT: Date.parse("2026-11-10T23:00:00Z"),
    hrvSummary: { calendarDate: "2026-11-11", lastNightAvg: 48, status },
  });

  it("lưu HRV Status viết hoa vào ngày thức dậy giờ Việt Nam cùng HRV đêm", () => {
    const { dailyMetrics } = normalizeGarmin([raw({ endpoint: "hrv-daily", payload: night("balanced") })]);
    expect(dailyMetrics).toHaveLength(1);
    expect(dailyMetrics[0]).toMatchObject({ metricDate: "2026-11-11", hrvNightAvgMs: 48, hrvStatus: "BALANCED" });
  });

  it("trạng thái vắng, rỗng hoặc không phải chuỗi thành null, không thành chuỗi giả", () => {
    for (const status of [undefined, "  ", 3]) {
      const { dailyMetrics } = normalizeGarmin([raw({ endpoint: "hrv-daily", payload: night(status) })]);
      expect(dailyMetrics[0]?.hrvStatus).toBeNull();
      expect(dailyMetrics[0]?.hrvNightAvgMs).toBe(48);
    }
  });
});
