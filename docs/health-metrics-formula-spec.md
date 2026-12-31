# Kinetiq: đặc tả công thức chỉ số và khuyến nghị

Phiên bản thuật toán: **`algo_version` 1.8.0** · Soạn 14/11/2026, cập nhật 16/12/2026 · Trạng thái: bản thiết kế, chờ hiệu
chỉnh bằng dữ liệu thật của giai đoạn 1.

> **Đã áp dụng (13/12/2026):** mục 19 (Trạng thái tập luyện, `algo_version` 1.4.0) và mục 20
> (Sẵn sàng tập, `algo_version` 1.5.0); từ `algo_version` 1.6.0 ACWR của Strain (mục 7) dựng từ chuỗi liền tới 112 ngày;
> từ 1.7.0 chỉ còn một mục 16 (Căng thẳng ở `derived_days`) và Sẵn sàng tập đọc Căng thẳng từ đó. Bằng chứng:
> [`plans/reports/backtest-261213-stress-thresholds.md`](../plans/reports/backtest-261213-stress-thresholds.md),
> [`plans/reports/acwr-drift-261213.md`](../plans/reports/acwr-drift-261213.md),
> [`plans/reports/acwr-fix-261213.md`](../plans/reports/acwr-fix-261213.md).

Tài liệu này là nguồn chuẩn duy nhất để đội phát triển cài đặt `packages/scoring` và lớp luật khuyến
nghị. Mọi con số trên màn hình Hôm nay, Telegram và trong câu trả lời của trợ lý AI phải đến từ các
công thức ở đây. Trợ lý AI chỉ diễn đạt, không tự tính hay sửa số.

Công thức sẽ thay đổi theo thời gian (dữ liệu nhiều hơn, cảm biến tốt hơn, nghiên cứu mới). Cách đổi
an toàn nằm ở mục 12.

> Không phải thiết bị y tế. Mọi chỉ số là ước tính phục vụ lối sống, không dùng để chẩn đoán.

## 1. Nguồn tham chiếu: Whoop và Garmin

Whoop và Garmin đều không công bố công thức. Kinetiq tự dựng công thức mở, lấy **khái niệm và thang
đo** của Whoop (người dùng đã quen) và **dữ liệu thô** của Garmin (nguồn duy nhất ta có). Các chỉ số
riêng của Garmin chỉ hiển thị để đối chiếu.

| Kinetiq | Tương đương Whoop | Tương đương Garmin | Khác biệt chính |
|---|---|---|---|
| Hồi phục 0–100% | Recovery (xanh ≥ 67, vàng 34–66, đỏ ≤ 33) | Training Readiness, Body Battery sáng | Chỉ dùng HRV, nhịp nghỉ, giấc ngủ, nhịp thở so với nền cá nhân; giống nhau cho mọi thiết bị |
| Giấc ngủ 0–100% | Sleep Performance (ngủ thực / nhu cầu) | Sleep Score | Thang giống Whoop. Màn Hôm nay hiển thị Sleep Score của Garmin ở vòng Giấc ngủ (từ 13/12/2026); điểm Giấc ngủ Kinetiq của mục 5 vẫn tính và dùng nội bộ cho Hồi phục, nhu cầu ngủ, giờ đi ngủ và luật khuyến nghị, công thức không đổi |
| Strain 0–21 | Day Strain, Activity Strain | Training Load, Acute Load | Thang log 0–21 từ TRIMP nhịp tim |
| Strain mục tiêu | Strain Coach | Suggested workout | Theo Hồi phục và tỷ lệ tải 7/28 ngày |
| Tải 7/28 ngày | — | Acute Load, Load Ratio | EWMA, không phải tổng thô |
| Tuổi Kinetiq | WHOOP Age, Pace of Aging | Fitness Age | Mở công thức, mỗi chỉ số có trần đóng góp |

## 2. Quy ước chung

### 2.1 Ngày sinh lý

- Múi giờ `Asia/Ho_Chi_Minh`. "Ngày D" bắt đầu lúc **thức dậy sau giấc ngủ chính** của ngày D và
  kéo dài tới lần thức dậy sau giấc ngủ chính của ngày D + 1.
- Giấc ngủ chính của ngày D là giấc ngủ Garmin chọn cho đêm đó (`sleep-daily`, một dòng `sleeps`),
  gắn vào ngày lịch giờ Việt Nam của giờ thức dậy, **ở bất kỳ giờ nào** (quyết định 11/12/2026: gia đình
  không làm ca đêm, v1 theo giấc Garmin chọn). Các đoạn ngủ khác là **ngủ trưa**.
- Không có dòng `sleeps` của ngày D (quên đeo): ranh giới ngày D mặc định là 04:00.
- Điểm Hồi phục và Giấc ngủ của ngày D dùng giấc ngủ chính của ngày D. Strain của ngày D gồm mọi phút
  từ lúc thức dậy ngày D tới **lúc đi ngủ đêm D**, tức `sleep_start` của dòng `sleeps` ngày D + 1;
  không có dòng đó thì tới 04:00 ngày D + 1 (duyệt 11/12/2026).
- Hoạt động thuộc ngày sinh lý chứa giờ bắt đầu của nó.
- Ca biên (đêm thiếu dữ liệu, ngủ trưa, ca đêm, đi xa, đổi thiết bị): mục 3.2.

### 2.2 Nền cá nhân (baseline)

Mỗi chỉ số sinh lý `m` có nền tính lại mỗi ngày:

```
cửa sổ   = 28 ngày sinh lý trước ngày D (không gồm D), bỏ ngày ốm (ngày có mục nhật ký "Ốm / mệt") và ngày dữ liệu không hợp lệ
μ_m      = trung vị (median) các giá trị trong cửa sổ
σ_m      = max(1,4826 × MAD, sàn_m)          MAD = trung vị của |x − μ_m|
z_m      = clamp((x − μ_m) / σ_m, −3, 3)
```

Dùng trung vị và MAD thay cho trung bình và độ lệch chuẩn để một đêm bất thường không kéo lệch nền.
`sàn_m` chặn σ quá nhỏ khi dữ liệu ít dao động (bảng ở mục 11).

**Giai đoạn hiệu chỉnh** (số giá trị hợp lệ `n` trong cửa sổ):

| n | Hiển thị | Cách tính |
|---|---|---|
| 0–6 | "Đang học cơ thể bạn (n/14 ngày)", không có điểm | — |
| 7–13 | Điểm kèm nhãn "Tạm tính" | Như trên nhưng `sàn_m` nhân 1,5 |
| ≥ 14 | Điểm đầy đủ | Như trên |

**Đổi thiết bị** (ví dụ Cirqa sang Fenix): đánh dấu điểm gián đoạn, coi như bắt đầu lại giai đoạn
hiệu chỉnh; dữ liệu cũ vẫn giữ để xem xu hướng. Cách phát hiện và điểm nào bị ảnh hưởng: mục 3.2.5.

### 2.3 Trung bình trượt hàm mũ (EWMA)

```
λ_N       = 2 / (N + 1)
EWMA_N(D) = λ_N × x_D + (1 − λ_N) × EWMA_N(D − 1)
```

Khởi tạo bằng trung bình các ngày có dữ liệu đầu tiên. Ngày không có hoạt động có `x_D = 0` (không
phải thiếu dữ liệu).

### 2.4 Hàm phân phối chuẩn

`Φ(z)` là hàm phân phối tích luỹ chuẩn tắc. Cài đặt bằng xấp xỉ sai số < 1e−7 (ví dụ Abramowitz &
Stegun 26.2.17), có unit test.

### 2.5 Làm tròn và hiển thị

- Tính bằng số thực, chỉ làm tròn khi hiển thị: Hồi phục, Giấc ngủ làm tròn số nguyên; Strain một chữ
  số thập phân (`11,0`).
- Định dạng Việt Nam: `7g12p`, `58 ms`, `54 nhịp/phút`, `14/11/2026`, dấu phẩy thập phân.
- *(Bổ sung 10/12/2026, duyệt 11/12/2026.)* Dải màu và nhãn mức (mục 4.4, 5.2, 6.3) xếp trên **giá
  trị đã làm tròn hiển thị**, để số và màu luôn khớp nhau: Hồi phục 66,5 hiện `67%` và vào dải xanh;
  Giấc ngủ 84,6 hiện `85%` và vào dải Tối ưu; Strain 5,96 hiện `6,0` và vào mức Nhẹ. Cột `scores.value`
  vẫn lưu số thực.

## 3. Hợp đồng dữ liệu đầu vào

`packages/garmin` chuẩn hoá payload Garmin thành các trường dưới đây; `packages/scoring` chỉ đọc các
trường chuẩn hoá, không đọc payload thô. Đường dẫn đã xác minh bằng dữ liệu thật ngày 14/11/2026;
danh mục đầy đủ và khoá chuẩn để thêm nguồn khác ở [garmin-connect-data-catalog.md](./garmin-connect-data-catalog.md).
Một tài khoản Garmin có thể dùng nhiều thiết bị; Garmin đã gộp sẵn, scoring không phân biệt thiết bị.

| Trường chuẩn hoá | Đơn vị | Garmin `endpoint: đường dẫn` | Bắt buộc | Dùng cho |
|---|---|---|---|---|
| `sleep.start`, `sleep.end` | thời điểm | `sleep-daily: sleepStartTimestampGMT`, `sleepEndTimestampGMT` (ms epoch) | Có | Ngày sinh lý, giờ ngủ |
| `sleep.asleep_min` | phút | `sleep-daily: sleepTimeSeconds` ÷ 60 | Có | Giấc ngủ |
| `sleep.stage_min.{deep,light,rem,awake}` | phút | `sleep-daily: deepSleepSeconds`, `lightSleepSeconds`, `remSleepSeconds`, `awakeSleepSeconds` ÷ 60 | Có | Giấc ngủ, phần phụ |
| `sleep.awake_count` | lần | `sleep-daily: awakeCount` | Không | Hiển thị |
| `sleep.naps[]` | phút | `sleep-summaries: [].dailyNapDTOS[].napTimeSec` ÷ 60 (tổng: `sleep-daily: napTimeSeconds`) | Không | Nhu cầu ngủ |
| `hrv.night_ms` | ms | `hrv-daily: hrvSummary.lastNightAvg` | Có | Hồi phục |
| `rhr.bpm` | nhịp/phút | `heart-rate-daily: restingHeartRate` | Có | Hồi phục, Strain |
| `resp.sleep_brpm` | nhịp thở/phút | `sleep-daily: averageRespirationValue` | Không | Hồi phục |
| `spo2.sleep_avg_pct` | % | `sleep-daily: averageSpO2Value` (hoặc `spo2-daily: avgSleepSpO2`) | Không | Cảnh báo |
| `skin_temp.delta_c` | °C | **không có trong gói Personal** | Không | Bỏ qua ở v1 |
| `hr.samples[]` (thời điểm, nhịp) | nhịp/phút | `heart-rate-daily: heartRateValues` `[ts, nhịp]`, 2 phút/mẫu | Có* | Strain |
| `activity.hr_zone_sec[1..5]` | giây | `activities-search: [].hrTimeInZone_1..5` | Có* | Strain dự phòng |
| `activity.{type,start,duration,distance,avg_hr}` | — | `activities-search: [].activityType.typeKey`, `startTimeGMT`, `duration`, `distance`, `averageHR` | Không | Danh sách, khuyến nghị |
| `activity.strength_sets[]` (bài, hiệp, lần, tạ) | lần, gam | `activities-search: [].summarizedExerciseSets[].{category, sets, reps, maxWeight, volume}` | Không | Tải cơ bắp |
| `stress.avg`, `stress.durations` | 0–100, ms | `daily-summaries: data[].stress.avgLevel`, `.*DurationInMillis` (không có chuỗi theo giờ) | Không | Căng thẳng |
| `body_battery.{max,min,events[],samples[]}` | 0–100 | `daily-summaries: data[].bodyBattery.*`; chuỗi thưa `body-battery: [].bodyBatteryValuesArray` | Không | Năng lượng trong ngày |
| `steps` | bước | `daily-summaries: data[].movement.steps.value` | Không | Tuổi Kinetiq |
| `intensity_min.{moderate,vigorous,goal}` | phút | `daily-summaries: data[].intensityMinutes.*` (`goal` là mục tiêu theo tuần) | Không | Tuổi Kinetiq (khuyến nghị §10.5 dùng giây theo vùng của buổi tập) |
| `calories.{total,active,resting}` | kcal | `daily-summaries: data[].calories.{burnedTotal, burnedActive, burnedResting}` | Không | Chỉ số chính (hiển thị) |
| `vo2max` | ml/kg/phút | `vo2max: [].generic.vo2MaxPreciseValue` | Không | Tuổi Kinetiq |
| `weight_kg` | kg | `weight` của Garmin hoặc lần khám tự nhập (`body_measurements.source = 'manual'`); lấy lần đo mới nhất tính đến ngày đang xét, trùng ngày thì lần khám thắng | Không | Nước, Strain (hiệp không tạ) |
| `profile.{hr_max, hr_rest_used, lthr, zones}` | nhịp/phút | `heart-rate-zones: [].{maxHeartRateUsed, restingHeartRateUsed, lactateThresholdHeartRateUsed, zone1Floor..zone5Floor}` | Có** | Strain, vùng nhịp tim |
| `profile.{birth_year, sex}` | — | **không có trong API**, người dùng nhập trong Kinetiq | Có | TRIMP, nhu cầu ngủ, Tuổi Kinetiq |

\* Cần một trong hai: chuỗi nhịp tim trong ngày, hoặc thời gian theo vùng của từng hoạt động. Dữ liệu
thật có cả hai.

\*\* Thiếu `heart-rate-zones` thì dùng chuỗi dự phòng của mục 6.1: `208 − 0,7 × tuổi`, thiếu cả tuổi
thì nhịp cao nhất 28 ngày kèm cờ `default_profile_used`. **Không** dùng nhịp cao nhất của một ngày
(`heart-rate-daily: maxHeartRate`, cột `daily_metrics.max_hr_bpm`) làm HRmax: cột này chỉ để hiển thị
(quyết định 11/12/2026).

Garmin cũng trả các chỉ số tự tính (Sleep Score, nhu cầu ngủ, HRV Status, Body Battery, Fitness Age,
Training Load từng buổi). Kinetiq lưu và hiển thị phụ để đối chiếu, **không** dùng làm đầu vào
công thức, để công thức chạy được với nguồn khác (Apple Health, Xiaomi) sau này.

### 3.1 Kiểm tra hợp lệ

| Trường | Hợp lệ khi | Không hợp lệ thì |
|---|---|---|
| Giấc ngủ chính | `asleep_min ≥ 180` | Không tính Hồi phục hôm đó; Giấc ngủ vẫn tính |
| `hrv.night_ms` | 10–250 và giấc ngủ chính hợp lệ | Không tính Hồi phục, hiện "Thiếu HRV đêm qua" |
| `rhr.bpm` | 30–110 | Bỏ thành phần nhịp nghỉ |
| `resp.sleep_brpm` | 8–30 | Bỏ thành phần nhịp thở |
| `hr.samples` | 30–230 | Bỏ mẫu |
| Độ phủ đeo | mẫu nhịp tim phủ ≥ 60% giờ thức | Strain vẫn tính, gắn nhãn "Thiếu dữ liệu đeo" |

### 3.2 Ca biên

Mục này làm rõ cách áp mục 2.1, 2.2 và 3.1 cho các ca hay gặp; không thêm tham số, không đổi con số
nào. Mọi giờ là giờ Việt Nam (`Asia/Ho_Chi_Minh`, UTC+7). Số đo trong ví dụ là số minh hoạ. Nhu cầu ngủ
trong ví dụ là 450 phút (nền người lớn, không bù strain, không nợ ngủ) trừ khi ghi khác.

**Giấc ngủ chính trong dữ liệu v1.** Garmin trả mỗi ngày đúng một giấc ngủ chính (`sleep-daily`, lưu ở
`sleeps`) và tổng ngủ trưa (`nap_seconds`); Kinetiq không lưu từng giấc trưa và không tự chọn lại giấc
ngủ chính (quy tắc nhiều thiết bị, N2). Quyết định 11/12/2026: gia đình không làm ca đêm, v1 theo giấc
Garmin chọn.

1. Dòng `sleeps` có `sleep_date = D` (ngày Việt Nam của giờ dậy) là **giấc ngủ chính** của ngày D, ở
   bất kỳ giờ nào và kể cả khi ngắn hơn 180 phút. Giờ dậy của nó là ranh giới đầu ngày sinh lý D.
2. Không có dòng `sleeps` của ngày D thì ngày D không có giấc ngủ chính, ranh giới 04:00. Đây là trường
   hợp **duy nhất** dùng mốc 04:00.
3. Ngủ trưa trừ vào nhu cầu ngủ của đêm kế tiếp (mục 5.1): đêm N kết thúc sáng D + 1 trừ ngủ trưa của
   ngày sinh lý D, tối đa 90 phút.
4. Strain ngày D tính từ giờ dậy ngày D (hoặc 04:00 ngày D) tới `sleep_start` của dòng `sleeps` ngày
   D + 1 (hoặc 04:00 ngày D + 1 nếu không có dòng đó). Độ phủ đeo (mục 3.1) tính trên đúng khoảng này.

**Nhãn dùng trong mục này.** Hồi phục không tính được thì hiện "Thiếu HRV đêm qua" (mục 3.1), phần "Vì
sao" nêu lý do cụ thể. Giấc ngủ không có giấc ngủ chính thì hiện "Chưa có giấc ngủ chính đêm qua".
Strain giữ hai nhãn của mục 3.1 và 6.2: "Thiếu dữ liệu đeo", "Chỉ tính buổi tập". Giai đoạn hiệu chỉnh
giữ "Đang học cơ thể bạn (n/14 ngày)" và "Tạm tính" (mục 2.2).

#### 3.2.1 Đêm thiếu dữ liệu

| Ca | Quy tắc | Hồi phục | Giấc ngủ | Strain ngày D | Nền 28 ngày |
|---|---|---|---|---|---|
| Không đeo khi ngủ (không có bản `sleeps`) | Ngày D không có giấc ngủ chính, ranh giới 04:00 | Không tính, "Thiếu HRV đêm qua" | Không tính, "Chưa có giấc ngủ chính đêm qua" | Tính từ 04:00 ngày D; ngày D − 1 cắt ở 04:00 ngày D | Đêm này không vào nền HRV, nhịp thở; nhịp nghỉ vào nền nếu hợp lệ (30–110) |
| Có giấc ngủ, thiếu HRV hoặc HRV ngoài 10–250 ms | Giấc ngủ chính hợp lệ nếu ≥ 180 phút | Không tính, "Thiếu HRV đêm qua" | Tính bình thường | Tính từ giờ dậy | Đêm này không vào nền HRV; chỉ số khác vào nền nếu hợp lệ |
| Giấc ngủ chính < 180 phút | Vẫn là giấc ngủ chính (ranh giới ngày theo giờ dậy) nhưng không hợp lệ cho Hồi phục | Không tính, "Thiếu HRV đêm qua"; "Vì sao": "Giấc ngủ chính dưới 3 giờ" | Tính bình thường, thường rơi dải Thiếu | Tính từ giờ dậy | Đêm này không vào nền HRV, nhịp thở |

- Mỗi ngày tính lại `n` của từng chỉ số trên cửa sổ 28 ngày (mục 2.2). Nhiều đêm thiếu liền nhau làm
  `n` giảm, nên điểm có thể quay về "Tạm tính" (n 7–13) hoặc "Đang học cơ thể bạn" (n < 7).
- Strain mục tiêu (mục 6.5) cần Hồi phục: ngày không có Hồi phục thì không hiện Strain mục tiêu.

> **Ví dụ không đeo.** Đêm 17→18/12/2026 sạc đồng hồ, chỉ đeo lại lúc 07:15. Ngày 18/12: không có Hồi
> phục ("Thiếu HRV đêm qua"), không có Giấc ngủ ("Chưa có giấc ngủ chính đêm qua", cờ `no_main_sleep`).
> Strain 18/12 tính mẫu từ 04:00 ngày 18/12 tới giờ đi ngủ đêm 18→19/12 (ví dụ 22:45); mẫu 04:00–07:15
> không có nên độ phủ có thể dưới 60%, khi đó thêm "Thiếu dữ liệu đeo". Ngày sinh lý và Strain của
> 17/12 kết thúc lúc 04:00 ngày 18/12.
>
> **Ví dụ giấc ngắn.** Ngày 17/12/2026 ngủ 02:30–05:20, ngủ thực 160 phút (2g40p). Garmin ghi giấc này
> cho ngày 17/12 nên là giấc ngủ chính, ngày sinh lý 17/12 bắt đầu 05:20. Giấc ngủ = 160 / 450 =
> 35,6 → 36%, dải Thiếu. Hồi phục không tính dù có HRV: hiện "Thiếu HRV đêm qua", "Vì sao" ghi "Giấc ngủ
> chính 2g40p, dưới 3 giờ nên chưa tính Hồi phục".

#### 3.2.2 Ngủ trưa

| Ca | Quy tắc | Điểm bị ảnh hưởng |
|---|---|---|
| Ngủ trưa thường (giấc ngoài giấc ngủ chính) | Thuộc ngày sinh lý chứa giờ bắt đầu; trừ tối đa 90 phút vào nhu cầu ngủ đêm kế tiếp | Giấc ngủ đêm sau (nhu cầu giảm). Hồi phục, Strain không đổi; mẫu nhịp tim lúc ngủ trưa vẫn vào Strain ngày |
| Ngủ trưa dài hơn giấc ngủ chính | Không đổi vai: giấc ngủ chính là giấc Garmin chọn (quy tắc 1), không xét độ dài | Như trên; giấc ngủ chính ngắn thì áp 3.2.1 |
| Ngủ trưa trong ngày không có giấc ngủ chính | Tổng ở `daily_metrics.nap_seconds`; vẫn trừ vào nhu cầu đêm kế tiếp | Giấc ngủ đêm sau |

Không có nhãn riêng. Phần "Vì sao" của Giấc ngủ ghi phần trừ, ví dụ "Đã trừ 1g30p ngủ trưa hôm qua".

> **Ví dụ ngủ trưa dài hơn giấc chính.** Đêm 14→15/12/2026 ngủ 00:30–03:10 (ngủ thực 155 phút), chiều
> 15/12 ngủ 13:00–16:30 (210 phút). Garmin chọn giấc 00:30–03:10 làm giấc ngủ chính ngày 15/12: Giấc
> ngủ 15/12 = 155 / 450 = 34%, Hồi phục 15/12 không tính (dưới 180 phút). Giấc 13:00–16:30 là ngủ trưa
> của ngày sinh lý 15/12: nhu cầu đêm 15→16/12 trừ min(210, 90) = 90 phút.
>
> Nếu Garmin chọn giấc dài hơn làm giấc chính (ví dụ chọn 13:00–16:30), Kinetiq theo đúng bản đó: giấc
> 13:00–16:30 là giấc ngủ chính ngày 15/12 và ngày sinh lý 15/12 bắt đầu 16:30.

