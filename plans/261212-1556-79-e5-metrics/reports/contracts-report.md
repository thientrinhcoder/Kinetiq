# Báo cáo luồng `contracts` (đợt 0)

> **Cập nhật 12/12/2026 sau review đợt 0:** hợp đồng dưới đây đã sửa theo
> [contracts-fix-report.md](./contracts-fix-report.md) (cửa sổ Năng lượng, chuẩn hoá chuỗi và builder,
> `splitSummaries`, hiệu chỉnh ngày 4, luật `MetricValue`, nền có `low`/`high`, chặn dải chuỗi, thời lượng
> Căng thẳng tính giây). Các mục bên dưới đã ghi theo bản sau sửa.

Nhánh `feat/e5-contracts`, cắt từ `feat/e5-metrics` (`ca6d77e`). Chỉ hợp đồng zod, fixture, đường dẫn web và
nguồn dữ liệu web; không có API NestJS, migration, chuẩn hoá Garmin hay component UI.

## Đã làm

- `METRIC_CATALOG` 196 mã (phủ khoá chuẩn mục 3–9 mà một màn E5 hiển thị, chỉ số tự tính, 15 trường mục 11
  và `workout.route` ở `unsupported`), hàm tra cứu thuần, schema phản hồi `GET /api/metrics/catalog`.
- Hợp đồng sáu màn Chỉ số, xu hướng 7/30/90, chi tiết hoạt động (không toạ độ), Căng thẳng và Năng lượng
  theo ngày, mở rộng `TodayResponse` bằng hai trường tuỳ chọn `energy`, `stressYesterday`.
- Fixture cho mọi schema: ca đầy đủ, `no_data`, `unsupported`, đang học 5/14 ngày, tài khoản chỉ Cirqa
  (không VO2 max, không cân nặng, không chu kỳ, đi bộ không công suất), test vector Spec §17.3.
- Web: bốn endpoint mới trong `endpoints.ts`, bốn phương thức `DataSource` cho api và mock, hai kịch bản mock
  `no-data`, `cirqa-only`; kiểm kiểu trong `type-checks.ts`.
- Test case `it.todo` tiếng Việt cho từng schema và phương thức mới (ca thường, biên, lỗi).
- Manual test [82-metric-catalog.md](../manual-tests/82-metric-catalog.md).

## Tệp chính

| Tệp | Nội dung |
|---|---|
| `packages/contracts/src/metric-catalog.ts` | Danh mục, enum màn, nguồn, hỗ trợ, định dạng, `IntradaySeriesSchema`, hàm tra cứu |
| `packages/contracts/src/metrics.ts` | Giá trị chỉ số, chuỗi, sáu phản hồi màn, xu hướng, kiểm phủ mã |
| `packages/contracts/src/activity-detail.ts` | Chi tiết hoạt động (`strictObject`, `route` luôn `unsupported`) |
| `packages/contracts/src/derived.ts` | `StressDaySchema`, `EnergyDaySchema`, dải, hàm `stressBandOf`, `energyBandOf` |
| `packages/contracts/src/today.ts` | Thêm `TodayEnergySchema`, `TodayStressYesterdaySchema` và hai trường tuỳ chọn |
| `packages/contracts/src/fixtures/{metrics,activity-detail,derived}.ts`, `fixtures/today.ts` | Fixture mới, thêm `todayEnergyFixture`, `todayEnergyCalibratingFixture` |
| `apps/web/src/lib/api/endpoints.ts` | `metricsCatalog`, `metricsScreen(screen)`, `metricsTrend`, `activityDetail(id)` |
| `apps/web/src/lib/data-source/{types,api,mock,config,index}.ts` | `getMetricsCatalog`, `getMetricsScreen`, `getMetricTrend`, `getActivityDetail`; kịch bản `no-data`, `cirqa-only` |
| `apps/api/openapi.json` | Sinh lại bởi `pnpm build` vì `TodayResponse` có thêm hai trường (xem "Lệch so với plan") |

## Hợp đồng cho các luồng sau

Mọi schema có `.meta({ id })` cùng tên bỏ hậu tố `Schema`; kiểu TypeScript cùng tên không hậu tố.

### Quy ước chung

- **Thiếu dữ liệu là `null`, không bao giờ 0.** Mã `unsupported` của danh mục bắt buộc `status: "unsupported"`
  ở mọi phản hồi (schema từ chối khác đi). Mã `supported` được `ok`, `no_data` **hoặc `unsupported`**: theo
  quyết định plan, mã `supported` mà người dùng **chưa từng** có giá trị (VO2 max của tài khoản chỉ Cirqa) trả
  `unsupported` (`Thiết bị không hỗ trợ`); đã có lịch sử mà ngày đó trống trả `no_data`. Dữ liệu nguồn hỏng
  (NaN, Infinity, nhãn rỗng, chuỗi lỗi) là `no_data`.
- **`unit`** của danh mục là đơn vị của `value` trong API. Thời lượng **phút** (API đổi giây Garmin sang
  phút), **trừ thời lượng Căng thẳng** `stress.duration.*` và `stress.self_duration.*` tính **giây** để cùng
  đơn vị với `StressDurations` trong cùng phản hồi màn Stress; quãng đường **mét**, tốc độ **m/s**.
- **Mốc giờ (`clock`, `range` của mã khung giờ, `IntradaySeries`, `DerivedGap`)**: phút tính từ 00:00 giờ Việt
  Nam **của ngày đang xem D**; âm là tối D−1 (23:30 hôm trước là `-30`), lớn hơn 1440 là sang D+1. Đêm trước
  ngày D: `sleep.start`, `sleep.end`, `circadian.last_midpoint`, `circadian.optimal_window` (Garmin trả âm,
  ví dụ `-10…430`). Đêm của ngày D: `sleep.bedtime_recommended`, `sleep.vendor_bedtime_window` (`1370…1410`).
- **Chuỗi trong ngày** luôn đi qua `normalizeIntradaySeries` rồi `buildScreenSeries`; giá trị đơn dựng bằng
  `buildScreenMetrics`. API không tự lắp mảng `metrics`, `series`, và hạ chuỗi lỗi thành `no_data` thay vì
  ném lỗi (không 500 cả màn).
