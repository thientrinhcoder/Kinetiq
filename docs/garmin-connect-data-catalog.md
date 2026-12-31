# Danh mục dữ liệu Garmin Connect (Personal API)

Xác minh bằng dữ liệu thật ngày 14/11/2026: 30 ngày (16/10–14/11/2026) của một tài khoản dùng song
song Fenix (tập luyện) và Cirqa (ngủ, sinh hoạt). Mọi đường dẫn trường dưới đây có trong phản hồi
thật; không có trường nào suy đoán. Bảng đầy đủ tự sinh (kể cả trường kỹ thuật) nằm ở
[garmin-field-matrix.generated.md](../plans/261114-1052-family-health-tracker/reports/garmin-field-matrix.generated.md).

## 1. Mô hình nguồn

- **Một key Personal cho một tài khoản Garmin Connect** là đủ. Garmin gộp dữ liệu mọi thiết bị đã
  ghép đôi trước khi trả qua API; app không cần biết đêm nay đeo Cirqa hay chiều nay đeo Fenix.
- Garmin tự chọn "thiết bị theo dõi ưu tiên" cho giấc ngủ, nhu cầu ngủ, HRV
  (`sleepNeed.preferredActivityTracker`). Trong 30 ngày, nhu cầu ngủ đến từ một thiết bị; ngủ trưa,
  sự kiện Body Battery và độ khớp giấc ngủ có lúc đến từ thiết bị còn lại.
- Hoạt động **không có `deviceId`** trong JSON (chỉ `manufacturer`). Muốn biết buổi tập ghi bằng thiết
  bị nào thì đọc tệp FIT (`download-service/files/activity/{id}`). Bản đầu không cần.
- Mỗi thành viên gia đình: một tài khoản Garmin, một key, một biến `GARMIN_PERSONAL_API_KEY_<TÊN>`.

## 2. Quy ước của danh mục

**Khoá chuẩn** (cột đầu) là tên trung lập với hãng, dạng `nhóm.chỉ_số`. Khi thêm Apple Health,
Xiaomi (Zepp/Mi Fitness) hay nguồn khác, chỉ cần thêm một cột ánh xạ cho mỗi nguồn vào đúng các
bảng này; tính năng chung dựa trên các khoá có ở mọi nguồn.

| Ký hiệu | Nghĩa |
|---|---|
| Độ phủ | Số ngày/đêm có giá trị trên số ngày kéo (ví dụ `24/30` nghĩa là 6 đêm không đeo khi ngủ) |
| `ts` | Thời điểm, số nguyên mili giây kể từ epoch; có cả bản `GMT` và `Local` |
| Chuỗi | Mảng `[ts, giá trị, …]`, thứ tự cột theo danh sách mô tả (descriptor) đi kèm |
| Endpoint | Tên thư mục trong `data/spike/<tài-khoản>/`, khớp khoá trong `tools/garmin-spike/garmin-endpoints.ts` |

## 3. Giấc ngủ

### 3.1 Phiên ngủ chính

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin `endpoint: đường dẫn` | Độ phủ |
|---|---|---|---|---|
| `sleep.start`, `sleep.end` | Giờ ngủ, giờ dậy | ts | `sleep-daily: sleepStartTimestampGMT`, `sleepEndTimestampGMT` (+ `Local`) | 24/30 |
| `sleep.asleep` | Tổng thời gian ngủ | giây | `sleep-daily: sleepTimeSeconds` | 24/30 |
| `sleep.stage.deep` | Ngủ sâu | giây | `sleep-daily: deepSleepSeconds` | 24/30 |
| `sleep.stage.light` | Ngủ nông | giây | `sleep-daily: lightSleepSeconds` | 24/30 |
| `sleep.stage.rem` | REM | giây | `sleep-daily: remSleepSeconds` | 24/30 |
| `sleep.stage.awake` | Thức trong đêm | giây | `sleep-daily: awakeSleepSeconds` | 24/30 |
| `sleep.unmeasurable` | Không đo được | giây | `sleep-daily: unmeasurableSleepSeconds` | 24/30 |
| `sleep.awake_count` | Số lần thức | lần | `sleep-daily: awakeCount` | 24/24 |
| `sleep.hr_avg` | Nhịp tim trung bình khi ngủ | nhịp/phút | `sleep-daily: avgHeartRate` | 24/24 |
| `sleep.resp_avg`, `_min`, `_max` | Nhịp thở khi ngủ | nhịp thở/phút | `sleep-daily: averageRespirationValue`, `lowestRespirationValue`, `highestRespirationValue` | 24/24 |
| `sleep.spo2_avg`, `_min`, `_max` | SpO2 khi ngủ | % | `sleep-daily: averageSpO2Value`, `lowestSpO2Value`, `highestSpO2Value` | 20/24 |
| `sleep.spo2_hr_avg` | Nhịp tim trong lúc đo SpO2 | nhịp/phút | `sleep-daily: averageSpO2HRSleep` | 20/24 |
| `sleep.stress_avg` | Stress trung bình khi ngủ | 0–100 | `sleep-daily: avgSleepStress` | 24/24 |
| `sleep.breathing_disruption` | Mức gián đoạn hô hấp | nhãn | `sleep-summaries: [].breathingDisruptionSeverity` | 20/24 |
| `sleep.from_device` | Ghi tự động bởi thiết bị | bool | `sleep-daily: sleepFromDevice` | 24/24 |