#### 3.2.3 Ca đêm và ngủ ban ngày

Gia đình không làm ca đêm; v1 theo giấc Garmin chọn (quyết định 11/12/2026). Kinetiq không có quy tắc
riêng cho ca đêm: giấc ngủ ban ngày Garmin chọn làm giấc chính vẫn là giấc ngủ chính của ngày thức dậy.

| Ca | Quy tắc | Hồi phục | Giấc ngủ | Strain |
|---|---|---|---|---|
| Garmin chọn giấc ban ngày (ví dụ 08:00–15:30) | Giấc ngủ chính của ngày D (quy tắc 1); ngày D bắt đầu lúc dậy 15:30 | Tính nếu ≥ 180 phút và có HRV | Tính bình thường | Ngày D − 1 kéo tới 08:00 ngày D; ngày D từ 15:30 |
| Ngủ hai đoạn (ví dụ 08:00–12:00 và 17:00–19:30) | Đoạn Garmin chọn là giấc ngủ chính, đoạn kia là ngủ trưa | Tính nếu đoạn chính ≥ 180 phút và có HRV | Chỉ ngủ thực của đoạn chính; đoạn kia trừ vào nhu cầu đêm sau | Ngày D từ giờ dậy của đoạn chính |
| Ngủ hai đoạn ban đêm Garmin tách riêng (ví dụ 21:30–00:30 và 02:00–06:00) | Đoạn 02:00–06:00 là giấc ngủ chính; đoạn 21:30–00:30 là ngủ trưa của ngày sinh lý trước | Tính nếu đoạn chính ≥ 180 phút và có HRV | Đoạn đầu trừ vào nhu cầu của chính đêm này | Không đổi |

> **Ví dụ ngủ ban ngày.** Thứ Ba 15/12/2026 thức trắng tới sáng, ngủ 08:00–15:30 (ngủ thực 420 phút),
> Garmin ghi giấc này cho ngày 15/12. Giấc ngủ 15/12 = 420 / 450 = 93%, dải Tối ưu; Hồi phục 15/12 tính
> nếu có HRV. Strain ngày 14/12 kéo từ giờ dậy 14/12 tới 08:00 ngày 15/12 (gồm cả phần thức đêm); ngày
> sinh lý 15/12 bắt đầu 15:30.
>
> **Ví dụ hai đoạn.** Ngày 16/12/2026 ngủ 08:00–12:00 (240 phút) và 17:00–19:30 (150 phút), Garmin chọn
> đoạn đầu. Giấc ngủ 16/12 = 240 / 450 = 53%, dải Thiếu; Hồi phục 16/12 tính bình thường nếu có HRV.
> Ngày sinh lý 16/12 bắt đầu 12:00; đoạn 17:00–19:30 trừ 90 phút vào nhu cầu đêm sau.
>
> **Ví dụ hai đoạn ban đêm.** Đêm 16→17/12/2026, Garmin ghi 02:00–06:00 (240 phút) là giấc ngủ chính
> và 21:30–00:30 là ngủ trưa của ngày sinh lý 16/12. Nhu cầu đêm này = 450 − 90 = 360 phút, Giấc ngủ
> 17/12 = 240 / 360 = 66,7 → 67%, dải Thiếu (dưới 70 dù xét trên số thực hay số hiển thị). Nếu Garmin gộp thành một
> giấc 21:30–06:00 thì là một giấc ngủ chính bình thường.

#### 3.2.4 Lệch múi giờ khi đi xa

Quy tắc v1: ngày của giấc ngủ chính là ngày lịch **giờ Việt Nam** của giờ dậy, và mốc 04:00 (khi không có
giấc ngủ) cũng là giờ Việt Nam, **không** theo giờ nơi người dùng đang ở. Kinetiq v1 không phát hiện
chuyến đi và không có nhãn riêng. Garmin lưu thời điểm dạng GMT nên không mất dữ liệu, chỉ việc gắn ngày
bị lệch. Vì giấc ngủ chính theo giấc Garmin chọn ở bất kỳ giờ nào (mục 2.1), các đêm đi xa vẫn có điểm.

| Nơi đến (tháng 12) | Ngủ giờ địa phương | Đổi sang giờ Việt Nam | Kết quả |
|---|---|---|---|
| Tokyo (UTC+9) | 23:30–06:30 | 21:30–04:30 | Giấc ngủ chính ngày D; mọi điểm tính |
| Paris (UTC+1) | 00:30–08:30 | 06:30–14:30 | Giấc ngủ chính ngày D; mọi điểm tính, ngày sinh lý bắt đầu 14:30 giờ Việt Nam |
| San Francisco (UTC−8) | 23:00–07:00 | 14:00–22:00 | Giấc ngủ chính ngày D (ngày Việt Nam của 22:00); mọi điểm tính, ngày sinh lý bắt đầu 22:00 giờ Việt Nam |
| Honolulu (UTC−10) | dậy 06:30 ngày 20/12, rồi dậy 07:30 ngày 21/12 | dậy 23:30 ngày 20/12, rồi 00:30 ngày 22/12 | Ngày 21/12 giờ Việt Nam không có dòng `sleeps`: không có Hồi phục, Giấc ngủ ("Chưa có giấc ngủ chính đêm qua") |

Hạn chế đã biết của v1:

- Ở múi giờ lệch lớn, giờ dậy theo giờ Việt Nam có thể vượt qua nửa đêm giữa hai lần dậy: một ngày Việt
  Nam không có giấc ngủ chính (Honolulu ở bảng trên), hoặc hai giấc có cùng ngày Việt Nam và bản đồng bộ
  sau ghi đè bản trước (khoá `sleeps (user_id, source, sleep_date)`).
- Ngày của `daily_metrics` (nhịp nghỉ, bước chân) lấy theo `calendarDate` của Garmin (giờ thiết bị),
  còn `sleeps` và HRV lấy ngày Việt Nam của giờ dậy; ở Honolulu (dậy 07:00 ngày 20/12 là 00:00 ngày
  21/12 giờ Việt Nam) hai ngày này khác nhau một ngày.
- Lệch nhịp sinh học sau chuyến bay làm HRV, nhịp nghỉ đổi thật; v1 không bù.

#### 3.2.5 Đổi thiết bị giữa chừng

Phát hiện theo mục 7 của [quy tắc nhiều thiết bị](./garmin-multi-device-rules.md): ngày D có
`sleep-daily: sleepNeed.deviceId` chưa xuất hiện trong 28 ngày trước D, trong khi cửa sổ đó có ít nhất
7 ngày có dữ liệu. Đeo song song hai thiết bị đã ghép (Cirqa ngủ, Fenix tập) **không** phải đổi thiết
bị.

| Điểm | Từ ngày D |
|---|---|
| Hồi phục | Nền HRV, nhịp nghỉ, nhịp thở chỉ dùng các đêm từ D trở đi; D tới D + 6 hiện "Đang học cơ thể bạn (n/14 ngày)", D + 7 tới D + 13 "Tạm tính" (khi mọi đêm hợp lệ) |
| Giấc ngủ | Tính bình thường (không dùng nền); nợ ngủ vẫn dùng các đêm trước D |
| Strain | Tính bình thường trên chuỗi nhịp tim đã gộp. `HRrest` dùng trung vị nhịp nghỉ các đêm từ D (kể cả đêm vừa kết thúc sáng D, mục 6.1) |
| Tải 7/28 ngày | Không đặt lại (TRIMP ngày vẫn liên tục) |

Đổi giữa ngày (đeo thiết bị cũ buổi sáng, thiết bị mới từ chiều) không ảnh hưởng Strain của ngày đó vì
Garmin trả một chuỗi nhịp tim của tài khoản; khoảng trống lúc tháo ra có thể làm độ phủ dưới 60% và
thêm "Thiếu dữ liệu đeo". Việc đặt lại chỉ bắt đầu từ ngày có giấc ngủ chính đầu tiên do thiết bị mới
ghi. Dữ liệu cũ vẫn giữ để xem xu hướng. Điểm mang cờ `device_changed`; phần "Vì sao" ghi "Đã đổi thiết bị
ngày 15/01/2027, Kinetiq học lại nền từ ngày này".

> **Ví dụ.** Chiều 14/01/2027 người dùng thay Cirqa bằng thiết bị mới, đêm 14→15/01 ngủ với thiết bị
> mới. Ngày 15/01 phát hiện đổi thiết bị: Hồi phục 15/01 hiện "Đang học cơ thể bạn (0/14 ngày)", 22/01
> có điểm "Tạm tính" (n = 7), 29/01 có điểm đầy đủ (n = 14). Giấc ngủ và Strain các ngày này vẫn hiện
> số.

#### 3.2.6 Đối chiếu với code hiện có

| Chỗ | Hiện trạng | So với mục này |
|---|---|---|
| `physiologicalDayWindow` (`packages/sources/src/garmin/merge-devices.ts`) | Nhận giờ dậy ngày D, D + 1; thiếu thì 04:00 giờ Việt Nam; khoảng `[dậy D, dậy D + 1)` | Khớp quy tắc 1–2 cho ngày sinh lý: người gọi (`apps/worker/src/sync/strain-input.ts`, `changed-days.ts`) truyền `sleep_end` của dòng `sleeps` là đúng |
| Cửa sổ Strain | `strain-input.ts` lấy mẫu trong `[dậy D, dậy D + 1)`, gồm cả giấc ngủ đêm | Lệch quy tắc 4: Strain phải cắt ở `sleep_start` của dòng `sleeps` ngày D + 1 (không có thì 04:00 ngày D + 1). Tầng tính Strain lọc bỏ mẫu từ giờ đi ngủ |
| `normalizeGarmin`, `sleep_date` | Ngày Việt Nam của `sleep_end`, không xét khung giờ | Khớp quy tắc 1 |
| `PHYSIOLOGICAL_DAY.mainSleepEndWindow` (`packages/scoring/src/params/v1.ts`) | Khung 3–14 giờ | Không còn dùng từ 11/12/2026; không được áp khi chọn giấc ngủ chính |
| Ngày của giấc trưa (quy tắc nhiều thiết bị 4.2) | Ngày lịch chứa giờ bắt đầu | Trùng ngày sinh lý trừ giấc trưa bắt đầu từ 00:00 tới giờ dậy; giấc đó bị trừ chậm một đêm ở v1 |
| Đổi thiết bị (quy tắc nhiều thiết bị 7) | Phát hiện từ `raw_payloads`, chưa có cột thiết bị | Khớp; việc đặt lại hiệu chỉnh thuộc tầng tính điểm |

## 4. Điểm Hồi phục (0–100%)

### 4.1 Thành phần

| Thành phần | Giá trị dùng | z | Trọng số `w` |
|---|---|---|---|
| HRV | `x = ln(hrv.night_ms)` | `z_hrv = (x − μ) / σ` | 0,50 |
| Nhịp tim nghỉ | `rhr.bpm` | `z_rhr = −(x − μ) / σ` (thấp hơn là tốt) | 0,25 |
| Giấc ngủ | Giấc ngủ % của đêm qua (mục 5) | `z_sleep = clamp((SP − 85) / 15, −3, 3)` | 0,15 |
| Nhịp thở | `resp.sleep_brpm` | `z_rr = −max(0, (x − μ)/σ − 1)` (chỉ phạt khi cao hơn nền > 1σ) | 0,10 |

HRV lấy logarit vì phân phối HRV lệch phải; ln(rMSSD) là cách chuẩn trong nghiên cứu theo dõi vận
động viên (Plews 2013, Buchheit 2014). Nhịp thở chỉ phạt vì nhịp thở thấp hơn nền không có nghĩa là
hồi phục tốt hơn, còn tăng rõ thường đi kèm ốm hoặc mất nước.

### 4.2 Công thức

```
Z         = Σ wᵢ·zᵢ / Σ wᵢ                         (chỉ cộng thành phần hợp lệ; thiếu HRV thì không tính)
Recovery  = clamp(100 × Φ(k × Z + c), 1, 99)       k = 1,0   c = 0,25
```

`c = 0,25` để một ngày đúng bằng nền cho khoảng 60%, giống mức trung bình người dùng Whoop. Với
phân phối Z điển hình (độ lệch khoảng 0,7), tỷ lệ dự kiến là khoảng 40% xanh, 45% vàng, 15% đỏ.

### 4.3 Trần an toàn (áp sau công thức)

| Điều kiện | Trần Hồi phục |
|---|---|
| `skin_temp.delta_c ≥ +1,0` so với nền | 50 |
| Nhật ký hôm nay có mục "Ốm / mệt" (cờ `cap_journal_sick`) | 50 |
| Có ≥ 2 trong 4 dấu hiệu sắp ốm (mục 9) | 40 |

### 4.4 Dải màu

| Dải | Hồi phục | Màu |
|---|---|---|
| Xanh | ≥ 67 | xanh lá |
| Vàng | 34–66 | vàng |
| Đỏ | ≤ 33 | đỏ |

## 5. Giấc ngủ (0–100%)

Theo quyết định 14/11/2026, điểm Giấc ngủ là **hiệu suất ngủ = thời gian ngủ thực / nhu cầu ngủ**.
Các chỉ số phụ hiển thị kèm, không cộng vào điểm.

### 5.1 Nhu cầu ngủ của đêm N

```
Nhu cầu    = Nền + Bù strain + Bù nợ ngủ − Trừ ngủ trưa                    (phút)

Nền        = theo tuổi, người dùng chỉnh được trong khoảng 390–570 phút
             14–17 tuổi: 510 (8g30p) · 18–64 tuổi: 450 (7g30p) · ≥ 65 tuổi: 420 (7g)
Bù strain  = 4 × max(0, Strain ngày hôm trước − 10)                       tối đa 44 phút
Nợ ngủ     = 0,5·t₁ + 0,3·t₂ + 0,2·t₃     tᵢ = max(0, nhu cầu − ngủ thực) của đêm thứ i trước đó
Bù nợ ngủ  = min(Nợ ngủ, 60)
Trừ ngủ trưa = min(tổng phút ngủ trưa trong ngày sinh lý trước đêm N, 90)
```

Nền theo tuổi lấy điểm giữa khuyến nghị của National Sleep Foundation (Hirshkowitz 2015) và AASM
(Watson 2015). Giai đoạn sau có thể cá nhân hoá nền từ các đêm tự thức dậy không báo thức.

### 5.2 Điểm và dải

```
Giấc ngủ % = min(100, ngủ thực / Nhu cầu × 100)
```

| Dải | Giấc ngủ % |
|---|---|
| Tối ưu | ≥ 85 |
| Đủ | 70–84 |
| Thiếu | < 70 |

### 5.3 Chỉ số phụ

| Chỉ số | Công thức | Mốc tham khảo |
|---|---|---|
| Hiệu quả ngủ | ngủ thực / (giờ dậy − giờ lên giường) × 100 | ≥ 85% tốt |
| Độ đều | `clamp(100 − (|Δngủ| + |Δdậy|)/2 × 100/90, 0, 100)`; Δ là lệch (phút) so với trung bình vòng tròn 7 đêm trước | ≥ 80 tốt |
| Ngủ phục hồi | (sâu + REM) / ngủ thực × 100 | thường 35–50% |
| Nợ ngủ | như 5.1 | hiển thị `0g34p` |

Trung bình vòng tròn: đổi giờ thành góc `θ = phút / 1440 × 2π`, lấy `atan2(Σsin θ, Σcos θ)` để 23:50
và 00:10 cho trung bình 00:00, không phải 12:00.

Độ đều là phiên bản đơn giản của Sleep Regularity Index (Phillips 2017) vì Garmin không trả trạng
thái ngủ/thức theo từng phút cho mọi đêm. Nếu dữ liệu thật có chuỗi giai đoạn theo phút, giai đoạn
sau đổi sang SRI chuẩn (đổi MINOR).

### 5.4 Giờ nên đi ngủ

```
Nhu cầu tối nay = Nền + 4 × max(0, Strain hôm nay (dự kiến) − 10) + Bù nợ ngủ − Trừ ngủ trưa
Giờ dậy mục tiêu = giờ báo thức người dùng đặt, nếu không có: trung vị giờ dậy 7 ngày
Giờ nên đi ngủ = Giờ dậy mục tiêu − Nhu cầu tối nay − 15 phút (thời gian vào giấc)
```

"Strain hôm nay (dự kiến)" = max(Strain hiện tại, cận dưới của Strain mục tiêu nếu còn buổi tập trong
lịch). Tính lại sau mỗi lần đồng bộ.

## 6. Strain (0–21)

### 6.1 Cường độ theo dự trữ nhịp tim

```
HRmax  = profile.hr_max (heart-rate-zones: maxHeartRateUsed)
         nếu không có: 208 − 0,7 × tuổi                                                 (Tanaka 2001)
         nếu không có tuổi: nhịp cao nhất trong 28 ngày, gắn cờ default_profile_used
HRrest = μ_rhr (nền 28 ngày; trong giai đoạn hiệu chỉnh dùng trung vị các đêm đã có)
x      = clamp((HR − HRrest) / (HRmax − HRrest), 0, 1)                                 (% dự trữ nhịp tim)
```

### 6.2 TRIMP theo Banister

```
TRIMP = Σ Δtᵢ × xᵢ × 0,64 × e^(b × xᵢ)    với mọi mẫu có xᵢ ≥ 0,20
b     = 1,92 (nam) · 1,67 (nữ) · 1,80 (không khai báo)
Δtᵢ   = phút tới mẫu kế tiếp, tối đa 5 phút (khoảng hở dài hơn coi như không đeo)
```

Bỏ mẫu dưới 20% dự trữ để nhịp tim lúc ngồi yên suốt 16 giờ không cộng thành một buổi tập. Ngưỡng 0,20
(khoảng 79 bpm với HRmax 188, HRrest 52) giữ lại mức nhẹ của sinh hoạt hằng ngày như đi bộ và việc nhà,
thường ở 79–93 bpm. Ngưỡng 0,30 trước đây (khoảng 93 bpm) làm các hoạt động này cho 0, nên ngày không
tập có Strain trung vị 0,5, dưới mục tiêu 2–6 của mục 12.3. Backtest trên 84 ngày dữ liệu thật: ngày không
tập trung vị 4,8, ngày có tập trung vị 11,5 (chủ dự án chọn 0,20 ngày 12/12/2026).

**Dự phòng theo vùng** khi không có chuỗi nhịp tim trong ngày: với mỗi hoạt động, `TRIMP = Σ_z
(giây_z / 60) × x_z × 0,64 × e^(b × x_z)`, trong đó `x_z` là điểm giữa vùng z đổi sang % dự trữ.
Strain ngày khi đó chỉ gồm hoạt động, gắn nhãn "Chỉ tính buổi tập".

### 6.3 Thang 0–21

```
Strain = clamp(6,5 × ln(1 + TRIMP / 25), 0, 21)
```

| TRIMP | Strain | Mức |
|---|---|---|
| 15 | 3,1 | Ngày ít vận động |
| 50 | 7,1 | Nhẹ |
| 112 | 11,1 | Vừa |
| 250 | 15,6 | Cao |
| 600 | 20,9 | Rất cao |

*(Bổ sung 10/12/2026, duyệt 11/12/2026.)* Bảng trên chỉ là giá trị mẫu. Ranh giới mức, xét trên
Strain đã làm tròn một chữ số (mục 2.5):

| Mức | Strain |
|---|---|
| Ít vận động | < 6,0 |
| Nhẹ | 6,0 – < 10,0 |
| Vừa | 10,0 – < 14,0 |
| Cao | 14,0 – < 18,0 |
| Rất cao | ≥ 18,0 |

Strain ngày tính từ toàn bộ mẫu của ngày sinh lý. Strain từng hoạt động tính bằng cùng công thức trên
riêng các mẫu của hoạt động đó. Vì thang là logarit nên **không cộng** Strain các hoạt động để ra
Strain ngày.

### 6.4 Tải cơ bắp (tập sức mạnh)

`Khối lượng = Σ lần × kg` theo từng hiệp (bài không tạ dùng 0,5 × cân nặng cơ thể). Bản 1 chỉ hiển thị
và đưa vào lịch sử, không cộng vào Strain.

### 6.5 Strain mục tiêu

```
Tâm      = 4 + 0,12 × Recovery
Điều chỉnh theo tải (mục 7):  ACWR > 1,3 → −2 · ACWR < 0,8 và Recovery ≥ 67 → +1
Khoảng   = [Tâm − 1,5 ; Tâm + 1,5], giới hạn trong 0–21
Trần     = 10 nếu dải đỏ · 8 nếu nhật ký hôm nay có mục "Ốm / mệt" hoặc có dấu hiệu sắp ốm
```

## 7. Tải luyện tập

```
L_D      = TRIMP của ngày D (0 nếu không vận động)
Cấp tính = EWMA_7(L)        Mãn tính = EWMA_28(L)
ACWR     = Cấp tính / max(Mãn tính, 10)
Chênh 7/28 (%) = (ACWR − 1) × 100        hiển thị "Tải 7 ngày thấp hơn 28 ngày 18%"
Độ đơn điệu = trung bình L 7 ngày / độ lệch chuẩn L 7 ngày                 (Foster 1998)
```

| ACWR | Nhãn |
|---|---|
| < 0,8 | Tải đang giảm |
| 0,8 ≤ ACWR ≤ 1,3 | Tối ưu |
| 1,3 < ACWR ≤ 1,5 | Cao |
| > 1,5 | Tăng quá nhanh |

Biên duyệt 11/12/2026: ACWR đúng 1,3 là Tối ưu (khớp "ACWR > 1,3 → −2" ở mục 6.5), đúng 1,5 là Cao.

**Chuỗi `L`** bắt đầu ở ngày có dữ liệu đầu tiên của người dùng (2.3) nhưng không dài quá 112 ngày trước D, giống chuỗi tải của
Trạng thái tập luyện (19.1). `L_D` của mỗi ngày trong chuỗi là TRIMP cả ngày (6.2) mà chính ngày đó có khi được tính ở ngày của
nó, với nền nhịp nghỉ và nhịp cao nhất 28 ngày đầy đủ của ngày đó, không tính lại với nền ngắn hơn. Vì vậy tính một ngày hay
cả lịch sử cho cùng ACWR, và ACWR khớp chuỗi liền tính độc lập từ TRIMP đã lưu từng ngày (lệch ≤ 0,005; phần dư khởi tạo EWMA
28 ngày sau 112 ngày còn dưới 0,3%). Dữ liệu đọc phải phủ `[D − 112 − 28, D]`.