- **`format`** quyết định hiển thị: `duration` → `formatDuration` (`7g12p`), `clock` → `22:45`, `integer`,
  `decimal1`, `decimal2`, `percent` (0–100 → `72%`), `steps` (`8.432 bước`), `bpm`, `brpm`, `ms`, `kcal`,
  `distance` (m → km), `pace` (m/s → phút/km), `label` (chữ ở `text`), `series` (ở `series` của màn), `list`
  (trường riêng của màn).
- **Phủ mã:** `metrics` của mỗi phản hồi màn chứa đúng một lần **mọi** mã giá trị đơn của màn
  (`scalarMetricsForScreen(screen)`), `series` chứa đúng mọi mã chuỗi (`seriesMetricsForScreen(screen)`),
  theo **đúng thứ tự danh mục**; thiếu, trùng, lẫn mã màn khác hay sai thứ tự bị schema từ chối. API dựng bằng
  `buildScreenMetrics`, `buildScreenSeries` (`metric-builders.ts`).
- Dải xếp trên số đã làm tròn (Spec §2.5): `stressBandOf(25.4) = "rest"`, `stressBandOf(25.5) = "low"`.

### `metric-catalog.ts`

```ts
METRIC_SCREENS = ["sleep", "strain", "recovery", "stress", "fitness", "body"]   // MetricScreenSchema
MetricCatalogScreenSchema = MetricScreen | "activity"
MetricDefinition = {
  nameVi: string; unit: string | null; source: "G" | "T" | "N"; screen: MetricCatalogScreen;
  support: "supported" | "unsupported"; format: MetricFormat; trend: boolean;  // trend chỉ cho mã số học được hỗ trợ
  range: boolean   // giá trị là khoảng: strain.target, hrv.vendor_baseline, sleep.vendor_bedtime_window, circadian.optimal_window
}
MetricCode = keyof METRIC_CATALOG          // MetricCodeSchema = z.enum(METRIC_CODES)
METRIC_CATALOG: Readonly<Record<MetricCode, MetricDefinition>>
MetricCatalogItem = MetricDefinition & { code: MetricCode }
MetricCatalogResponse = { metrics: MetricCatalogItem[] }          // GET /api/metrics/catalog, mã không trùng
IntradaySeries = Array<[minute: int (-1440…2880), value: number | null]>   // phút tăng ngặt
intradaySeriesSchema({ min, max }?)   // biến thể chặn dải: StressSeries 0–100, EnergySeries 5–100
INTRADAY_MINUTE_MIN = -1440; INTRADAY_MINUTE_MAX = 2880; IntradayMinuteSchema
// Hàm thuần: isMetricCode, metricDefinition, metricCatalogItems, metricsForScreen(screen, formatFilter?),
// scalarMetricsForScreen, seriesMetricsForScreen, trendMetricCodes; hằng NON_SCALAR_FORMATS
```

### `metrics.ts`

```ts
MetricStatus = "ok" | "no_data" | "unsupported"
MetricBaseline = { mean: number; sd: number >= 0; low: number; high: number }   // low <= mean <= high, dải có thể lệch (HRV thang log)
MetricRange = { low: number; high: number }                       // low <= high
MetricValue = {
  code: MetricCode; status: MetricStatus; value: number | null;
  text?: string | null;          // chỉ format label, không rỗng
  range?: MetricRange | null;    // bắt buộc với mã range: true; mã số khác chỉ là phụ
  baseline?: MetricBaseline | null
}   // status != ok → value, text, range, baseline null
    // ok: label → text, value và range null; range: true → range; mã số khác → value hữu hạn, không text
MetricSeries = { code: MetricCode (format series); status: MetricStatus; points: IntradaySeries }  // ok ⇔ có điểm có giá trị
ZoneTime = { zone: 1..5; minutes: number >= 0 }; FiveZonesSchema = đúng 5 vùng theo thứ tự 1–5

// Chung cho mọi màn:
{ screen: <literal>; date: YYYY-MM-DD; timezone: string; calibration: ScoreCalibration (nền 14 ngày);
  updatedAt: ISO+07:00 | null; metrics: MetricValue[]; series: MetricSeries[] }
SleepScreenResponse    += { naps: NapSession[] }      // NapSession { startAt, endAt, durationMin, source | null }
StrainScreenResponse   += { activities: TodayActivity[] (sắp startAt); hrZones: ZoneTime[5] | null }
RecoveryScreenResponse += { alerts: RecommendationAlert[]; abnormalHr: { thresholdBpm | null, events: [{ at, bpm }] } }
StressScreenResponse   += { stressDay: StressDay | null; energyDay: EnergyDay | null; bodyBatteryEvents: BodyBatteryEvent[] }
                           // BodyBatteryEvent { type (thô Garmin), startAt, durationMin, impact: int (âm là tiêu) }
FitnessScreenResponse  += { hrZoneFloors: int[5] tăng dần | null; fitnessAgeComponents: { bmi, restingHr, vigorousDaysAvg, vigorousMinutesAvg } | null }
BodyScreenResponse        (không thêm trường)
METRIC_SCREEN_RESPONSE_SCHEMAS: Record<MetricScreen, schema>;  MetricScreenResponseMap[S]
MetricScreenResponseSchema = discriminatedUnion("screen", …)
MetricScreenQuery = { date?: YYYY-MM-DD }

TREND_RANGES = [7, 30, 90]; TrendRange = 7 | 30 | 90
TrendQuery = { metric: MetricCode (trend true); range: coerce → 7|30|90; end?: YYYY-MM-DD }
TrendResponse = {
  metric; range; end; status: MetricStatus;        // ok ⇔ có ít nhất một ngày có số
  points: { date; value: number | null }[];        // đúng `range` ngày liên tiếp, kết thúc ở `end`
  baseline: MetricBaseline | null;                 // null khi đang học hoặc status != ok; end sai dạng trả issue, không ném
  cycle?: { start; end; phase: "menstrual" | "follicular" | "ovulation" | "luteal" }[]
}
checkMetricCoverage(screen, metrics, series | null, ctx)   // dùng lại trong superRefine; kiểm cả thứ tự
NapSession: endAt > startAt
```