### 3.2 Điểm và thành phần điểm ngủ của Garmin

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin | Độ phủ |
|---|---|---|---|---|
| `sleep.vendor_score` | Sleep Score của Garmin | 0–100 + nhãn | `sleep-daily: sleepScores.overall.value`, `.qualifierKey` | 24/24 |
| `sleep.vendor_score.components` | Đánh giá từng phần: thời lượng, stress, số lần thức, trằn trọc, % sâu/nông/REM | nhãn + khoảng tối ưu | `sleep-daily: sleepScores.{totalDuration, stress, awakeCount, restlessness, deepPercentage, lightPercentage, remPercentage}.*` | 24/24 |
| `sleep.stage_pct.{deep,light,rem}` | Tỷ lệ giai đoạn | % | `sleep-daily: sleepScores.{deep,light,rem}Percentage.value` | 24/24 |
| `sleep.vendor_feedback` | Câu nhận xét của Garmin | mã chuỗi | `sleep-daily: sleepScoreFeedback`, `sleepScoreInsight`, `sleepScorePersonalizedInsight` | 24/24 |

Không có số đo trằn trọc (chỉ có nhãn), không có chuỗi giai đoạn ngủ theo phút (hypnogram).

### 3.3 Nhu cầu ngủ và nhịp sinh học (do Garmin tính)

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin | Độ phủ |
|---|---|---|---|---|
| `sleep_need.vendor_baseline` | Nhu cầu ngủ nền | phút | `sleep-daily: sleepNeed.baseline` | 30/30 |
| `sleep_need.vendor_actual` | Nhu cầu ngủ đêm đó sau điều chỉnh | phút | `sleep-daily: sleepNeed.actual` | 30/30 |
| `sleep_need.vendor_adjustments` | Lý do điều chỉnh: lịch sử ngủ, HRV, ngủ trưa, tập luyện | nhãn | `sleep-daily: sleepNeed.{sleepHistoryAdjustment, hrvAdjustment, napAdjustment, trainingFeedback}` | 30/30 |
| `sleep_need.vendor_next` | Nhu cầu cho đêm tới | như trên | `sleep-daily: nextSleepNeed.*` | 30/30 |
| `sleep.vendor_bedtime_window` | Khung giờ nên đi ngủ | phút từ 00:00 | `sleep-daily: sleepNeed.recommendedBedtimeStartMins`, `…EndMins` | 30/30 |
| `circadian.optimal_window` | Khung ngủ tối ưu theo nhịp sinh học | phút từ 00:00 | `sleep-daily: sleepAlignment.optimalSleepWindow{Start,Midpoint,End}Mins` | 30/30 |
| `circadian.last_midpoint` | Điểm giữa giấc ngủ gần nhất | phút từ 00:00 | `sleep-daily: sleepAlignment.lastSleepMidpointMins` | 24/30 |
| `circadian.alignment_status` | Trạng thái khớp nhịp sinh học | nhãn | `sleep-daily: sleepAlignment.status` | 30/30 |

### 3.4 Ngủ trưa

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin | Độ phủ |
|---|---|---|---|---|
| `nap.total` | Tổng ngủ trưa trong ngày | giây | `sleep-daily: napTimeSeconds` | 26/30 |
| `nap.sessions[]` | Từng giấc trưa: bắt đầu, kết thúc, thời lượng, nguồn | ts, giây | `sleep-summaries: [].dailyNapDTOS[].{napStartTimestampGMT, napEndTimestampGMT, napTimeSec, napSource}` | 11 giấc |