ACWR dùng EWMA theo Williams 2017. Bằng chứng ACWR dự báo chấn thương còn tranh cãi (Impellizzeri
2020), nên chỉ dùng để gợi ý điều chỉnh, không cảnh báo chấn thương. Độ đơn điệu > 2,0 kèm tải cao
thì gợi ý xen ngày nhẹ.

## 8. Vùng nhịp tim cho khuyến nghị

Ưu tiên vùng người dùng đặt trên Garmin (`heart-rate-zones`). Nếu không có, dùng Karvonen:

| Vùng | % dự trữ nhịp tim | Dùng cho |
|---|---|---|
| 1 | 50–60 | Hồi phục chủ động |
| 2 | 60–70 | Nền hiếu khí |
| 3 | 70–80 | Tempo |
| 4 | 80–90 | Ngưỡng |
| 5 | 90–100 | Tối đa |

`Nhịp mục tiêu = HRrest + % × (HRmax − HRrest)`.

## 9. Cảnh báo lệch nền

| Mã | Điều kiện | Mức |
|---|---|---|
| `hrv_low_streak` | `z_hrv ≤ −1,0` 3 ngày liên tiếp | Lưu ý |
| `rhr_high_streak` | `rhr ≥ μ + max(2σ, 5)` 3 ngày liên tiếp | Lưu ý |
| `resp_high` | `resp ≥ μ + 1,5` nhịp thở/phút 2 đêm liên tiếp | Lưu ý |
| `temp_high` | `skin_temp.delta_c ≥ +0,5` 2 đêm liên tiếp | Lưu ý |
| `illness_signs` | ≥ 2 trong 4 dấu hiệu trên cùng một ngày (dấu hiệu tính theo ngày, không cần đủ chuỗi) | Cảnh báo, trần Hồi phục 40 |
| `rhr_very_high` | `rhr ≥ μ + 10` 3 ngày liên tiếp | **Khuyên đi khám** |
| `spo2_low` | `spo2.sleep_avg_pct < 90` 2 đêm liên tiếp | **Khuyên đi khám** |

SpO2 đo ở cổ tay và ngón tay có sai số đáng kể, nên lời khuyên chỉ nói "nên kiểm tra với bác sĩ",
không nêu bệnh. Cảnh báo "khuyên đi khám" luôn hiện ở đầu khuyến nghị và gửi Telegram dù người dùng
tắt thông báo khác.

**Hợp đồng (từ 15/12/2026).** Mã cảnh báo của `RecommendationAlert` (`@kinetiq/contracts`) gồm `illness`,
`hrv_low_streak`, `rhr_high_streak`, `resp_high` và hai mã "khuyên đi khám" `rhr_very_high`, `spo2_low`.
`rhr_very_high` mang chuỗi nhịp tim nghỉ ba ngày (đơn vị `bpm`, `baseline` = μ); `spo2_low` mang chuỗi
`daily_metrics.spo2_sleep_avg_pct` hai đêm (đơn vị `pct`, `baseline` null). `temp_high` chưa vào hợp đồng vì chưa có
cột nhiệt độ da; luật ghi `skipped` cho tới khi có cột. Mã ở bảng trên viết `illness_signs`, trong hợp đồng là
`illness`. Mỗi sáng, khi có mã "khuyên đi khám" hoặc `illness`, hệ thống lưu một cảnh báo chủ động cho mỗi (người,
ngày, mã) kèm chữ tin dựng sẵn (§10.10).

## 10. Khuyến nghị: lớp luật cố định

Lớp luật sinh một đối tượng `facts` (JSON) cho mỗi người mỗi sáng. Trợ lý AI nhận `facts` qua công
cụ `get_today_recommendation` và viết lời; không được đổi con số, không thêm số không có trong
`facts`.

**Phạm vi E4.** `recommend()` làm §10.1 không có "khuyên đi khám" và hồ sơ trợ lý, §10.2 đủ sáu dòng,
§10.3, §10.4 và §10.5 (nước chỉ khi có cân nặng; mục tiêu phút cường độ tuần của Garmin). Cảnh báo §9 gồm dấu hiệu ốm, `hrv_low_streak`,
`rhr_high_streak`, `resp_high`; chưa có `temp_high`, `rhr_very_high`, `spo2_low` và câu "nên đi khám".
§10.6 và §10.7 chưa làm, `facts.skipped` ghi lý do. Từ 1.8.0, "ốm" ở §10.1 mục 2 và §10.2 gồm cả ngày có mục nhật ký
"Ốm / mệt" (driver `illness`). Chuỗi Strain ≥ 14 áp trần 12 ở cả dải vàng; "z_sleep
âm nhất" so sánh z của bốn thành phần Hồi phục.

**Phạm vi E8 (15/12/2026).** Thêm lời khuyên theo khung giờ (§10.8), kê bài có khoảng nhịp tim hoặc thang gắng sức,
lớp lọc an toàn theo hồ sơ (§10.9), tác động thói quen (§10.7), tổng kết tuần và cảnh báo chủ động (§10.10), cùng hai
mã §9 `rhr_very_high`, `spo2_low`. `Recommendation` và `facts` giữ nguyên dạng; phần mới nằm ở trường `advice` của màn
Hôm nay (`DayAdvice`). Mô hình chỉ viết lời từ cùng số; bản có số không có trong `figures` hoặc `facts` bị loại và
dùng bản luật. Thiếu khoá Claude thì mọi chữ dựng bằng luật (`source = 'rules'`).

### 10.1 Thứ tự ưu tiên khi luật mâu thuẫn

1. An toàn: khuyên đi khám (mục 9).
2. Ốm hoặc dấu hiệu sắp ốm.
3. Chấn thương, bệnh nền, thuốc ảnh hưởng nhịp tim, thai kỳ và tuổi dưới 18 trong hồ sơ an toàn (`agent_profiles`,
   bảng quy tắc ở §10.9).
4. Dải Hồi phục.
5. Tải 7/28 ngày.
6. Mục tiêu cá nhân.

### 10.2 Tập luyện

| Điều kiện | Gợi ý | Strain mục tiêu |
|---|---|---|
| Khuyên đi khám hoặc ốm | Nghỉ hoàn toàn, đi bộ nhẹ nếu muốn | ≤ 8 |
| Đỏ | Hồi phục chủ động: đi bộ 30 phút vùng 1 + giãn cơ 15 phút | ≤ 10 |
| Vàng | Vùng 2, 30–45 phút, hoặc sức mạnh kỹ thuật nhẹ | theo 6.5 |
| Xanh, ACWR ≤ 1,3 | Buổi theo vùng trọng tâm của §10.5a: vùng 2 dài 60–75 phút (Biohacking 45–60 phút liên tục; Tăng cường với `build_load` 75–90 phút), vùng 3 tempo 30–45 phút, vùng 4 theo môn quen hoặc sức mạnh nặng, hay vùng 5 40–45 phút gồm khởi động 10 phút, 4 hiệp × 4 phút, nghỉ 3 phút vùng 1–2 giữa hiệp | theo 6.5 |
| Xanh, ACWR > 1,3 | Vùng 2 dài thay vì cường độ cao | theo 6.5 |
| Đã ≥ 2 ngày liên tiếp Strain ≥ 14 | Chèn ngày nhẹ dù dải xanh | ≤ 12 |

Môn tập gợi ý lấy từ môn xuất hiện nhiều nhất trong 28 ngày.

Dòng chỉ có "≤" không có cận dưới: khuyến nghị trả `targetStrain` với `min = null`, `max` = trần (ví dụ ngày ghi ốm
`{ min: null, max: 8 }`). Điểm Strain mục tiêu 6.5 lưu ở `scores` là khoảng đã kẹp vào trần, nên khi trần thấp hơn cả
khoảng thì lưu `min = max = 8`. Hai cách ghi cùng nghĩa "không quá 8"; Today hiện bản của khuyến nghị.

### 10.3 Giấc ngủ

- Giờ nên đi ngủ theo 5.4.
- Nợ ngủ > 60 phút: gợi ý lên giường sớm hơn 30 phút trong 3 đêm.
- Độ đều < 70: nêu số phút lệch trung bình và gợi ý giữ giờ dậy cố định.

### 10.4 Hồi phục

- `hrv_low_streak`: ưu tiên giãn cơ 15 phút, không tập cường độ cao, nêu chuỗi HRV (ví dụ `58 → 49 ms`).
- Dải đỏ do giấc ngủ (`z_sleep` là thành phần âm lớn nhất): gợi ý ngủ trưa 20 phút trước 15:00.

### 10.5 Dinh dưỡng, nước, mục tiêu phút cường độ

```
Nước (ml)   = 30 × cân nặng (kg) + 600 × số giờ vận động trong ngày
```

Cân nặng là lần đo mới nhất tính đến ngày đó, từ cân Garmin hoặc lần khám người dùng tự nhập; không có lần đo nào
thì không gợi ý nước.

Không gợi ý calo, thực đơn, thực phẩm bổ sung hay liều lượng nào. Hạn cà phê và hạn ăn tối đã bỏ khỏi
luật (13/12/2026); `facts` không còn `caffeineCutoff` và `dinnerCutoff`.

**Mục tiêu phút cường độ tuần.** Phút cường độ tính từ giây theo vùng tim của từng buổi tập
(`activities.hr_zone{1..5}_seconds`, Garmin chia vùng theo nhịp tối đa của người dùng), không dùng
`daily_metrics.intensity_minutes_*` nữa (16/12/2026). Mục tiêu là `profiles.weekly_intensity_goal_min` người dùng tự
đặt (30–1.500 phút), chưa đặt thì 150 phút theo khuyến nghị WHO.

```
Tuần           = Thứ Hai … Chủ nhật chứa ngày đang xem (ngày của buổi tập theo giờ Việt Nam)
Phút vùng k    = round(Σ giây vùng k của các buổi trong tuần / 60)          k = 1 … 5
Đã đạt         = round(Σ giây vùng 2–5 của các buổi trong tuần / 60)        (không nhân đôi phút mạnh)
Còn thiếu      = max(0, Mục tiêu − Đã đạt)          Mục tiêu = hồ sơ, mặc định 150
Ngày còn lại   = số ngày từ ngày đang xem tới Chủ nhật, kể cả ngày đang xem (Thứ Hai 7 … Chủ nhật 1)
Số buổi        = ceil(Còn thiếu / 60)
Phút mỗi buổi  = max(20, ceil(Còn thiếu / Số buổi / 5) × 5)
```

Buổi không có giây vùng nào thì bỏ qua; buổi có một phần vùng thiếu hoặc âm thì phần đó tính 0 (cùng quy ước với
Strain). Tuần chưa có buổi nào có vùng thì Đã đạt = 0 và các vùng bằng 0, không bỏ dòng.

| Điều kiện | Dòng `training` thêm sau dòng tập luyện chính |
|---|---|
| Còn thiếu > 0, driver là xanh (kể cả tải cao) hoặc vàng, Số buổi ≤ Ngày còn lại | `Còn thiếu 46 phút cường độ để đạt 150 phút tuần này: thêm 1 buổi vùng 2 × 50 phút` |
| Còn thiếu > 0, driver là xanh hoặc vàng, Số buổi > Ngày còn lại | `Còn thiếu 134 phút cường độ để đạt 150 phút tuần này` (không lập kế hoạch buổi) |
| Còn thiếu > 0, driver là ốm, cảnh báo §9, dải đỏ hoặc ngày nhẹ sau chuỗi Strain cao | `Còn thiếu 134 phút cường độ để đạt 150 phút tuần này; hôm nay chưa nên bù cường độ` |
| Đã đạt mục tiêu (Còn thiếu = 0) | Không có dòng; `facts.intensityWeek.remainingMin = 0` |

Gợi ý bù chỉ dùng buổi vùng 2, không bao giờ cường độ cao; thứ tự ưu tiên §10.1 đặt dải
Hồi phục trên mục tiêu cá nhân nên Hồi phục thấp thì chỉ báo phần thiếu. Khi đã đạt, không hiện dòng:
khuyến nghị chỉ nêu việc cần làm, một dòng "đã đạt" mỗi sáng không đổi hành động nào của người dùng.
`facts.intensityWeek` mang thêm `zones` `{ z1, z2, z3, z4, z5 }` (phút). Mã nguồn:
`apps/worker/src/advice/intensity-week.ts`.

### 10.5a Mục tiêu thể lực: phân bố vùng tim và bảng kiểm liều tập

Người dùng chọn `profiles.training_goal`: `maintain` (Duy trì, mặc định), `improve` (Tăng cường), `biohack`
(Biohacking). Ba mục tiêu đo khác nhau:

| Mục tiêu | Cách đo | Chọn vùng hôm nay (dải xanh) |
|---|---|---|
| `maintain` Duy trì (WHO/ACSM) | Bảng kiểm: phút cường độ tuần đạt mục tiêu (§10.5); 2 buổi sức mạnh. Phân bố 75/20/5. | Nhóm vùng thiếu nhiều nhất. |
| `improve` Tăng cường (phân cực, Seiler) | Bảng kiểm như Duy trì. Phân bố 80/5/15. Tải mạn tính tăng dần. | Như Duy trì; ACWR < 0,8 thì `build_load`: vùng 2 dài 75–90 phút để kéo tải lên (ACWR mục tiêu 1,0–1,3). |
| `biohack` Biohacking (healthspan) | Bảng kiểm bốn liều tập và buổi nặng sát giờ ngủ, kèm xu hướng VO2 max. Không dùng % mục tiêu. | Theo bảng kiểm (dưới). |

Tỷ lệ phút mong muốn cho ba nhóm vùng (Biohacking vẫn tính để giữ hợp đồng, web không hiện bảng % cho Biohacking):

| Mục tiêu | Nhẹ (Z1–Z2) | Tempo (Z3) | Nặng (Z4–Z5) | Vùng nặng được khuyên |
|---|---|---|---|---|
| `maintain` | 75% | 20% | 5% | 4 |
| `improve` | 80% | 5% | 15% | 4 |
| `biohack` | 80% | 5% | 15% | 5 |

```
Tổng           = Σ phút Z1–Z5 của tuần
Tỷ lệ thực     = round(100 × phút nhóm / Tổng)               (null khi Tổng = 0)
Nền            = max(Mục tiêu phút tuần, Tổng)
Thiếu nhóm     = Nền × tỷ lệ mục tiêu / 100 − phút nhóm
```

Vùng trọng tâm (`facts.zoneGuidance.focusZone`) xét theo thứ tự:

| Điều kiện | `reason` | Vùng |
|---|---|---|
| Driver ốm, cảnh báo §9, chuỗi Strain cao, hoặc dải đỏ | `recovery` | 1 |
| ACWR > 1,3 | `load_high` | 2 |
| Dải vàng | `yellow` | 2 |
| `biohack`, chưa có buổi VO2max trong tuần và hôm qua không có buổi ≥ 10 phút vùng 4–5 | `vo2max_due` | 5 |
| `biohack`, phút vùng 2 hoặc buổi vùng 2 dài chưa đạt | `base_deficit` | 2 |
| `biohack`, còn lại | `balanced` | 2 |
| `improve`, ACWR < 0,8 | `build_load` | 2 |
| Thiếu lớn nhất ≤ 10 phút | `balanced` | 2 |
| Nhóm thiếu nhiều nhất (hoà thì Nhẹ, Tempo, Nặng) là Nhẹ / Tempo / Nặng | `base_deficit` / `tempo_deficit` / `hard_deficit` | 2 / 3 / 4 (5 với `biohack`) |

Ba dòng `biohack` chỉ áp khi có bảng kiểm (luôn có ở bản sáng và tổng kết tuần); thiếu bảng kiểm thì Biohacking theo
phân bố như hai mục tiêu kia. Hai dòng phân bố cuối áp cho `maintain`, `improve`.

Dải xanh thì buổi chính của §10.2 theo vùng trọng tâm; lớp an toàn §10.9 vẫn kẹp trần vùng sau đó. Dòng thêm sau
dòng phút cường độ (không có với `recovery`, `load_high`; Biohacking đặt dòng vùng tim trước dòng phút cường độ):

| `reason` | Ví dụ |
|---|---|
| thiếu, nhóm dưới tỷ lệ | `Mục tiêu Duy trì: vùng 1–2 tuần này 67%, cần 75%; hôm nay ưu tiên vùng 2` |
| thiếu, nhóm đã đủ tỷ lệ nhưng thiếu phút (đầu tuần) | `Mục tiêu Duy trì: vùng 1–2 chưa đủ 75% số phút mục tiêu tuần; hôm nay ưu tiên vùng 2` |
| `yellow` | `Mục tiêu Duy trì: hồi phục vừa nên giữ vùng 2, để buổi nặng cho ngày xanh` |
| `balanced` | `Mục tiêu Tăng cường: phân bố vùng tim tuần này đã cân đối, giữ vùng 2` |
| Tổng = 0 | `Mục tiêu Duy trì: tuần này chưa có phút tập, bắt đầu bằng vùng 2` |
| `vo2max_due` | `Mục tiêu Biohacking: tuần này chưa có buổi VO2max; hôm nay 4 × 4 phút vùng 5` |
| `base_deficit` (Biohacking) | `Mục tiêu Biohacking: vùng 2 tuần này 54/180 phút, buổi vùng 2 dài 0/3; hôm nay ưu tiên vùng 2` |
| `balanced` (Biohacking) | `Mục tiêu Biohacking: đã đủ liều vùng 2 và VO2max tuần này, giữ buổi vùng 2 duy trì` |
| `build_load` | `Mục tiêu Tăng cường: tải tập đang giảm, buổi vùng 2 dài hơn để kéo tải lên` |

Dòng thêm của bản sáng (dải xanh, không ở bản lùi):

- `vo2max_due`, buổi kê vẫn là vùng 5 sau lớp an toàn và có giờ nên đi ngủ: dòng bắt buộc `Kết thúc trước 19:30 để
  không ảnh hưởng giấc ngủ` (giờ nên đi ngủ − 3 giờ).
- Biohacking `base_deficit` hoặc `balanced`, buổi vùng 2: `Nói chuyện được thành câu, thở bằng mũi` (bỏ khi buổi theo
  RPE đã kèm câu nói chuyện được).
- Mọi mục tiêu, `strength_sessions` chưa đạt, tuần còn ≤ 3 ngày (Thứ Sáu, Thứ Bảy, Chủ nhật), driver không phải giữ
  sức: `Tuần này còn thiếu 1 buổi sức mạnh` (số buổi = mục tiêu − đã có). Không thay buổi kê chính.

**Bảng kiểm liều tập tuần** (`facts.checklist`, `WeeklySummary.checklist`): tuần Thứ Hai–Chủ nhật chứa ngày xem, tính
các buổi bắt đầu từ Thứ Hai tới hết ngày xem (tổng kết tuần: tới Chủ nhật). Vùng là số giây Garmin ghi cho từng buổi
(`activities.hr_zone_{1..5}_seconds`), không ước lượng lại vùng 2 sinh lý; vùng thiếu hay âm tính 0.

| `code` | Mục tiêu | Cách đếm | Mục tiêu | Căn cứ |
|---|---|---|---|---|
| `intensity_minutes` | Duy trì, Tăng cường | `intensityWeek.doneMin` (§10.5) | mục tiêu phút tuần | WHO 2020 |
| `zone2_minutes` | Biohacking | round(Σ giây vùng 2 / 60) | 180 phút | San Millán; Attia (~3–4 giờ vùng 2/tuần, 80% vùng 2 / 20% VO2max) |
| `zone2_long_sessions` | Biohacking | buổi ≥ 45 phút có giây vùng 2 ≥ 50% thời lượng | 3 buổi | Attia (buổi vùng 2 liên tục ≥ 45 phút) |
| `vo2max_sessions` | Biohacking | buổi có ≥ 10 phút vùng 5 | 1 buổi | Helgerud 2007 (4 × 4 phút 90–95% HRmax: +7,2% VO2max sau 8 tuần) |
| `strength_sessions` | mọi mục tiêu | buổi có `activity_type` thuộc nhóm `strength` của `prescription.ts` | 2 buổi | Momma 2022 (30–60 phút/tuần, tử vong thấp nhất) |
| `hard_late_sessions` | Biohacking | buổi ≥ 10 phút vùng 4–5 mà giấc ngủ chính đầu tiên bắt đầu sau khi buổi kết thúc (trong 24 giờ) cách giờ kết thúc < 3 giờ; chưa có giấc ngủ đó thì không đếm | 0 (đạt khi = 0) | Stutz 2019; Frimpong 2021 (cường độ cao 0,5–4 giờ trước ngủ giảm REM) |

Mỗi mục là `{ code, done, target, unit: "min" | "session", met }`, thứ tự cố định theo bảng. `vo2max` là
`{ value, trend }`: `value` là VO2 max Garmin gần nhất trong 28 ngày tới ngày xem, làm tròn 0,1 (`null` khi không có),
`trend` là xu hướng 28 ngày của §19.1 (cần hai lần đo cách nhau ≥ 7 ngày, ±0,5). Mã nguồn:
`packages/scoring/src/recommend/training-checklist.ts`, tham số `RECOMMEND.checklist`.

Tổng kết tuần (§10.10) dùng cùng công thức cho cả tuần nhưng chỉ theo phân bố và bảng kiểm cả tuần (không xét dải,
ACWR, driver, buổi nặng hôm qua), dòng tin: `Tuần sau (mục tiêu Duy trì): thêm buổi Z2; Z1–Z2 tuần này 66%, cần 75%`;
Biohacking: `Tuần sau (mục tiêu Biohacking): thêm buổi hiệp ngắn Z5, tuần này chưa có buổi VO2max`, `… thêm buổi Z2
dài liên tục`, `… giữ liều tập như tuần này`. Mã nguồn:
`packages/scoring/src/recommend/zone-guidance.ts`, tham số `RECOMMEND.zoneGuidance` trong `params.ts`.

### 10.6 Căng thẳng

- Dùng điểm Căng thẳng tự tính (mục 16), vì gói Personal không trả chuỗi stress theo giờ của Garmin.
  Khi Căng thẳng trung bình ngày hôm qua ≥ μ + 1σ (nền 28 ngày) hoặc tỷ lệ thời gian dải "cao" ≥
  μ + 1σ: gợi ý thở chậm 5 phút (khoảng 6 nhịp thở/phút) vào khung giờ có Căng thẳng trung bình cao
  nhất trong 7 ngày gần nhất (khung 1 giờ, chỉ xét 08:00–20:00). Chưa đủ 7 ngày thì gợi ý giữa buổi
  chiều.
- Năng lượng trong ngày: dùng Năng lượng tự tính (mục 17). Năng lượng lúc 14:00 dưới 30: gợi ý nghỉ
  10–20 phút, không gợi ý tập cường độ cao trong ngày. Body Battery của Garmin hiển thị phụ để đối
  chiếu.
- Khung tập trung tốt (ước tính theo nhịp sinh học): từ giờ dậy + 2 giờ đến giờ dậy + 5 giờ; khung
  trũng: giờ dậy + 7 giờ đến + 9 giờ. Giấc ngủ < 70% thì ghi "khung tập trung có thể ngắn hơn".