### `activity-detail.ts` (mọi object là `strictObject`: khoá thừa như `lat`, `lon` làm parse hỏng)

```ts
ActivityDetail = {
  activityId; type (Garmin typeKey); name | null; startAt; date (ngày sinh lý); timezone; isPr: boolean;
  metrics: MetricValue[]                 // đủ mọi mã workout.* đơn của màn "activity"
  splitSummaries: ActivitySplitSummary[] // tổng theo loại đoạn, mỗi splitType một dòng, không mang thứ tự thời gian
  hrZones: ZoneTime[5] | null; powerZones: ZoneTime[5] | null;
  bestSplits: { distanceM: 1000|1609|5000|10000|21098; durationSec }[];
  strengthSets: { category; subCategory | null; sets; reps; maxWeightKg | null; volumeKg | null }[];
  planSteps: { order; type; durationMin | null; target | null }[];
  route: { status: "unsupported" }       // giao diện ghi "Chưa hỗ trợ bản đồ"
}
ActivitySplitSummary = { splitType (≠ INTERVAL_ACTIVE); noOfSplits: int >= 1; durationMin; movingMin; distanceM;
  avgSpeedMps; maxSpeedMps; avgHr; maxHr; avgPowerW; avgCadence; elevationGainM; elevationLossM; kcal }   // số trừ durationMin nullable
ACTIVITY_SPLIT_TOTAL_TYPES = ["INTERVAL_ACTIVE"]   // dòng tổng trùng toàn buổi: API bỏ, schema từ chối
// workout.rpe thang 1–10 (API chia directWorkoutRpe thô 10–100 cho 10); workout.feel giữ 0–100
```

### `derived.ts`

```ts
STRESS_BANDS = ["rest", "low", "medium", "high"]           // Nghỉ 0–25, Thấp 26–50, Vừa 51–75, Cao 76–100
STRESS_LOW_WEAR_COVERAGE_PCT = 60
StressDurations = { rest, low, medium, high, activity, unmeasured }   // giây, số nguyên; stress.self_duration.* cùng số, cùng đơn vị
DerivedGap = { kind: "activity" | "unmeasured" | "sleep"; startMin; endMin }   // sắp tăng, không chồng
StressDay = {
  date; algoVersion "x.y.z"; avg | null; max | null (trượt 30 phút lớn nhất); sleepAvg | null;
  band: StressBand | null (= stressBandOf(avg)); durations; coveragePct 0–100; lowWear (= coveragePct < 60);
  calibration: ScoreCalibration; series: StressSeries (2 phút, 0–100, null ở mẫu không tính); gaps: DerivedGap[]; updatedAt
}   // max >= avg
ENERGY_BANDS = ["full", "good", "low", "depleted"]        // Dồi dào 76–100, Ổn 51–75, Đang cạn 26–50, Cần nghỉ 5–25
ENERGY_CALIBRATION_DAYS = 3
EnergyCalibration = { stage: "calibrating" | "ready"; daysCollected; daysRequired: 3 }
  // daysCollected = số ngày đã trọn trước ngày đang xem; ngày 1, 2, 3 calibrating (0, 1, 2), ngày 4 ready (3)
energyCalibrationForDay(dayNumber: int >= 1): EnergyCalibration   // ngày đầu có dữ liệu hoặc ngày đặt lại là 1
EnergyDay = {   // cửa sổ: sleep_start giấc chính ngày D (tối D−1) → sleep_start giấc chính D+1 (thiếu dòng ngủ: 04:00)
  date; algoVersion; atWake (E tại sleep_end D) | null; atBed (E cuối cửa sổ) | null; min | null; current | null;   // 5–100
  charged | null; drained | null;                         // >= 0, trong cửa sổ tới updatedAt (test vector: 65,1 và 66,0)
  band: EnergyBand | null (= energyBandOf(current)); calibration: EnergyCalibration;
  series: EnergySeries (10 phút, 5–100); gaps: DerivedGap[] (chỉ unmeasured); updatedAt
}   // min null khi current null
```

### `today.ts` (chỉ thêm; phản hồi cũ không có hai trường vẫn hợp lệ)

```ts
TodayResponse.energy?: TodayEnergy | null
TodayEnergy = { atWake: 5–100 | null; current: 5–100; band (= energyBandOf(current));
                charged >= 0; drained >= 0;   // cùng cửa sổ với EnergyDay (từ giờ đi ngủ đêm qua) tới updatedAt
                calibration: EnergyCalibration; vendorBodyBattery: int 0–100 | null; updatedAt }
TodayResponse.stressYesterday?: TodayStressYesterday | null
TodayStressYesterday = { avg: 0–100; band (= stressBandOf(avg)); lowWear: boolean }
```

### Web

| Endpoint | Method, path | Phản hồi |
|---|---|---|
| `endpoints.metricsCatalog` | `GET /api/metrics/catalog` | `MetricCatalogResponseSchema` |
| `endpoints.metricsScreen(screen)` | `GET /api/metrics/<screen>` (`?date=`) | `METRIC_SCREEN_RESPONSE_SCHEMAS[screen]`, kiểu `MetricScreenResponseMap[S]` |
| `endpoints.metricsTrend` | `GET /api/metrics/trend` (`?metric=&range=&end=`) | `TrendResponseSchema` |
| `endpoints.activityDetail(id)` | `GET /api/activities/<id>` | `ActivityDetailSchema` |

`DataSource`: `getMetricsCatalog()`, `getMetricsScreen(screen, { date? })`, `getMetricTrend({ metric, range, end? })`
(kiểu `MetricTrendQuery`), `getActivityDetail(activityId)`. Mock: kịch bản `learning`, `no-data`, `cirqa-only`
đổi màn Chỉ số, kịch bản khác dùng ca đầy đủ; xu hướng không có fixture trả `no_data` đúng mã và cửa sổ (không
bịa số); mã không có xu hướng ném 400 `VALIDATION_FAILED`; hoạt động lạ ném 404.

### Fixture (`@kinetiq/contracts/fixtures`)