`nap.sessions` lưu ở `day_series` `kind = 'nap'`, mỗi giấc một cặp `[phút bắt đầu, phút kết thúc]` tính từ
00:00 giờ Việt Nam của `calendarDate` (giấc 13:05–13:50 là `[785, 830]`); thời lượng suy ra từ hai mốc.
Căng thẳng (§16.1) và Năng lượng (§17.1) dùng các giấc này; ngày không có dòng `nap` thì coi là thức.
Màn Giấc ngủ trả các giấc này ở trường `naps` (`source` là `null`: Garmin không trả `napSource` ở bản chuẩn hoá).
`nap.total` của màn và xu hướng lấy `sleeps.nap_seconds` khi ngày có giấc ngủ chính, không thì `daily_metrics.nap_seconds`.

## 4. Hồi phục

### 4.1 HRV

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin | Độ phủ |
|---|---|---|---|---|
| `hrv.night_avg` | HRV trung bình đêm qua | ms | `hrv-daily: hrvSummary.lastNightAvg` | 24/30 |
| `hrv.night_5min_high` | HRV cao nhất trong 5 phút | ms | `hrv-daily: hrvSummary.lastNight5MinHigh` | 24/30 |
| `hrv.night_series` | Chuỗi HRV trong đêm, 5 phút một mẫu (khoảng 80 mẫu/đêm) | ms | `hrv-daily: hrvReadings[].{readingTimeGMT, hrvValue}` | 24/30 |
| `hrv.vendor_weekly_avg` | Trung bình 7 ngày | ms | `hrv-daily: hrvSummary.weeklyAvg` | 30/30 |
| `hrv.vendor_baseline` | Khoảng nền cân bằng | ms | `hrv-daily: hrvSummary.baseline.{lowUpper, balancedLow, balancedUpper, markerValue}` | 30/30 |
| `hrv.vendor_status` | HRV Status | nhãn | `hrv-daily: hrvSummary.status` | 30/30 |

`hrv-summaries` trả cùng các trường tóm tắt cho cả khoảng ngày trong một lời gọi (không có chuỗi).

### 4.2 Nhịp tim

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin | Độ phủ |
|---|---|---|---|---|
| `hr.series` | Nhịp tim cả ngày, 2 phút một mẫu (khoảng 620 mẫu/ngày) | Chuỗi `[ts, nhịp/phút]` | `heart-rate-daily: heartRateValues` | 30/30 |
| `hr.resting` | Nhịp tim nghỉ của ngày | nhịp/phút | `heart-rate-daily: restingHeartRate` (= `daily-summaries: data[].heartRate.restingValue`) | 30/30 |
| `hr.resting_7d` | Nhịp nghỉ trung bình 7 ngày | nhịp/phút | `heart-rate-daily: lastSevenDaysAvgRestingHeartRate` | 30/30 |
| `hr.min`, `hr.max` | Thấp nhất, cao nhất trong ngày | nhịp/phút | `heart-rate-daily: minHeartRate`, `maxHeartRate` | 30/30 |
| `hr.abnormal_events` | Mốc vượt ngưỡng nhịp cao bất thường | Chuỗi, ngưỡng | `heart-rate-daily: abnormalHRValuesArray`, `abnormalHrThresholdValue`; `daily-summaries: data[].heartRate.alertCount` | thưa |

### 4.3 SpO2 và hô hấp ban ngày

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin | Độ phủ |
|---|---|---|---|---|
| `spo2.day_avg`, `spo2.day_min`, `spo2.latest` | SpO2 trung bình, thấp nhất, gần nhất | % | `spo2-daily: averageSpO2`, `lowestSpO2`, `latestSpO2` | 28/30 |
| `spo2.sleep_avg` | SpO2 trung bình khi ngủ | % | `spo2-daily: avgSleepSpO2` | 20/30 |
| `spo2.avg_7d` | Trung bình 7 ngày | % | `spo2-daily: lastSevenDaysAvgSpO2` | 30/30 |
| `spo2.hourly` | Trung bình theo giờ | Chuỗi `[ts, %, mức môi trường]` | `spo2-daily: spO2HourlyAverages` | 28/30 |
| `env.altitude_level` | Mức môi trường đo (độ cao), 6 phút một mẫu | Chuỗi `[ts, mức]` | `spo2-daily: monitoringEnvironmentValues`; `daily-summaries: data[].pulseOx.avgAltitudeInMeters` | 30/30 |
| `resp.day_avg`, `_min`, `_max` | Nhịp thở trong ngày | nhịp thở/phút | `daily-summaries: data[].respiration.{avgValue, minValue, maxValue}` | 30/30 |