### 10.7 Thói quen (tác động thói quen)

```
Với mỗi thói quen h trong 90 ngày gần nhất (thói quen ngày D ảnh hưởng tới sáng D + 1):
  nhóm Có  = các sáng sau ngày có h       nhóm Không = các sáng sau ngày không có h
  Điều kiện: ≥ 5 mẫu mỗi nhóm
  Δ        = trung bình(Có) − trung bình(Không)     cho Hồi phục, HRV (ms), Giấc ngủ %
  Khoảng tin cậy 95%: bootstrap 2.000 lần, hạt giống cố định theo (user_id, h, ngày) để kết quả ổn định
  Kết luận "rõ" khi khoảng tin cậy không chứa 0 VÀ |Δ| ≥ ngưỡng ý nghĩa
  Ngưỡng ý nghĩa: Hồi phục 5 điểm · HRV 3 ms · Giấc ngủ 5 điểm
```

Chỉ đưa thói quen "rõ" vào khuyến nghị, kèm số mẫu: "Trong 7 lần uống bia gần nhất, HRV sáng hôm
sau thấp hơn trung bình 9 ms." Không nói nhân quả.

**Thói quen được xét (chủ dự án duyệt 15/12/2026).**

- Mục nhật ký đang bật, không riêng tư (`is_private = false`), kiểu `check`, `dose` hoặc `quantity`. Có entry nghĩa là
  "có". Mục riêng tư không bao giờ vào phân tích, khuyến nghị hay tổng kết.
- Bỏ `sick` (là trạng thái, đã vào điểm trực tiếp ở §2, §4.3, §6.5). Bỏ kiểu `scale` và `note`.
- Nhóm "Không" chỉ gồm ngày `journal_days.status = 'filled'` mà không có entry của mục đó. Ngày `skipped` hoặc chưa ghi
  không vào nhóm nào.
- Nhóm "Không" của một mục chỉ gồm ngày không sớm hơn ngày tạo mục (`journal_items.created_at` theo ngày lịch
  Asia/Ho_Chi_Minh); ngày `filled` trước đó không vào nhóm nào. Nhóm "Có" không đổi vì có entry tức là mục đã tồn tại.
- Sáng D + 1: Hồi phục và Giấc ngủ lấy từ `scores` của ngày D + 1; HRV là HRV đêm của sáng D + 1. Sáng D + 1 thiếu số
  đo của chỉ số nào thì bỏ mẫu đó cho riêng chỉ số đó.
- Hạt giống bootstrap: PRNG có hạt giống từ `(user_id, item_id, ngày tính)`, nên cùng đầu vào cho cùng khoảng tin cậy.
- Tính khi đọc, không lưu bảng.

**Kết quả theo mục,** mỗi chỉ số (Hồi phục, HRV, Giấc ngủ) một trạng thái:

| Trạng thái | Khi | Trả về | Hiển thị |
|---|---|---|---|
| `insufficient` | Một trong hai nhóm dưới 5 mẫu | số mẫu Có và Không, không có Δ | `3/5 lần` |
| `unclear` | Đủ mẫu, khoảng tin cậy chứa 0 hoặc \|Δ\| dưới ngưỡng | số mẫu, không có Δ | `Chưa thấy liên quan rõ` |
| `clear` | Khoảng tin cậy không chứa 0 và \|Δ\| ≥ ngưỡng | Δ, khoảng tin cậy 95%, số mẫu | `HRV sáng hôm sau thấp hơn 9 ms (7 lần có, 21 lần không)` |

**Câu chữ.** Luôn dùng "liên quan tới", "đi kèm", "thấp hơn/cao hơn trung bình". Cấm "gây ra", "làm cho", "do", "vì",
"khiến"; có test quét chuỗi cấm.

**Khuyến nghị và tổng kết tuần** chỉ dùng thói quen `clear`, tối đa 2 thói quen, xếp theo \|Δ\| chia cho ngưỡng của
chỉ số đó (lấy chỉ số lớn nhất của mỗi thói quen).

Hợp đồng: `HabitImpactListResponse` trong
[`habit-impact.ts`](../packages/contracts/src/habit-impact.ts), route `GET /api/me/journal/habit-impacts`.

### 10.8 Khung giờ của lời khuyên

Màn Hôm nay đổi lời khuyên theo giờ Việt Nam (`Asia/Ho_Chi_Minh`) khi ngày đang xem là hôm nay:

| Khung | Giờ | Nội dung |
|---|---|---|
| `morning` | 07:00–15:59 | Sáu phần theo thứ tự: Hoạt động, Dinh dưỡng và nước, Giấc ngủ, Hồi phục, Căng thẳng, Thói quen. Lý do dẫn Giấc ngủ, Hồi phục, HRV đêm qua. Đọc bản đã lưu ở `recommendations` khi bản đó sinh lúc đã đủ dữ liệu sau ngủ (`data_status = 'ready'`); chưa có bản, hay bản lưu là bản lùi thiếu số đêm qua, thì tính bằng luật khi đọc. |
| `training` | 16:00–20:59 | Chỉ phần tập luyện: Strain đã đạt so với mục tiêu. Còn thiếu thì kê buổi (loại, thời lượng, nhịp/phút hoặc RPE); đã đạt thì `Đã đạt Strain mục tiêu, buổi tối nên giãn cơ 10 phút`. Luật tính khi đọc; bản AI lưu ở `recommendations`. |
| `evening` | 21:00–23:59, và 00:00–06:59 hiện của hôm qua | Tổng kết ngày: Strain so với mục tiêu, bước, phút cường độ tuần, Căng thẳng trung bình, Năng lượng hiện tại, hoạt động trong ngày, nhật ký đã ghi chưa, giờ nên đi ngủ tối nay. Luật tính khi đọc; bản AI lưu ở `recommendations`. |

- Ngày đã qua luôn hiện `evening`.
- Màn mặc định hiện khung hiện tại. Xem lại được khung đã qua trong ngày; khung chưa tới bị khoá.
- API nhận tham số `window` tuỳ chọn; khung chưa tới trả 400 kèm câu tiếng Việt.
- Bản `morning` lưu bảng để tin Telegram và thẻ cùng một bản; hai bản sau cần Strain mới nhất nên phần luật
  luôn tính khi đọc, chỉ chữ AI được lưu.
  Worker không chạy buổi sáng thì API tính bản luật với cùng `facts`, nên vẫn khớp chữ dựng bằng luật.
- Bản `morning` đủ dữ liệu (`ready`) giữ cố định số liệu cả ngày; chữ AI được viết thêm hay viết lại theo yêu cầu. Bản lùi (lượt đồng bộ trước tin sáng chưa có giấc ngủ đêm
  qua) không bị giữ: lượt đồng bộ sau đó trong ngày có dữ liệu mới (theo lịch hay thủ công) xếp một lượt sinh lại, chỉ
  thay bản lùi, không thay bản `ready`. Job sinh lời khuyên chờ tính điểm và tính Căng thẳng, Năng lượng của cùng lượt;
  lần thử cuối thì sinh từ dữ liệu đang có để ngày nào cũng có bản sáng và cảnh báo chủ động.
- Hồ sơ an toàn đổi trong lúc job sáng đang chạy thì job không ghi bản dựng theo hồ sơ cũ (so `agent_profiles.updated_at`).
- **Dinh dưỡng buổi sáng** gồm nước theo §10.5 và giờ ăn quanh buổi tập: `Ăn bữa có tinh bột và đạm 1–2 giờ trước buổi
  tập`, `Bữa có đạm trong 1 giờ sau tập`. Ngày dải đỏ hoặc ốm thì thay bằng `Ưu tiên bữa sáng đủ đạm, uống đủ nước`.
  Không số calo, không thực đơn, không thực phẩm bổ sung, không liều (§10.5 giữ nguyên, chủ dự án xác nhận 15/12/2026).
- **Kê bài** gồm môn, thời lượng, cường độ và Strain mục tiêu. Môn, thời lượng và vùng theo §10.2; nhịp/phút theo §8
  (vùng Garmin, không có thì Karvonen). Khung `training`: phần còn lại = Strain mục tiêu − Strain đã đạt; đã đạt thì kê
  giãn cơ 10 phút vùng 1.
- Mỗi phần có `reason.figures` (ít nhất một số) lấy từ `facts` hoặc đầu vào. Chip "Nền HRV" và "Nền nhịp nghỉ" dùng
  cùng nền với chênh lệch của ô HRV đêm và ô nhịp tim nghỉ trên màn Hôm nay (trung bình 28 ngày trước), một chữ số
  thập phân.
- **AI viết nhận định, buổi tập và lưu ý an toàn** (chủ dự án quyết 31/12/2026, thay quyết định "AI chỉ viết chữ"). Khi
  người dùng đã đồng ý và có khoá dùng được (khoá riêng, không thì khoá máy chủ), AI dùng kiến thức sinh lý vận động, giấc
  ngủ và biohacking cùng số của người dùng để viết `headline`, câu lý do của từng phần buổi sáng và `insight`: nhận định, tối đa
  4 việc nên làm, buổi tập (`workout`, khung `morning` và `training`: môn, vùng tim, thời lượng, các bước, lý do, hoặc nghỉ
  hẳn) và tối đa 3 lưu ý an toàn (`warnings`). Buổi tập của AI hiện thay kê bài của luật. Kê bài của luật vẫn được tính, gửi
  cho AI tham khảo, và hiện khi không có bản AI. Các phần khác (dinh dưỡng, giấc ngủ, hồi phục, căng thẳng, thói quen) vẫn là
  dòng của luật.
- **Giới hạn AI không vượt được,** do mã kiểm sau khi AI viết, ở cả ba khung: môn, vùng và mức gắng sức theo hồ sơ an toàn §10.9; dài nhất 150
  phút, 60 phút khi hồ sơ có trần Strain; tổng các bước, kể cả hiệp lặp lại, không dài hơn buổi. Ngày nhật ký ghi ốm, có dấu
  hiệu ốm, cần đi khám, nhịp thở cao, HRV thấp hay nhịp nghỉ cao nhiều ngày thì chỉ đi bộ, giãn cơ (≤ 20 phút) hoặc nghỉ;
  Strain đã chạm trần hồ sơ thì chỉ giãn cơ hoặc nghỉ. Hôm nay người dùng ghi hay bỏ ghi ốm sau khi có bản sáng thì bản luật
  của khung sáng cũng được dựng lại. AI trả từng bước có
  cấu trúc (môn, vùng, số hiệp, số phút, số lần, nghỉ), mã kiểm các số đó rồi tự ghép câu; câu gợi ý cách làm không được có
  con số. Chữ tự do cũng bị kiểm: trần vùng 3 thì không nước rút hay HIIT; thai kỳ, dưới 18 tuổi, đau lưng dưới thì không tạ
  nặng; đau gối hay cổ chân thì không chạy, nhảy, môn bóng. Nhịp/phút do mã tính từ vùng (§8), không lấy từ AI. Cảnh báo từ số đo (`alerts`) và ghi chú hồ sơ (`safety`) luôn lấy từ luật và luôn hiện.
- **AI được xem** bản luật của khung, số liệu đã rút gọn trong ngày, cân nặng, mục tiêu thể lực, giới hạn buổi tập, mục tiêu
  người dùng tự ghi (đã bỏ email và số điện thoại). Tuổi không gửi. Đồng ý riêng cho lịch sử thì thêm môn hay tập và số đã tính sẵn: trung bình 7, 28, 90 ngày, trung bình theo tháng
  và xu hướng. Chưa đồng ý lịch sử thì mọi số và câu dẫn các ngày trước cũng bị bỏ khỏi bản luật gửi đi: nền 28 ngày,
  Strain và Căng thẳng hôm qua, nợ ngủ, độ đều giấc ngủ, phút cường độ và liều tập tuần, tải 7/28 ngày, chuỗi nhiều đêm,
  thói quen 90 ngày; điểm và số của chính hôm nay, kê bài, ghi chú an toàn vẫn gửi. Thẻ luôn hiện bản luật đầy đủ. Không gửi dòng dữ liệu thô, tên, email, mã người dùng hay tên buổi tập người dùng đặt.
- **Chữ AI viết bị loại** (việc nên làm, lưu ý và câu gợi ý cách làm thì bỏ riêng dòng sai; các phần khác thì loại cả bản) khi có một trong các lỗi: nhận định hay câu lý do có số không nằm trong phần đầu vào vừa gửi, sai
  dấu hay sai đơn vị (`−9 ms` khác `9 ms`, `93%` khác `93 bpm`); buổi tập, việc nên làm hay lưu ý gán cho người dùng một số
  đo không có trong đầu vào (số theo kiến thức chung như `4 hiệp, mỗi hiệp 4 phút` thì được); buổi tập vượt giới hạn trên;
  bỏ qua cảnh báo hay cơn đau, tập tới kiệt sức; nhịn ăn, xông hơi, ngâm lạnh, nín thở hay thực phẩm bổ sung khi có bệnh nền,
  thai kỳ, thuốc nhịp tim hay dưới 18 tuổi; chẩn đoán, tên thuốc, liều dùng, số calo; nói thói quen gây ra kết quả. AI được
  viết lại một lần; vẫn hỏng thì giữ bản AI trước nếu còn hiệu lực, không thì dùng bản luật.
- **Bản AI còn hiệu lực** khi dữ kiện nền chưa đổi đáng kể. Khung `training`, `evening`: Strain, bước, Căng thẳng chỉ tính
  theo mức so với mục tiêu hay ngày thường, nên nhích nhẹ không làm mất bản AI; đạt mục tiêu, có buổi tập mới hay đổi kê
  bài thì quay về bản luật tới lần viết sau. Đổi hồ sơ an toàn, mục tiêu, mô hình hay quyền xem lịch sử cũng vậy.
- **Khi nào gọi AI:** job sáng cho `morning`; `POST /api/me/ai/advice` cho khung hiện tại của hôm nay, dùng lại bản còn
  hiệu lực trừ khi có `force: true`. `GET /api/today` không bao giờ gọi AI. Mỗi lần viết tính một lượt trong ngày (mặc
  định 10 với khoá máy chủ, 40 với khoá riêng); lượt được tính trong đúng transaction ghi kết quả, nên
  tiến trình bị tắt giữa chừng không mất lượt và job chạy lại không tính hai lần. Chỉ trả lại lượt khi hãng hỏng mà chưa
  dùng token đầu ra; chữ bị loại, mô hình từ chối, câu trả lời cụt hay quá hạn vẫn tính.
- **Rút đồng ý** xoá mọi bản AI đã lưu. Lượt đang viết dở kiểm lại đồng ý, quyền lịch sử và khoá trước lần gửi thứ hai
  và trong đúng transaction ghi; đã đổi thì không gửi thêm và bỏ chữ vừa viết. `aiStatus` cho biết vì sao khung hiện tại đang dùng bản luật.
- **Số trong tin Telegram** phải thấy được ở đâu đó trên thẻ của cùng bản lời khuyên: chip `figures`, dòng `lines`, kê
  bài `prescription`, ghi chú an toàn, cảnh báo hay ngày. Không lấy số từ `facts` mà thẻ không hiện.

Hợp đồng: `DayAdvice` trong [`advice.ts`](../packages/contracts/src/advice.ts) (`refine` bắt buộc sáu phần đúng thứ tự
ở `morning`, một phần `training` ở `training`, `summary` ở `evening`); trường `advice` của `TodayResponse`, trường
`recommendation` giữ nguyên.

### 10.9 Hồ sơ an toàn và lớp lọc

Hồ sơ an toàn (`agent_profiles`) mỗi người một dòng, chỉ có các trường an toàn:

| Trường | Giá trị |
|---|---|
| `hr_medication` | `none`, `beta_blocker`, `other_rate_control` (thuốc kiểm soát nhịp khác), `unspecified` |
| `conditions` | `cardiovascular` (bệnh tim mạch), `hypertension` (tăng huyết áp), `diabetes` (tiểu đường), `asthma` (hen, COPD), `other` |
| `injuries` | `[{ area, note }]`; `area` ∈ `knee`, `ankle`, `lower_back`, `shoulder`, `wrist`, `other`; `note` ≤ 80 ký tự |
| `pregnant` | mặc định `false`; chỉ đặt được khi `profiles.sex` khác `male` |

Tuổi dưới 18 tính từ `profiles.birth_year`. Chỉ có năm sinh nên kiểm bảo thủ: `năm của ngày − birth_year ≤ 18` là dưới
18 tuổi (coi như chưa tới sinh nhật). Quy tắc áp theo thứ tự ưu tiên §10.1 mục 3, sau "khuyên đi khám" và "ốm". Nhiều
quy tắc cùng áp thì lấy giới hạn chặt nhất.

Trần Strain mục tiêu (tim mạch 12, thai kỳ 10) áp lên **mọi nơi hiện Strain mục tiêu** từ một nguồn: kê bài, chip
"Strain mục tiêu" của khung `morning` và `training`, tổng kết tối (headline và `summary.strain.target`, không thúc tập
thêm quá trần) và tin Telegram. Cận dưới chạm hay vượt trần thì bỏ cận dưới: chỉ hiện một giá trị (`≤ 10,0`, `Strain
tối đa 10,0`), không hiện `10,0–10,0`.

| Mã quy tắc | Khi | Quy tắc |
|---|---|---|
| `hr_medication` | `hr_medication` khác `none` | Bỏ khoảng nhịp/phút, dùng thang gắng sức RPE 0–10 (Borg CR10): vùng 1 → RPE 2–3, vùng 2 → 3–4, vùng 3 → 5–6, vùng 4 → 7–8, vùng 5 → 9. RPE ≤ 4 kèm "vẫn nói chuyện được thành câu". |
| `condition_cardio` | có `cardiovascular` hoặc `hypertension` | Không vùng 4–5, trần vùng 3 (RPE ≤ 6). Strain mục tiêu trần 12. Thêm dòng "hỏi bác sĩ trước khi tăng cường độ". |
| `condition_diabetes` | có `diabetes` | Kê bài như bình thường. Thêm dòng dinh dưỡng "mang theo đồ ăn có đường nhanh khi tập trên 45 phút" (không nêu liều). |
| `condition_asthma` | có `asthma` | Không vùng 5. Thêm "khởi động 10–15 phút". |
| `pregnancy` | `pregnant = true` | Trần vùng 3 hoặc RPE ≤ 6. Strain mục tiêu trần 10. Không sức mạnh nặng. Không áp mục tiêu phút cường độ tuần (chỉ báo phần thiếu). |
| `under_18` | tuổi < 18 | Không nêu Strain mục tiêu bằng số (`targetStrain = null`). Không sức mạnh nặng. Giấc ngủ dùng nhu cầu theo tuổi. Không nói về giảm cân. |
| `injury_<vùng>` | mỗi chấn thương | `knee`, `ankle`: chạy, nhảy, bóng đổi thành đạp xe, bơi. `lower_back`: không sức mạnh nặng. `shoulder`, `wrist`: không bơi, không sức mạnh phần trên. Luôn thêm "dừng nếu đau tăng". |

Ví dụ câu: `Đạp xe 40 phút ở mức gắng sức 3–4/10 (vẫn nói chuyện được thành câu)`; `Đầu gối phải đang đau: đổi chạy
bộ thành đạp xe 40 phút; dừng nếu đau tăng`.

Lời khuyên không bao giờ chứa tên thuốc, liều hay chẩn đoán. Hồ sơ không lưu tên thuốc. Buổi tập AI soạn đi qua đúng lớp lọc
này: bài nào bị lớp lọc đổi môn hay vùng thì bị loại.

> **Cần người có chuyên môn y tế duyệt.** Danh mục bệnh nền và bảng quy tắc trên do chủ dự án quyết cho gia đình
> (15/12/2026), chưa được người có chuyên môn y tế duyệt. Phải được duyệt trước khi mở cho người ngoài gia đình.

Hợp đồng: `AgentProfile`, `PutAgentProfileRequest` trong [`agent-profile.ts`](../packages/contracts/src/agent-profile.ts);
`SafetyApplied` (mã quy tắc đã áp) trong [`advice.ts`](../packages/contracts/src/advice.ts).

### 10.10 Tổng kết tuần và cảnh báo chủ động

**Tổng kết tuần.** Mỗi Chủ nhật đúng `notification_prefs.weekly_summary_time` (mặc định `21:00`, giờ Việt Nam), worker
lưu tổng kết tuần Thứ Hai–Chủ nhật vào `weekly_summaries`, khoá `(user_id, week_start)`, chạy lại không tạo dòng
trùng. Worker lỡ nhịp thì Chủ nhật sau giờ đặt mà chưa có dòng vẫn sinh. Nội dung:

- trung bình Hồi phục, Giấc ngủ, HRV tuần này so với tuần trước (tuần đầu thì tuần trước là null);
- tổng Strain; phút cường độ tuần so với mục tiêu và phút theo từng vùng Z1–Z5 (§10.5), kèm một câu khuyên vùng cho
  tuần sau (§10.5a), ví dụ `Theo vùng tim: Z1 80 · Z2 54 · Z3 36 · Z4 25 · Z5 7 phút`;
- bảng kiểm liều tập của cả tuần (§10.5a): tin có dòng `Liều tập tuần này (Biohacking):`, mỗi mục một dòng (`Z2 54/180
  phút: chưa đạt`, `Buổi nặng sát giờ ngủ 0: đạt`; bỏ `intensity_minutes` vì đã có dòng phút cường độ) và
  `VO2max 54,5 (đang tăng)` khi có số;
- số ngày đã ghi nhật ký;
- tối đa 2 thói quen `clear` (§10.7);
- cảnh báo §9 xuất hiện trong tuần, nhóm theo mã kèm danh sách ngày.

Chữ tin Telegram (`message_text`) dựng sẵn từ cùng số; không có xét nghiệm, ghi chú tự do hay mục riêng tư.

**Cảnh báo chủ động.** Mỗi sáng sau khi sinh lời khuyên, nếu có mã "khuyên đi khám" (`rhr_very_high`, `spo2_low`) hoặc
dấu hiệu ốm (`illness`), lưu một dòng `proactive_alerts` cho mỗi (người, ngày, mã), không trùng. Cảnh báo hiện ở đầu thẻ
lời khuyên và có `message_text` dựng sẵn cho Telegram. Gửi Telegram thật thuộc epic khác.

Hợp đồng: `WeeklySummary` trong [`weekly-summary.ts`](../packages/contracts/src/weekly-summary.ts), `ProactiveAlert`
trong [`advice.ts`](../packages/contracts/src/advice.ts).

## 11. Bảng tham số v1.2.0

Tất cả tham số nằm trong một tệp cấu hình của `packages/scoring` (ví dụ
`packages/scoring/src/params/v1.ts`), không rải trong code.

