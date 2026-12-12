# Báo cáo luồng `be-ingest` (#81): chuẩn hoá các trường Garmin còn lại của mục 4.6

Nhánh `feat/e5-be-ingest`, chạy thử 12/12/2026 trên database `kinetiq_e5_ingest` với `tools/garmin-fake`
cổng 4941 (không gọi Garmin thật). Manual test: [81-garmin-fields.md](../manual-tests/81-garmin-fields.md).

## Kết quả

- 8 endpoint mới trong `packages/sources/src/garmin/endpoints.ts`, chuẩn hoá thêm 59 cột `daily_metrics`,
  `sleeps`, `source_hr_profiles` và 5 bảng mới (migration `0014_metric_detail_tables.sql`).
- Đồng bộ 30 ngày spike: độ phủ từng trường khớp bảng spike của
  [danh mục Garmin](../../../docs/garmin-connect-data-catalog.md) (MT-81-02 … MT-81-05).
- `renormalize --compare` cho băm giống hệt ở 9 bảng; lấp lịch sử từ `raw_payloads` sau khi xoá cột, bảng mới
  cho lại đúng băm cũ, 0 lời gọi nguồn (MT-81-07, MT-81-08).
- Không lưu toạ độ: 0 bản thô còn khoá vị trí, không có cột vị trí (MT-81-06).
- RLS: `rls:check` đạt 17 bảng cá nhân; B không đọc, sửa, xoá, chèn được dữ liệu của A ở bảng mới (MT-81-11).
- Fixture chuẩn hoá: `packages/sources/src/garmin/fixtures/normalize/*.json` (8 tệp: payload mẫu tổng hợp →
  dòng mong đợi của 9 bảng), test case `it.todo` tiếng Việt cho từng trường, ca thiếu, ca 204, ca dữ liệu về muộn.

## Bảng và cột mới (migration 0014)

Sao lưu trước migration: `data/db-backups/kinetiq_e5_ingest-before-0014-261212-1653.dump` (gitignore).

| Bảng | Khoá chống trùng | Ghi chú |
|---|---|---|
| `day_series` | `(user_id, source, metric_date, kind)` | `kind` ∈ `hrv`, `body_battery`, `spo2`, `hr_abnormal`; `points jsonb` `[[phút từ 00:00 VN, giá trị \| null], …]` |
| `activity_details` | `(user_id, source, source_activity_id)` | Khoá ngoại tới `activities` cascade; `detail_fetched`; `splits`, `best_splits`, `strength_sets` jsonb |
| `fitness_metrics` | `(user_id, source, metric_date)` | VO2 max chạy, đạp xe; tuổi thể lực và thành phần |
| `body_measurements` | `(user_id, source, measure_date)` | Khối lượng đã đổi gam → kg; CHECK `weight_kg > 0` |
| `cycle_days` | `(user_id, source, cycle_date)` | `phase` ∈ `menstrual`, `follicular`, `ovulation`, `luteal` hoặc null |