| Nhóm | Fixture |
|---|---|
| Danh mục | `metricCatalogFixture` |
| Màn đầy đủ | `sleepScreenFullFixture`, `strainScreenFullFixture`, `recoveryScreenFullFixture`, `stressScreenFullFixture`, `fitnessScreenFullFixture`, `bodyScreenFullFixture`; gộp `metricScreenFullFixtures` |
| Không có dữ liệu | `*ScreenNoDataFixture` cho sáu màn; gộp `metricScreenNoDataFixtures` |
| Đang học 5/14 | `sleepScreenLearningFixture`, `strainScreenLearningFixture` (chưa có tải 28 ngày, ACWR `no_data`), `recoveryScreenLearningFixture`, `stressScreenLearningFixture`; gộp `metricScreenLearningFixtures` |
| Chỉ Cirqa | `fitnessScreenCirqaFixture` (VO2 max `no_data`), `bodyScreenCirqaFixture` (cân nặng, chu kỳ `no_data`), `activityCirqaWalkFixture`; gộp `metricScreenCirqaFixtures` |
| Cảnh báo | `recoveryScreenAlertFixture` (`hrv_low_streak` 58 → 52 → 49 ms) |
| Xu hướng | `trendHrv30Fixture` (3 ngày trống, nền 54, dải 48,6–60,1), `trendRestingHr7Fixture`, `trendSteps90Fixture`, `trendRecoveryLearning90Fixture` (chỉ kịch bản `learning`), `trendWeightNoDataFixture`, `trendVo2maxCirqaFixture`, `trendHrvCycleFixture`; danh sách `trendFixtures` (ca có nền đầy đủ); hàm `emptyTrend`, `trendPoints` |
| Hoạt động | `activityRunFixture`, `activityStrengthFixture`, `activityCirqaWalkFixture`; danh sách `activityDetailFixtures` |
| Căng thẳng | `stressDayFullFixture` (có dải Cao và một giờ không đo), `stressDayLowWearFixture` (phủ 48%), `stressDayLearningFixture`, `stressDayNoDataFixture`; tổng hợp sinh từ chính chuỗi |
| Năng lượng | `energyDayTestVectorFixture` (Spec §17.3, cửa sổ −60…1380), `energyDayCalibratingFixture` (ngày thứ hai), `energyDayNoDataFixture` |
| Hôm nay | `todayEnergyFixture`, `todayEnergyCalibratingFixture` |
| Hàm dựng | `intradaySeries(from, to, step, fn)`; fixture dựng `metrics`, `series` bằng `buildScreenMetrics`, `buildScreenSeries` của phần chính |

## Danh mục mã (196)

Sinh từ bản build bằng `metricsForScreen(screen)`. Mã có `range: true`: `strain.target`, `hrv.vendor_baseline`,
`sleep.vendor_bedtime_window`, `circadian.optimal_window`.

### `sleep`

| Mã | Tên | Đơn vị | Nguồn | Hỗ trợ | Định dạng | Xu hướng |
|---|---|---|---|---|---|---|
| `sleep.score` | Giấc ngủ | — | T | có | `integer` | có |
| `sleep.need` | Nhu cầu ngủ | phút | T | có | `duration` | có |
| `sleep.debt` | Nợ ngủ | phút | T | có | `duration` | có |
| `sleep.efficiency` | Hiệu quả giấc ngủ | % | T | có | `percent` | có |
| `sleep.consistency` | Độ đều giờ ngủ | % | T | có | `percent` | có |
| `sleep.restorative_pct` | Ngủ phục hồi (sâu và REM) | % | T | có | `percent` | có |
| `sleep.bedtime_recommended` | Giờ nên đi ngủ | — | T | có | `clock` | — |
| `sleep.start` | Giờ đi ngủ | — | G | có | `clock` | có |
| `sleep.end` | Giờ thức dậy | — | G | có | `clock` | có |
| `sleep.asleep` | Tổng thời gian ngủ | phút | G | có | `duration` | có |
| `sleep.stage.deep` | Ngủ sâu | phút | G | có | `duration` | có |
| `sleep.stage.light` | Ngủ nông | phút | G | có | `duration` | có |
| `sleep.stage.rem` | REM | phút | G | có | `duration` | có |
| `sleep.stage.awake` | Thức trong đêm | phút | G | có | `duration` | có |
| `sleep.unmeasurable` | Không đo được | phút | G | có | `duration` | — |
| `sleep.awake_count` | Số lần thức | lần | G | có | `integer` | có |
| `sleep.hr_avg` | Nhịp tim khi ngủ | nhịp/phút | G | có | `bpm` | có |
| `sleep.resp_avg` | Nhịp thở khi ngủ | nhịp thở/phút | G | có | `brpm` | có |
| `sleep.resp_min` | Nhịp thở thấp nhất khi ngủ | nhịp thở/phút | G | có | `brpm` | — |
| `sleep.resp_max` | Nhịp thở cao nhất khi ngủ | nhịp thở/phút | G | có | `brpm` | — |
| `sleep.spo2_avg` | SpO2 khi ngủ | % | G | có | `percent` | có |
| `sleep.spo2_min` | SpO2 thấp nhất khi ngủ | % | G | có | `percent` | — |
| `sleep.spo2_max` | SpO2 cao nhất khi ngủ | % | G | có | `percent` | — |
| `sleep.spo2_hr_avg` | Nhịp tim lúc đo SpO2 | nhịp/phút | G | có | `bpm` | — |
| `sleep.stress_avg` | Stress khi ngủ (Garmin) | — | G | có | `integer` | có |
| `sleep.breathing_disruption` | Mức gián đoạn hô hấp | — | G | có | `label` | — |
| `sleep.vendor_score` | Sleep Score (Garmin) | — | G | có | `integer` | có |
| `sleep.stage_pct.deep` | Tỷ lệ ngủ sâu | % | G | có | `percent` | — |
| `sleep.stage_pct.light` | Tỷ lệ ngủ nông | % | G | có | `percent` | — |
| `sleep.stage_pct.rem` | Tỷ lệ REM | % | G | có | `percent` | — |
| `sleep_need.vendor_baseline` | Nhu cầu ngủ nền (Garmin) | phút | G | có | `duration` | — |
| `sleep_need.vendor_actual` | Nhu cầu ngủ đêm qua (Garmin) | phút | G | có | `duration` | có |
| `sleep_need.vendor_next` | Nhu cầu ngủ đêm nay (Garmin) | phút | G | có | `duration` | — |
| `sleep.vendor_bedtime_window` | Khung giờ nên đi ngủ (Garmin) | — | G | có | `clock` | — |
| `circadian.optimal_window` | Khung ngủ tối ưu theo nhịp sinh học | — | G | có | `clock` | — |
| `circadian.last_midpoint` | Điểm giữa giấc ngủ | — | G | có | `clock` | có |
| `circadian.alignment_status` | Độ khớp nhịp sinh học | — | G | có | `label` | — |
| `nap.total` | Ngủ trưa | phút | G | có | `duration` | có |
| `nap.sessions` | Các giấc ngủ trưa | — | G | có | `list` | — |
| `sleep.hypnogram` | Giai đoạn ngủ theo phút | — | G | **unsupported** | `series` | — |

