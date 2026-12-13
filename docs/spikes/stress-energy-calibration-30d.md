# Spike: hiệu chỉnh Căng thẳng và Năng lượng tự tính trên dữ liệu Garmin thật

Ngày chạy: 12/12/2026. Một người dùng (chủ dự án), database `kinetiq_e5_real` (bản sao của `kinetiq_e3_real`,
84 ngày thật 19/09–11/12/2026), `algo_version` 1.1.0. Đối chiếu với bảng chỉ tiêu mục 12.3 của
[health-metrics-formula-spec.md](../health-metrics-formula-spec.md). Spike **không đổi tham số nào** ở
`packages/scoring/src/params/v1.ts`; phần cuối chỉ là đề xuất. Không gọi Garmin. Báo cáo chỉ chứa số tổng hợp.
Cách chạy lại và kết quả từng ca: [226](../../plans/261212-1556-79-e5-metrics/manual-tests/226-stress-spike.md),
[232](../../plans/261212-1556-79-e5-metrics/manual-tests/232-energy-spike.md). Spike trước:
[score-calibration-30d.md](./score-calibration-30d.md).

## Dữ liệu

| Mục | Số |
|---|---|
| Khoảng | 19/09–11/12/2026, 84 ngày; cửa sổ 30 ngày: 12/11–11/12 |
| Cách dựng | sao lưu `kinetiq_e3_real`, `CREATE DATABASE kinetiq_e5_real TEMPLATE kinetiq_e3_real`, migrate tới 0016, `renormalize` (không gọi Garmin), `derived:recompute` |
| Ngày có dòng Căng thẳng, Năng lượng | 84/84; mẫu nhịp tim 53.043 |
| Ngày Năng lượng có `atWake` | 76/84 (8 ngày không có giấc ngủ chính); `atBed` 83/84 (ngày cuối chưa đóng) |
| `stress.avg`, Body Battery cao nhất, thấp nhất của Garmin | 84/84 ngày, lấy từ `daily_metrics` (nguồn `daily-summaries`) |
| Tỷ lệ dải Cao của Garmin | 79/84 ngày có `stress_high_seconds`; 5 ngày thiếu nên loại khỏi chỉ tiêu dải Cao (null, không tính 0); còn 78 ngày có đủ cả hai phía |
| Ngày `lowWear` (phủ dưới 60% giờ thức) | 6; độ phủ trung vị 90,4% |
| Ngày Căng thẳng `learning` / Năng lượng `calibrating` | 7 / 3, giữ trong số liệu (bảng ghi thêm số chỉ ngày `ready`) |

**`raw_payloads` thiếu endpoint mới.** Bản sao chỉ có sáu endpoint cũ (`daily-summaries`, `sleep-daily`,
`hrv-daily`, `heart-rate-daily`, `activities-search`, `heart-rate-zones`); không có `daily-stress` và
`body-battery`. Vì vậy không có chuỗi Body Battery theo thời gian trong ngày, nên không đối chiếu được đường
E(t) với Body Battery tại một giờ cụ thể (ví dụ 14:00 hay giờ đi ngủ). Số Garmin dùng là số tổng hợp ngày đã
chuẩn hoá từ `daily-summaries` (84/84 ngày). Muốn có chuỗi cần một lần đồng bộ Garmin thật sau E5; spike này
không gọi Garmin.

## Kết quả theo chỉ tiêu 12.3

| Chỉ tiêu | Mục tiêu | 84 ngày | 30 ngày | Đánh giá |
|---|---|---|---|---|
| Spearman Căng thẳng TB ngày ↔ `stress.avg` Garmin | ≥ 0,60 | 0,73 (n 84; bỏ ngày `lowWear` 0,75, n 78) | 0,76 (n 30) | **Đạt** |
| Chênh tỷ lệ thời gian dải Cao so với Garmin | ≤ 10 điểm % | +6,8 (Kinetiq 12,0%, Garmin 5,1%, n 78; gộp theo thời gian +6,7) | +7,0 (n 27) | **Đạt**, Kinetiq cao hơn Garmin |
| Spearman Năng lượng lúc dậy ↔ Body Battery cao nhất ngày | ≥ 0,60 | 0,68 (n 76; chỉ ngày `ready` 0,66, n 73) | 0,71 (n 29) | **Đạt** |
| Spearman Năng lượng lúc đi ngủ ↔ Body Battery thấp nhất ngày | ≥ 0,50 | 0,4999 (n 83; chỉ ngày `ready` 0,47, n 80) | 0,37 (n 29) | **Sát ngưỡng ở 84 ngày (làm tròn 0,50), không đạt ở 30 ngày** |
| Phụ: Năng lượng thấp nhất ngày ↔ Body Battery thấp nhất | không có trong 12.3 | 0,50 (n 84) | 0,41 (n 30) | Tham khảo |

Mức tuyệt đối (tham khảo): Căng thẳng TB của Kinetiq 41,4 so với 32,0 của Garmin (chênh trung bình +9,4;
sai lệch tuyệt đối trung bình 10,0); phân bố dải Kinetiq Nghỉ 30,1 · Thấp 38,1 · Vừa 20,1 · Cao 11,7% so với
Garmin 48,1 · 32,7 · 14,2 · 5,0% (cùng mẫu số Nghỉ+Thấp+Vừa+Cao; thêm thời gian Vận động vào mẫu số Garmin thì
dải Cao 4,3%). Năng lượng lúc dậy TB 75,6 so với Body Battery cao nhất 75,1; Năng lượng lúc đi ngủ TB 27,6 so
với Body Battery thấp nhất 18,4.