| Tham số | Giá trị | Mục |
|---|---|---|
| Cửa sổ nền | 28 ngày | 2.2 |
| Ngưỡng hiệu chỉnh | 7 / 14 ngày | 2.2 |
| Sàn σ: ln(HRV) · nhịp nghỉ · nhịp thở · nhiệt độ da | 0,08 · 1,5 nhịp/phút · 0,3 nhịp thở/phút · 0,15 °C | 2.2 |
| Trọng số Hồi phục HRV · nhịp nghỉ · ngủ · nhịp thở | 0,50 · 0,25 · 0,15 · 0,10 | 4.1 |
| k, c của Hồi phục | 1,0 · 0,25 | 4.2 |
| Ngưỡng dải Hồi phục | 67 · 34 | 4.4 |
| Nền nhu cầu ngủ | 510 · 450 · 420 phút | 5.1 |
| Bù strain | 4 phút/điểm trên 10, tối đa 44 | 5.1 |
| Trọng số nợ ngủ | 0,5 · 0,3 · 0,2, tối đa 60 phút | 5.1 |
| Trần trừ ngủ trưa | 90 phút | 5.1 |
| Thời gian vào giấc | 15 phút | 5.4 |
| Ngưỡng TRIMP | x ≥ 0,20 | 6.2 |
| b TRIMP | 1,92 · 1,67 · 1,80 | 6.2 |
| Thang Strain | a = 6,5, c = 25 | 6.3 |
| Strain mục tiêu | 4 + 0,12·R, ±1,5 | 6.5 |
| EWMA cấp tính · mãn tính | 7 · 28 ngày | 7 |
| Nước | 30 ml/kg + 600 ml/giờ vận động | 10.5 |
| Hạn cà phê · ăn tối | 8 · 3 giờ trước ngủ | 10.5 |
| Căng thẳng: cửa sổ làm mịn | trung vị 5 mẫu (10 phút) | 16.1 |
| Căng thẳng: x0 · x1 | 0,04 · 0,26 (giữ nguyên sau backtest, chủ dự án duyệt 13/12/2026) | 16.1 |
| Căng thẳng: ngưỡng vận động (`STRESS.motionReserve`) | x ≥ 0,30. Tham số riêng của Căng thẳng và Năng lượng, **tách hẳn** ngưỡng TRIMP x ≥ 0,20 của Strain (`STRAIN.trimpMinReserve`, dòng "Ngưỡng TRIMP" ở trên): không dùng chung hằng số, không suy ra từ nhau, đổi một giá trị không đổi giá trị kia | 16.1 |
| Căng thẳng: loại sau buổi tập | 30 phút | 16.1 |
| Căng thẳng: ngưỡng dải | 25 · 50 · 75 | 16.2 |
| Năng lượng: nạp khi ngủ | 80 điểm cho đủ nhu cầu ngủ, nhân (0,5 + 0,5·R/100) | 17.1 |
| Năng lượng: nạp khi nghỉ · hệ số ngủ trưa | 1,5 điểm/giờ · 0,5 | 17.1 |
| Năng lượng: rút nền d0 · theo stress d1 · theo vận động d2 | 2,0 · 4,0 · 20 điểm/giờ | 17.1 |
| Năng lượng: sàn · khởi tạo · số ngày hiệu chỉnh | 5 · 50 · 3 | 17.1 |
| Tuổi Kinetiq: cửa sổ · ngày tính lại | 90 ngày · thứ Hai | 15.3 |
| Trạng thái tập luyện: tải ngày | Σ `activityTrainingLoad` các buổi trong ngày sinh lý; buổi thiếu số này dùng TRIMP buổi | 19.1 |
| Trạng thái tập luyện: chuỗi tải tối đa trước D · tối thiểu | 112 ngày · 28 ngày | 19.1, 19.2 |
| Trạng thái tập luyện: buổi hợp lệ (tải ≥) · số buổi tối thiểu trong 14 ngày | 10 · 3 | 19.1, 19.2 |
| Trạng thái tập luyện: ngưỡng ACWR của nhãn | 0,5 · 0,8 · 1,0 · 1,3 · 1,5 | 19.2 |
| Trạng thái tập luyện: HRV Status "xấu" | `LOW`, `POOR` | 19.1 |
| Trạng thái tập luyện: xu hướng VO2 max (cửa sổ · ngưỡng · khoảng cách tối thiểu hai lần đo) | 28 ngày · ±0,5 ml/kg/phút · 7 ngày | 19.1 |
| Trạng thái tập luyện: số ngày xác nhận trước khi đổi nhãn hiển thị · cửa sổ phát lại | 2 · 14 ngày | 19.3 |

### 11.1 Tham số Sẵn sàng tập (đã duyệt 13/12/2026, `algo_version` 1.5.0)

Nằm ở khối `READINESS` của `packages/scoring/src/params/v1.ts`. Tham số của Căng thẳng và của Trạng thái tập luyện đã nằm ở bảng trên.

| Tham số | Giá trị | Mục |
|---|---|---|
| Sẵn sàng tập: trọng số Hồi phục · Sleep Score · nợ ngủ · tải · thời gian hồi phục · căng thẳng | 0,30 · 0,10 · 0,10 · 0,15 · 0,25 · 0,10 | 20.2 |
| Sẵn sàng tập: số thành phần tối thiểu (kèm Hồi phục) | 4 | 20.2 |
| Sẵn sàng tập: điểm tải theo ACWR | 100 tới 1,3 · 50 tại 1,5 · 0 từ 2,0 | 20.2 |
| Thời gian hồi phục: giờ cho mỗi điểm tải buổi · trần mỗi buổi · hệ số cộng dồn · trần tổng · mốc điểm 0 · số ngày xét | 0,4 · 72 giờ · 0,5 · 96 giờ · 48 giờ · 5 | 20.3 |
| Sẵn sàng tập: sàn σ của căng thẳng ngày · trần nợ ngủ | 3 điểm · 60 phút | 20.2 |
| Sẵn sàng tập: ngưỡng dải | 80 · 60 · 40 | 20.4 |
| Sẵn sàng tập: số ngày cảm nhận năng lượng để bỏ nhãn "Tạm tính" | 30 | 20.5 |

## 12. Quản lý phiên bản và thay đổi công thức

### 12.1 Đánh số `algo_version`

| Loại | Khi nào | Hệ quả |
|---|---|---|
| MAJOR (2.0.0) | Đổi ý nghĩa thang, thêm hoặc bỏ đầu vào bắt buộc | Tính lại toàn bộ lịch sử từ `raw_payloads`, thông báo người dùng trong app |
| MINOR (1.1.0) | Đổi tham số, trọng số, thêm thành phần tuỳ chọn | Tính lại toàn bộ lịch sử, ghi changelog |
| PATCH (1.0.1) | Sửa lỗi không làm đổi kết quả của đầu vào hợp lệ | Không cần tính lại |

Mỗi dòng `scores` lưu `algo_version`. Không trộn hai phiên bản trên cùng một biểu đồ xu hướng.

### 12.2 Quy trình đổi

1. Ghi đề xuất vào mục 14 (changelog): đổi gì, lý do, bằng chứng.
2. Chạy lại công thức mới trên toàn bộ lịch sử đã lưu (backtest), so với phiên bản cũ theo các chỉ
   tiêu ở 12.3.
3. Cập nhật test vector (mục 13) và tham số ở mục 11.
4. Triển khai, tính lại lịch sử, tăng `algo_version`.

### 12.3 Chỉ tiêu hiệu chỉnh (xem lại sau 30 và 90 ngày dữ liệu thật)

| Chỉ tiêu | Mục tiêu | Nếu lệch thì chỉnh |
|---|---|---|
| Tỷ lệ dải Hồi phục mỗi người | xanh 35–55%, vàng 30–50%, đỏ 10–20% | `c`, rồi `k` |
| Tương quan hạng (Spearman) Hồi phục ↔ năng lượng tự đánh giá 1–5 | ≥ 0,30 | trọng số 4.1 |
| Spearman Hồi phục ↔ Body Battery sáng hoặc Training Readiness | ≥ 0,50 | trọng số 4.1 |
| Spearman Căng thẳng trung bình ngày ↔ `stress.avg` của Garmin | ≥ 0,60 | x0, x1 ở 16.1 |
| Chênh lệch tỷ lệ thời gian dải "cao" so với Garmin | ≤ 10 điểm phần trăm | x1, ngưỡng vận động ở 16.1 |
| *(đề xuất 13/12/2026, chờ duyệt)* Cách đo hai chỉ tiêu Căng thẳng ở trên | Spearman: `stress.avg` chỉ lúc thức của ngày sinh lý (đúng 16.2), chỉ tiêu bắt buộc; thêm bản cả ngày lịch 24 giờ để tham khảo. Dải "cao": chênh trung bình có dấu và chênh tuyệt đối trung bình theo ngày, cả hai ≤ 10 điểm phần trăm; chỉ dùng ngày có độ phủ nhịp tim ≥ 60%. Backtest 13/12/2026 trên phương án giữ 0,30: 0,756 · 0,887 · +3,6 và 3,9 | giống hai dòng trên |
| Trạng thái tập luyện: số lần đổi nhãn hiển thị | ≤ 20% số ngày; tỷ lệ ngày "Quá tải" ≤ 20% | số ngày xác nhận, ngưỡng ACWR ở 19.2, 19.3 |
| Trạng thái tập luyện: ngày "Chưa đủ dữ liệu" sau 28 ngày đầu | ≤ 10% số ngày | số buổi tối thiểu ở 19.2 |
| Sẵn sàng tập: Spearman ↔ Body Battery cao nhất ngày | ≥ 0,50 | trọng số 20.2 |
| Sẵn sàng tập: Spearman ↔ năng lượng tự đánh giá 1–5 | ≥ 0,30 (cần ≥ 30 ngày; bỏ nhãn "Tạm tính" khi đạt) | trọng số 20.2 |
| Sẵn sàng tập: Spearman ↔ Hồi phục cùng ngày | ≤ 0,90 (nếu cao hơn thì hai điểm trùng ý nghĩa) | trọng số Hồi phục, thời gian hồi phục ở 20.2, 20.3 |
| Sẵn sàng tập: tỷ lệ ngày thời gian hồi phục ước tính > 0 | 20–50% (chỉ để kiểm tra hệ số 0,4 giờ/điểm không quá lớn hay quá nhỏ) | hệ số ở 20.3 |
| Spearman Năng lượng lúc dậy ↔ Body Battery cao nhất ngày | ≥ 0,60 | hệ số nạp ở 17.1 |
| Spearman Năng lượng lúc đi ngủ ↔ Body Battery thấp nhất ngày | ≥ 0,50 | d0, d1, d2 ở 17.1 |
| Strain ngày ít vận động | 2–6 | ngưỡng TRIMP, `c` của thang |
| Strain buổi chạy 45 phút vùng 2–3 | 8–12 | `a` của thang |
| Giấc ngủ % trung vị | 75–90 | nền nhu cầu |
| Cirqa và Fenix cùng người, cùng đêm (nếu có) | lệch Hồi phục ≤ 10 điểm | lớp chuẩn hoá thiết bị |

### 12.4 Hướng nâng cấp đã biết

- Cá nhân hoá nền nhu cầu ngủ từ các đêm tự thức dậy.
- SRI chuẩn nếu có giai đoạn ngủ theo từng phút.
- Thêm nhiệt độ da vào Hồi phục khi xác nhận thiết bị có dữ liệu.
- Hiệu chỉnh `b` của TRIMP và thang Strain theo ngưỡng lactate nếu Garmin trả ngưỡng.
- Đưa HRV trong ngày và số bước theo khung giờ vào Căng thẳng khi có nguồn trả hai chuỗi này, để
  tách "đang đi lại" khỏi "đang căng thẳng".
- Thêm huyết áp và xét nghiệm máu vào Tuổi Kinetiq sau khi tham số được duyệt y khoa (mục 15.2).

## 13. Test vector (bắt buộc có trong unit test)

Người dùng mẫu: nam, 38 tuổi, 72 kg, HRmax 184, nền nhịp nghỉ μ = 54, σ = 2,0; nền ln(HRV) μ =
ln(58) = 4,0604, σ = 0,10; nền nhịp thở μ = 14,6, σ = 0,4. Đủ 28 ngày dữ liệu.

**Hồi phục, ngày bình thường**: HRV 61 ms, nhịp nghỉ 53, Giấc ngủ 92%, nhịp thở 14,5.

```
z_hrv = (ln 61 − 4,0604) / 0,10 = 0,504     z_rhr = 0,500     z_sleep = 0,467     z_rr = 0
Z = 0,5·0,504 + 0,25·0,5 + 0,15·0,467 + 0 = 0,447
Recovery = 100 × Φ(0,697) = 75,7 → hiển thị 76%, dải xanh
```

**Hồi phục, HRV giảm**: HRV 49 ms, nhịp nghỉ 57, Giấc ngủ 82%, nhịp thở 15,2.

```
z_hrv = −1,686   z_rhr = −1,500   z_sleep = −0,200   z_rr = −0,500
Z = −1,298       Recovery = 100 × Φ(−1,048) = 14,7 → hiển thị 15%, dải đỏ
```

**Nhu cầu ngủ**: Strain hôm qua 14,2; ba đêm trước thiếu 55, 20, 0 phút; không ngủ trưa.

```
Bù strain = 4 × 4,2 = 16,8     Nợ ngủ = 0,5·55 + 0,3·20 + 0,2·0 = 33,5
Nhu cầu = 450 + 16,8 + 33,5 = 500,3 phút → 8g20p
Ngủ thực 7g12p (432 phút) → Giấc ngủ = 86,4 → hiển thị 86%, dải Tối ưu
Dậy mục tiêu 06:00 → Giờ nên đi ngủ = 06:00 − 500 phút − 15 phút = 21:25
```

**Strain**: HRrest 54, HRmax 184 (dự trữ 130), nam. Chạy 45 phút nhịp 150; đi bộ tổng 60 phút nhịp 97.

```
Chạy:  x = 0,7385   mỗi phút = 0,7385 × 0,64 × e^1,4179 = 1,951   × 45 = 87,8 TRIMP
Đi bộ: x = 0,3308   mỗi phút = 0,3308 × 0,64 × e^0,6351 = 0,3995  × 60 = 24,0 TRIMP
Strain buổi chạy = 6,5 × ln(1 + 87,8/25)   = 9,79  → 9,8
Strain ngày      = 6,5 × ln(1 + 111,77/25) = 11,05 (11,046) → 11,0
```

**Strain mục tiêu**: Recovery 76, ACWR 0,82 → Tâm = 4 + 0,12 × 76 = 13,1 → khoảng 11,6–14,6.

**Vùng 2**: 54 + 0,60 × 130 = 132 đến 54 + 0,70 × 130 = 145 nhịp/phút.

**Nước**: 30 × 72 + 600 × 0,75 = 2.610 ml → "khoảng 2,6 lít".

**Mục tiêu phút cường độ và vùng tim** (dữ liệu thật tuần 07/12–13/12/2026, mục tiêu chưa đặt nên 150, mục tiêu thể
lực `maintain`): tổng giây theo vùng của 7 buổi đổi ra phút là Z1 80 · Z2 54 · Z3 36 · Z4 25 · Z5 7.

```
Đã đạt = round(giây Z2–Z5 / 60) = 122     Còn thiếu = 28
Tổng = 202   Tỷ lệ thực: nhẹ round(100·134/202) = 66, tempo 18, nặng 16
Nền = max(150, 202) = 202
Thiếu: nhẹ 202·0,75 − 134 = 17,5   tempo 202·0,20 − 36 = 4,4   nặng 202·0,05 − 32 = −21,9
→ focusZone 2, reason base_deficit
→ tin tuần: "Tuần sau (mục tiêu Duy trì): thêm buổi Z2; Z1–Z2 tuần này 66%, cần 75%"
Thứ Bảy 12/12 (dải xanh, đến hết ngày đó Đã đạt 102): "Còn thiếu 48 phút cường độ để đạt 150 phút tuần này:
thêm 1 buổi vùng 2 × 50 phút"; buổi chính "… 60–75 phút vùng 2 … để xây nền hiếu khí"
Còn thiếu 180 → 3 × 60 vừa đủ 3 ngày; còn thiếu 181 → 4 buổi > 3 ngày nên chỉ báo phần thiếu
Còn thiếu 1 → 1 buổi × 20 phút; Đã đạt ≥ mục tiêu → không có dòng
```

**Bảng kiểm Biohacking** (cùng tuần thật, mục tiêu `biohack`; giây và giờ thật ở
`packages/scoring/src/recommend/training-checklist.test.ts`):

```
zone2_minutes        round((1279,996 + 517,955 + 892,997 + 0 + 522,019) / 60) = 54 / 180   chưa đạt
zone2_long_sessions  Boxing 65 phút chỉ 21 phút vùng 2 (< 50%), Strength 93 phút 15 phút vùng 2 → 0 / 3   chưa đạt
vo2max_sessions      nhiều nhất 7 phút vùng 5 (Boxing 07/12) → 0 / 1   chưa đạt
strength_sessions    12/12 strength_training 93 phút → 1 / 2   chưa đạt
hard_late_sessions   Boxing 07/12 (21 phút vùng 4–5) kết thúc 19:29, ngủ 00:21 → cách 4,9 giờ → 0   đạt
vo2max               54,5 (13/12); 16/11 51,7 → Δ 2,8 ≥ 0,5 → trend up
→ tổng kết tuần: zoneGuidance vo2max_due, focusZone 5
→ tin: "Z2 54/180 phút: chưa đạt" … "VO2max 54,5 (đang tăng)"
Bản sáng xanh chưa có buổi VO2max, giờ nên đi ngủ 22:30 → 4 × 4 vùng 5, "Kết thúc trước 19:30 để không ảnh hưởng giấc ngủ"
```

Sai số cho phép trong test: Hồi phục ±0,5 điểm, Strain ±0,05, phút ±1.