### `recovery`

| Mã | Tên | Đơn vị | Nguồn | Hỗ trợ | Định dạng | Xu hướng |
|---|---|---|---|---|---|---|
| `recovery.score` | Hồi phục | % | T | có | `integer` | có |
| `hrv.night_avg` | HRV đêm qua | ms | G | có | `ms` | có |
| `hrv.night_5min_high` | HRV cao nhất trong 5 phút | ms | G | có | `ms` | — |
| `hrv.night_series` | HRV trong đêm | ms | G | có | `series` | — |
| `hrv.vendor_weekly_avg` | HRV trung bình 7 ngày (Garmin) | ms | G | có | `ms` | — |
| `hrv.vendor_baseline` | Khoảng nền HRV (Garmin) | ms | G | có | `ms` | — |
| `hrv.vendor_status` | HRV Status (Garmin) | — | G | có | `label` | — |
| `hr.resting` | Nhịp tim nghỉ | nhịp/phút | G | có | `bpm` | có |
| `hr.resting_7d` | Nhịp tim nghỉ trung bình 7 ngày | nhịp/phút | G | có | `bpm` | — |
| `hr.abnormal_events` | Nhịp tim cao bất thường | nhịp/phút | G | có | `list` | — |
| `spo2.day_avg` | SpO2 trung bình ngày | % | G | có | `percent` | có |
| `spo2.day_min` | SpO2 thấp nhất ngày | % | G | có | `percent` | — |
| `spo2.latest` | SpO2 gần nhất | % | G | có | `percent` | — |
| `spo2.sleep_avg` | SpO2 trung bình khi ngủ | % | G | có | `percent` | — |
| `spo2.avg_7d` | SpO2 trung bình 7 ngày | % | G | có | `percent` | — |
| `spo2.hourly` | SpO2 theo giờ | % | G | có | `series` | — |
| `resp.day_avg` | Nhịp thở ban ngày | nhịp thở/phút | G | có | `brpm` | có |
| `resp.day_min` | Nhịp thở thấp nhất ban ngày | nhịp thở/phút | G | có | `brpm` | — |
| `resp.day_max` | Nhịp thở cao nhất ban ngày | nhịp thở/phút | G | có | `brpm` | — |
| `recovery.skin_temp` | Nhiệt độ da khi ngủ | °C | G | **unsupported** | `decimal1` | — |
| `fitness.training_readiness` | Training Readiness | — | G | **unsupported** | `integer` | — |
| `recovery.vendor_recovery_time` | Thời gian hồi phục (Garmin) | phút | G | **unsupported** | `duration` | — |

### `strain`

| Mã | Tên | Đơn vị | Nguồn | Hỗ trợ | Định dạng | Xu hướng |
|---|---|---|---|---|---|---|
| `strain.day` | Strain | — | T | có | `decimal1` | có |
| `strain.target` | Strain mục tiêu | — | T | có | `decimal1` | — |
| `load.acute` | Tải 7 ngày | TRIMP | T | có | `integer` | có |
| `load.chronic` | Tải 28 ngày | TRIMP | T | có | `integer` | có |
| `load.acwr` | Tỷ lệ tải 7/28 ngày | — | T | có | `decimal2` | có |
| `hr.min` | Nhịp tim thấp nhất ngày | nhịp/phút | G | có | `bpm` | — |
| `hr.max` | Nhịp tim cao nhất ngày | nhịp/phút | G | có | `bpm` | có |
| `hr.series` | Nhịp tim trong ngày | nhịp/phút | G | có | `series` | — |
| `activity_day.intensity_min.moderate` | Phút vận động vừa | phút | G | có | `duration` | có |
| `activity_day.intensity_min.vigorous` | Phút vận động mạnh | phút | G | có | `duration` | có |
| `activity_day.intensity_min.goal` | Mục tiêu phút vận động trong tuần | phút | G | có | `duration` | — |
| `fitness.training_status` | Training Status | — | G | **unsupported** | `label` | — |
| `load.vendor_acute` | Acute Load (Garmin) | — | G | **unsupported** | `integer` | — |
| `load.vendor_ratio` | Tỷ lệ tải (Garmin) | — | G | **unsupported** | `decimal2` | — |

### `stress`