### 4.4 Body Battery

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin | Độ phủ |
|---|---|---|---|---|
| `energy.vendor_max`, `_min`, `_latest` | Cao nhất, thấp nhất, hiện tại | 0–100 | `daily-summaries: data[].bodyBattery.{maxValue, minValue, latestValue}` | 30/30 |
| `energy.vendor_charged`, `_drained` | Nạp, tiêu trong ngày | điểm | `daily-summaries: data[].bodyBattery.{chargedValue, drainedValue}` | 30/30 |
| `energy.vendor_series` | Mức theo thời gian (thưa: khoảng 6 điểm/ngày, cách 4 giờ) | Chuỗi `[ts, mức]` | `body-battery: [].bodyBatteryValuesArray` | 30/30 |
| `energy.vendor_events[]` | Sự kiện ảnh hưởng: ngủ, tập, stress; tác động, thời lượng | nhãn, điểm | `daily-summaries: data[].bodyBattery.activityEvents[]` | 69 sự kiện |
| `energy.vendor_feedback` | Nhận xét đầu và cuối ngày | mã chuỗi | `body-battery: [].bodyBatteryDynamicFeedbackEvent`, `endOfDay…` | 30/30 |

## 5. Stress

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin | Độ phủ |
|---|---|---|---|---|
| `stress.avg`, `stress.max` | Stress trung bình, cao nhất ngày | 0–100 | `daily-summaries: data[].stress.{avgLevel, maxLevel}`; `daily-stress: [].values.overallStressLevel` | 30/30 |
| `stress.duration.{rest,low,medium,high,activity,uncategorized}` | Thời gian theo mức stress | ms (`daily-summaries`), giây (`daily-stress`) | `daily-summaries: data[].stress.*DurationInMillis`, `*Proportion` | 30/30 |
| `stress.qualifier` | Nhãn mức stress ngày | nhãn | `daily-summaries: data[].stress.qualifier` | 30/30 |

Kinetiq lưu `avgLevel`, `maxLevel`, sáu thời gian theo mức (đổi mili giây sang giây, làm tròn) và
`qualifier` vào `daily_metrics` (`stress_avg`, `stress_max_level`, `stress_{rest,low,medium,high,activity,uncategorized}_seconds`,
`stress_qualifier`). `maxLevel` ngoài 0–100, thời gian âm hoặc không phải số thì lưu null, không gán 0.
Đây là số đối chiếu thật duy nhất cho chuỗi stress Kinetiq tự dựng. Nguồn là `daily-summaries`, đã
gộp mọi thiết bị của tài khoản, nên không có luật gộp riêng.

**Không có chuỗi stress theo giờ** trong gói Personal. `daily-stress` từ chối khoảng 30 ngày (HTTP
400) nhưng nhận khoảng 7 ngày.

## 6. Sinh hoạt hằng ngày

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin | Độ phủ |
|---|---|---|---|---|
| `activity_day.steps`, `.steps_goal` | Bước chân, mục tiêu | bước | `daily-summaries: data[].movement.steps.{value, goal}`; `daily-steps: [].totalSteps` | 30/30 |
| `activity_day.distance` | Quãng đường đi bộ | mét | `daily-summaries: data[].movement.steps.distanceInMeters` | 30/30 |
| `activity_day.floors_up`, `.floors_down` | Tầng leo, xuống | tầng | `daily-summaries: data[].movement.floors{Ascended,Descended}.value` | 30/30 |
| `activity_day.kcal_active`, `.kcal_resting`, `.kcal_total` | Calo vận động, nghỉ, tổng | kcal | `daily-summaries: data[].calories.{burnedActive, burnedResting, burnedTotal}` | 30/30 |
| `activity_day.intensity_min.{moderate,vigorous}`, `.goal` | Phút vận động cường độ trong ngày; mục tiêu theo tuần | phút | `daily-summaries: data[].intensityMinutes.*` | 30/30 |
| `device.wear_window` | Khoảng thời gian có dữ liệu đeo | ts, ms | `daily-summaries: data[].wellnessChronology.*` | 30/30 |

Kinetiq lưu `calories.{burnedTotal, burnedActive, burnedResting}` vào `daily_metrics.calories_total`,
`calories_active`, `calories_resting` (kcal, làm tròn; âm hoặc không phải số thì null) và
`intensityMinutes.goal` vào `intensity_minutes_goal` (không dương thì null). `goal` là mục tiêu **theo tuần**:
ở cả 84 ngày dữ liệu thật nó là 300, lớn hơn mọi tổng phút một ngày; `moderate` và `vigorous` là số riêng từng
ngày, không cộng dồn, và payload không có tổng tuần. Luật khuyến nghị cộng từ Thứ Hai tới ngày xem theo
vừa + 2 × mạnh ([đặc tả công thức](health-metrics-formula-spec.md) §10.5).

## 7. Hoạt động (buổi tập)

Lấy danh sách qua `activities-search`, chi tiết qua `activity-detail`, giáo án qua `activity-workouts`.
18 buổi trong 30 ngày: chạy, chạy địa hình, sức mạnh, đấm bốc, cardio trong nhà, bấm giờ.