Mọi bảng có `user_id`, `raw_payload_id` (khoá ngoại ghép về `raw_payloads` của chính người đó), RLS ENABLE +
FORCE và 4 policy như `0003`. Cột mới: 47 cột `daily_metrics`, 11 cột `sleeps`, `source_hr_profiles.training_method`
(danh sách ở [database-schema.md](../../../docs/database-schema.md#cột-chính)). Rollback: xoá 5 bảng và các cột
mới (ghi ở đầu tệp migration).

## Trường → bảng.cột

Ký hiệu nguồn: `DS` = `daily-summaries: data[]`, `ST` = `daily-stress`, `BB` = `body-battery`, `SP` =
`spo2-daily`, `HR` = `heart-rate-daily`, `HV` = `hrv-daily`, `SL` = `sleep-daily`, `AS` = `activities-search[]`,
`AD` = `activity-detail: summaryDTO`. "A, rồi B" là thứ tự ưu tiên khi cả hai có giá trị.

| Mã danh mục | Bảng.cột | Garmin |
|---|---|---|
| `activity_day.steps_goal`, `.distance` | `daily_metrics.steps_goal`, `distance_m` | `DS movement.steps.{goal, distanceInMeters}` |
| `activity_day.floors_up`, `.floors_down` | `daily_metrics.floors_up`, `floors_down` | `DS movement.floors{Ascended,Descended}.value` |
| `activity_day.kcal_active`, `_resting`, `_total` | `daily_metrics.kcal_active`, `kcal_resting`, `kcal_total` | `DS calories.burned{Active,Resting,Total}` |
| `activity_day.intensity_min.goal` | `daily_metrics.intensity_minutes_goal` | `DS intensityMinutes.goal` |
| `nutrition.water_ml`, `.water_goal_ml` | `daily_metrics.water_ml`, `water_goal_ml` | `DS hydration.{consumedInMl, goalInMl}` |
| `stress.avg`, `stress.max` | `daily_metrics.stress_avg`, `stress_max` | `DS stress.{avgLevel, maxLevel}`, rồi `ST values.overallStressLevel`; âm thành null |
| `stress.duration.*` | `daily_metrics.stress_{rest,low,medium,high,activity,uncategorized}_seconds` | `DS stress.*DurationInMillis` (ms → giây), rồi `ST values.*StressDuration` (giây) |
| `stress.qualifier` | `daily_metrics.stress_qualifier` | `DS stress.qualifier` |
| `energy.vendor_charged`, `_drained`, `_events` | `daily_metrics.body_battery_charged`, `_drained`, `_events` | `DS bodyBattery.{chargedValue, drainedValue, activityEvents}`, rồi `BB charged`, `drained`, `bodyBatteryActivityEvent` |
| `energy.vendor_series` | `day_series` `body_battery` | `BB bodyBatteryValuesArray` theo `bodyBatteryValueDescriptorDTOList` |
| `resp.day_avg`, `_min`, `_max` | `daily_metrics.resp_avg_brpm`, `resp_min_brpm`, `resp_max_brpm` | `DS respiration.{avgValue, minValue, maxValue}` |
| `hr.resting_7d` | `daily_metrics.resting_hr_7d_bpm` | `HR lastSevenDaysAvgRestingHeartRate` |
| `hr.abnormal_events` | `daily_metrics.abnormal_hr_threshold_bpm`; `day_series` `hr_abnormal` | `HR abnormalHrThresholdValue`, `abnormalHRValuesArray` |
| `hrv.night_5min_high`, `.vendor_weekly_avg`, `.vendor_baseline`, `.vendor_status` | `daily_metrics.hrv_night_5min_high_ms`, `hrv_weekly_avg_ms`, `hrv_baseline_{low_upper,balanced_low,balanced_upper}_ms`, `hrv_status` | `HV hrvSummary.*` |
| `hrv.night_series` | `day_series` `hrv` (ngày thức dậy) | `HV hrvReadings[].{readingTimeGMT, hrvValue}` |
| `spo2.day_avg`, `.day_min`, `.latest` | `daily_metrics.spo2_avg_pct`, `spo2_min_pct`, `spo2_latest_pct` | `SP averageSpO2`, `lowestSpO2`, `latestSpO2`, rồi `DS pulseOx.*` |
| `spo2.sleep_avg`, `.avg_7d` | `daily_metrics.spo2_sleep_avg_pct`, `spo2_avg_7d_pct` | `SP avgSleepSpO2`, `lastSevenDaysAvgSpO2` |
| `spo2.hourly` | `day_series` `spo2` | `SP spO2HourlyAverages` theo `spO2HourlyAveragesDescriptorList` |
| `sleep_need.vendor_baseline`, `_actual`, `_next` | `daily_metrics.sleep_need_baseline_min`, `_actual_min`, `_next_min` | `SL sleepNeed.{baseline, actual}`, `nextSleepNeed.actual` |
| `sleep.vendor_bedtime_window` | `daily_metrics.bedtime_window_start_min`, `_end_min` | `SL sleepNeed.recommendedBedtime{Start,End}Mins` |
| `circadian.optimal_window`, `.last_midpoint`, `.alignment_status` | `daily_metrics.circadian_window_{start,midpoint,end}_min`, `circadian_last_midpoint_min`, `circadian_status` | `SL sleepAlignment.*` |
| `sleep.unmeasurable`, `.hr_avg`, `.stress_avg` | `sleeps.unmeasurable_seconds`, `avg_hr_bpm`, `avg_stress` | `SL unmeasurableSleepSeconds`, `avgHeartRate`, `avgSleepStress` |
| `sleep.resp_min`, `_max`, `sleep.spo2_min`, `_max`, `.spo2_hr_avg` | `sleeps.min_respiration_brpm`, `max_respiration_brpm`, `min_spo2_pct`, `max_spo2_pct`, `spo2_avg_hr_bpm` | `SL lowest/highestRespirationValue`, `lowest/highestSpO2Value`, `averageSpO2HRSleep` |
| `sleep.stage_pct.*` | `sleeps.deep_pct`, `light_pct`, `rem_pct` | `SL sleepScores.{deep,light,rem}Percentage.value` |
| `zones.method` | `source_hr_profiles.training_method` | `heart-rate-zones: trainingMethod` |
| `workout.moving`, `.elapsed`, `.speed_avg`, `_max`, `.gap`, `.hr_min` | `activity_details.moving_seconds`, `elapsed_seconds`, `speed_avg_mps`, `speed_max_mps`, `gap_mps`, `hr_min_bpm` | `AD`, rồi `AS` |
| `workout.power_avg`, `_max`, `_norm`, `.power_zone_time` | `activity_details.power_avg_w`, `power_max_w`, `power_norm_w`, `power_zone_{1..5}_seconds` | `AD averagePower`, `maxPower`, `normalizedPower`, rồi `AS avgPower`, …; vùng từ `AS powerTimeInZone_1..5` |
| `workout.cadence_*`, `.running_dynamics.*` | `activity_details.cadence_avg_spm`, `cadence_max_spm`, `ground_contact_ms`, `vertical_oscillation_cm`, `vertical_ratio_pct`, `stride_length_cm` | `AS`, rồi `AD` |
| `workout.elevation_*` | `activity_details.elevation_{gain,loss,min,max}_m` | `AD`, rồi `AS` |
| `workout.te_aerobic`, `.te_anaerobic`, `.te_label`, `.vendor_load` | `activity_details.te_aerobic`, `te_anaerobic`, `te_label`, `vendor_load` | `AS`, rồi `AD` (TE); `AD`, rồi `AS` (`activityTrainingLoad`) |
| `workout.kcal`, `.kcal_bmr`, `.intensity_min.*`, `.body_battery_delta`, `.water_loss_est` | `activity_details.kcal`, `kcal_bmr`, `intensity_minutes_*`, `body_battery_delta`, `water_loss_ml` | `AD`, rồi `AS` |
| `workout.stamina_*`, `.impact_load`, `.temp_*`, `.recovery_hr`, `.rpe`, `.feel`, `.compliance` | `activity_details.stamina_{begin,end,min}_pct`, `impact_load`, `temp_{avg,min,max}_c`, `recovery_hr_bpm`, `rpe`, `feel`, `compliance_pct` | Chỉ `AD` |
| `workout.splits`, `.best_splits` | `activity_details.splits`, `best_splits` | `AD splitSummaries[]` (thiếu thì `AS`); `AS fastestSplit_<mét>` > 0 |
| `workout.strength_sets` | `activity_details.strength_sets`, `total_sets`, `total_reps` | `AS summarizedExerciseSets[]` (gam → kg), `totalSets`, `totalReps` |
| `fitness.vo2max` | `fitness_metrics.vo2max`, `vo2max_cycling` | `vo2max: [].generic`, `.cycling` `{vo2MaxPreciseValue, vo2MaxValue}`; ≤ 0 là không có |
| `fitness.vendor_age`, `.components` | `fitness_metrics.fitness_age`, `fitness_age_previous`, `chronological_age`, `fitness_age_bmi`, `fitness_age_rhr_bpm`, `vigorous_days_avg`, `vigorous_minutes_avg` | `fitness-age` (gắn ngày cuối của lần kéo) |
| `body.*` (trừ `weight_goal`) | `body_measurements.*` | `weight: dailyWeightSummaries[].latestWeight` (thiếu thì phần tử cuối của `allWeightMetrics`), gam → kg |
| `cycle.phase` | `cycle_days.phase`, `day_in_cycle`, `cycle_start`, `predicted` | `menstrual-summary` |

Trường cũ (`steps`, `stress_avg`, Body Battery cao/thấp/hiện tại, giấc ngủ chính, nhịp tim, buổi tập) giữ nguyên quy tắc.

## Số lời gọi mỗi lần đồng bộ

Giãn cách tối thiểu giữa hai lời gọi của một key giữ nguyên như trước. Đếm bằng `/__fake/requests`.

| Lần đồng bộ | Trước E5 | Sau E5 | Thêm |
|---|---|---|---|
| 30 ngày lần đầu (tài khoản chính, 18 buổi tập) | 94 | 153 | **+59**: `daily-stress` 5, `body-battery` 1, `spo2-daily` 30, `activity-detail` 18, `vo2max` 1, `fitness-age` 1, `weight` 1, `menstrual-summary` 2 |
| 5 ngày, không có buổi tập mới (mỗi lần, không tính token) | 18 | 29 | **+11**: `daily-stress` 1, `body-battery` 1, `spo2-daily` 5, `vo2max` 1, `fitness-age` 1, `weight` 1, `menstrual-summary` 1 |
| 7 ngày tài khoản chỉ có Cirqa (6 buổi) | 25 | 44 | +19 (gồm 6 chi tiết; chu kỳ 204) |

Tổng quát: thêm `N` lời gọi `spo2-daily` (một mỗi ngày), `⌈N / 7⌉` `daily-stress`, một lời gọi mỗi buổi tập
**chưa có** chi tiết, 4 lời gọi cố định (`body-battery`, `vo2max`, `fitness-age`, `weight`) và 1–2 (tối đa 4)
`menstrual-summary`. Lần đồng bộ 30 ngày lần đầu mất khoảng 5 phút 10 giây ở giả lập (trước E5 khoảng 3 phút).

## Quyết định thiết kế

- **Chi tiết buổi tập** lưu bản thô `endpoint = activity-detail:<id>`, cửa sổ là ngày bắt đầu buổi (theo
  `startTimeLocal`), nên nhiều buổi cùng ngày không đè nhau. "Chưa có chi tiết" là chưa có bản thô đó trong
  khoảng (nới ±1 ngày); `syncUser` đọc danh sách rồi truyền `knownActivityDetailIds` cho `fetchWindow`. 404
  (buổi đã xoá) bị bỏ qua. `activity_details` có dòng cho mọi buổi tập, `detail_fetched` cho biết đã có chi tiết.
- **Toạ độ**: adapter bỏ `startLatitude`, `startLongitude`, `endLatitude`, `endLongitude`, `latitude`,
  `longitude`, `locationName`, `geoPolylineDTO`, `polyline` khỏi bản thô `activities-search` và
  `activity-detail` trước khi lưu; chuẩn hoá cũng không đọc các khoá đó.
- **`daily-stress`** chia cửa sổ 7 ngày; cùng ba endpoint khoảng khác (`body-battery`, `vo2max`, `weight`)
  theo quy tắc "payload kéo sau thay ngày chung của payload cũ".
- **Endpoint trạng thái** (`fitness-age`, `menstrual-summary`) hỏi ngày `to`; 204 là không có dữ liệu (không
  lưu, không lỗi). Chu kỳ lùi theo ngày đầu chu kỳ để phủ cả khoảng (tối đa 4 lời gọi); payload chu kỳ chỉ
  quyết định ngày trong cửa sổ của nó, nên đồng bộ và chuẩn hoá lại cho cùng kết quả.
- **Nước uống 0**: 14 ngày spike trả `consumedInMl: 0` kèm mục tiêu; lưu `0` (giá trị của nguồn, như
  `napTimeSeconds = 0`), 16 ngày không có khối nước thì null. Danh mục mục 9 đã ghi rõ.
- **Cột `sleeps` mục 3** được thêm để màn Giấc ngủ có số (ngoài danh sách mục 4–9 của đề bài, cùng migration).
- `sync:verify-idempotent` đếm thêm 5 bảng mới; bản thô lần 1 không kéo lại (chi tiết buổi tập đã có, cửa sổ
  `daily-stress` 7 ngày của lần đồng bộ trước cắt ngang khoảng) phải giữ nguyên cả `fetched_at` ở lần 2.

## Garmin fake và dữ liệu thử

- Route mới: `stats/stress/daily` (400 khi quá 7 ngày), `spo2acclimation/{ngày}`, `maxmet/daily`,
  `fitnessage/v2/{ngày}`, `weight/range`, `menstrualcycle/summary`. Cân nặng và chu kỳ là số tổng hợp suy ra
  từ ngày (`tools/garmin-fake/src/synthetic.ts`) vì spike chưa có số thật.
- `GARMIN_FAKE_CIRQA_KEYS`: VO2 max `[]`, bỏ buổi tập có `avgPower` (chi tiết của chúng 404), cân nặng rỗng,
  chu kỳ 204.
- `seed:days` sinh thêm cột mới và 5 bảng mới bằng bộ sinh số riêng (dữ liệu cũ của cùng hạt giống không đổi):
  90 ngày cho 270 `day_series`, 55 `activity_details`, 47 `fitness_metrics`, 30 `body_measurements`, 90 `cycle_days`.

## Còn thiếu, cần quyết định

- `sleep.breathing_disruption`, `nap.sessions` cần endpoint `sleep-summaries`; `body.weight_goal` cần
  `weight-goals`; `workout.plan_steps` cần `activity-workouts`. Ba endpoint này ngoài danh sách của #81, nên các
  mã này hiện luôn `no_data` dù danh mục ghi `supported`. Cần một story thêm endpoint hoặc đổi các mã sang
  `unsupported` trong `@kinetiq/contracts` (luồng contracts, không sửa ở đây).
- Hình dạng `weight` và `menstrual-summary` theo Garmin Connect, chưa đối chiếu với tài khoản thật có ghi cân
  hay theo dõi chu kỳ.
- Bản thô `activities-search` đã lưu trước E5 (ở database khác) vẫn còn khoá toạ độ cho tới lần đồng bộ lại
  cửa sổ đó; database của luồng này không có bản cũ.
- `@kinetiq/contracts`: không thiếu hợp đồng nào cho phần ingest; không sửa gói này.