| Mã | Tên | Đơn vị | Nguồn | Hỗ trợ | Định dạng | Xu hướng |
|---|---|---|---|---|---|---|
| `stress.avg` | Stress trung bình (Garmin) | — | G | có | `integer` | có |
| `stress.max` | Stress cao nhất (Garmin) | — | G | có | `integer` | — |
| `stress.duration.rest` | Thời gian Nghỉ (Garmin) | giây | G | có | `duration` | — |
| `stress.duration.low` | Thời gian Thấp (Garmin) | giây | G | có | `duration` | — |
| `stress.duration.medium` | Thời gian Vừa (Garmin) | giây | G | có | `duration` | — |
| `stress.duration.high` | Thời gian Cao (Garmin) | giây | G | có | `duration` | — |
| `stress.duration.activity` | Thời gian Vận động (Garmin) | giây | G | có | `duration` | — |
| `stress.duration.uncategorized` | Thời gian không phân loại (Garmin) | giây | G | có | `duration` | — |
| `stress.qualifier` | Mức stress ngày (Garmin) | — | G | có | `label` | — |
| `stress.vendor_series` | Stress theo giờ (Garmin) | — | G | **unsupported** | `series` | — |
| `energy.vendor_max` | Body Battery cao nhất (Garmin) | — | G | có | `integer` | có |
| `energy.vendor_min` | Body Battery thấp nhất (Garmin) | — | G | có | `integer` | — |
| `energy.vendor_latest` | Body Battery (Garmin) | — | G | có | `integer` | — |
| `energy.vendor_charged` | Body Battery nạp (Garmin) | — | G | có | `integer` | — |
| `energy.vendor_drained` | Body Battery tiêu (Garmin) | — | G | có | `integer` | — |
| `energy.vendor_series` | Body Battery trong ngày (Garmin) | — | G | có | `series` | — |
| `energy.vendor_events` | Sự kiện Body Battery (Garmin) | — | G | có | `list` | — |
| `stress.self_avg` | Căng thẳng | — | T | có | `integer` | có |
| `stress.self_max` | Căng thẳng cao nhất | — | T | có | `integer` | — |
| `stress.self_sleep_avg` | Căng thẳng khi ngủ | — | T | có | `integer` | có |
| `stress.self_duration.rest` | Thời gian Nghỉ | giây | T | có | `duration` | — |
| `stress.self_duration.low` | Thời gian Thấp | giây | T | có | `duration` | — |
| `stress.self_duration.medium` | Thời gian Vừa | giây | T | có | `duration` | — |
| `stress.self_duration.high` | Thời gian Cao | giây | T | có | `duration` | — |
| `stress.self_duration.activity` | Thời gian Vận động | giây | T | có | `duration` | — |
| `stress.self_duration.unmeasured` | Thời gian Không đo | giây | T | có | `duration` | — |
| `stress.self_coverage` | Độ phủ dữ liệu đeo | % | T | có | `percent` | — |
| `energy.self_wake` | Năng lượng lúc dậy | — | T | có | `integer` | có |
| `energy.self_bed` | Năng lượng lúc đi ngủ | — | T | có | `integer` | có |
| `energy.self_min` | Năng lượng thấp nhất | — | T | có | `integer` | — |
| `energy.self_charged` | Năng lượng nạp | — | T | có | `integer` | — |
| `energy.self_drained` | Năng lượng tiêu | — | T | có | `integer` | — |

### `fitness`

| Mã | Tên | Đơn vị | Nguồn | Hỗ trợ | Định dạng | Xu hướng |
|---|---|---|---|---|---|---|
| `fitness.vo2max` | VO2 max | ml/kg/phút | G | có | `decimal1` | có |
| `fitness.vendor_age` | Tuổi thể lực (Garmin) | tuổi | G | có | `integer` | có |
| `fitness.vendor_age.components` | Thành phần tuổi thể lực (Garmin) | — | G | có | `list` | — |
| `zones.hr_max` | Nhịp tim tối đa dùng cho vùng | nhịp/phút | G | có | `bpm` | — |
| `zones.hr_rest` | Nhịp tim nghỉ dùng cho vùng | nhịp/phút | G | có | `bpm` | — |
| `zones.lthr` | Nhịp tim ngưỡng lactate | nhịp/phút | G | có | `bpm` | — |
| `zones.floor` | Mốc dưới năm vùng nhịp tim | nhịp/phút | G | có | `list` | — |
| `zones.method` | Cách tính vùng nhịp tim | — | G | có | `label` | — |
| `fitness.endurance_score` | Endurance Score | — | G | **unsupported** | `integer` | — |
| `fitness.hill_score` | Hill Score | — | G | **unsupported** | `integer` | — |
| `fitness.race_prediction` | Dự đoán thành tích | phút | G | **unsupported** | `duration` | — |
| `fitness.heat_acclimation` | Thích nghi nhiệt | % | G | **unsupported** | `percent` | — |
| `fitness.altitude_acclimation` | Thích nghi độ cao | m | G | **unsupported** | `integer` | — |

### `body`

| Mã | Tên | Đơn vị | Nguồn | Hỗ trợ | Định dạng | Xu hướng |
|---|---|---|---|---|---|---|
| `activity_day.steps` | Bước chân | bước | G | có | `steps` | có |
| `activity_day.steps_goal` | Mục tiêu bước | bước | G | có | `steps` | — |
| `activity_day.distance` | Quãng đường đi bộ | m | G | có | `distance` | có |
| `activity_day.floors_up` | Tầng leo | tầng | G | có | `integer` | có |
| `activity_day.floors_down` | Tầng xuống | tầng | G | có | `integer` | — |
| `activity_day.kcal_active` | Calo vận động | kcal | G | có | `kcal` | có |
| `activity_day.kcal_resting` | Calo nghỉ | kcal | G | có | `kcal` | — |
| `activity_day.kcal_total` | Tổng calo | kcal | G | có | `kcal` | có |
| `body.weight` | Cân nặng | kg | G | có | `decimal1` | có |
| `body.bmi` | BMI | — | G | có | `decimal1` | có |
| `body.fat_pct` | Tỷ lệ mỡ | % | G | có | `decimal1` | có |
| `body.muscle` | Khối lượng cơ | kg | G | có | `decimal1` | có |
| `body.bone` | Khối lượng xương | kg | G | có | `decimal1` | — |
| `body.water_pct` | Tỷ lệ nước | % | G | có | `decimal1` | — |
| `body.visceral_fat` | Mỡ nội tạng | — | G | có | `integer` | — |
| `body.metabolic_age` | Tuổi trao đổi chất | tuổi | G | có | `integer` | — |
| `body.weight_goal` | Cân nặng mục tiêu | kg | G | có | `decimal1` | — |
| `nutrition.water_ml` | Nước đã uống | ml | G | có | `integer` | có |
| `nutrition.water_goal_ml` | Mục tiêu nước | ml | G | có | `integer` | — |
| `cycle.phase` | Giai đoạn chu kỳ | — | G | có | `label` | — |
| `device.model` | Mẫu thiết bị | — | G | **unsupported** | `label` | — |
| `device.battery` | Pin thiết bị | % | G | **unsupported** | `percent` | — |