Lỗi khi kéo `activity-detail` của từng buổi không làm hỏng lần đồng bộ: buổi đó bị bỏ qua (không có bản thô nên lần
sau kéo lại), đếm vào `activityDetailsSkipped` và ghi cảnh báo không kèm payload.
- Lỗi 4xx riêng của buổi (403 buổi riêng tư) và JSON hỏng là lỗi vĩnh viễn của buổi: chỉ bỏ buổi đó, không tính vào
  bộ đếm lỗi liên tiếp (Garmin vẫn trả lời nên nguồn không sập).
- Lỗi nguồn (5xx, mạng, hết giờ) 3 lần liên tiếp: ngừng kéo chi tiết các buổi còn lại của lần này (cũng đếm vào
  `activityDetailsSkipped`), trả về mọi payload đã kéo (ngủ, nhịp tim, stress, các buổi đã có chi tiết); lần đồng bộ
  vẫn `succeeded`.
- Lỗi key (401 lặp lại) và 429 vẫn dừng cả lần kéo như mọi endpoint khác.

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin (`activities-search: []` hoặc `activity-detail: summaryDTO`) |
|---|---|---|---|
| `workout.id`, `.type`, `.name` | Mã, loại, tên (nguyên văn như Garmin, xem ghi chú dưới bảng) | — | `activityId`, `activityType.typeKey`, `activityName` |
| `workout.start`, `.duration`, `.moving`, `.elapsed` | Bắt đầu, thời lượng, di chuyển, tổng | ts / giây | `startTimeGMT`, `duration`, `movingDuration`, `elapsedDuration` |
| `workout.distance` | Quãng đường | mét | `distance` |
| `workout.speed_avg`, `_max`, `.gap` | Tốc độ, tốc độ quy đổi dốc | m/s | `averageSpeed`, `maxSpeed`, `avgGradeAdjustedSpeed` |
| `workout.hr_avg`, `_max`, `_min` | Nhịp tim buổi tập | nhịp/phút | `averageHR`, `maxHR`, `summaryDTO.minHR` |
| `workout.hr_zone_time[1..5]` | Thời gian theo vùng nhịp tim | giây | `hrTimeInZone_1` … `hrTimeInZone_5` |
| `workout.power_avg`, `_max`, `_norm`, `.power_zone_time[1..5]` | Công suất chạy | W, giây | `avgPower`, `maxPower`, `normPower`, `powerTimeInZone_1..5` |
| `workout.cadence_avg`, `_max` | Guồng chân | bước/phút | `averageRunningCadenceInStepsPerMinute`, `maxRunningCadenceInStepsPerMinute` |
| `workout.running_dynamics` | Thời gian tiếp đất, dao động dọc, tỷ lệ dọc, sải chân | ms, cm, %, cm | `avgGroundContactTime`, `avgVerticalOscillation`, `avgVerticalRatio`, `avgStrideLength` |
| `workout.elevation_gain`, `_loss`, `_min`, `_max` | Độ cao | mét | `elevationGain`, `elevationLoss`, `minElevation`, `maxElevation` |
| `workout.start_lat`, `_lon`, `.end_lat`, `_lon`, `.location` | Điểm đầu, cuối, địa danh | độ | `startLatitude`, `startLongitude`, `endLatitude`, `endLongitude`, `locationName` |
| `workout.te_aerobic`, `.te_anaerobic`, `.te_label` | Training Effect | 0–5, nhãn | `aerobicTrainingEffect`, `anaerobicTrainingEffect`, `trainingEffectLabel` |
| `workout.vendor_load` | Training Load của buổi | điểm | `activityTrainingLoad` (lưu `activities.training_load`; vắng hoặc âm thì null) |
| `workout.kcal`, `.kcal_bmr` | Calo | kcal | `calories`, `bmrCalories` |
| `workout.intensity_min.{moderate,vigorous}` | Phút cường độ | phút | `moderateIntensityMinutes`, `vigorousIntensityMinutes` |
| `workout.body_battery_delta` | Body Battery thay đổi | điểm | `differenceBodyBattery` |
| `workout.water_loss_est` | Nước mất ước tính | ml | `waterEstimated` |
| `workout.stamina_begin`, `_end`, `_min` | Sức bền tiềm năng | % | `summaryDTO.{beginPotentialStamina, endPotentialStamina, minAvailableStamina}` |
| `workout.impact_load` | Tải va chạm | điểm | `summaryDTO.impactLoad` |
| `workout.temp_avg`, `_min`, `_max` | Nhiệt độ thiết bị (môi trường) | °C | `summaryDTO.averageTemperature` … |
| `workout.recovery_hr` | Nhịp tim hồi phục sau buổi | nhịp/phút | `summaryDTO.recoveryHeartRate` |
| `workout.rpe`, `.feel`, `.compliance` | Cảm nhận gắng sức, cảm giác, mức tuân thủ giáo án | thang | `summaryDTO.{directWorkoutRpe, directWorkoutFeel, directWorkoutComplianceScore}` |
| `workout.splits[]` | Tóm tắt theo đoạn: chạy, đi bộ, đứng | như trên | `splitSummaries[]` |
| `workout.best_splits` | Thời gian tốt nhất 1 km, 1 dặm, 5 km, 10 km, 21,1 km | giây | `fastestSplit_1000`, `_1609`, `_5000`, `_10000`, `_21098` |
| `workout.strength_sets[]` | Bài sức mạnh: nhóm bài, số hiệp, số lần, mức tạ tối đa, khối lượng | lần, gam | `summarizedExerciseSets[].{category, subCategory, sets, reps, maxWeight, volume}`, `totalSets`, `totalReps` |
| `workout.plan_steps[]` | Bước của giáo án đã chọn: thời lượng, mục tiêu | — | `activity-workouts: [].steps[]` |
| `workout.is_pr` | Có kỷ lục cá nhân | bool | `pr` |

