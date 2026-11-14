# Kinetiq: đặc tả công thức chỉ số và khuyến nghị

Phiên bản thuật toán: **`algo_version` 1.0.0** · Soạn 14/11/2026 · Trạng thái: bản thiết kế, chờ hiệu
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
| Giấc ngủ 0–100% | Sleep Performance (ngủ thực / nhu cầu) | Sleep Score | Thang giống Whoop; Sleep Score Garmin hiển thị phụ |
| Strain 0–21 | Day Strain, Activity Strain | Training Load, Acute Load | Thang log 0–21 từ TRIMP nhịp tim |
| Strain mục tiêu | Strain Coach | Suggested workout | Theo Hồi phục và tỷ lệ tải 7/28 ngày |
| Tải 7/28 ngày | — | Acute Load, Load Ratio | EWMA, không phải tổng thô |
| Tuổi Kinetiq | WHOOP Age, Pace of Aging | Fitness Age | Mở công thức, mỗi chỉ số có trần đóng góp |

## 2. Quy ước chung

### 2.1 Ngày sinh lý

- Múi giờ `Asia/Ho_Chi_Minh`. "Ngày D" bắt đầu lúc **thức dậy sau giấc ngủ chính** kết thúc trong
  ngày lịch D và kéo dài tới lần thức dậy kế tiếp.
- Giấc ngủ chính của đêm là đoạn ngủ dài nhất kết thúc trong khoảng 03:00–14:00 ngày D. Các đoạn
  ngủ khác là **ngủ trưa**.
- Không có giấc ngủ (quên đeo): ranh giới ngày mặc định là 04:00.
- Điểm Hồi phục và Giấc ngủ của ngày D dùng giấc ngủ chính kết thúc sáng D. Strain của ngày D gồm
  mọi phút từ lúc thức dậy ngày D tới lúc ngủ đêm đó.
- Hoạt động thuộc ngày sinh lý chứa giờ bắt đầu của nó.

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
hiệu chỉnh; dữ liệu cũ vẫn giữ để xem xu hướng.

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
| `profile.{hr_max, hr_rest_used, lthr, zones}` | nhịp/phút | `heart-rate-zones: [].{maxHeartRateUsed, restingHeartRateUsed, lactateThresholdHeartRateUsed, zone1Floor..zone5Floor}` | Có | Strain, vùng nhịp tim |
| `profile.{birth_year, sex}` | — | **không có trong API**, người dùng nhập trong Kinetiq | Có | TRIMP, nhu cầu ngủ, Tuổi Kinetiq |

\* Cần một trong hai: chuỗi nhịp tim trong ngày, hoặc thời gian theo vùng của từng hoạt động. Dữ liệu
thật có cả hai.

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
HRmax  = profile.hr_max nếu người dùng đặt trên Garmin, nếu không 208 − 0,7 × tuổi   (Tanaka 2001)
HRrest = μ_rhr (nền 28 ngày; trong giai đoạn hiệu chỉnh dùng trung vị các đêm đã có)
x      = clamp((HR − HRrest) / (HRmax − HRrest), 0, 1)                                 (% dự trữ nhịp tim)
```

### 6.2 TRIMP theo Banister

```
TRIMP = Σ Δtᵢ × xᵢ × 0,64 × e^(b × xᵢ)    với mọi mẫu có xᵢ ≥ 0,30
b     = 1,92 (nam) · 1,67 (nữ) · 1,80 (không khai báo)
Δtᵢ   = phút tới mẫu kế tiếp, tối đa 5 phút (khoảng hở dài hơn coi như không đeo)
```

Bỏ mẫu dưới 30% dự trữ (mức rất nhẹ theo ACSM) để nhịp tim lúc ngồi yên suốt 16 giờ không cộng thành
một buổi tập.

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
| 0,8–1,3 | Tối ưu |
| 1,3–1,5 | Cao |
| > 1,5 | Tăng quá nhanh |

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

- Gói Personal không có chuỗi stress theo giờ. Luật v1: stress trung bình ngày hôm qua
  (`stress.avg`) ≥ μ + 1σ (nền 28 ngày) hoặc tỷ lệ thời gian stress cao ≥ μ + 1σ: gợi ý thở chậm 5
  phút (khoảng 6 nhịp thở/phút) vào giữa buổi chiều. Khi có nguồn trả chuỗi stress thì đổi sang
  khung giờ cụ thể (đổi MINOR).
- Năng lượng trong ngày: dùng Body Battery của Garmin nếu thiết bị có, nếu không hiện "Thiết bị
  không hỗ trợ".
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

## 11. Bảng tham số v1.0.0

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
| Ngưỡng TRIMP | x ≥ 0,30 | 6.2 |
| b TRIMP | 1,92 · 1,67 · 1,80 | 6.2 |
| Thang Strain | a = 6,5, c = 25 | 6.3 |
| Strain mục tiêu | 4 + 0,12·R, ±1,5 | 6.5 |
| EWMA cấp tính · mãn tính | 7 · 28 ngày | 7 |
| Nước | 30 ml/kg + 600 ml/giờ vận động | 10.5 |
| Hạn cà phê · ăn tối | 8 · 3 giờ trước ngủ | 10.5 |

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
| Strain ngày ít vận động | 2–6 | ngưỡng TRIMP, `c` của thang |
| Strain buổi chạy 45 phút vùng 2–3 | 8–12 | `a` của thang |
| Giấc ngủ % trung vị | 75–90 | nền nhu cầu |
| Cirqa và Fenix cùng người, cùng đêm (nếu có) | lệch Hồi phục ≤ 10 điểm | lớp chuẩn hoá thiết bị |

### 12.4 Hướng nâng cấp đã biết

- Cá nhân hoá nền nhu cầu ngủ từ các đêm tự thức dậy.
- SRI chuẩn nếu có giai đoạn ngủ theo từng phút.
- Thêm nhiệt độ da vào Hồi phục khi xác nhận thiết bị có dữ liệu.
- Hiệu chỉnh `b` của TRIMP và thang Strain theo ngưỡng lactate nếu Garmin trả ngưỡng.
- Năng lượng trong ngày tự tính cho thiết bị không có Body Battery.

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

## 16. Tài liệu tham khảo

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
