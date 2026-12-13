# Kinetiq: đặc tả công thức chỉ số và khuyến nghị

Phiên bản thuật toán: **`algo_version` 1.2.0** · Soạn 14/11/2026, cập nhật 12/12/2026 · Trạng thái: bản thiết kế, chờ hiệu
chỉnh bằng dữ liệu thật của giai đoạn 1.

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
cửa sổ   = 28 ngày sinh lý trước ngày D (không gồm D), bỏ ngày bị đánh dấu ốm và ngày dữ liệu không hợp lệ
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
| `intensity_min.{moderate,vigorous}` | phút | `daily-summaries: data[].intensityMinutes.*` | Không | Tuổi Kinetiq |
| `vo2max` | ml/kg/phút | `vo2max: [].generic.vo2MaxPreciseValue` | Không | Tuổi Kinetiq |
| `weight_kg` | kg | `weight` (tài khoản chưa có dữ liệu) hoặc nhập tay | Không | Nước, hồ sơ |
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
| Nhật ký hôm nay đánh dấu "ốm/mệt" | 50 |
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
Trần     = 10 nếu dải đỏ · 8 nếu nhật ký "ốm/mệt" hoặc có dấu hiệu sắp ốm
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

## 10. Khuyến nghị: lớp luật cố định

Lớp luật sinh một đối tượng `facts` (JSON) cho mỗi người mỗi sáng. Trợ lý AI nhận `facts` qua công
cụ `get_today_recommendation` và viết lời; không được đổi con số, không thêm số không có trong
`facts`.

**Phạm vi E4.** `recommend()` làm §10.1 không có "khuyên đi khám" và hồ sơ trợ lý, §10.2 đủ sáu dòng,
§10.3, §10.4 và §10.5 (nước chỉ khi có cân nặng). Cảnh báo §9 gồm dấu hiệu ốm, `hrv_low_streak`,
`rhr_high_streak`, `resp_high`; chưa có `temp_high`, `rhr_very_high`, `spo2_low` và câu "nên đi khám".
§10.6 và §10.7 chưa làm, `facts.skipped` ghi lý do. Chuỗi Strain ≥ 14 áp trần 12 ở cả dải vàng; "z_sleep
âm nhất" so sánh z của bốn thành phần Hồi phục.

### 10.1 Thứ tự ưu tiên khi luật mâu thuẫn

1. An toàn: khuyên đi khám (mục 9).
2. Ốm hoặc dấu hiệu sắp ốm.
3. Chấn thương và bệnh nền trong hồ sơ trợ lý (`agent_profiles`).
4. Dải Hồi phục.
5. Tải 7/28 ngày.
6. Mục tiêu cá nhân.

### 10.2 Tập luyện

| Điều kiện | Gợi ý | Strain mục tiêu |
|---|---|---|
| Khuyên đi khám hoặc ốm | Nghỉ hoàn toàn, đi bộ nhẹ nếu muốn | ≤ 8 |
| Đỏ | Hồi phục chủ động: đi bộ 30 phút vùng 1 + giãn cơ 15 phút | ≤ 10 |
| Vàng | Vùng 2, 30–45 phút, hoặc sức mạnh kỹ thuật nhẹ | theo 6.5 |
| Xanh, ACWR ≤ 1,3 | Được phép buổi chất lượng: vùng 4–5 theo môn quen, hoặc sức mạnh nặng | theo 6.5 |
| Xanh, ACWR > 1,3 | Vùng 2 dài thay vì cường độ cao | theo 6.5 |
| Đã ≥ 2 ngày liên tiếp Strain ≥ 14 | Chèn ngày nhẹ dù dải xanh | ≤ 12 |

Môn tập gợi ý lấy từ môn xuất hiện nhiều nhất trong 28 ngày.

### 10.3 Giấc ngủ

- Giờ nên đi ngủ theo 5.4.
- Nợ ngủ > 60 phút: gợi ý lên giường sớm hơn 30 phút trong 3 đêm.
- Độ đều < 70: nêu số phút lệch trung bình và gợi ý giữ giờ dậy cố định.

### 10.4 Hồi phục

- `hrv_low_streak`: ưu tiên giãn cơ 15 phút, không tập cường độ cao, nêu chuỗi HRV (ví dụ `58 → 49 ms`).
- Dải đỏ do giấc ngủ (`z_sleep` là thành phần âm lớn nhất): gợi ý ngủ trưa 20 phút trước 15:00.

### 10.5 Dinh dưỡng, nước

```
Nước (ml)   = 30 × cân nặng (kg) + 600 × số giờ vận động trong ngày
Hạn cà phê  = Giờ nên đi ngủ − 8 giờ                                   (Drake 2013: 6 giờ trước ngủ vẫn ảnh hưởng)
Hạn ăn tối  = Giờ nên đi ngủ − 3 giờ
```