Tên buổi tập (`workout.name`) giữ nguyên văn như Garmin. Tên Garmin tự đặt có thể mở đầu bằng địa danh
(`Quan 2 Running`, `Da Lat Trail Running`); Kinetiq không bỏ tiền tố này để người dùng thấy đúng như trên
Garmin Connect. Trợ lý (E8) không được gửi tên buổi tập ra ngoài khi chưa bỏ địa danh.

Tệp FIT gốc (chuỗi GPS, nhịp tim từng giây, thiết bị ghi) tải được qua
`download-service/files/activity/{id}` (cờ `--with-fit`), chưa dùng ở bản đầu.

## 8. Thể lực và vùng luyện tập

| Khoá chuẩn | Ý nghĩa | Đơn vị | Garmin | Độ phủ |
|---|---|---|---|---|
| `fitness.vo2max` | VO2 max (chạy) | ml/kg/phút | `vo2max: [].generic.{vo2MaxPreciseValue, vo2MaxValue, calendarDate}` | 4 lần cập nhật/30 ngày |

`vo2max` là endpoint khoảng ngày (`/metrics-service/metrics/maxmet/daily/{start}/{end}`, tối đa 30
ngày) trả mảng `{ generic: { calendarDate, vo2MaxPreciseValue, vo2MaxValue, sport, subSport }, cycling }`;
chỉ có phần tử ở ngày Garmin ước lượng lại, không phải mọi ngày. Kinetiq đọc `generic` và lưu mỗi
`calendarDate` một dòng ở `fitness_metrics` (`vo2max`); phần tử không có ngày, hoặc
cả hai giá trị đều vắng hay không dương thì bỏ. Mọi lần đồng bộ cũng kéo `vo2max`, nên lịch sử VO2 max
chỉ dài bằng các cửa sổ đã đồng bộ (nạp lịch sử lần đầu 28 ngày, phần người dùng bấm nạp thêm tới 2 năm, `sync`/`backfill` mỗi lần tối đa 30 ngày).
`fitness-age` (`/fitnessage-service/fitnessage/v2/{ngày}`) trả **số mới nhất tính tới ngày hỏi**, không phải
số của riêng ngày đó (`lastUpdated` là ngày Garmin tính; hỏi 01/12 trả số tính 29/11). Vì vậy mỗi lần đồng bộ chỉ
gọi **một lần cho ngày cuối cửa sổ** thay vì mỗi ngày một lần (30 lời gọi cho cùng một số), và lưu một dòng ở
`fitness_metrics` theo ngày đó (`fitness_age`, `fitness_age_previous`, ...). `fitnessAge` là số thực (ví dụ 33,88), `chronologicalAge` là số nguyên. Endpoint này
đôi khi trả 504 phía Garmin: nó là endpoint phụ nên lỗi 5xx, hết giờ hay mạng chỉ bỏ endpoint này và lần đồng bộ
vẫn xong với phần còn lại (khoá sai, hết hạn và 429 vẫn dừng như mọi endpoint).