## 14. Changelog

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| 1.0.0 | 14/11/2026 | Bản đầu. Hợp đồng đầu vào đã khớp dữ liệu Garmin thật (30 ngày); nhiệt độ da và chuỗi stress theo giờ không có nên các luật liên quan dùng phương án thay thế. Hằng số chưa hiệu chỉnh. |
| 1.1.0 | 22/11/2026 | Thêm Căng thẳng tự tính (mục 16) và Năng lượng tự tính (mục 17) từ chuỗi nhịp tim 2 phút, thay cho việc chỉ hiển thị số của Garmin; luật 10.6 dùng hai điểm mới. Tuổi Kinetiq (mục 15) thêm phân rã theo yếu tố, năm nhóm, mức tin cậy, tính lại mỗi thứ Hai và ba yếu tố lối sống. Lý do: đối chiếu với Bevel (Stress, Energy Bank, Biological Age). Chưa có code nào chạy 1.0.0 nên không cần tính lại lịch sử. Hằng số của hai mục mới chưa hiệu chỉnh. |
| 1.1.0 (làm rõ) | 10/12/2026 | PATCH tài liệu, không tăng `algo_version`: thêm mục 3.2 Ca biên (đêm thiếu dữ liệu, ngủ trưa, ca đêm, lệch múi giờ khi đi xa, đổi thiết bị), mỗi ca có quy tắc, ví dụ giờ Việt Nam, điểm được tính và nhãn hiển thị; nêu hạn chế v1 (gắn ngày theo `Asia/Ho_Chi_Minh` khi đi xa, theo giấc ngủ chính Garmin chọn) và chỗ lệch với code hiện có. Thêm hai quy tắc hiển thị chờ chủ dự án duyệt: dải xếp trên giá trị đã làm tròn (mục 2.5) và ranh giới mức Strain (mục 6.3). Không đổi tham số mục 11, không đổi điểm số đã tính. |
| 1.1.0 (làm rõ) | 11/12/2026 | Chủ dự án quyết các điểm của checklist duyệt. Giấc ngủ chính là giấc Garmin chọn, gắn vào ngày dậy giờ Việt Nam, bỏ điều kiện khung 03:00–14:00; mốc 04:00 chỉ dùng khi không có dòng `sleeps` (mục 2.1, 3.2). Strain ngày D cắt ở giờ đi ngủ đêm D (`sleep_start` của ngày D + 1), không có thì 04:00 ngày D + 1. HRmax theo `heart-rate-zones`, dự phòng `208 − 0,7 × tuổi` rồi nhịp cao nhất 28 ngày, không dùng nhịp cao nhất trong ngày (mục 3, 6.1). Duyệt dải theo số đã làm tròn (2.5), ranh giới mức Strain (6.3), biên ACWR (7). Không tăng `algo_version` vì chưa có điểm nào được lưu ở bất kỳ phiên bản nào, nên không có lịch sử cần tính lại. |
| 1.2.0 | 12/12/2026 | MINOR: hạ ngưỡng TRIMP của Strain từ x ≥ 0,30 xuống x ≥ 0,20 (mục 6.2, 11). Lý do: ngưỡng 0,30 nằm khoảng 93 bpm nên đi bộ và việc nhà cho 0, ngày không tập có Strain trung vị 0,5, dưới mục tiêu 2–6 của mục 12.3. Backtest 84 ngày dữ liệu thật: ngày không tập trung vị 4,8, ngày có tập 11,5; test vector mục 13 không đổi. Tính lại toàn bộ lịch sử. Ngưỡng vận động của Căng thẳng (16.1) và Năng lượng (17.1) tạm giữ 0,30, xem lại khi làm epic Căng thẳng. |
| 1.2.0 (làm rõ) | 13/12/2026 | PATCH tài liệu, không tăng `algo_version`: §10.5 bỏ hạn cà phê và hạn ăn tối, thêm luật mục tiêu phút cường độ tuần của Garmin (tuần Thứ Hai–Chủ nhật, vừa + 2 × mạnh, buổi bù vùng 2, dải đỏ/ốm/cảnh báo chỉ báo phần thiếu, đã đạt thì không hiện dòng) kèm test vector ở mục 13. Theo mục 12.1, lý do không tăng: khuyến nghị được tính khi đọc, không lưu trong `scores`, và công thức Hồi phục, Giấc ngủ, Strain không đổi nên không có điểm lịch sử nào cần tính lại. |
| 1.2.0 (làm rõ) | 13/12/2026 | Chủ dự án duyệt phần Căng thẳng của đề xuất 1.3.0: giữ nguyên làm mượt 10 phút, x0 0,04, x1 0,26, ngưỡng vận động 0,30, và ngưỡng vận động là tham số riêng `STRESS.motionReserve`, tách hẳn ngưỡng TRIMP 0,20 của Strain (mục 11, 16.1, 17.1). Mục 16.2 ghi rõ cách cài đặt (dải theo S chưa làm tròn, `stress.max`, `stress.series`, thời gian không đo). Công thức và số đã tính không đổi, nên chưa đổi `algo_version`; số này đổi khi gộp 1.3.0. Hai phần còn lại của đề xuất 1.3.0 (mục 19, 20) vẫn theo dòng dưới. |
| 1.4.0 (Trạng thái tập luyện đã áp) | 13/12/2026 | MINOR. Chủ dự án duyệt mục 19 với ba lựa chọn: tải là Training Load Garmin từng buổi (thiếu thì TRIMP buổi), nhãn hiển thị đổi sau 2 ngày giữ nhãn mới, bỏ Peaking và Strained. `ALGO_VERSION` lên `1.4.0`. Lý do theo 12.1: lưu thêm loại điểm `training_status` là "thêm thành phần tuỳ chọn" (MINOR, cùng cách đánh số với các loại điểm thêm trước đó), nên phải tính lại toàn bộ lịch sử để một biểu đồ không trộn hai phiên bản. Công thức Hồi phục, Giấc ngủ, Strain không đổi. Thêm cột `daily_metrics.hrv_status` (HRV Status Garmin) và loại điểm `training_status` (migration `0020`), endpoint `GET /api/training-status/:date`. Làm rõ 19.1 và 19.3: chuỗi tải tối đa 112 ngày trước D, tải ngày cộng mọi buổi, quy tắc ổn định "Chưa đủ dữ liệu" đi qua ngay, phát lại 14 ngày. Điều tra ACWR đã lưu của Strain lệch ACWR tính từ cả lịch sử tới 0,144: do `scoreDay` dựng chuỗi chỉ từ 32 ngày gần nhất, ghi ở `plans/reports/acwr-drift-261213.md`, chưa sửa vì sửa sẽ đổi khoảng Strain mục tiêu (chờ chủ dự án). |
| 1.5.0 (Sẵn sàng tập đã áp) | 13/12/2026 | MINOR. Chủ dự án duyệt mục 20: thời gian hồi phục theo tải buổi (0,4 giờ/điểm, tối đa 72 giờ/buổi), bốn dải 80/60/40, trọng số Hồi phục 0,30 · thời gian hồi phục 0,25 · tải ACWR 0,15 · Sleep Score 0,10 · nợ ngủ 0,10 · căng thẳng hôm qua 0,10, cần Hồi phục và ít nhất 4 thành phần, ngủ trưa không loại ở v1. `ALGO_VERSION` lên `1.5.0`. Lý do theo 12.1: lưu thêm loại điểm `readiness` là "thêm thành phần tuỳ chọn" (MINOR, cùng cách đánh số với `training_status` ở 1.4.0), nên phải tính lại toàn bộ lịch sử để một biểu đồ không trộn hai phiên bản. Công thức Hồi phục, Giấc ngủ, Strain, Căng thẳng, Trạng thái tập luyện không đổi. Thêm loại điểm `readiness` (migration `0020`), endpoint `GET /api/readiness/:date`, thẻ ở đầu trang `/chi-so/tap-luyen`. Làm rõ 20.2, 20.3, 20.8: ACWR là kết quả cuối ngày D − 1 của chuỗi tải 112 ngày của Trạng thái tập luyện (19.1), không phải ACWR của Strain (mục 7, chỉ dựng từ 32 ngày nên lệch tới 0,144, xem `plans/reports/acwr-drift-261213.md`); thành phần tải bỏ khi chuỗi tải trước D dưới 28 ngày; căng thẳng hôm qua lấy từ điểm `stress` đã lưu cùng `algo_version` (độ phủ nhịp tim ≥ 60%, nền cần ≥ 7 ngày), `recomputeScores` đưa điểm vừa tính của ngày trước vào nền ngày sau trong cùng lần chạy; mốc thức dậy là giờ dậy của giấc ngủ chính, không có thì 04:00 giờ Việt Nam. Chưa có dữ liệu cảm nhận năng lượng 1–5 trong app (nhật ký mới là trang giới thiệu) nên mọi điểm mang cờ `readiness_uncalibrated` và nhãn "Tạm tính". Tính lại 86 ngày của `kinetiq_e3_real` (19/09–13/12/2026): 71 ngày có điểm; số liệu và đối chiếu backtest ở `plans/261213-1020-stress-training-readiness/evidence/readiness-84d.txt`. Cùng đợt sửa lời giải thích Trạng thái tập luyện: ACWR làm tròn hai chữ số bằng đúng ngưỡng so sánh thì hiện ba chữ số. |
| 1.6.0 (ACWR của Strain theo chuỗi liền) | 13/12/2026 | MINOR. Chủ dự án duyệt sửa ACWR của Strain theo mục 2.3 và 7: chuỗi TRIMP dựng liền từ ngày có dữ liệu đầu tiên nhưng không quá 112 ngày trước D, mỗi ngày dùng TRIMP cả ngày với nền đầy đủ của chính ngày đó (như chuỗi tải của Trạng thái tập luyện, 19.1), thay cho chuỗi dựng lại từ cửa sổ 32 ngày của `scoreDay` (nguyên nhân lệch tới 0,144 từ 21/10, xem `plans/reports/acwr-drift-261213.md`). `ALGO_VERSION` lên `1.6.0`. Lý do theo 12.1: đổi số ACWR (`strain.components.load`) và kéo theo Strain mục tiêu, luật khuyến nghị là đổi tham số tính toán (MINOR), nên tính lại toàn bộ lịch sử. Điểm Strain, Hồi phục, Giấc ngủ, Căng thẳng, Trạng thái tập luyện và Sẵn sàng tập của 86 ngày thật không đổi (so 1.5.0 với 1.6.0). Bằng chứng và số liệu: `plans/reports/acwr-fix-261213.md`. |
| 1.7.0 (gộp với bản có Căng thẳng tự tính) | 13/12/2026 | MINOR. Nhánh Trạng thái tập luyện, Sẵn sàng tập và nhánh có Căng thẳng, Năng lượng tự tính (mục 16, 17, `algo_version` 1.2.0 trên `main`) được gộp. Mục 16 giữ đúng một bản, của `main`: Căng thẳng lưu ở `derived_days` (`kind = 'stress'`, `summary.avg`), không phải loại điểm của `scores`, nhịp nghỉ nền dưới 7 ngày dùng `profile.hr_rest_used` (gắn nhãn Tạm tính), ngưỡng vận động `STRESS.motionReserve` 0,30 tách khỏi ngưỡng TRIMP 0,20 của Strain. Bản Căng thẳng trùng lặp của nhánh (loại điểm `stress`, `GET /api/stress/:date`, trang `/chi-so/cang-thang`) bị bỏ. Thành phần "căng thẳng hôm qua" của Sẵn sàng tập (20.2) đọc `StressDay.avg` của ngày D − 1 từ `derived_days`; ngữ nghĩa không đổi. `scores.kind` còn năm loại: `recovery`, `sleep`, `strain`, `training_status`, `readiness` (migration `0020`). `ALGO_VERSION` lên `1.7.0` theo 12.1: số mới hơn cả `1.2.0` của `main` lẫn `1.6.0` của nhánh, đổi nguồn của một thành phần Sẵn sàng tập nên phải tính lại lịch sử để dòng cũ không trộn trên một biểu đồ. |
| 1.8.0 (ngày ốm theo nhật ký) | 14/12/2026 | MINOR. Chủ dự án duyệt: mục nhật ký "Ốm / mệt" của ngày D làm D là ngày ốm. D không vào nền 28 ngày (mục 2, cả nền nhịp nghỉ của chuỗi TRIMP dài 19.1, nền của màn chỉ số và nền `μ_rhr` của Căng thẳng 16.1, Năng lượng 17), Hồi phục D có trần 50 với cờ `cap_journal_sick` (4.3), Strain mục tiêu D có trần 8 (6.5), khuyến nghị D có driver `illness` cùng mức ưu tiên với dấu hiệu sắp ốm (10.1 mục 2): nghỉ hoàn toàn, Strain mục tiêu ≤ 8 (10.2), tiêu đề `Bạn ghi ốm / mệt trong nhật ký: nên nghỉ` (không nói "hôm nay" vì Today xem được cả ngày cũ). `ALGO_VERSION` lên `1.8.0`. Lý do theo 12.1: nhật ký ốm là đầu vào tuỳ chọn mới làm đổi kết quả khi có dữ liệu ("thêm thành phần tuỳ chọn", MINOR), nên tính lại toàn bộ lịch sử để một biểu đồ không trộn hai phiên bản. Không có nhật ký thì điểm và khuyến nghị y hệt 1.7.0 (test so sánh cùng đầu vào có và không có tập ngày ốm rỗng). Ghi hoặc bỏ mục ốm của một ngày (trong cửa sổ ghi 60 ngày) thì xếp tính lại điểm, Căng thẳng và Năng lượng từ ngày đó tới hôm nay, ít nhất 28 ngày: ngày ốm D đổi nền của D + 1 … D + 28, nên D cũ hơn 28 ngày vẫn phải tính lại cả khoảng. |
| 1.8.0 (làm rõ) | 15/12/2026 | PATCH tài liệu, không tăng `algo_version`: chủ dự án duyệt lời khuyên theo khung giờ và tác động thói quen. §9 đưa `rhr_very_high`, `spo2_low` vào hợp đồng cảnh báo (đơn vị `pct` cho SpO2) và thêm cảnh báo chủ động; §10.1 mục 3 trỏ tới bảng quy tắc an toàn; §10.7 ghi thói quen được xét (bỏ mục riêng tư, `sick`, `scale`, `note`), nhóm "Không" chỉ gồm ngày đã ghi, ba trạng thái `insufficient`, `unclear`, `clear` và chuỗi cấm nói nhân quả; thêm §10.8 (ba khung giờ sáng 07:00, bài tập 16:00, tổng kết 21:00), §10.9 (hồ sơ an toàn `agent_profiles` và bảng quy tắc, cần người có chuyên môn y tế duyệt trước khi mở cho người ngoài gia đình), §10.10 (tổng kết tuần, cảnh báo chủ động). Lý do không tăng theo 12.1: công thức Hồi phục, Giấc ngủ, Strain, Căng thẳng, Năng lượng, Trạng thái tập luyện, Sẵn sàng tập và tham số mục 11 không đổi, không điểm nào lưu ở `scores` hay `derived_days` đổi; lời khuyên, tác động thói quen và tổng kết tuần được tính từ điểm đã lưu và lưu ở bảng riêng (`recommendations`, `weekly_summaries`, `proactive_alerts`, migration `0023`) kèm `algo_version` của điểm dùng để tính, nên không có lịch sử điểm cần tính lại. Khi luật `rhr_very_high`, `spo2_low` được cài vào `recommend()`, chúng chỉ thêm cảnh báo và đổi lời khuyên của ngày có cảnh báo, không đổi điểm. |
| 1.8.0 (làm rõ) | 16/12/2026 | PATCH, không tăng `algo_version`: phút cường độ tuần (§10.5) tính từ giây vùng 2–5 của buổi tập thay cho `intensityMinutes` của Garmin (không còn nhân đôi phút mạnh), mục tiêu là `profiles.weekly_intensity_goal_min` (mặc định 150 thay cho 300 của Garmin); thêm §10.5a phân bố vùng tim theo mục tiêu thể lực (`maintain`, `improve`, `biohack`) quyết định buổi chính của ngày xanh và câu khuyên vùng ở tổng kết tuần; tổng kết tối có phút theo vùng của ngày và từng buổi. Lý do không tăng theo 12.1: khuyến nghị tính khi đọc, không lưu trong `scores`, công thức điểm không đổi nên không có điểm lịch sử cần tính lại. |
| 1.8.0 (làm rõ) | 16/12/2026 | PATCH, không tăng `algo_version`: chủ dự án duyệt tách ba mục tiêu thể lực (§10.5a). Biohacking đo bằng bảng kiểm liều tập tuần (phút vùng 2 Garmin, buổi vùng 2 dài, buổi VO2max, buổi sức mạnh, buổi nặng sát giờ ngủ) và xu hướng VO2 max, chọn vùng theo bảng kiểm (`vo2max_due`, rồi `base_deficit`, rồi `balanced`) sau luật an toàn; Tăng cường thêm `build_load` khi ACWR < 0,8; Duy trì và Tăng cường có bảng kiểm phút cường độ và buổi sức mạnh. Buổi 4 × 4 ghi khởi động 10 phút, nghỉ vùng 1–2 và giờ kết thúc trước giờ ngủ − 3 giờ; nhắc buổi sức mạnh còn thiếu khi tuần còn ≤ 3 ngày. `facts.checklist`, `WeeklySummary.checklist` là trường tuỳ chọn. Gắng sức ngắn trong ngày (VILPA) để sau. Lý do không tăng theo 12.1: khuyến nghị và tổng kết tuần tính từ dữ liệu đã lưu, không đổi điểm nào ở `scores`. |
| 1.8.0 (AI soạn buổi tập) | 31/12/2026 | PATCH, không tăng `algo_version` vì điểm số và kê bài của luật không đổi: chủ dự án quyết để AI tự viết nhận định, buổi tập và lưu ý an toàn trong giới hạn hồ sơ an toàn (§10.8). |

## 15. Tuổi Kinetiq và tốc độ lão hoá (giai đoạn 6)

Chỉ tính khi có ≥ 90 ngày dữ liệu. Mang tính tạo động lực, không phải tuổi sinh học đo bằng xét
nghiệm.

**Cách quy đổi**: nguy cơ tử vong ở người trưởng thành tăng khoảng 9% mỗi năm tuổi (luật Gompertz,
gấp đôi sau khoảng 8 năm). Một hành vi có tỷ số nguy cơ HR so với mức tham chiếu được quy đổi thành
`Δ năm = ln(HR) / ln(1,09)`.

| Chỉ số (trung bình 90 ngày) | Tham chiếu (Δ = 0) | Quy đổi | Trần Δ | Bằng chứng |
|---|---|---|---|---|
| VO2 max | Trung vị theo tuổi, giới: nam `48 − 0,40·(tuổi − 25)`, nữ `38 − 0,35·(tuổi − 25)` | HR = 0,87 cho mỗi 3,5 ml/kg/phút trên tham chiếu → −1,6 năm | ±4 | Kodama 2009; Kaminsky (FRIEND) |
| Bước chân/ngày | 7.000 | −0,84 năm mỗi 1.000 bước (HR 0,93), tính trong 2.000–12.000 | ±2 | Paluch 2022 |
| Thời gian ngủ | 7–9 giờ | +0,7 năm mỗi giờ dưới 7; +0,6 năm mỗi giờ trên 9 | +2 | Cappuccio 2010 |
| Độ đều giấc ngủ | 75 | `Δ = 0,03 × (75 − độ đều)` | ±1,5 | Windred 2024 |
| Nhịp tim nghỉ | 60 | +1,8 năm mỗi 10 nhịp/phút trên 60 (HR 1,17) | ±2 | Zhang 2016 |
| Phút vận động ≥ vùng 2/tuần | 150 | HR nội suy: 0 phút = 1,0; 150 = 0,69; ≥ 450 = 0,61; `Δ = (ln HR − ln 0,69) / ln 1,09` | +2,5 / −1,5 | Arem 2015 |
| Tập sức mạnh/tuần | 60 phút | 0 phút → +1,5 năm, nội suy tuyến tính tới 60 phút | +1,5 | Momma 2022 |

```
Tuổi Kinetiq = tuổi thật + clamp(Σ Δᵢ, −10, +10)                       làm tròn 0,1
Tốc độ lão hoá = clamp(1 + độ dốc hồi quy tuyến tính của Σ Δᵢ theo năm trong 180 ngày, 0, 3)
```

Tốc độ lão hoá chỉ hiện khi có ≥ 180 ngày. 1,0× là già đúng theo lịch; 0,8× nghĩa là thói quen 6 tháng
qua đang làm chậm lại.

### 15.1 Phân rã theo yếu tố và nhóm

Màn Tuổi Kinetiq hiện từng `Δᵢ` (làm tròn 0,1 năm, có dấu) để người dùng thấy điều gì đang cộng hay
trừ tuổi, ví dụ "Bước chân 9.200/ngày: −1,8 năm", "Ngủ 6g20p: +0,5 năm". Các yếu tố gom thành năm
nhóm; mỗi nhóm hiện tổng `Δ` của nhóm.

| Nhóm | Yếu tố |
|---|---|
| Giấc ngủ | Thời gian ngủ, độ đều giấc ngủ |
| Vận động | Bước chân/ngày, phút vận động ≥ vùng 2/tuần, tập sức mạnh/tuần |
| Thể lực | VO2 max, nhịp tim nghỉ |
| Lối sống | Rượu bia, hút thuốc, BMI (mục 15.2) |
| Xét nghiệm và số đo | Huyết áp, mỡ máu, đường huyết (mục 15.2, chưa có tham số) |

Yếu tố không có dữ liệu: `Δ = 0`, hiện "Chưa có dữ liệu", và làm giảm mức tin cậy (mục 15.4).

### 15.2 Yếu tố lối sống, xét nghiệm và số đo

Nguồn: nhật ký và số đo người dùng nhập. Quy đổi theo cùng cách ở đầu mục 15.

| Yếu tố | Đầu vào | Quy đổi | Trần Δ | Bằng chứng |
|---|---|---|---|---|
| Rượu bia | Gam cồn/tuần, trung bình 90 ngày (1 đơn vị = 10 g) | ≤ 100 g: 0; 100–200 g: +0,5 năm; 200–350 g: +1,5 năm; > 350 g: +4 năm | +4 | Wood 2018 |
| Hút thuốc | Hồ sơ: chưa từng, đã bỏ (số năm), đang hút | Đang hút: +6 năm; đã bỏ dưới 5 năm: +3; đã bỏ 5–15 năm: +1,5; đã bỏ trên 15 năm hoặc chưa từng: 0 | +6 | Jha 2013 |
| BMI | Cân nặng mới nhất trong 90 ngày, chiều cao trong hồ sơ | Tham chiếu 20–25: 0. Trên 25: HR 1,39 cho mỗi 5 kg/m² → +3,8 năm mỗi 5 đơn vị. Dưới 18,5: +1,5 năm | +4 | Global BMI Mortality Collaboration 2016 |

Ba mức của hút thuốc là giá trị rút gọn từ mức mất khoảng 10 năm tuổi thọ ở người đang hút, đã kẹp
theo trần chung; cần người có chuyên môn y tế duyệt trước khi hiển thị.

**Huyết áp, mỡ máu, đường huyết**: bảng yếu tố đã có chỗ cho ba chỉ số này nhưng **chưa có tham số**.
Không hiển thị `Δ` của chúng cho tới khi tham số được người có chuyên môn y tế duyệt và ghi vào bảng
trên (đổi MINOR). Trong lúc chờ, màn hình chỉ hiện giá trị mới nhất và ngày đo.

### 15.3 Chu kỳ tính lại

Tuổi Kinetiq tính lại mỗi thứ Hai lúc 03:00 từ trung bình 90 ngày và giữ nguyên trong tuần, để con
số không nhảy theo từng ngày. Bevel dùng trung bình một tháng; Kinetiq giữ 90 ngày vì các tỷ số nguy
cơ ở trên đo thói quen dài hạn. Màn hình ghi "Cập nhật thứ Hai, 16/11/2026".

### 15.4 Mức tin cậy

```
độ phủ  = số yếu tố có đủ dữ liệu / tổng số yếu tố có tham số
          (yếu tố từ Garmin: ≥ 60 ngày hợp lệ trong 90 ngày;
           cân nặng: đo trong 90 ngày; rượu bia: ≥ 30 ngày có ghi nhật ký trong 90 ngày;
           hút thuốc: đã khai trong hồ sơ)
Cao: độ phủ ≥ 0,8      Vừa: 0,5 ≤ độ phủ < 0,8      Thấp: độ phủ < 0,5
```

Mức "Thấp" vẫn hiện Tuổi Kinetiq nhưng kèm dòng "Cần thêm dữ liệu để ước tính sát hơn" và danh sách
yếu tố còn thiếu.

## 16. Căng thẳng (0–100)

Ước tính căng thẳng sinh lý trong lúc thức từ nhịp tim, không phải căng thẳng cảm xúc. Thang và dải
đặt giống Garmin để đối chiếu trực tiếp. Điểm cao nghĩa là nhịp tim đang cao hơn nhiều so với nhịp
nghỉ nền trong khi không tập luyện.

**Giới hạn của v1**: gói Personal không trả HRV trong ngày và không trả số bước theo khung giờ, nên
công thức chỉ dùng nhịp tim 2 phút một mẫu và không tách được "đang đi lại nhẹ" khỏi "đang căng
thẳng". Giao diện luôn ghi "Ước tính từ nhịp tim".

### 16.1 Điểm theo từng mẫu

```
hr_s(t)  = trung vị của 5 mẫu hr.samples quanh t (10 phút), bỏ mẫu không hợp lệ theo 3.1
x(t)     = (hr_s(t) − μ_rhr) / (hr_max − μ_rhr)          μ_rhr: nền nhịp nghỉ 28 ngày (2.2)
loại mẫu = t nằm trong giấc ngủ chính hoặc ngủ trưa
         | t nằm trong một hoạt động đã ghi, hoặc trong 30 phút sau khi hoạt động kết thúc
         | x(t) ≥ 0,30                                    (xếp vào "vận động", không tính stress)
S(t)     = 100 × clamp((x(t) − 0,04) / (0,26 − 0,04), 0, 1)
```

Ngưỡng 0,30 từng trùng ngưỡng TRIMP ở 6.2, nên một mẫu hoặc được tính Strain, hoặc được tính Căng thẳng,
không bao giờ cả hai. Từ 1.2.0 ngưỡng TRIMP là 0,20, còn ngưỡng vận động của Căng thẳng **tạm giữ 0,30**:
mẫu có x trong [0,20; 0,30) vừa được tính Strain vừa được tính Căng thẳng. Xem lại ngưỡng này khi làm
epic Căng thẳng; mục 16 không đổi công thức ở bản 1.2.0. Căng thẳng khi ngủ tính cùng công thức trên các mẫu trong giấc ngủ chính và báo
riêng (`stress.sleep_avg`), không gộp vào điểm ngày.

### 16.2 Dải và kết quả theo ngày

| Dải | S | Màu |
|---|---|---|
| Nghỉ | 0–25 | xanh dương |
| Thấp | 26–50 | vàng nhạt |
| Vừa | 51–75 | cam |
| Cao | 76–100 | đỏ cam |

```
stress.avg        = trung bình S(t) của các mẫu được tính trong ngày sinh lý
stress.max        = trung bình trượt 30 phút lớn nhất
stress.duration.* = số mẫu mỗi dải × 2 phút; thêm "vận động" và "không đo"
stress.series     = S(t) lưu theo ngày để vẽ đường trong ngày
```