### `activity`

| Mã | Tên | Đơn vị | Nguồn | Hỗ trợ | Định dạng | Xu hướng |
|---|---|---|---|---|---|---|
| `workout.strain` | Strain buổi tập | — | T | có | `decimal1` | — |
| `workout.muscular_load` | Tải cơ bắp | kg | T | có | `integer` | — |
| `workout.duration` | Thời lượng | phút | G | có | `duration` | — |
| `workout.moving` | Thời gian di chuyển | phút | G | có | `duration` | — |
| `workout.elapsed` | Tổng thời gian | phút | G | có | `duration` | — |
| `workout.distance` | Quãng đường | m | G | có | `distance` | — |
| `workout.speed_avg` | Tốc độ trung bình | m/s | G | có | `pace` | — |
| `workout.speed_max` | Tốc độ tối đa | m/s | G | có | `pace` | — |
| `workout.gap` | Tốc độ quy đổi dốc | m/s | G | có | `pace` | — |
| `workout.hr_avg` | Nhịp tim trung bình | nhịp/phút | G | có | `bpm` | — |
| `workout.hr_max` | Nhịp tim cao nhất | nhịp/phút | G | có | `bpm` | — |
| `workout.hr_min` | Nhịp tim thấp nhất | nhịp/phút | G | có | `bpm` | — |
| `workout.hr_zone_time` | Thời gian theo vùng nhịp tim | phút | G | có | `list` | — |
| `workout.power_avg` | Công suất trung bình | W | G | có | `integer` | — |
| `workout.power_max` | Công suất tối đa | W | G | có | `integer` | — |
| `workout.power_norm` | Công suất chuẩn hoá | W | G | có | `integer` | — |
| `workout.power_zone_time` | Thời gian theo vùng công suất | phút | G | có | `list` | — |
| `workout.cadence_avg` | Guồng chân trung bình | bước/phút | G | có | `integer` | — |
| `workout.cadence_max` | Guồng chân tối đa | bước/phút | G | có | `integer` | — |
| `workout.running_dynamics.ground_contact` | Thời gian tiếp đất | ms | G | có | `ms` | — |
| `workout.running_dynamics.vertical_oscillation` | Dao động dọc | cm | G | có | `decimal1` | — |
| `workout.running_dynamics.vertical_ratio` | Tỷ lệ dọc | % | G | có | `decimal1` | — |
| `workout.running_dynamics.stride_length` | Sải chân | cm | G | có | `integer` | — |
| `workout.elevation_gain` | Độ cao leo | m | G | có | `integer` | — |
| `workout.elevation_loss` | Độ cao xuống | m | G | có | `integer` | — |
| `workout.elevation_min` | Độ cao thấp nhất | m | G | có | `integer` | — |
| `workout.elevation_max` | Độ cao cao nhất | m | G | có | `integer` | — |
| `workout.te_aerobic` | Hiệu quả tập hiếu khí | — | G | có | `decimal1` | — |
| `workout.te_anaerobic` | Hiệu quả tập kỵ khí | — | G | có | `decimal1` | — |
| `workout.te_label` | Nhận xét hiệu quả tập (Garmin) | — | G | có | `label` | — |
| `workout.vendor_load` | Tải buổi tập (Garmin) | — | G | có | `integer` | — |
| `workout.kcal` | Calo | kcal | G | có | `kcal` | — |
| `workout.kcal_bmr` | Calo nền trong buổi | kcal | G | có | `kcal` | — |
| `workout.intensity_min.moderate` | Phút vận động vừa | phút | G | có | `duration` | — |
| `workout.intensity_min.vigorous` | Phút vận động mạnh | phút | G | có | `duration` | — |
| `workout.body_battery_delta` | Body Battery thay đổi (Garmin) | — | G | có | `integer` | — |
| `workout.water_loss_est` | Nước mất ước tính | ml | G | có | `integer` | — |
| `workout.stamina_begin` | Sức bền tiềm năng lúc bắt đầu | % | G | có | `percent` | — |
| `workout.stamina_end` | Sức bền tiềm năng lúc kết thúc | % | G | có | `percent` | — |
| `workout.stamina_min` | Sức bền khả dụng thấp nhất | % | G | có | `percent` | — |
| `workout.impact_load` | Tải va chạm | — | G | có | `decimal1` | — |
| `workout.temp_avg` | Nhiệt độ trung bình | °C | G | có | `decimal1` | — |
| `workout.temp_min` | Nhiệt độ thấp nhất | °C | G | có | `decimal1` | — |
| `workout.temp_max` | Nhiệt độ cao nhất | °C | G | có | `decimal1` | — |
| `workout.recovery_hr` | Nhịp tim hồi phục | nhịp/phút | G | có | `bpm` | — |
| `workout.rpe` | Cảm nhận gắng sức | — | G | có | `integer` | — |
| `workout.feel` | Cảm giác sau buổi tập | — | G | có | `integer` | — |
| `workout.compliance` | Mức tuân thủ giáo án | % | G | có | `percent` | — |
| `workout.splits` | Các đoạn | — | G | có | `list` | — |
| `workout.best_splits` | Thời gian tốt nhất theo cự ly | phút | G | có | `list` | — |
| `workout.strength_sets` | Bài tập sức mạnh | — | G | có | `list` | — |
| `workout.plan_steps` | Các bước giáo án | — | G | có | `list` | — |
| `workout.route` | Đường chạy | — | G | **unsupported** | `series` | — |

### Đối chiếu với mã ví dụ của phase-00

Mã theo **khoá chuẩn** của danh mục dữ liệu (`docs/garmin-connect-data-catalog.md`) để luồng `be-ingest` ánh
xạ một-một và thêm nguồn khác sau này không đổi mã. Mã ví dụ của phase-00 khác khoá chuẩn được đổi như sau:

| Ví dụ phase-00 | Mã trong danh mục | Lý do |
|---|---|---|
| `sleep.deep` | `sleep.stage.deep` | Khoá chuẩn mục 3.1 |
| `recovery.hrv_night` | `hrv.night_avg` | Khoá chuẩn mục 4.1 |
| `recovery.rhr` | `hr.resting` | Khoá chuẩn mục 4.2 |
| `recovery.resp_sleep` | `sleep.resp_avg` | Khoá chuẩn mục 3.1 (màn Giấc ngủ) |
| `recovery.spo2_sleep` | `sleep.spo2_avg` (và `spo2.sleep_avg` của `spo2-daily`) | Khoá chuẩn mục 3.1, 4.3 |
| `stress.vendor_avg` | `stress.avg` (tên `Stress trung bình (Garmin)`) | Khoá chuẩn mục 5; tự tính là `stress.self_avg` |
| `energy.self_wake`, `strain.day`, `load.acwr`, `fitness.*`, `activity_day.*`, `body.*`, `cycle.phase`, `recovery.skin_temp`, `energy.vendor_max`, `stress.self_avg` | giữ nguyên | — |

### Khoá chuẩn mục 3–9 không có trong danh mục

| Khoá | Lý do |
|---|---|
| `workout.start_lat`, `_lon`, `.end_lat`, `_lon`, `.location` | Chốt PO #89: không lưu, không trả toạ độ |
| `workout.id`, `.type`, `.name`, `.start`, `.is_pr` | Là trường định danh của `ActivityDetail` (`activityId`, `type`, `name`, `startAt`, `isPr`), không phải chỉ số |
| `sleep.from_device`, `device.wear_window`, `env.altitude_level` | Trường kỹ thuật dùng cho tính toán (độ phủ, mức môi trường đo SpO2), không hiển thị thành chỉ số |
| `sleep.vendor_score.components`, `sleep.vendor_feedback`, `sleep_need.vendor_adjustments`, `energy.vendor_feedback` | Chỉ là nhãn hoặc mã chuỗi của Garmin, không có số; chưa màn E5 nào hiển thị |
| `nutrition.goals`, `profile.*` | Thuộc E6 và hồ sơ, không có màn E5 |

## Lệnh kiểm tra (gốc worktree)

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile` | Thoát 0 |
| `pnpm build` | Thoát 0; build `@kinetiq/contracts` parse mọi fixture; `apps/api` sinh lại `openapi.json` |
| `pnpm lint` | Thoát 0; một cảnh báo có sẵn ở `apps/web/src/components/garmin/garmin-key-form.tsx` (không thuộc luồng này) |
| `pnpm typecheck` | Thoát 0 |
| `pnpm test` | Thoát 0; contracts 18 passed, 198 todo; web 63 passed, 2.063 todo; các gói khác không đổi |
| Script [MT-82](../manual-tests/82-metric-catalog.md) | 50 dòng `ĐẠT`, `TẤT CẢ ĐẠT` |

Không chạy tiến trình nền nào (không API, web hay fake); không dùng database.

## Lệch so với plan và lý do

- **Mã theo khoá chuẩn của danh mục dữ liệu**, không theo đúng chữ của vài mã ví dụ ở phase-00 (bảng đối chiếu
  ở trên). Phiên điều phối cần duyệt trước khi mở đợt 1.
- **`MetricScreenSchema` và `IntradaySeriesSchema` nằm ở `metric-catalog.ts`**, không ở `metrics.ts`:
  `derived.ts` cần `IntradaySeries` và `metrics.ts` cần `StressDay`, đặt ở `metrics.ts` sẽ tạo import vòng.
  Vẫn xuất qua `index.ts` nên nơi dùng không thấy khác.
- **`TodayEnergy` có thêm `charged`, `drained`, `calibration`, `vendorBodyBattery`** ngoài
  `{ atWake, current, band, updatedAt }` của phase-00, vì AC thẻ Năng lượng trên Hôm nay cần "lượng nạp và
  rút, Body Battery để đối chiếu" và "Đang hiệu chỉnh". `TodayStressYesterday` có thêm `lowWear`
  (`Thiếu dữ liệu đeo`). `EnergyDay` có thêm `current` (dải tính trên mức hiện tại) và `gaps`; `StressDay`
  có thêm `band`, `gaps`, `algoVersion`, `date`.
- **Màn Stress lặp vài số tự tính** ở `metrics` (để vẽ ô và mở xu hướng như mọi chỉ số) và ở
  `stressDay`/`energyDay` (chi tiết, chuỗi, hiệu chỉnh). API dựng cả hai từ cùng một dòng `derived_days`.
- **`calibration` của `EnergyDay` dùng `EnergyCalibrationSchema` mới** (3 ngày, `calibrating|ready`) vì
  `ScoreCalibrationSchema` cố định `daysRequired: 14`; `StressDay` dùng `ScoreCalibrationSchema` theo Spec §16.
- **`splitSummaries` của `ActivityDetail`** (trước là `laps`) là tổng theo loại đoạn của Garmin: gói
  Personal chỉ trả số lap, không trả từng lap.
- **Tệp ngoài danh sách sở hữu:** `apps/api/openapi.json` do `pnpm build` sinh lại từ schema (151 dòng thêm,
  chỉ `TodayResponse` và các schema con mới); để lại sẽ làm cây làm việc bẩn sau mỗi lần build.
  `apps/web/src/lib/api/type-checks.ts` và `*.test.ts` cạnh endpoint, data-source được sửa để kiểm kiểu và
  thêm test case.
- **Kịch bản mock mới** `no-data`, `cirqa-only` trong `data-source/config.ts`; `getToday` của mock không đổi
  (vẫn `todayReadyFixture`), luồng `fe-stress-energy` tự nối `todayEnergyFixture` khi cần.

## Câu hỏi còn mở

- Phiên điều phối duyệt việc dùng khoá chuẩn thay mã ví dụ phase-00 (bảng đối chiếu).
- Đã chốt (plan 12/12): mã `supported` chưa từng có giá trị trả `unsupported`, đã có lịch sử mà ngày đó
  trống trả `no_data`; schema cho phép cả hai với mã `supported`.
- Nhãn chữ của Garmin (`hrv.vendor_status` `BALANCED`, `stress.qualifier`, `cycle.phase` `follicular`, …) để
  nguyên dạng thô trong `text`; bảng dịch sang tiếng Việt thuộc `ds-charts` (`metric-dictionary.md`) và web.