| `fitness.vendor_age` | Tuổi thể lực | năm | `fitness-age: fitnessAge`, `previousFitnessAge`, `chronologicalAge`, `lastUpdated` | mỗi ngày đồng bộ |
| `fitness.vendor_age.components` | Thành phần: BMI, nhịp nghỉ, số ngày và phút vận động mạnh | — | `fitness-age: components.{bmi, rhr, vigorousDaysAvg, vigorousMinutesAvg}` | khi gọi |
| `zones.hr_max`, `.hr_rest`, `.lthr` | Nhịp tối đa, nhịp nghỉ, nhịp ngưỡng lactate dùng cho vùng | nhịp/phút | `heart-rate-zones: [].{maxHeartRateUsed, restingHeartRateUsed, lactateThresholdHeartRateUsed}` | có |
| `zones.floor[1..5]`, `.method` | Mốc dưới từng vùng, cách tính (theo ngưỡng lactate) | nhịp/phút | `heart-rate-zones: [].zone1Floor … zone5Floor`, `trainingMethod`, `sport` | có |

## 9. Cơ thể, dinh dưỡng, sức khoẻ phụ nữ

| Khoá chuẩn | Ý nghĩa | Garmin | Trạng thái |
|---|---|---|---|
| `body.weight`, `.bmi`, `.fat_pct`, `.muscle`, `.bone`, `.water_pct`, `.visceral_fat`, `.metabolic_age` | Thành phần cơ thể | `weight: dailyWeightSummaries[].latestWeight.*` (`totalAverage.*` là trung bình khoảng) | Tài khoản spike chưa ghi cân nặng. Kinetiq lưu `body_measurements` theo hình dạng Garmin Connect (khối lượng gam, đổi sang kg); cần đối chiếu khi có tài khoản ghi cân |
| `body.weight_goal` | Mục tiêu cân nặng | `weight-goals: userGoalRanges` | Trống |
| `nutrition.water_ml`, `.water_goal_ml` | Nước đã uống, mục tiêu | `daily-summaries: data[].hydration.{consumedInMl, goalInMl}` | 14/30 ngày có trường (có mục tiêu, `consumedInMl` đều 0 vì chưa ghi lần uống nào), 16 ngày không có |
| `nutrition.goals` | Mục tiêu calo, đạm, tinh bột, béo theo ngày và bữa | `food-logs: dailyNutritionGoals.*`, `mealDetails[].mealNutritionGoals.*` | Chỉ có mục tiêu, chưa có món ăn đã ghi |
| `cycle.*` | Chu kỳ kinh nguyệt | `menstrual-summary`, `menstrual-dayview` | HTTP 204 với tài khoản này (không theo dõi). Kinetiq lưu `cycle_days` từ `menstrual-summary` (`periodStartDate`, `cycleLength`, `periodLength`, `fertileWindowStart`, `lengthOfFertileWindow`), 204 là không có dữ liệu; hình dạng cần đối chiếu khi có tài khoản theo dõi chu kỳ |

## 10. Hồ sơ

| Khoá chuẩn | Garmin |
|---|---|
| `profile.timezone`, `.locale`, `.units` | `profile-settings: timeZone`, `preferredLocale`, `measurementSystem` |
| `profile.age_group` | `sleep-daily: ageGroup` |

Năm sinh, giới tính, chiều cao **không có** trong `profile-settings`; người dùng nhập trong Kinetiq
(chỉ cần cho TRIMP và Tuổi Kinetiq). Tên và ảnh đại diện Garmin có trong hoạt động
(`ownerFullName`, `ownerProfileImageUrl*`) nhưng app không lưu.

## 11. Không có trong gói Personal

| Thiếu | Ảnh hưởng | Xử lý |
|---|---|---|
| Training Readiness, Training Status, Acute Load, tỷ lệ tải, thời gian hồi phục | Không có số của Garmin để đối chiếu | Kinetiq tự tính tải 7/28 ngày từ nhịp tim (đặc tả mục 7) |
| Endurance Score, Hill Score, dự đoán thành tích, thích nghi nhiệt và độ cao | Không hiển thị được | Bỏ khỏi danh mục bản đầu |
| Nhiệt độ da khi ngủ | Không dùng được trong Hồi phục và cảnh báo | Bỏ thành phần nhiệt độ cho tới khi có nguồn |
| Chuỗi giai đoạn ngủ theo phút (hypnogram) | Không vẽ được biểu đồ giai đoạn; độ đều dùng bản đơn giản | Hiển thị cột tổng từng giai đoạn |
| Chuỗi stress trong ngày | Không xác định được khung giờ stress cao | Gợi ý thở dựa trên stress ngày và sự kiện Body Battery |
| Thông tin thiết bị, pin | Không hiện mẫu thiết bị, pin | Hiện "lần đồng bộ cuối" thay thế |

Thư viện không chính thức (`python-garminconnect`) có một số trường trên, nhưng không cần cho bốn
đầu vào bắt buộc, nên **không dùng adapter dự phòng**.