### Định nghĩa dùng trong spike

- Căng thẳng của Kinetiq: `summary.avg` và `summary.durations` của dòng `derived_days` kind `stress`; của Garmin:
  `daily_metrics.stress_avg`, `stress_rest/low/medium/high_seconds`.
- Tỷ lệ dải Cao = giây Cao / (Nghỉ + Thấp + Vừa + Cao) của cùng một ngày, hai phía cùng công thức (khớp
  `stressHighPct` của `recommend()`). "Chênh" là hiệu của trung bình theo ngày; ghi thêm số gộp theo thời gian.
- Năng lượng lúc dậy = `summary.atWake`, lúc đi ngủ = `summary.atBed` (đã đóng ngày); Body Battery cao nhất =
  `body_battery_max`, thấp nhất = `body_battery_min` của cùng ngày. Đây là xấp xỉ: Garmin báo cực trị cả ngày,
  không phải giá trị đúng lúc dậy hay đúng giờ ngủ.
- Spearman tính hạng trung bình cho giá trị bằng nhau; ngày thiếu một phía bị loại cho riêng chỉ tiêu đó.

## Đọc kết quả

**Căng thẳng bám sát Garmin về thứ tự ngày** (ρ 0,73–0,76, vượt mục tiêu 0,60 khoảng 0,13–0,16), nhưng đọc
**cao hơn Garmin về mức**: trung bình +9,4 điểm và dải Cao gấp hơn hai lần (11,7% so với 5,0%), dù vẫn trong
trần chênh 10 điểm phần trăm. Chỉ tiêu mục 12.3 chỉ đo thứ hạng và chênh dải Cao nên cả hai đều đạt; mức cao
hơn nên theo dõi vì luật thở chậm §10.6 so Căng thẳng với nền của chính người đó (không so với Garmin), nên lệch
mức không làm sai luật.

**Năng lượng lúc dậy khớp Body Battery cao nhất** (ρ 0,68–0,71). Hệ số nạp giấc ngủ (§17.1) đang đúng hướng.

**Năng lượng lúc đi ngủ chưa khớp Body Battery thấp nhất** (ρ 0,4999 ở 84 ngày, 0,37 ở 30 ngày) và cao hơn về
mức (27,6 so với 18,4): Kinetiq rút chậm hơn Garmin trong ngày, hoặc Body Battery thấp nhất của Garmin thường
rơi vào một cơn căng thẳng hay buổi tập giữa ngày chứ không phải lúc đi ngủ. So Năng lượng thấp nhất ngày với
Body Battery thấp nhất cho ρ 0,50 (84 ngày) và 0,41 (30 ngày), tức hạng cuối ngày không phải điểm yếu duy nhất.
Ba ngày đầu `calibrating` làm số 84 ngày thấp hơn một chút (0,47 khi chỉ lấy ngày `ready`).

## Đề xuất (không áp dụng trong spike này)

1. **Căng thẳng: không đổi x0, x1.** Hai chỉ tiêu đạt. Nếu sau này muốn mức tuyệt đối sát Garmin, hướng thử
   là nâng `x0` (0,04) khoảng 0,02; ước lượng theo thang tuyến tính sẽ hạ trung bình khoảng 9 điểm, nhưng chưa
   chạy `derived:recompute`, nên phải backtest rồi mới tin, và phải giữ ρ ≥ 0,60 và chênh dải Cao ≤ 10 điểm %.
2. **Năng lượng lúc đi ngủ: chưa đổi tham số, đo lại ở 90 ngày.** Đã sát ngưỡng ở 84 ngày; cửa sổ 30 ngày chỉ
   có 29 ngày đủ cặp và dao động mạnh. Nếu 90 ngày vẫn dưới 0,50, thử backtest tăng rút (`drainStressPerHour`
   4,0 lên 5–6, rồi `drainBasePerHour` 2,0) trên bản sao này, chấp nhận khi ρ lúc dậy vẫn ≥ 0,60 và ρ lúc đi
   ngủ tăng. Không chạm `sleepChargeForFullNeed` (ρ lúc dậy đang đạt).
3. **Lấy chuỗi Body Battery và `daily-stress` thật một lần** (cần chủ dự án cho phép gọi Garmin thật sau khi E5
   nạp hai endpoint này) để so E(t) với Body Battery tại giờ đi ngủ thay vì cực trị cả ngày, đây là phép đối
   chiếu đúng hơn cho chỉ tiêu thứ tư.
4. **Chỉ tiêu `lowWear`**: 6/84 ngày dưới 60% độ phủ; bỏ các ngày này làm ρ Căng thẳng tăng nhẹ (0,73 lên 0,75),
   nên không cần đổi ngưỡng 60%.

## Hạn chế

- Một người, một thiết bị, 84 ngày: không đủ kết luận cho cả gia đình; mục tiêu 12.3 là theo từng người.
- Body Battery là cực trị cả ngày, không phải giá trị tại giờ dậy hay giờ ngủ; không có chuỗi Body Battery và
  `daily-stress` trong `raw_payloads` của bản sao.
- Ngày thiếu giấc ngủ chính (8) không có Năng lượng lúc dậy; 5 ngày thiếu giây dải Cao của Garmin bị loại khỏi
  chỉ tiêu dải Cao.
