import { describe, expect, it } from "vitest";
import { normalizeGarmin, type GarminRawPayloadRow } from "./normalize.js";

function raw(partial: Partial<GarminRawPayloadRow> & Pick<GarminRawPayloadRow, "endpoint" | "payload">): GarminRawPayloadRow {
  return {
    id: partial.id ?? `${partial.endpoint}-${partial.windowStart ?? "2026-11-10"}`,
    windowStart: "2026-11-10",
    windowEnd: "2026-11-12",
    fetchedAt: "2026-11-13T00:00:00Z",
    ...partial,
  };
}

describe("normalizeGarmin: tất định", () => {
  it.todo("cùng mảng raw_payloads cho cùng đầu ra, kể cả khi đảo thứ tự phần tử đầu vào");
  it.todo("đầu ra sắp theo khoá chống trùng: metric_date, sleep_date, ts, rồi start_at và source_activity_id");
  it.todo("không đọc đồng hồ hệ thống hay biến môi trường: kết quả không đổi khi đổi giờ máy");
  it.todo("hai payload cùng fetched_at được xếp ổn định theo endpoint, window_start, id");
  it.todo("mảng rỗng cho chín mảng rỗng");
  it.todo("endpoint lạ (ví dụ food-logs) bị bỏ qua, không ném lỗi");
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
  it.todo("raw_payload_id ưu tiên daily-summaries, rồi heart-rate-daily, hrv-daily, sleep-daily, spo2-daily, daily-stress, body-battery");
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

// Mẫu payload và dòng chuẩn hoá mong đợi nằm ở fixtures/normalize/*.json (rawPayloads, options, expected).
describe("normalizeGarmin: mẫu fixtures/normalize", () => {
  it.todo("mỗi tệp fixtures/normalize/*.json: normalizeGarmin(rawPayloads, options) bằng đúng expected sau khi đổi Date sang chuỗi ISO");
  it.todo("không tệp fixture nào chứa dữ liệu spike thật: số liệu tổng hợp, mã buổi tập 249000000xx");
});

describe("normalizeGarmin: daily_metrics mở rộng từ daily-summaries", () => {
  it.todo("tầng: floorsAscended, floorsDescended lưu floors_up, floors_down (số thực như Garmin trả)");
  it.todo("quãng đường cả ngày movement.steps.distanceInMeters lưu distance_m; mục tiêu bước steps.goal lưu steps_goal");
  it.todo("calo vận động, nghỉ, tổng lưu kcal_active, kcal_resting, kcal_total");
  it.todo("mục tiêu phút cường độ intensityMinutes.goal lưu intensity_minutes_goal");
  it.todo("nước uống hydration.consumedInMl, goalInMl lưu water_ml, water_goal_ml");
  it.todo("stress cao nhất stress.maxLevel lưu stress_max; nhãn stress.qualifier lưu nguyên");
  it.todo("thời gian theo mức stress đổi mili giây sang giây: restDurationInMillis 25.740.000 thành stress_rest_seconds 25740");
  it.todo("Body Battery nạp, tiêu lưu body_battery_charged, body_battery_drained");
  it.todo("sự kiện Body Battery lưu body_battery_events [{type, startAt ISO, durationSec, impact}] sắp theo giờ bắt đầu");
  it.todo("nhịp thở cả ngày respiration avg/min/max lưu resp_avg_brpm, resp_min_brpm, resp_max_brpm");
});

describe("normalizeGarmin: thứ tự nguồn của trường có nhiều endpoint", () => {
  it.todo("stress trung bình và thời gian theo mức: daily-summaries trước, null thì lấy daily-stress (giây)");
  it.todo("Body Battery nạp/tiêu/sự kiện: daily-summaries trước, null thì lấy body-battery");
  it.todo("SpO2 trung bình/thấp nhất/gần nhất: spo2-daily trước, null thì lấy daily-summaries.pulseOx");
  it.todo("không cộng hay lấy trung bình giữa hai nguồn của cùng trường");
});

describe("normalizeGarmin: giá trị vắng", () => {
  it.todo("stress -1, -2 (giá trị gác của Garmin) thành null, không vi phạm ràng buộc không âm");
  it.todo("hydration rỗng thì water_ml null, không phải 0");
  it.todo("mảng sự kiện Body Battery vắng thì body_battery_events null; mảng rỗng thì []");
  it.todo("ngày chỉ có số gác hay null ở mọi trường thì không có dòng daily_metrics");
  it.todo("spo2-daily có mọi trường null không sinh dòng và không sinh chuỗi spo2");
});

describe("normalizeGarmin: daily_metrics từ heart-rate-daily, hrv-daily, spo2-daily, sleep-daily", () => {
  it.todo("lastSevenDaysAvgRestingHeartRate lưu resting_hr_7d_bpm; abnormalHrThresholdValue lưu abnormal_hr_threshold_bpm");
  it.todo("HRV: lastNight5MinHigh, weeklyAvg, baseline lowUpper/balancedLow/balancedUpper, status lưu đúng cột");
  it.todo("SpO2: avgSleepSpO2, lastSevenDaysAvgSpO2 lưu spo2_sleep_avg_pct, spo2_avg_7d_pct");
  it.todo("nhu cầu ngủ sleepNeed.baseline/actual, nextSleepNeed.actual lưu phút");
  it.todo("cửa sổ giờ ngủ khuyến nghị và nhịp sinh học lưu phút từ 00:00 giờ Việt Nam cùng nhãn sleepAlignment.status");
  it.todo("nhu cầu ngủ và nhịp sinh học vẫn lưu theo calendarDate ở ngày không có giấc ngủ chính");
});

describe("normalizeGarmin: sleeps mở rộng", () => {
  it.todo("unmeasurableSleepSeconds, avgHeartRate, avgSleepStress lưu unmeasurable_seconds, avg_hr_bpm, avg_stress");
  it.todo("nhịp thở và SpO2 thấp nhất, cao nhất trong giấc ngủ lưu đúng cột; averageSpO2HRSleep lưu spo2_avg_hr_bpm");
  it.todo("tỷ lệ sâu, nông, REM lấy từ sleepScores.*Percentage.value");
});

describe("normalizeGarmin: day_series", () => {
  it.todo("body_battery: cột theo bodyBatteryValueDescriptorDTOList, phút tính từ 00:00 giờ Việt Nam của ngày date");
  it.todo("hrv: hrvReadings readingTimeGMT, hrvValue gắn ngày thức dậy như HRV đêm; mẫu trước nửa đêm có phút âm");
  it.todo("spo2: spO2HourlyAverages theo spO2HourlyAveragesDescriptorList, thiếu danh sách mô tả thì cột 0 và 1");
  it.todo("hr_abnormal: abnormalHRValuesArray của heart-rate-daily, mẫu giá trị null bị bỏ");
  it.todo("điểm sắp phút tăng dần; trùng phút thì mẫu sau thắng; phút ngoài -1440..2880 bị bỏ");
  it.todo("ngày không có điểm nào thì không có dòng day_series của loại đó");
  it.todo("hai payload body-battery chồng ngày: chuỗi theo payload kéo sau, không trộn điểm của payload cũ");
});

describe("normalizeGarmin: activity_details", () => {
  it.todo("mỗi buổi trong activities còn lại có đúng một dòng activity_details cùng source_activity_id và start_at");
  it.todo("có bản activity-detail:<id> thì detail_fetched true, raw_payload_id là bản chi tiết; chưa có thì false và là bản tìm");
  it.todo("summaryDTO thắng phần tử tìm ở tốc độ, công suất, độ cao, calo, tải; phần tử tìm thắng ở guồng chân, running dynamics, Training Effect");
  it.todo("vùng công suất powerTimeInZone_1..5 lấy từ phần tử tìm");
  it.todo("splits lấy splitSummaries của bản chi tiết; không có thì của phần tử tìm; không có cả hai thì []");
  it.todo("best_splits chỉ gồm fastestSplit_<mét> lớn hơn 0 theo 1000, 1609, 5000, 10000, 21098 m");
  it.todo("strength_sets từ summarizedExerciseSets đổi maxWeight, volume từ gam sang kg; mục thiếu category bị bỏ");
  it.todo("RPE, cảm nhận, recovery HR, stamina, nhiệt độ chỉ có ở bản chi tiết: chưa có chi tiết thì null");
  it.todo("buổi tập bị xoá khỏi nguồn (payload tìm kéo sau không còn) thì mất cả dòng chi tiết");
  it.todo("không cột nào nhận startLatitude, startLongitude, endLatitude, endLongitude, locationName hay polyline");
});

describe("normalizeGarmin: fitness_metrics", () => {
  const entry = (calendarDate: string, precise: unknown, value: unknown, cycling: unknown = null) => ({
    generic: { calendarDate, vo2MaxPreciseValue: precise, vo2MaxValue: value, sport: "RUNNING", subSport: "GENERIC" },
    cycling,
  });
  const fitnessAgeBody = (over: Record<string, unknown> = {}) => ({
    chronologicalAge: 39,
    fitnessAge: 33.881994966081095,
    achievableFitnessAge: 33.61797198028732,
    previousFitnessAge: 33.4,
    components: { bmi: { value: 23.4 }, rhr: { value: 50 }, vigorousDaysAvg: { value: 3.5 }, vigorousMinutesAvg: { value: 140 } },
    lastUpdated: "2026-11-29T00:00:00.0",
    ...over,
  });
  const fitnessRaw = (body: unknown, over: Partial<GarminRawPayloadRow> = {}) =>
    raw({ endpoint: "fitness-age", windowStart: "2026-12-01", windowEnd: "2026-12-01", payload: body, ...over });

  it("VO2 max lấy vo2MaxPreciseValue, thiếu thì vo2MaxValue; cycling lưu vo2max_cycling", () => {
    const { fitnessMetrics } = normalizeGarmin([
      raw({
        endpoint: "vo2max",
        payload: [
          entry("2026-11-10", 50.8, 51, { calendarDate: "2026-11-10", vo2MaxPreciseValue: 47.2 }),
          entry("2026-11-11", undefined, 52),
        ],
      }),
    ]);
    expect(fitnessMetrics.map((m) => [m.metricDate, m.vo2max, m.vo2maxCycling])).toEqual([
      ["2026-11-10", 50.8, 47.2],
      ["2026-11-11", 52, null],
    ]);
  });

  it("VO2 max 0 hoặc âm là không có: ngày chỉ có VO2 max 0 không sinh dòng", () => {
    const { fitnessMetrics } = normalizeGarmin([
      raw({ endpoint: "vo2max", payload: [entry("2026-11-10", 0, 0), entry("2026-11-11", -3, null), entry("2026-11-12", null, null)] }),
    ]);
    expect(fitnessMetrics).toEqual([]);
  });

  it("bỏ phần tử thiếu ngày; payload không phải mảng không sinh dòng, không ném lỗi", () => {
    expect(normalizeGarmin([raw({ endpoint: "vo2max", payload: [{ cycling: null }] })]).fitnessMetrics).toEqual([]);
    expect(normalizeGarmin([raw({ endpoint: "vo2max", payload: { generic: {} } })]).fitnessMetrics).toEqual([]);
    expect(normalizeGarmin([raw({ endpoint: "vo2max", payload: null })]).fitnessMetrics).toEqual([]);
  });

  it("VO2 max kéo sau phủ ngày đó thay bản cũ; ngày ngoài cửa sổ của bản sau vẫn giữ", () => {
    const { fitnessMetrics } = normalizeGarmin([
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
    expect(fitnessMetrics.map((v) => [v.metricDate, v.rawPayloadId])).toEqual([
      ["2026-11-02", "old"],
      ["2026-11-12", "new"],
    ]);
  });

  it("tuổi thể lực gắn ngày cuối của lần kéo (windowEnd), lưu nguyên số thực và các thành phần", () => {
    const { fitnessMetrics } = normalizeGarmin([fitnessRaw(fitnessAgeBody())]);
    expect(fitnessMetrics).toHaveLength(1);
    expect(fitnessMetrics[0]).toMatchObject({
      metricDate: "2026-12-01",
      rawPayloadId: "fitness-age-2026-12-01",
      fitnessAge: 33.881994966081095,
      fitnessAgePrevious: 33.4,
      chronologicalAge: 39,
      fitnessAgeBmi: 23.4,
      fitnessAgeRhrBpm: 50,
      vigorousDaysAvg: 3.5,
      vigorousMinutesAvg: 140,
    });
  });

  it("thiếu previousFitnessAge và các thành phần thì cột đó null, không gán 0", () => {
    const { fitnessMetrics } = normalizeGarmin([
      fitnessRaw(fitnessAgeBody({ previousFitnessAge: undefined, components: undefined })),
    ]);
    expect(fitnessMetrics[0]).toMatchObject({
      fitnessAgePrevious: null,
      fitnessAgeBmi: null,
      fitnessAgeRhrBpm: null,
      vigorousDaysAvg: null,
    });
  });

  it("tuổi thể lực âm là không có; payload không phải object không sinh dòng", () => {
    const negative = fitnessAgeBody({ fitnessAge: -1, chronologicalAge: -2, previousFitnessAge: -1, components: undefined });
    expect(normalizeGarmin([fitnessRaw(negative)]).fitnessMetrics).toEqual([]);
    for (const body of [null, [], "x"]) expect(normalizeGarmin([fitnessRaw(body)]).fitnessMetrics).toEqual([]);
  });

  it("payload fitness-age cửa sổ nhiều ngày chỉ sinh dòng ở ngày cuối cửa sổ", () => {
    const { fitnessMetrics } = normalizeGarmin([fitnessRaw(fitnessAgeBody(), { windowStart: "2026-12-01", windowEnd: "2026-12-05" })]);
    expect(fitnessMetrics.map((m) => m.metricDate)).toEqual(["2026-12-05"]);
  });

  it("tuổi thể lực gộp với VO2 max cùng ngày thành một dòng", () => {
    const { fitnessMetrics } = normalizeGarmin([
      raw({ endpoint: "vo2max", payload: [entry("2026-12-01", 50.8, 51)] }),
      fitnessRaw(fitnessAgeBody()),
    ]);
    expect(fitnessMetrics).toHaveLength(1);
    expect(fitnessMetrics[0]).toMatchObject({ metricDate: "2026-12-01", vo2max: 50.8, chronologicalAge: 39 });
  });

  it("cùng ngày kéo hai lần: bản kéo sau thắng; nhiều ngày sắp theo ngày", () => {
    const { fitnessMetrics } = normalizeGarmin([
      fitnessRaw(fitnessAgeBody({ fitnessAge: 34 }), { id: "a", fetchedAt: "2026-12-01T01:00:00Z" }),
      fitnessRaw(fitnessAgeBody({ fitnessAge: 33 }), { id: "b", fetchedAt: "2026-12-01T02:00:00Z" }),
      fitnessRaw(fitnessAgeBody({ fitnessAge: 35 }), { id: "c", windowStart: "2026-11-30", windowEnd: "2026-11-30" }),
    ]);
    expect(fitnessMetrics.map((v) => [v.metricDate, v.rawPayloadId, v.fitnessAge])).toEqual([
      ["2026-11-30", "c", 35],
      ["2026-12-01", "b", 33],
    ]);
  });

  it("range lọc theo metricDate", () => {
    const { fitnessMetrics } = normalizeGarmin(
      [raw({ endpoint: "vo2max", payload: [entry("2026-11-09", 50, 50), entry("2026-11-10", 51, 51)] }), fitnessRaw(fitnessAgeBody())],
      { range: { from: "2026-11-10", to: "2026-11-10" } },
    );
    expect(fitnessMetrics.map((v) => v.metricDate)).toEqual(["2026-11-10"]);
  });
});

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
      kcalTotal: 2005,
      kcalActive: 95,
      kcalResting: 1910,
      intensityMinutesGoal: 300,
      intensityMinutesModerate: 30,
      intensityMinutesVigorous: 43,
    });
  });

  it("làm tròn số thực, giữ 0 là giá trị của nguồn", () => {
    const [row] = run(day({ calories: { burnedTotal: 2005.4, burnedActive: 0, burnedResting: 1910 }, intensityMinutes: { goal: 150.0 } }));
    expect(row).toMatchObject({ kcalTotal: 2005, kcalActive: 0, intensityMinutesGoal: 150 });
  });

  it("trường vắng hoặc sai kiểu thành null, không thành 0", () => {
    const [row] = run(day({ steps: { value: 1 }, calories: { burnedActive: "abc" }, intensityMinutes: { moderate: 5 } }));
    expect(row?.kcalTotal).toBeNull();
    expect(row?.kcalActive).toBeNull();
    expect(row?.kcalResting).toBeNull();
    expect(row?.intensityMinutesGoal).toBeNull();
    expect(row?.intensityMinutesModerate).toBe(5);
  });

  it("payload daily-summaries kéo sau thắng cho ngày chung", () => {
    const { dailyMetrics } = normalizeGarmin([
      raw({ id: "old", endpoint: "daily-summaries", payload: { data: [day({ calories: { burnedTotal: 1800 } })] }, fetchedAt: "2026-12-11T00:00:00Z" }),
      raw({ id: "new", endpoint: "daily-summaries", payload: { data: [day({ calories: { burnedTotal: 2100 } })] }, fetchedAt: "2026-12-12T00:00:00Z" }),
    ]);
    expect(dailyMetrics).toHaveLength(1);
    expect(dailyMetrics[0]).toMatchObject({ kcalTotal: 2100, rawPayloadId: "new" });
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
  const loads = (items: unknown[]) =>
    normalizeGarmin([raw({ endpoint: "activities-search", payload: items })]).activityDetails.map((d) => d.vendorLoad);

  it("lưu activityTrainingLoad nguyên giá trị vào vendorLoad của activity_details", () => {
    expect(loads([activity(1, 88.89472961425781)])).toEqual([88.89472961425781]);
  });

  it("vắng hoặc sai kiểu thì null", () => {
    expect(loads([activity(1, undefined), activity(2, "9")])).toEqual([null, null]);
  });

  it("Training Load 0 giữ 0", () => {
    expect(loads([activity(1, 0)])).toEqual([0]);
  });

  it("bản chi tiết (summaryDTO) thắng phần tử tìm", () => {
    const { activityDetails } = normalizeGarmin([
      raw({ endpoint: "activities-search", payload: [activity(1, 80)] }),
      raw({ id: "d1", endpoint: "activity-detail:1", payload: { summaryDTO: { activityTrainingLoad: 91.5 } } }),
    ]);
    expect(activityDetails[0]?.vendorLoad).toBe(91.5);
  });
});