## 12. Giới hạn gọi API đo được

| Mục | Kết quả 14/11/2026 |
|---|---|
| 30 ngày một tài khoản | 186 lời gọi, giãn cách 2,5 giây, không có 429; khoảng 9 phút |
| Khoảng ngày tối đa | `dailysummaries`, `sleep summaries`, `hrv summaries`, `body battery` nhận 30 ngày; `stats/stress`, `stats/steps` chỉ nhận khoảng 7 ngày |
| Thời gian phản hồi | trung bình 2,8 giây, tối đa 4,0 giây |
| Độ sâu lịch sử | Ngủ, tổng quan ngày, nhịp tim: có dữ liệu ở mốc 90, 180, 365 và 730 ngày (14/11/2024). HRV: có ở mốc 365 ngày; vài ngày lẻ trả 204 là đêm đó không có HRV |

## 13. Trạng thái lưu trong Kinetiq

Cột "Lưu ở" cho biết khoá chuẩn đã được chuẩn hoá vào bảng nào (migration 0014 và 0016, xem
[database-schema.md](./database-schema.md#cột-chính)). "Chưa lưu" là trường có trong gói Personal
nhưng Kinetiq chưa kéo hoặc chưa chuẩn hoá.

| Nhóm | Lưu ở | Chưa lưu |
|---|---|---|
| 3.1 Phiên ngủ | `sleeps` (giờ ngủ, giai đoạn, `unmeasurable_seconds`, `avg_hr_bpm`, nhịp thở và SpO2 thấp/cao, `spo2_avg_hr_bpm`, `avg_stress`) | `sleep.breathing_disruption` (cần `sleep-summaries`), `sleep.from_device` |
| 3.2 Điểm ngủ Garmin | `sleeps.vendor_score`, `deep_pct`, `light_pct`, `rem_pct` | Nhãn thành phần, câu nhận xét |
| 3.3 Nhu cầu ngủ, nhịp sinh học | `daily_metrics.sleep_need_*`, `bedtime_window_*`, `circadian_*` | Lý do điều chỉnh nhu cầu ngủ |
| 3.4 Ngủ trưa | `sleeps.nap_seconds`, `daily_metrics.nap_seconds`; từng giấc (`nap.sessions[]`) ở `day_series` loại `nap` (`sleep-summaries`) | `napFeedback`, `napSource` |
| 4.1 HRV | `daily_metrics.hrv_*`; chuỗi `day_series` loại `hrv` | `markerValue` |
| 4.2 Nhịp tim | `hr_samples`; `daily_metrics.resting_hr_bpm`, `resting_hr_7d_bpm`, `min_hr_bpm`, `max_hr_bpm`, `abnormal_hr_threshold_bpm`; chuỗi `day_series` loại `hr_abnormal` | `alertCount` |
| 4.3 SpO2, hô hấp | `daily_metrics.spo2_*`, `resp_*`; chuỗi `day_series` loại `spo2` | Mức môi trường (độ cao) |
| 4.4 Body Battery | `daily_metrics.body_battery_*` (cao, thấp, hiện tại, nạp, tiêu, sự kiện); chuỗi `day_series` loại `body_battery` | Nhận xét đầu và cuối ngày |
| 5 Stress | `daily_metrics.stress_avg`, `stress_max`, `stress_*_seconds`, `stress_qualifier` | Tỷ lệ theo mức (`*Proportion`, suy ra được từ thời gian) |
| 6 Sinh hoạt | `daily_metrics.steps`, `steps_goal`, `distance_m`, `floors_*`, `kcal_*`, `intensity_minutes_*` | `device.wear_window` |
| 7 Buổi tập | `activities` và `activity_details` (mọi khoá của bảng mục 7 trừ hai dòng bên phải); tên buổi tập lưu nguyên văn ở `activities.name`, có thể chứa địa danh do Garmin tự đặt (E8 không gửi cho trợ lý khi chưa bỏ địa danh) | Toạ độ, `locationName`, đường chạy, ảnh buổi tập (chốt sản phẩm: không lưu, kể cả trong bản thô; bản thô cũ dọn bằng `raw-payloads:scrub`); `workout.plan_steps[]` (cần `activity-workouts`) |
| 8 Thể lực, vùng | `fitness_metrics` (VO2 max chạy và đạp xe, tuổi thể lực và thành phần); `source_hr_profiles` (kể cả `training_method`) | — |
| 9 Cơ thể, dinh dưỡng, phụ nữ | `body_measurements`; `daily_metrics.water_ml`, `water_goal_ml`; `cycle_days` | `body.weight_goal` (cần `weight-goals`), `nutrition.goals` |