Không gợi ý calo, thực đơn, thực phẩm bổ sung hay liều lượng nào.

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
| Căng thẳng: x0 · x1 · ngưỡng vận động | 0,04 · 0,26 · 0,30 (tạm giữ, xem 16.1) | 16.1 |
| Căng thẳng: loại sau buổi tập | 30 phút | 16.1 |
| Căng thẳng: ngưỡng dải | 25 · 50 · 75 | 16.2 |
| Năng lượng: nạp khi ngủ | 80 điểm cho đủ nhu cầu ngủ, nhân (0,5 + 0,5·R/100) | 17.1 |
| Năng lượng: nạp khi nghỉ · hệ số ngủ trưa | 1,5 điểm/giờ · 0,5 | 17.1 |
| Năng lượng: rút nền d0 · theo stress d1 · theo vận động d2 | 2,0 · 4,0 · 20 điểm/giờ | 17.1 |
| Năng lượng: sàn · khởi tạo · số ngày hiệu chỉnh | 5 · 50 · 3 | 17.1 |
| Tuổi Kinetiq: cửa sổ · ngày tính lại | 90 ngày · thứ Hai | 15.3 |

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

Sai số cho phép trong test: Hồi phục ±0,5 điểm, Strain ±0,05, phút ±1.

## 14. Changelog

| Phiên bản | Ngày | Thay đổi |
|---|---|---|
| 1.0.0 | 14/11/2026 | Bản đầu. Hợp đồng đầu vào đã khớp dữ liệu Garmin thật (30 ngày); nhiệt độ da và chuỗi stress theo giờ không có nên các luật liên quan dùng phương án thay thế. Hằng số chưa hiệu chỉnh. |
| 1.1.0 | 22/11/2026 | Thêm Căng thẳng tự tính (mục 16) và Năng lượng tự tính (mục 17) từ chuỗi nhịp tim 2 phút, thay cho việc chỉ hiển thị số của Garmin; luật 10.6 dùng hai điểm mới. Tuổi Kinetiq (mục 15) thêm phân rã theo yếu tố, năm nhóm, mức tin cậy, tính lại mỗi thứ Hai và ba yếu tố lối sống. Lý do: đối chiếu với Bevel (Stress, Energy Bank, Biological Age). Chưa có code nào chạy 1.0.0 nên không cần tính lại lịch sử. Hằng số của hai mục mới chưa hiệu chỉnh. |
| 1.1.0 (làm rõ) | 10/12/2026 | PATCH tài liệu, không tăng `algo_version`: thêm mục 3.2 Ca biên (đêm thiếu dữ liệu, ngủ trưa, ca đêm, lệch múi giờ khi đi xa, đổi thiết bị), mỗi ca có quy tắc, ví dụ giờ Việt Nam, điểm được tính và nhãn hiển thị; nêu hạn chế v1 (gắn ngày theo `Asia/Ho_Chi_Minh` khi đi xa, theo giấc ngủ chính Garmin chọn) và chỗ lệch với code hiện có. Thêm hai quy tắc hiển thị chờ chủ dự án duyệt: dải xếp trên giá trị đã làm tròn (mục 2.5) và ranh giới mức Strain (mục 6.3). Không đổi tham số mục 11, không đổi điểm số đã tính. |
| 1.1.0 (làm rõ) | 11/12/2026 | Chủ dự án quyết các điểm của checklist duyệt. Giấc ngủ chính là giấc Garmin chọn, gắn vào ngày dậy giờ Việt Nam, bỏ điều kiện khung 03:00–14:00; mốc 04:00 chỉ dùng khi không có dòng `sleeps` (mục 2.1, 3.2). Strain ngày D cắt ở giờ đi ngủ đêm D (`sleep_start` của ngày D + 1), không có thì 04:00 ngày D + 1. HRmax theo `heart-rate-zones`, dự phòng `208 − 0,7 × tuổi` rồi nhịp cao nhất 28 ngày, không dùng nhịp cao nhất trong ngày (mục 3, 6.1). Duyệt dải theo số đã làm tròn (2.5), ranh giới mức Strain (6.3), biên ACWR (7). Không tăng `algo_version` vì chưa có điểm nào được lưu ở bất kỳ phiên bản nào, nên không có lịch sử cần tính lại. |
| 1.2.0 | 12/12/2026 | MINOR: hạ ngưỡng TRIMP của Strain từ x ≥ 0,30 xuống x ≥ 0,20 (mục 6.2, 11). Lý do: ngưỡng 0,30 nằm khoảng 93 bpm nên đi bộ và việc nhà cho 0, ngày không tập có Strain trung vị 0,5, dưới mục tiêu 2–6 của mục 12.3. Backtest 84 ngày dữ liệu thật: ngày không tập trung vị 4,8, ngày có tập 11,5; test vector mục 13 không đổi. Tính lại toàn bộ lịch sử. Ngưỡng vận động của Căng thẳng (16.1) và Năng lượng (17.1) tạm giữ 0,30, xem lại khi làm epic Căng thẳng. |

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

Ngưỡng vận động 0,30 ở đây và ở 16.1 **tạm giữ** dù ngưỡng TRIMP của Strain đã hạ xuống 0,20 từ 1.2.0
(mục 6.2); xem lại khi làm epic Căng thẳng. Công thức mục 17 không đổi ở bản 1.2.0.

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