- Độ phủ: mẫu nhịp tim phủ dưới 60% giờ thức thì vẫn tính, gắn nhãn "Thiếu dữ liệu đeo".
- Nền cá nhân của `stress.avg` theo 2.2; giai đoạn hiệu chỉnh cũng theo 2.2.
- `μ_rhr` chưa có (n < 7): dùng `profile.hr_rest_used`, gắn nhãn "Tạm tính".
- Stress của Garmin (`stress.avg`, thời gian theo mức) hiển thị phụ, không làm đầu vào.

## 17. Năng lượng (0–100)

Mức năng lượng còn lại trong ngày: giấc ngủ và lúc nghỉ nạp vào, lúc thức, căng thẳng và vận động
rút ra. Số dư mang sang ngày sau, không đặt lại mỗi sáng. Tính cùng bước 2 phút với mục 16.

### 17.1 Công thức

```
R        = điểm Hồi phục của ngày sinh lý chứa giấc ngủ đó (chưa có thì dùng 50)
nạp_ngủ  = (80 / nhu cầu ngủ tính bằng giờ) × (0,5 + 0,5 × R/100)        điểm/giờ

Với mỗi bước dt = 2 phút (1/30 giờ):
  đang ngủ giấc chính            ΔE = + nạp_ngủ × dt
  đang ngủ trưa                  ΔE = + 0,5 × nạp_ngủ × dt
  thức, S(t) ≤ 25 liên tục ≥ 20 phút   ΔE = + 1,5 × dt
  thức, mẫu được tính stress     ΔE = − (2,0 + 4,0 × S(t)/100) × dt
  vận động (x ≥ 0,30 hoặc trong hoạt động)   ΔE = − (2,0 + 20 × x(t)) × dt
  không có mẫu nhịp tim          ΔE = − 2,0 × dt      (đánh dấu "ước tính")

E(t) = clamp(E(t − dt) + ΔE, 5, 100)
```

Ngưỡng vận động 0,30 ở đây và ở 16.1 là tham số riêng của Căng thẳng và Năng lượng (`STRESS.motionReserve`),
tách khỏi ngưỡng TRIMP của Strain đã hạ xuống 0,20 từ 1.2.0 (mục 6.2). Chủ dự án duyệt giữ 0,30 ngày
13/12/2026 (xem 16.1). Công thức mục 17 không đổi.

- Khởi tạo: ngày đầu tiên có dữ liệu đặt `E = 50`. Ba ngày đầu gắn nhãn "Đang hiệu chỉnh".
- Giấc ngủ chính không hợp lệ theo 3.1 vẫn nạp theo thời gian ngủ thực với `R = 50`.
- Thiếu dữ liệu quá 24 giờ liên tục: đặt lại `E = 50` và hiệu chỉnh lại ba ngày.

### 17.2 Kết quả theo ngày

```
energy.at_wake   = E tại sleep.end              energy.at_bed    = E tại sleep.start kế tiếp
energy.min       = E nhỏ nhất lúc thức          energy.charged   = tổng ΔE dương trong ngày sinh lý
energy.drained   = tổng |ΔE âm|                 energy.series    = E(t) lấy mẫu 10 phút để vẽ
```

| Dải | E | Nhãn |
|---|---|---|
| Đầy | 76–100 | "Dồi dào" |
| Khá | 51–75 | "Ổn" |
| Thấp | 26–50 | "Đang cạn" |
| Cạn | 5–25 | "Cần nghỉ" |

Body Battery của Garmin (cao nhất, thấp nhất, nạp, tiêu, sự kiện) hiển thị phụ để đối chiếu và là
thước đo hiệu chỉnh ở 12.3, không làm đầu vào.

### 17.3 Test vector

Cùng người dùng mẫu ở mục 13 (HRmax 184, nền nhịp nghỉ 54, nên dự trữ nhịp tim là 130).

```
Căng thẳng:
  hr_s = 62  →  x = 8/130  = 0,0615  →  S = 100 × (0,0615 − 0,04)/0,22 = 9,8   → 10, dải Nghỉ
  hr_s = 78  →  x = 24/130 = 0,1846  →  S = 100 × (0,1846 − 0,04)/0,22 = 65,7  → 66, dải Vừa
  hr_s = 95  →  x = 41/130 = 0,3154  ≥ 0,30  →  vận động, không tính stress

Năng lượng (nhu cầu ngủ 7g45p = 7,75 giờ, Hồi phục 72%, E lúc đi ngủ = 30,0):
  nạp_ngủ = (80/7,75) × (0,5 + 0,36) = 8,877 điểm/giờ
  ngủ 7,2 giờ              +63,9   →  93,9   (energy.at_wake = 94)
  thức 10 giờ, S = 40      −(2,0 + 1,6) × 10 = −36,0   →  57,9
  chạy 1 giờ, x = 0,60     −(2,0 + 12,0) × 1 = −14,0   →  43,9
  thức 5 giờ, S = 30       −(2,0 + 1,2) × 5  = −16,0   →  27,9
  nghỉ 0,8 giờ, S = 20     +1,5 × 0,8        = +1,2    →  29,1   (energy.at_bed = 29)
  energy.charged = 65,1    energy.drained = 66,0    energy.min = 27,9
```

## 18. Tài liệu tham khảo

- Wood AM và cs. (2018). Risk thresholds for alcohol consumption: combined analysis of 599 912 current drinkers. *Lancet*.
- Jha P và cs. (2013). 21st-century hazards of smoking and benefits of cessation in the United States. *N Engl J Med*.
- Global BMI Mortality Collaboration (2016). Body-mass index and all-cause mortality: individual-participant-data meta-analysis of 239 prospective studies. *Lancet*.
- Bevel Help Center, Key Bevel Terms: https://help.bevel.health/en/articles/11251073
- Bevel Help Center, Understanding Biomarkers: https://help.bevel.health/en/articles/11586433

- Plews DJ và cs. (2013). Training adaptation and heart rate variability in elite endurance athletes. *Sports Med*.
- Buchheit M. (2014). Monitoring training status with HR measures. *Front Physiol*.
- Banister EW (1991). Modeling elite athletic performance; Morton RH và cs. (1990) TRIMP.
- Williams S và cs. (2017). Better way to determine the acute:chronic workload ratio? *Br J Sports Med*.
- Impellizzeri FM và cs. (2020). Acute:chronic workload ratio: conceptual issues. *Int J Sports Physiol Perform*.
- Foster C. (1998). Monitoring training in athletes with reference to overtraining syndrome. *Med Sci Sports Exerc*.
- Tanaka H và cs. (2001). Age-predicted maximal heart rate revisited. *J Am Coll Cardiol*.
- Karvonen MJ và cs. (1957). The effects of training on heart rate. *Ann Med Exp Biol Fenn*.
- Hirshkowitz M và cs. (2015). National Sleep Foundation's sleep time duration recommendations. *Sleep Health*.
- Watson NF và cs. (2015). Recommended amount of sleep for a healthy adult (AASM/SRS). *Sleep*.
- Phillips AJK và cs. (2017). Irregular sleep/wake patterns… (Sleep Regularity Index). *Sci Rep*.
- Windred DP và cs. (2024). Sleep regularity is a stronger predictor of mortality risk than sleep duration. *Sleep*.
- Cappuccio FP và cs. (2010). Sleep duration and all-cause mortality: meta-analysis. *Sleep*.
- Drake C và cs. (2013). Caffeine effects on sleep taken 0, 3, or 6 hours before going to bed. *J Clin Sleep Med*.
- Kodama S và cs. (2009). Cardiorespiratory fitness as a quantitative predictor of all-cause mortality. *JAMA*.
- Kaminsky LA và cs. Reference standards for cardiorespiratory fitness (FRIEND registry). *Mayo Clin Proc*.
- Paluch AE và cs. (2022). Daily steps and all-cause mortality: meta-analysis of 15 cohorts. *Lancet Public Health*.
- Zhang D và cs. (2016). Resting heart rate and all-cause and cardiovascular mortality. *CMAJ*.
- Arem H và cs. (2015). Leisure time physical activity and mortality. *JAMA Intern Med*.
- Momma H và cs. (2022). Muscle-strengthening activities and mortality: meta-analysis. *Br J Sports Med*.
- WHOOP 101: https://developer.whoop.com/docs/whoop-101

Nguồn cho mục 19 và 20 (áp dụng ở 1.4.0 và 1.5.0). Garmin không công bố công thức hay trọng số của hai chỉ số này; chỉ
tên nhãn, danh sách đầu vào và dải điểm dưới đây là thông tin công khai, mọi ngưỡng và trọng số còn lại là lựa chọn của Kinetiq.

- Garmin, *Training Status Levels* (hướng dẫn sử dụng đồng hồ, chín mức: No Status, Detraining, Recovery, Maintaining, Productive, Peaking, Overreaching, Unproductive, Strained; không nêu ngưỡng số): https://www8.garmin.com/manuals/webhelp/GUID-BD965919-30AA-4EB5-95D7-A899658C50EB/EN-US/GUID-6F81BF5B-B49A-4506-95E2-0F4A04D8B319.html
- Garmin, *Training Status* (đầu vào: VO2 max, Acute Load, HRV Status; cần nhiều hoạt động trong hai tuần): https://www8.garmin.com/manuals-apac/webhelp/forerunner265series/EN-SG/GUID-6A5D6D66-1F75-45B3-9E37-3AA5C189148F-8221.html
- Garmin, *Training Readiness* (sáu yếu tố: Sleep Score đêm qua, Recovery Time, HRV Status, Acute Load, lịch sử ngủ 3 đêm, lịch sử stress 3 ngày; năm dải Prime 95–100, High 75–94, Moderate 50–74, Low 25–49, Poor 1–24; không nêu trọng số): https://www8.garmin.com/manuals/webhelp/GUID-31D23DBB-57C2-4DF7-A0C9-8D1A00AB4BE7/EN-US/GUID-C21BE0C8-A08E-4DA1-B6C6-2E0E2DDDB372.html
- Banister EW và cs. (1975, 1991). Mô hình tải tích luỹ và mệt mỏi (fitness–fatigue), nền của TRIMP và của EWMA tải; xem mục 7.
- Gabbett TJ. (2016). The training–injury prevention paradox. *Br J Sports Med*. Vùng tải 0,8–1,3 và vùng nguy cơ trên 1,5 của ACWR.
- Williams S và cs. (2017) và Impellizzeri FM và cs. (2020), đã nêu ở trên: ACWR dạng EWMA và giới hạn của nó; vì thế mục 19 chỉ dùng ACWR để gắn nhãn, không dự báo chấn thương.

## 19. Trạng thái tập luyện

**Đã duyệt 13/12/2026, áp dụng từ `algo_version` 1.4.0.** Chủ dự án chọn: nguồn tải là Training Load Garmin từng
buổi (buổi thiếu số dùng TRIMP buổi), nhãn hiển thị chỉ đổi khi kết quả thô giữ **2 ngày liên tiếp**, bỏ Peaking và
Strained. Mục 3 nói Training Load của Garmin "không dùng làm đầu vào công thức"; mục này là ngoại lệ có chủ đích,
chỉ cho Trạng thái tập luyện, vì Garmin xếp trạng thái theo chính con số đó.

Nhãn cho biết tải tập hiện tại đang làm gì với thể lực: tăng, giữ, hồi phục hay quá sức. Tên nhãn và ý nghĩa
theo mô tả công khai của Garmin (*Training Status*); gói Personal không trả số của Garmin nên **không có số
để đối chiếu** (danh mục dữ liệu mục 11). Mọi ngưỡng ở đây là lựa chọn của Kinetiq. Giao diện luôn ghi "Ước
tính từ tải tập, VO2 max và HRV", không gọi là số của Garmin.

Phân biệt với mục 7: mục 7 tính tải từ TRIMP cả ngày (kể cả đi bộ, việc nhà) để gợi ý Strain mục tiêu (6.5).
Mục 19 chỉ tính tải **từ các buổi tập đã ghi**, vì Garmin xếp trạng thái theo tải buổi tập và vì tải cả ngày
không có ngày nào vượt 1,5 trong 56 ngày xét (tải theo buổi của Garmin: 11% số ngày), nên không phân biệt
được "Quá tải". Hai cách tính cùng tồn tại, không thay nhau.

### 19.1 Đầu vào

```
L_D      = Σ tải buổi j của các buổi bắt đầu trong ngày sinh lý D (2.1);   0 nếu không có buổi
tải buổi = activityTrainingLoad của Garmin;  nếu buổi không có: TRIMP buổi (6.2 áp riêng cho các mẫu của buổi);
           không có cả hai (không có nhịp tim): bỏ buổi khỏi tải, gắn cờ "buoi_thieu_tai"
A_D      = EWMA_7(L)          C_D = EWMA_28(L)            (2.3, khởi tạo như 2.3)
ACWR_D   = A_D / max(C_D, 10)                              (cùng sàn 10 của mục 7)
```

`L_D` cộng **mọi** buổi có tải, kể cả buổi dưới ngưỡng "hợp lệ" bên dưới; ngưỡng đó chỉ dùng để đếm buổi cho luật 1.
Mọi buổi đã ghi đều được cộng, kể cả buổi chồng giờ với buổi khác (bấm giờ thủ công chạy song song, bản ghi của thiết bị
thứ hai): Garmin tính Training Load riêng cho từng buổi, và backtest 13/12/2026 cộng như vậy. Điểm này khác Strain,
vốn chỉ tính buổi chính sau khi gộp trùng (để không tính nhịp tim hai lần); với Training Load có sẵn thì không có nhịp
tim bị tính hai lần. Mỗi buổi thuộc ngày sinh lý chứa giờ bắt đầu. Hạn chế đã biết: một buổi Garmin ghi hai lần ở hai
thiết bị sẽ bị cộng đôi; Garmin gộp sẵn nên chưa gặp trong dữ liệu thật.

**Chuỗi tải bắt đầu ở ngày có dữ liệu đầu tiên của người dùng, nhưng không dài quá 112 ngày trước D** (kể cả khi
dữ liệu cũ hơn). Phần dư của khởi tạo EWMA 28 ngày sau 84 ngày truy hồi còn dưới 0,3%, nên cắt ở 112 ngày không đổi
nhãn nào trong 84 ngày thật mà vẫn cho cùng kết quả khi tính lại một ngày hay cả lịch sử. ACWR của Strain (mục 7) dựng
chuỗi liền theo đúng quy tắc này từ 1.6.0 (chuỗi của nó là TRIMP cả ngày, còn đây là tải buổi của nguồn nên hai ACWR vẫn
khác nhau về số). Trước 1.6.0 chuỗi của Strain chỉ dựng từ 32 ngày gần nhất và lệch tới 0,144 so với chuỗi liền (`plans/reports/acwr-drift-261213.md`).

| Đầu vào | Nguồn | Quy tắc |
|---|---|---|
| Buổi hợp lệ | `activity_details.vendor_load` (dự phòng TRIMP buổi) | tải buổi ≥ 10, chỉ để đếm cho luật 1. Bỏ bấm giờ thủ công gần như không có tải (loại `stop_watch` trong 84 ngày thật có Training Load trung vị 3,6) |
| HRV Status | `hrv-daily: hrvSummary.status` (lưu ở `daily_metrics.hrv_status`), gắn vào ngày thức dậy như HRV đêm | "xấu" = `LOW` hoặc `POOR`. `UNBALANCED` trung tính. `BALANCED` và không có dữ liệu cũng không xấu. Trong 84 ngày thật: BALANCED 53, UNBALANCED 23, LOW 8 |
| Xu hướng VO2 max | `vo2max: generic.vo2MaxPreciseValue` (lưu ở `fitness_metrics.vo2max`; thiếu số chính xác thì dùng `vo2MaxValue`) | Trong 28 ngày tới hết ngày D: cần ≥ 2 lần đo cách nhau ≥ 7 ngày. `Δ = lần đo cuối − lần đo đầu của cửa sổ`. Δ ≥ +0,5: "tăng"; Δ ≤ −0,5: "giảm"; còn lại "đi ngang"; không đủ lần đo: "không rõ" |

VO2 max "không rõ" được coi như không "giảm": nhãn vẫn tính được từ tải và HRV, kèm dòng "Chưa có xu hướng VO2
max". Backtest của 13/12/2026 chạy với "không rõ" vì lúc đó database chưa có VO2 max; bản cài đặt dùng hai lần đo
thật (16/11 51,7; 08/12 53,1), nên từ 08/12 xu hướng là "tăng", không đổi nhãn nào vì luật chỉ dùng "giảm".

### 19.2 Bộ luật

Xét từ trên xuống, dừng ở dòng đầu tiên đúng. Thứ tự này **là** thứ tự ưu tiên khi hai điều kiện cùng đúng.

| # | Điều kiện | Nhãn | Tương ứng Garmin |
|---|---|---|---|
| 1 | chuỗi tải có < 28 ngày, hoặc < 3 buổi hợp lệ trong 14 ngày tới hết D | Chưa đủ dữ liệu | No Status |
| 2 | ACWR > 1,5, hoặc ACWR > 1,3 và HRV xấu | Quá tải | Overreaching |
| 3 | ACWR ≥ 0,8 và (VO2 "giảm" hoặc HRV xấu) | Không hiệu quả | Unproductive |
| 4 | ACWR < 0,5, hoặc ACWR < 0,8 và VO2 "giảm" | Giảm sút | Detraining |
| 5 | ACWR < 0,8 | Phục hồi | Recovery |
| 6 | ACWR < 1,0 | Duy trì | Maintaining |
| 7 | còn lại (1,0 ≤ ACWR ≤ 1,5) | Hiệu quả | Productive |

Ý nghĩa hiển thị (lấy ý từ mô tả công khai của Garmin, viết lại ngắn):

| Nhãn | Câu hiển thị |
|---|---|
| Chưa đủ dữ liệu | "Cần thêm vài buổi tập trong hai tuần để xếp trạng thái" |
| Quá tải | "Tải gần đây quá cao so với nền 4 tuần; nên xen ngày nhẹ" |
| Không hiệu quả | "Tải ở mức tốt nhưng thể lực hoặc HRV đang đi xuống; chú ý nghỉ, ăn, ngủ" |
| Giảm sút | "Tải thấp hơn nhiều so với thường lệ; thể lực có thể giảm" |
| Phục hồi | "Tải nhẹ hơn thường lệ, cơ thể đang hồi phục" |
| Duy trì | "Tải đủ để giữ thể lực; muốn tiến bộ thì tăng khối lượng hoặc đa dạng bài tập" |
| Hiệu quả | "Tải đang đẩy thể lực đi đúng hướng; nhớ xen thời gian hồi phục" |

Không dựng hai mức của Garmin: **Peaking** (cần lịch thi đấu, Kinetiq không có) và **Strained** (mất cân
bằng giữa hồi phục và tải; phần lớn đã nằm trong "Quá tải" và "Không hiệu quả" nhờ điều kiện HRV).

### 19.3 Ổn định nhãn

Bộ luật theo ACWR EWMA 7 ngày nên nhãn thô nhảy theo từng buổi tập. Trong 56 ngày thật (nguồn Training Load
Garmin) nhãn thô đổi 32 lần trong 55 lần chuyển ngày. Vì vậy nhãn **hiển thị** chỉ đổi sang nhãn mới khi kết
quả thô của **2 ngày liên tiếp** (tính cả hôm nay) giống nhau (chủ dự án chọn 2 thay cho 3 đề xuất ban đầu); chưa đủ
thì giữ nhãn hiển thị hôm qua. Cùng dữ liệu thật, cách này còn 11 lần đổi (3 ngày: 6 lần). Cái giá: nhãn mới chậm một
ngày so với tải thật. Điểm ACWR và các số kèm theo (A, C) luôn hiển thị số thật của hôm nay, không trễ.

Quy tắc đúng, duyệt từng ngày d theo thứ tự, với `thô(d)` là nhãn theo 19.2:

```
hiển_thị(d) = thô(d)           nếu d là ngày đầu của cửa sổ phát lại,
                               hoặc thô(d) = "Chưa đủ dữ liệu",
                               hoặc hiển_thị(d − 1) = "Chưa đủ dữ liệu",
                               hoặc thô(d) = thô(d − 1)
            = hiển_thị(d − 1)  còn lại
```

"Chưa đủ dữ liệu" đi qua ngay cả hai chiều (không trễ khi bắt đầu hay khi mất dữ liệu), nên ngày đầu tiên tính được
nhãn lấy luôn kết quả thô. Để tính lại một ngày cho cùng kết quả như tính cả lịch sử, hiển_thị(D) luôn được phát lại
từ 14 ngày gần nhất (ngày đầu cửa sổ lấy kết quả thô); sau 14 ngày không có hai ngày liên tiếp cùng nhãn thì nhãn
hiển thị là nhãn thô của ngày đầu cửa sổ rồi mới đổi theo quy tắc, điều chưa xảy ra trong dữ liệu thật.

### 19.4 Bảng tham số

Xem mục 11 (dòng "Trạng thái tập luyện"). Mọi số trong 19.1 đến 19.3 đều nằm ở `TRAINING_STATUS` trong tệp cấu hình.

### 19.5 Test vector

**EWMA tải** (λ7 = 0,25, λ28 = 2/29 = 0,068966): hôm qua A = 40,0, C = 45,0; hôm nay L = 88,0.

```
A = 0,25 × 88 + 0,75 × 40                 = 52,0
C = (2/29) × 88 + (27/29) × 45 = 6,069 + 41,897 = 47,966
ACWR = 52,0 / max(47,966; 10)             = 1,084
```

**Nhãn theo luật** (mỗi dòng đã có ≥ 28 ngày chuỗi tải và ≥ 3 buổi hợp lệ trong 14 ngày, trừ khi nêu):

| A | C | ACWR | HRV | VO2 max | Nhãn | Luật |
|---|---|---|---|---|---|---|
| 52,0 | 47,966 | 1,084 | BALANCED | tăng | Hiệu quả | 7 |
| 30 | 36 | 0,833 | BALANCED | đi ngang | Duy trì | 6 |
| 20 | 36 | 0,556 | BALANCED | đi ngang | Phục hồi | 5 |
| 20 | 36 | 0,556 | BALANCED | giảm | Giảm sút | 4 |
| 12 | 36 | 0,333 | BALANCED | không rõ | Giảm sút | 4 |
| 60 | 36 | 1,667 | BALANCED | không rõ | Quá tải | 2 |
| 50 | 36 | 1,389 | LOW | không rõ | Quá tải | 2 |
| 50 | 36 | 1,389 | BALANCED | không rõ | Hiệu quả | 7 |
| 38 | 36 | 1,056 | BALANCED | giảm | Không hiệu quả | 3 |
| 34 | 36 | 0,944 | POOR | không rõ | Không hiệu quả | 3 |
| 60 | 36 | 1,667 | BALANCED | không rõ, chỉ 2 buổi trong 14 ngày | Chưa đủ dữ liệu | 1 |
| 5 | 4 | 0,500 (sàn: 5 / max(4; 10)) | BALANCED | đi ngang | Phục hồi | 5 |