describe("normalizeGarmin: HRV Status", () => {
  const night = (status: unknown) => ({
    sleepEndTimestampGMT: Date.parse("2026-11-10T23:00:00Z"),
    hrvSummary: { calendarDate: "2026-11-11", lastNightAvg: 48, status },
  });

  it("lưu HRV Status vào ngày thức dậy giờ Việt Nam cùng HRV đêm", () => {
    const { dailyMetrics } = normalizeGarmin([raw({ endpoint: "hrv-daily", payload: night("BALANCED") })]);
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

describe("normalizeGarmin: body_measurements", () => {
  it.todo("cân nặng 68.550 g thành weight_kg 68,55; xương, cơ đổi gam sang kg");
  it.todo("lấy latestWeight; thiếu thì phần tử cuối của allWeightMetrics");
  it.todo("ngày mà mọi số đo đều null không sinh dòng");
  it.todo("measured_at lấy timestampGMT mili giây");
  it.todo("payload weight kéo sau không còn ngày đó thì dòng cũ của ngày đó biến mất");
});

describe("normalizeGarmin: cycle_days", () => {
  it.todo("chu kỳ 28 ngày từ 03/10/2026 sinh 28 dòng cycle_date liên tiếp với day_in_cycle 1..28");
  it.todo("giai đoạn: ngày 1–5 menstrual, 6–11 follicular, 12–17 ovulation, 18–28 luteal");
  it.todo("thiếu cửa sổ thụ thai thì ngày sau hành kinh có phase null, không đoán");
  it.todo("payload chỉ quyết định ngày trong cửa sổ windowStart..windowEnd của nó");
  it.todo("chu kỳ dài hơn 90 ngày bị cắt ở 90");
});

describe("normalizeGarmin: dữ liệu về muộn", () => {
  it.todo("daily-summaries kéo lại ngày 10/11 với bước chân mới thay giá trị cũ, ngày 09/11 chỉ có ở payload cũ giữ nguyên");
  it.todo("trường đã có ở payload cũ nhưng vắng ở payload kéo sau rơi về nguồn kế tiếp (body-battery), không giữ số cũ");
  it.todo("fitness-age, menstrual-summary kéo lại cùng ngày: payload kéo sau thắng");
});

describe("normalizeGarmin: ngủ trưa từ sleep-summaries", () => {
  it.todo("mỗi giấc trong dailyNapDTOS thành [phút bắt đầu, phút kết thúc] từ 00:00 giờ Việt Nam của calendarDate: 13:05–13:50 là [785, 830]");
  it.todo("nhiều giấc trong ngày sắp theo phút bắt đầu; giấc 15:23:51–16:27:51 làm tròn thành [924, 988]");
  it.todo("giấc thiếu napStartTimestampGMT hay napEndTimestampGMT, hoặc kết thúc không sau bắt đầu bị bỏ");
  it.todo("ngày không có dailyNapDTOS hoặc mảng rỗng thì không có dòng day_series nap, không ghi 0");
  it.todo("payload sleep-summaries kéo sau không còn giấc trưa của ngày chung thì chuỗi nap của ngày đó mất");
  it.todo("ngày không có giấc ngủ chính: phần tử thiếu calendarDate lấy ngày từ dailyNapDTOS[].calendarDate");
  it.todo("giấc trưa qua nửa đêm giữ phút kết thúc lớn hơn 1440, trong khoảng -1440…2880");
  it.todo("các trường khác của sleep-summaries (giai đoạn ngủ, điểm) không đè sleeps hay daily_metrics của sleep-daily");
});