**Biên** (đúng giá trị biên thì xếp như sau; mọi dòng HRV BALANCED, VO2 đi ngang, trừ khi nêu):

| ACWR | Nhãn | Ghi chú |
|---|---|---|
| 0,5 (A 18, C 36) | Phục hồi | `< 0,5` mới là Giảm sút |
| 0,5 (A 18, C 36), VO2 giảm | Giảm sút | luật 4, vì ACWR < 0,8 |
| 0,8 (A 40, C 50) | Duy trì | `< 0,8` mới là Phục hồi |
| 1,0 (A 36, C 36) | Hiệu quả | `< 1,0` mới là Duy trì |
| 1,3 (A 65, C 50), HRV LOW | Không hiệu quả | luật 2 cần ACWR **lớn hơn** 1,3 |
| 1,5 (A 54, C 36) | Hiệu quả | luật 2 cần ACWR **lớn hơn** 1,5 |

**Xu hướng VO2 max.**

| Các lần đo (ml/kg/phút) | Δ | Kết quả |
|---|---|---|
| 47,2 (D−24), 46,8 (D−10), 46,5 (D−2) | 46,5 − 47,2 = −0,7 | giảm |
| 47,0 (D−20), 47,3 (D−3) | +0,3 | đi ngang |
| 46,0 (D−12), 47,0 (D−9) | cách 3 ngày < 7 ngày | không rõ |
| 46,5 (D−5) | một lần đo | không rõ |

**Ổn định nhãn (2 ngày).** Kết quả thô theo ngày: Duy trì, Duy trì, Hiệu quả, Hiệu quả, Hiệu quả, Duy trì.
Nhãn hiển thị: Duy trì (ngày 1, lấy thô), Duy trì, Duy trì (Hiệu quả mới 1 ngày), Hiệu quả (đủ 2 ngày liên tiếp),
Hiệu quả, Hiệu quả (Duy trì mới 1 ngày).

Kết quả thô: Chưa đủ dữ liệu, Chưa đủ dữ liệu, Hiệu quả, Duy trì, Duy trì. Nhãn hiển thị: Chưa đủ dữ liệu, Chưa đủ
dữ liệu, Hiệu quả (hôm qua là "Chưa đủ dữ liệu" nên lấy thô ngay), Hiệu quả (Duy trì mới 1 ngày), Duy trì.

### 19.6 Ca biên

- Ngày không có buổi: `L_D = 0` (không phải thiếu dữ liệu), như 2.3. Chuỗi bắt đầu từ ngày có dữ liệu đầu tiên của
  người dùng.
- Ngày thiếu đeo (`low_wear_coverage`): buổi tập đã ghi vẫn tính theo Training Load Garmin; buổi phải dùng TRIMP
  dự phòng mang cờ thiếu đeo như mục 3.2.
- Đổi thiết bị: coi như bắt đầu lại chuỗi tải (mục 3.2.5), nhãn về "Chưa đủ dữ liệu" tới khi đủ 28 ngày.
- Buổi nhiều môn (hai buổi một ngày): cộng tải hai buổi vào cùng `L_D`.
- Tính trong ngày: nhãn của ngày D dùng các buổi đã ghi tới thời điểm tính, nên có thể đổi khi có buổi mới;
  quy tắc ổn định 19.3 áp lên kết quả thô của các ngày trước (tính lại từ dữ liệu, không đọc nhãn đã lưu) và kết
  quả tạm của hôm nay.
- Buổi tập có Training Load nhưng ngày đó không có mẫu nhịp tim: vẫn tính theo Training Load. Buổi không có
  Training Load và ngày đó không có nhịp nghỉ nền hay HRmax: bỏ buổi khỏi tải, gắn cờ `session_load_missing`.
- Training Load Garmin đo bằng EPOC nên chênh với TRIMP: trên 44 buổi thật tỷ số Garmin/TRIMP trung vị 1,00
  nhưng P25–P75 là 0,60–1,62, Spearman từng buổi 0,751, và nhãn dải ACWR chỉ khớp 46% số ngày giữa hai nguồn.
  Vì vậy nguồn tải ảnh hưởng đáng kể tới nhãn; buổi phải dùng TRIMP dự phòng được gắn cờ để người xem biết.

### 19.7 Chỉ tiêu xem lại (sau 30 và 90 ngày)

Bảng chỉ tiêu nằm ở 12.3. Thêm: so nhãn với cảm nhận của người dùng ("hôm nay đúng/sai") khi giao diện có nút
phản hồi; nếu dưới 70% số ngày được xác nhận đúng thì xem lại ngưỡng ACWR (0,8 · 1,0 · 1,3 · 1,5) trước khi xem
lại bộ luật.

## 20. Sẵn sàng tập (0–100)

**Đã duyệt 13/12/2026, áp dụng từ `algo_version` 1.5.0.** Chủ dự án chọn: thời gian hồi phục theo tải buổi (0,4 giờ cho mỗi điểm tải, tối đa 72 giờ mỗi buổi); bốn dải 80/60/40; trọng số Hồi phục 0,30, thời gian hồi phục 0,25, tải ACWR 0,15, Sleep Score Garmin 0,10, nợ ngủ 0,10, căng thẳng hôm qua 0,10; cần Hồi phục và ít nhất 4 thành phần, thiếu thì chia lại trọng số; ngủ trưa không loại ở v1.

Điểm trả lời câu hỏi "hôm nay tập nặng được không", dựa trên cùng loại thông tin mà Garmin công khai cho
*Training Readiness*: Sleep Score đêm qua, thời gian hồi phục, HRV, tải gần đây, lịch sử ngủ và lịch sử
stress. Garmin không công bố trọng số; **toàn bộ trọng số dưới đây là lựa chọn của Kinetiq** và chưa có số
nào để đối chiếu. Điểm luôn gắn nhãn "Tạm tính" cho tới khi có ít nhất 30 ngày cảm nhận năng lượng 1–5 để
hiệu chỉnh trọng số (12.3).

### 20.1 Khác Hồi phục thế nào

| | Hồi phục (mục 4) | Sẵn sàng tập (mục 20) |
|---|---|---|
| Câu hỏi | Cơ thể đã phục hồi sau đêm qua so với nền của chính bạn chưa | Hôm nay nên tập nặng đến mức nào, kể cả tải đang dồn và buổi tập chưa hồi phục hết |
| Đầu vào | HRV, nhịp nghỉ, Giấc ngủ, nhịp thở của đêm qua so với nền 28 ngày | Hồi phục là **một** thành phần (30%), cộng Sleep Score, nợ ngủ, ACWR, thời gian hồi phục từ các buổi gần đây, căng thẳng hôm qua |
| Đổi khi | Chỉ đổi theo đêm ngủ | Đổi cả khi hôm qua tập nặng dù đêm ngủ tốt |
| Dùng cho | Dải xanh/vàng/đỏ, trần Strain mục tiêu (4.3, 6.5) | Gợi ý cường độ buổi tập hôm nay |

Ví dụ ở 20.7: Hồi phục 76% (dải xanh) nhưng Sẵn sàng 66 vì ACWR hôm qua 1,42 và còn 24 giờ hồi phục sau hai buổi
gần đây. Trong 69 ngày thật: 2 ngày Hồi phục ≥ 67 nhưng Sẵn sàng < 60 (ví dụ 09/12/2026: Hồi phục 75, Sẵn
sàng 49, ACWR hôm trước 1,53, còn 44 giờ hồi phục) và 3 ngày Hồi phục < 50 nhưng Sẵn sàng ≥ 70.

### 20.2 Thành phần

Mỗi thành phần quy về 0–100 (100 là tốt nhất).

```
f_R  = Hồi phục của ngày D                                       (mục 4, 0–100)
f_S  = Sleep Score của Garmin, đêm kết thúc sáng D               (`sleeps.vendor_score`; không có thì bỏ thành phần)
f_D  = 100 × (1 − nợ_ngủ / 60)                                   nợ_ngủ là nợ ngủ có trọng số 0,5/0,3/0,2 của 5.1, tối đa 60 phút
f_L  = 100                                       khi ACWR ≤ 1,3
     = 100 − 50 × (ACWR − 1,3) / 0,2             khi 1,3 < ACWR ≤ 1,5
     = max(0, 50 − 50 × (ACWR − 1,5) / 0,5)      khi ACWR > 1,5
       ACWR là kết quả cuối ngày D − 1 (mục 19.1), vì điểm cố định lúc thức dậy
f_T  = 100 × clamp(1 − RT / 48, 0, 1)                            RT: thời gian hồi phục còn lại (giờ), mục 20.3
f_X  = 100 × Φ(−z_stress)                                        z_stress: stress.avg của ngày D − 1 so với nền 28 ngày (2.2), σ sàn 3 điểm
```

Thứ tự tính (bắt buộc khi xếp job): Căng thẳng ngày D − 1 phải có trong `derived_days` trước khi tính Sẵn sàng tập
ngày D. Căng thẳng chỉ đọc nhịp tim, giấc ngủ, buổi tập và hồ sơ, không đọc `scores`, còn Năng lượng (mục 17) đọc Hồi phục
và nhu cầu ngủ trong `scores`; nên không có vòng phụ thuộc và thứ tự là Căng thẳng, rồi điểm, rồi Năng lượng. Worker
làm đúng thứ tự đó: job `recompute-scores` tính lại Căng thẳng của các ngày trong job (và ngày sau) rồi mới tính điểm,
mỗi lô của `recompute-history` làm tương tự trước khi tính điểm lô, và job `recompute-derived` xếp sau điểm để tính
Năng lượng. Không job nào xếp ngược lại nên không có vòng lặp; mọi bước ghi upsert theo khoá tự nhiên nên chạy lại an toàn.
Lệnh tay chỉ cần `scores:recompute` (tính Căng thẳng rồi điểm), không cần chạy `derived:recompute` trước.

Tải thấp (ACWR < 0,8) vẫn cho `f_L = 100`: tải nhẹ nghĩa là cơ thể đang tươi, còn việc tải giảm quá sâu đã được
nhãn "Giảm sút" ở mục 19 nói tới.

```
Sẵn sàng = Σ w_i × f_i / Σ w_i       trên các thành phần có dữ liệu
w        = Hồi phục 0,30 · Sleep Score 0,10 · nợ ngủ 0,10 · tải ACWR 0,15 · thời gian hồi phục 0,25 · căng thẳng 0,10
```

Điều kiện tính: có Hồi phục và ít nhất 4 thành phần. Thiếu thành phần thì chia lại trọng số cho phần còn lại và
ghi rõ thành phần nào thiếu (ví dụ "Chưa có căng thẳng hôm qua"). Không có Hồi phục: không có điểm.

Chồng lấn có chủ ý: Hồi phục đã chứa 15% Giấc ngủ Kinetiq nên Sleep Score và nợ ngủ cộng thêm 20% là chồng
một phần; chấp nhận vì Sleep Score của Garmin là nguồn độc lập và nợ ngủ là thứ Hồi phục không thấy.

### 20.3 Thời gian hồi phục ước tính

```
Với mỗi buổi j đã kết thúc trước lúc thức dậy ngày D (không quá 5 ngày):
  cần_j  = min(72, 0,4 × tải buổi j)            giờ        (tải buổi như 19.1)
  còn_j  = max(0, cần_j − số giờ từ lúc buổi kết thúc tới lúc thức dậy ngày D)
RT = min(96, max_j(còn_j) + 0,5 × (Σ_j còn_j − max_j(còn_j)))
```

Suy giảm theo thời gian là phần "trừ số giờ đã trôi qua". Buổi nặng nhất cộng đủ, các buổi còn lại cộng một nửa.
Đây là ước tính thô của Kinetiq, không phải con số Recovery Time của Garmin.

Vì sao dùng tải buổi mà không dùng Strain buổi (6.3): Strain là thang logarit nên các buổi nhẹ đến vừa đều
dưới 6 và cho 0 giờ hồi phục. Backtest 84 ngày: công thức `4 × (Strain buổi − 6)` chỉ cho thời gian hồi phục > 0
ở 7 ngày; công thức theo tải ở 29 ngày.

### 20.4 Dải điểm

| Dải | Điểm (đã làm tròn) | Nhãn | Màu |
|---|---|---|---|
| Rất sẵn sàng | 80–100 | "Có thể tập nặng" | xanh lá đậm |
| Sẵn sàng | 60–79 | "Tập vừa sức" | xanh lá |
| Vừa phải | 40–59 | "Tập nhẹ" | vàng |
| Nên nhẹ tay | 0–39 | "Nên nghỉ hoặc vận động rất nhẹ" | đỏ cam |

Ngưỡng 80/60/40 là lựa chọn của Kinetiq, chọn để bốn dải đều có ngày trong dữ liệu thật (16% · 51% · 29% · 4%
trên 69 ngày). Năm dải 95/75/50/25 của Garmin sẽ để dải trên cùng trống (điểm lớn nhất của 69 ngày là 88,8). Dải
xếp trên giá trị đã làm tròn (2.5). Sắc màu cụ thể chốt ở phase giao diện, dùng bảng màu hiện có.

### 20.5 Nhãn "Tạm tính"

- Luôn có nhãn "Tạm tính" cho tới khi người dùng có ≥ 30 ngày cảm nhận năng lượng 1–5 **và** Spearman Sẵn sàng ↔
  cảm nhận đạt chỉ tiêu 12.3. Khi đó mới bỏ nhãn, và trọng số 20.2 được xem lại bằng cùng dữ liệu đó.
- Gặp thêm nhãn của Hồi phục: n < 14 ngày nền (2.2); khi đó `confidence` của dòng là `provisional`.
- **Hiện trạng cài đặt (14/12/2026): cảm nhận năng lượng 1–5 chưa vào Sẵn sàng tập.** Nhật ký hằng ngày (`journal_items`,
  `journal_entries`) đã có mục "Năng lượng" thang 1–5 và mục "Ốm / mệt"; chỉ mục "Ốm / mệt" được tính điểm dùng (nền 2,
  trần Hồi phục 4.3, trần Strain mục tiêu 6.5). Sẵn sàng tập chưa đọc mục "Năng lượng", nên mọi điểm vẫn mang cờ
  `readiness_uncalibrated` và nhãn "Tạm tính"; không có dữ liệu giả nào thay chỗ. Khi đủ ngày cảm nhận, nhãn được suy từ
  số ngày cảm nhận và Spearman ở 12.3 thay cho cờ cố định này (đổi code, tăng `algo_version`).

### 20.6 Bảng tham số

Xem 11.1.

### 20.7 Test vector

Người dùng mẫu của mục 13. Đêm qua: Hồi phục 76 (mục 13), Sleep Score Garmin 85, nợ ngủ 33,5 phút (mục 13).
ACWR cuối ngày hôm qua = 1,42. Hai buổi gần đây: võ tải 90, kết thúc 14 giờ trước lúc dậy; chạy tải 60, kết thúc 20 giờ trước lúc
dậy. Căng thẳng hôm qua thấp hơn nền: `z = −0,5`.

```
f_R = 76
f_S = 85
f_D = 100 × (1 − 33,5/60)                      = 44,167
f_L = 100 − 50 × (1,42 − 1,3)/0,2              = 70,0
Buổi võ:  cần = min(72, 0,4 × 90) = 36   còn = 36 − 14 = 22
Buổi chạy: cần = min(72, 0,4 × 60) = 24   còn = 24 − 20 = 4
RT  = 22 + 0,5 × (22 + 4 − 22) = 24,0 giờ      f_T = 100 × (1 − 24/48) = 50,0
f_X = 100 × Φ(0,5)                              = 69,146
Sẵn sàng = 0,30·76 + 0,10·85 + 0,10·44,167 + 0,15·70 + 0,25·50 + 0,10·69,146
         = 22,8 + 8,5 + 4,417 + 10,5 + 12,5 + 6,915 = 65,631   → hiển thị 66, dải "Sẵn sàng", "Tạm tính"
```

Cùng dữ liệu nhưng **thiếu stress hôm qua** (tổng trọng số còn 0,90):

```
Sẵn sàng = (65,631 − 6,915) / 0,90 = 65,241   → hiển thị 65, ghi "Chưa có căng thẳng hôm qua"
```

Cùng dữ liệu nhưng **không có Hồi phục**: không có điểm. Chỉ còn 3 thành phần (không đủ 4): không có điểm.

Thời gian hồi phục, ca riêng lẻ:

| Các buổi | RT |
|---|---|
| Một buổi tải 40 kết thúc 18 giờ trước khi dậy: cần 16, còn 0 | 0 giờ → `f_T` = 100 |
| Một buổi tải 90 kết thúc 6 giờ trước: cần 36, còn 30 | 30 giờ → `f_T` = 37,5 |
| Một buổi tải 200 kết thúc 1 giờ trước: cần min(72; 80) = 72, còn 71 | 71 giờ → `f_T` = 0 (kẹp ở 0) |
| Hai buổi còn 30 và 30 giờ | 30 + 0,5 × 30 = 45 giờ → `f_T` = 6,25 |
| Hai buổi, mỗi buổi còn 72 giờ (cả hai tải ≥ 180 vừa kết thúc) | 72 + 0,5 × 72 = 108 → kẹp trần 96 giờ → `f_T` = 0 |

Dòng đầu xác nhận buổi nhẹ không làm giảm điểm; dòng cuối xác nhận trần 96 giờ.

### 20.8 Ca biên

- ACWR chưa tính được (chuỗi tải < 28 ngày): bỏ thành phần tải. Thời gian hồi phục vẫn tính từ các buổi.
- Không có buổi nào trong 5 ngày: `RT = 0`, `f_T = 100`.
- Hôm qua thiếu dữ liệu nhịp tim (độ phủ dưới 60%): bỏ thành phần căng thẳng.
- Người dùng chưa có hồ sơ HR: `f_T`, `f_L` vẫn tính được vì dùng Training Load Garmin; buổi phải dùng TRIMP
  dự phòng thì theo cờ `default_profile_used`.
- Điểm tính lúc thức dậy và cố định cả ngày; buổi tập mới trong ngày chỉ ảnh hưởng điểm của ngày sau. (Khác
  nhãn Trạng thái tập luyện ở 19.6.)

Cách cài đặt (`packages/scoring/src/readiness.ts`, `readiness-day.ts`):

- **Mốc thức dậy** là `sleep_end` của giấc ngủ chính ngày D; không có thì 04:00 giờ Việt Nam của ngày D (2.1).
- **ACWR** là EWMA 7 / max(EWMA 28, 10) của chuỗi tải Trạng thái tập luyện (19.1) bỏ ngày D, nên một buổi tập sau lúc dậy không
  đổi điểm hôm đó. Chuỗi trước D dưới 28 ngày thì bỏ thành phần tải. Không dùng `scores.components.load.acwr` của Strain
  (mục 7): chuỗi của nó là TRIMP cả ngày chứ không phải tải buổi của nguồn, và là ACWR cuối ngày D chứ không phải cuối ngày D − 1.
- **Buổi cho thời gian hồi phục** là mọi buổi trong chuỗi tải (cả buổi phụ chồng giờ) kết thúc không quá 5 ngày trước và
  không sau lúc thức dậy; tải buổi như 19.1 (Training Load Garmin, thiếu thì TRIMP buổi, buổi không có cả hai gắn cờ
  `session_load_missing` và bị bỏ).
- **Căng thẳng hôm qua**: z của `stress.avg` ngày D − 1 (`StressDay.avg` đọc từ `derived_days`, `kind = 'stress'`; bản cùng `algo_version`, thiếu
  thì bản mới nhất có) theo nền 28 ngày của chính chuỗi đó (cách tính nền như 2.2, sàn σ 3 điểm, nhân 1,5 khi nền 7–13
  ngày). Chỉ dùng ngày có độ phủ nhịp tim ≥ 60% (`coveragePct`); nền cần ≥ 7 ngày. Thứ tự tính: Căng thẳng không cần điểm
  nên có thể tính trước, nhưng luồng đồng bộ xếp `recompute-derived` sau `recompute-scores`; vì vậy Sẵn sàng tập đọc
  Căng thẳng đã có ở lần tính trước, và khi dựng lại lịch sử (hoặc sau khi tăng `algo_version`) phải chạy
  `derived:recompute` trước rồi mới `scores:recompute` để thành phần này có đủ nền.
- **Nợ ngủ** là `needParts.debtMin` của Giấc ngủ ngày D (đã chặn ở 60 phút); ngày không có giấc ngủ chính thì bỏ thành phần nợ
  ngủ và Sleep Score.
- Khi đồng bộ, ngày D + 1 của mọi ngày có dữ liệu đổi cũng được tính lại (đọc căng thẳng, Hồi phục và buổi tập của ngày D).

### 20.9 Chỉ tiêu xem lại (sau 30 và 90 ngày)

Bảng chỉ tiêu nằm ở 12.3. Số liệu backtest trên 69 ngày thật (nguồn tải Training Load Garmin, thời gian hồi
phục theo tải, trọng số trên, ACWR cuối ngày hôm trước): Sẵn sàng trung vị 67,2 (P25–P75: 52,9–77,8; nhỏ nhất
11,9, lớn nhất 88,8); Spearman với Body Battery cao nhất ngày 0,772 (Hồi phục: 0,821); Spearman với Hồi phục 0,793;
thời gian hồi phục > 0 ở 29 trên 84 ngày. Hạ trọng số Hồi phục xuống 0,25 và nâng thời gian hồi phục lên 0,30 cho
Spearman với Hồi phục 0,751 và với Body Battery 0,749. Chưa có chỉ tiêu nào so với cảm nhận năng lượng 1–5, vì
chưa có đủ dữ liệu. Sẵn sàng tập không vượt Hồi phục về độ khớp với Body Battery (0,772 so với 0,821); Body Battery chỉ là thước
đo gần đúng, không phải số Training Readiness của Garmin.

Số của bản đã cài đặt (tính lại 13/12/2026, `algo_version` 1.5.0, 69 ngày 26/09–11/12 để so được với backtest): trung vị 67,2
(P25–P75 52,0–77,6; nhỏ nhất 14,0, lớn nhất 88,8); Spearman với Hồi phục 0,795 và với Body Battery 0,765 (Hồi phục: 0,821);
bốn dải 80/60/40: 9 · 33 · 24 · 3 ngày; 26 ngày còn giờ hồi phục > 0. Chênh nhỏ so với backtest vì thành phần tải bị bỏ ở 20
ngày đầu chưa đủ chuỗi 28 ngày (20.8); từ 17/10 hai bên trùng (Spearman 0,9999). Chi tiết, ba ngày lệch nhiều nhất với Hồi
phục và hệ quả cấu trúc (Hồi phục dải đỏ nhưng Sẵn sàng tập vẫn từ 40 trở lên khi nhiều ngày không tập): `plans/261213-1020-stress-training-readiness/evidence/readiness-84d.txt`.
