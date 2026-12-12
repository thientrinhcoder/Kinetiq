# Từ điển tên chỉ số và quy ước định dạng

Tệp này do `node docs/design/metric-dictionary.mjs` sinh ra từ `METRIC_CATALOG` của
`@kinetiq/contracts` và bộ định dạng `apps/web/src/lib/format`; không sửa tay. Kiểm lệch:
`node docs/design/metric-dictionary.mjs --check` (cần `pnpm build` trước).

Danh mục có 196 mã: 180 được hỗ trợ, 16 `unsupported`.
Cột **Ví dụ hiển thị** định dạng giá trị của fixture màn đầy đủ (`metricScreenFullFixtures`) và chi
tiết hoạt động (`activityDetailFixtures`) bằng đúng hàm giao diện dùng; cột **So với nền** lấy
`value − baseline.mean` của cùng fixture. Thiết kế biểu đồ: [`charts.md`](charts.md).

## 1. Quy tắc chung

- Tên trên giao diện là cột **Tên tiếng Việt** (`nameVi`); trợ lý (E8) đọc cùng danh mục.
- Thiếu dữ liệu là `null`, hiện `—` hoặc câu trạng thái dưới đây; không bao giờ hiện `0` thay cho thiếu.
- Đơn vị đứng sau số, cách một khoảng trắng; `%` viết liền. Trên ô chỉ số, đơn vị là phần tử riêng
  `text-footnote text-text-muted` (design guidelines §2.2).
- Tên có `(Garmin)` là số của Garmin, chỉ để đối chiếu; tên không có là số Kinetiq tự tính hoặc số đo
  gốc của thiết bị.

| `status` | Hiển thị |
|---|---|
| `ok` | Giá trị đã định dạng theo cột Ví dụ |
| `no_data` | Không có dữ liệu |
| `unsupported` | Thiết bị không hỗ trợ |

Trạng thái hiệu chỉnh: `Đang học cơ thể bạn (5/14 ngày)` (nền 14 ngày, Spec §2.2), `Tạm tính`,
`Đang hiệu chỉnh (2/3 ngày)` (Năng lượng, Spec §17.1). Bộ chọn khoảng: `7 ngày`, `30 ngày`, `90 ngày`.

## 2. Quy ước định dạng

| Định dạng | Đầu vào | Kết quả |
|---|---|---|
| `duration` | `formatDuration(432)`, `formatDuration(45)` | 7g12p, 45p |
| `clock` | `formatClock(-30)`, `formatClock(1365)` | 23:30, 22:45 |
| `integer` | `formatNumber(8432)` | 8.432 |
| `decimal1` | `formatNumber(12.4, { fractionDigits: 1 })` | 12,4 |
| `decimal2` | `formatNumber(1.05, { fractionDigits: 2 })` | 1,05 |
| `percent` | `formatPercent(72)` | 72% |
| `steps` | `formatWithUnit(8432, "bước")` | 8.432 bước |
| `bpm` | `formatWithUnit(54, "nhịp/phút")` | 54 nhịp/phút |
| `brpm` | `formatWithUnit(14.2, "nhịp thở/phút", { fractionDigits: 1 })` | 14,2 nhịp thở/phút |
| `ms` | `formatWithUnit(58, "ms")` | 58 ms |
| `kcal` | `formatWithUnit(2140, "kcal")` | 2.140 kcal |
| `distance` | `formatDistance(5240)` (mét) | 5,2 km |
| `pace` | `formatPace(3.01)` (m/s) | 5:32/km |
| `label` | `BALANCED` của `hrv.vendor_status` | Cân bằng |
| Chênh lệch | `formatDelta(4, "ms")`, `formatDelta(-3, "nhịp/phút")` | +4 ms, −3 nhịp/phút |
| Chênh thời lượng | `formatDurationDelta(12)`, `formatDurationDelta(-65)` | +12p, −1g05p |
| Khoảng | `formatRange(12, 14)`, `formatRange(48, 60, "ms")` | 12–14, 48–60 ms |
| Ngày, giờ | `formatDate`, `formatTime` của `2026-11-14T15:45:00Z` | 14/11/2026, 22:45 |
| Thiếu | `null`, `NaN` | — |

Theo mục danh mục: `formatMetricValue`, `formatMetricRange`, `formatMetricDelta` của `@/lib/format`;
`duration` đọc `unit` của mã (`phút`, riêng 12 mã thời lượng Căng thẳng là `giây`). Bản dịch nhãn chữ
Garmin: `translateLabel` của `apps/web/src/lib/metrics/labels.ts`.

## 3. Dải Căng thẳng và Năng lượng

| Chỉ số | Khoá contracts | Giá trị | Nhãn | Token màu |
|---|---|---|---|---|
| Căng thẳng | `rest` | 0–25 | Nghỉ | `--color-stress-rest` |
| Căng thẳng | `low` | 26–50 | Thấp | `--color-stress-low` |
| Căng thẳng | `medium` | 51–75 | Vừa | `--color-stress-medium` |
| Căng thẳng | `high` | 76–100 | Cao | `--color-stress-high` |
| Căng thẳng | `activity` | mẫu có x ≥ 0,30 hoặc trong hoạt động | Vận động | `--color-activity` |
| Căng thẳng | `unmeasured` | không có mẫu nhịp tim | Không đo | `--color-unmeasured` |
| Năng lượng | `full` | 76–100 | Dồi dào | `--color-energy-full` |
| Năng lượng | `good` | 51–75 | Ổn | `--color-energy-good` |
| Năng lượng | `low` | 26–50 | Đang cạn | `--color-energy-low` |
| Năng lượng | `depleted` | 5–25 | Cần nghỉ | `--color-energy-depleted` |

## 4. Danh mục theo màn

### Giấc ngủ (`sleep`, 40 mã)

| Mã | Tên tiếng Việt | Đơn vị API | Định dạng | Ví dụ hiển thị | So với nền | Nguồn | Hỗ trợ | Xu hướng | Nằm ở |
|---|---|---|---|---|---|---|---|---|---|
| `sleep.score` | Giấc ngủ | — | `integer` | 84 | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `sleep.need` | Nhu cầu ngủ | phút | `duration` | 7g30p | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `sleep.debt` | Nợ ngủ | phút | `duration` | 25p | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `sleep.efficiency` | Hiệu quả giấc ngủ | % | `percent` | 93% | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `sleep.consistency` | Độ đều giờ ngủ | % | `percent` | 86% | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `sleep.restorative_pct` | Ngủ phục hồi (sâu và REM) | % | `percent` | 44% | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `sleep.bedtime_recommended` | Giờ nên đi ngủ | — | `clock` | 22:30 | — | Kinetiq tự tính | Có | — | `metrics` |
| `sleep.start` | Giờ đi ngủ | — | `clock` | 23:30 | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.end` | Giờ thức dậy | — | `clock` | 06:10 | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.asleep` | Tổng thời gian ngủ | phút | `duration` | 6g12p | −42p so với nền | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.stage.deep` | Ngủ sâu | phút | `duration` | 1g05p | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.stage.light` | Ngủ nông | phút | `duration` | 3g30p | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.stage.rem` | REM | phút | `duration` | 1g37p | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.stage.awake` | Thức trong đêm | phút | `duration` | 28p | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.unmeasurable` | Không đo được | phút | `duration` | 0p | — | Garmin | Có | — | `metrics` |
| `sleep.awake_count` | Số lần thức | lần | `integer` | 3 lần | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.hr_avg` | Nhịp tim khi ngủ | nhịp/phút | `bpm` | 52 nhịp/phút | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.resp_avg` | Nhịp thở khi ngủ | nhịp thở/phút | `brpm` | 14,2 nhịp thở/phút | +0,2 nhịp thở/phút so với nền | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.resp_min` | Nhịp thở thấp nhất khi ngủ | nhịp thở/phút | `brpm` | 11,5 nhịp thở/phút | — | Garmin | Có | — | `metrics` |
| `sleep.resp_max` | Nhịp thở cao nhất khi ngủ | nhịp thở/phút | `brpm` | 18,0 nhịp thở/phút | — | Garmin | Có | — | `metrics` |
| `sleep.spo2_avg` | SpO2 khi ngủ | % | `percent` | 95% | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.spo2_min` | SpO2 thấp nhất khi ngủ | % | `percent` | 89% | — | Garmin | Có | — | `metrics` |
| `sleep.spo2_max` | SpO2 cao nhất khi ngủ | % | `percent` | 99% | — | Garmin | Có | — | `metrics` |
| `sleep.spo2_hr_avg` | Nhịp tim lúc đo SpO2 | nhịp/phút | `bpm` | 53 nhịp/phút | — | Garmin | Có | — | `metrics` |
| `sleep.stress_avg` | Stress khi ngủ (Garmin) | — | `integer` | 14 | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.breathing_disruption` | Mức gián đoạn hô hấp | — | `label` | Không có (`NONE`) | — | Garmin | Có | — | `metrics` |
| `sleep.vendor_score` | Sleep Score (Garmin) | — | `integer` | 82 | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep.stage_pct.deep` | Tỷ lệ ngủ sâu | % | `percent` | 18% | — | Garmin | Có | — | `metrics` |
| `sleep.stage_pct.light` | Tỷ lệ ngủ nông | % | `percent` | 56% | — | Garmin | Có | — | `metrics` |
| `sleep.stage_pct.rem` | Tỷ lệ REM | % | `percent` | 26% | — | Garmin | Có | — | `metrics` |
| `sleep_need.vendor_baseline` | Nhu cầu ngủ nền (Garmin) | phút | `duration` | 8g00p | — | Garmin | Có | — | `metrics` |
| `sleep_need.vendor_actual` | Nhu cầu ngủ đêm qua (Garmin) | phút | `duration` | 8g10p | — | Garmin | Có | 7/30/90 | `metrics` |
| `sleep_need.vendor_next` | Nhu cầu ngủ đêm nay (Garmin) | phút | `duration` | 7g50p | — | Garmin | Có | — | `metrics` |
| `sleep.vendor_bedtime_window` | Khung giờ nên đi ngủ (Garmin) | — | `clock` | 22:00–23:00 | — | Garmin | Có | — | `metrics` |
| `circadian.optimal_window` | Khung ngủ tối ưu theo nhịp sinh học | — | `clock` | 23:40–07:00 | — | Garmin | Có | — | `metrics` |
| `circadian.last_midpoint` | Điểm giữa giấc ngủ | — | `clock` | 02:50 | — | Garmin | Có | 7/30/90 | `metrics` |
| `circadian.alignment_status` | Độ khớp nhịp sinh học | — | `label` | Khớp nhịp sinh học (`ALIGNED`) | — | Garmin | Có | — | `metrics` |
| `nap.total` | Ngủ trưa | phút | `duration` | 25p | — | Garmin | Có | 7/30/90 | `metrics` |
| `nap.sessions` | Các giấc ngủ trưa | — | `list` | 13:10–13:35 · 25p | — | Garmin | Có | — | Trường `naps` |
| `sleep.hypnogram` | Giai đoạn ngủ theo phút | — | `series` | Thay bằng cột giai đoạn ngủ (charts.md §6) | — | Garmin | Không | — | Không vẽ: gói Personal không có giai đoạn theo phút |

### Hồi phục (`recovery`, 22 mã)

| Mã | Tên tiếng Việt | Đơn vị API | Định dạng | Ví dụ hiển thị | So với nền | Nguồn | Hỗ trợ | Xu hướng | Nằm ở |
|---|---|---|---|---|---|---|---|---|---|
| `recovery.score` | Hồi phục | % | `integer` | 72% | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `hrv.night_avg` | HRV đêm qua | ms | `ms` | 58 ms | +4 ms so với nền | Garmin | Có | 7/30/90 | `metrics` |
| `hrv.night_5min_high` | HRV cao nhất trong 5 phút | ms | `ms` | 81 ms | — | Garmin | Có | — | `metrics` |
| `hrv.night_series` | HRV trong đêm | ms | `series` | Chuỗi trong ngày | — | Garmin | Có | — | Đường trong đêm (charts.md §5), trục theo giờ ngủ |
| `hrv.vendor_weekly_avg` | HRV trung bình 7 ngày (Garmin) | ms | `ms` | 55 ms | — | Garmin | Có | — | `metrics` |
| `hrv.vendor_baseline` | Khoảng nền HRV (Garmin) | ms | `ms` | 48–63 ms | — | Garmin | Có | — | `metrics` |
| `hrv.vendor_status` | HRV Status (Garmin) | — | `label` | Cân bằng (`BALANCED`) | — | Garmin | Có | — | `metrics` |
| `hr.resting` | Nhịp tim nghỉ | nhịp/phút | `bpm` | 54 nhịp/phút | −2 nhịp/phút so với nền | Garmin | Có | 7/30/90 | `metrics` |
| `hr.resting_7d` | Nhịp tim nghỉ trung bình 7 ngày | nhịp/phút | `bpm` | 55 nhịp/phút | — | Garmin | Có | — | `metrics` |
| `hr.abnormal_events` | Nhịp tim cao bất thường | nhịp/phút | `list` | 14:22 · 128 nhịp/phút | — | Garmin | Có | — | Trường `abnormalHr.events` |
| `spo2.day_avg` | SpO2 trung bình ngày | % | `percent` | 96% | — | Garmin | Có | 7/30/90 | `metrics` |
| `spo2.day_min` | SpO2 thấp nhất ngày | % | `percent` | 90% | — | Garmin | Có | — | `metrics` |
| `spo2.latest` | SpO2 gần nhất | % | `percent` | 97% | — | Garmin | Có | — | `metrics` |
| `spo2.sleep_avg` | SpO2 trung bình khi ngủ | % | `percent` | 95% | — | Garmin | Có | — | `metrics` |
| `spo2.avg_7d` | SpO2 trung bình 7 ngày | % | `percent` | 96% | — | Garmin | Có | — | `metrics` |
| `spo2.hourly` | SpO2 theo giờ | % | `series` | Chuỗi trong ngày | — | Garmin | Có | — | Đường trong ngày 24 giờ (charts.md §5) |
| `resp.day_avg` | Nhịp thở ban ngày | nhịp thở/phút | `brpm` | 15,1 nhịp thở/phút | — | Garmin | Có | 7/30/90 | `metrics` |
| `resp.day_min` | Nhịp thở thấp nhất ban ngày | nhịp thở/phút | `brpm` | 10,2 nhịp thở/phút | — | Garmin | Có | — | `metrics` |
| `resp.day_max` | Nhịp thở cao nhất ban ngày | nhịp thở/phút | `brpm` | 22,4 nhịp thở/phút | — | Garmin | Có | — | `metrics` |
| `recovery.skin_temp` | Nhiệt độ da khi ngủ | °C | `decimal1` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |
| `fitness.training_readiness` | Training Readiness | — | `integer` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |
| `recovery.vendor_recovery_time` | Thời gian hồi phục (Garmin) | phút | `duration` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |

### Strain (`strain`, 14 mã)

| Mã | Tên tiếng Việt | Đơn vị API | Định dạng | Ví dụ hiển thị | So với nền | Nguồn | Hỗ trợ | Xu hướng | Nằm ở |
|---|---|---|---|---|---|---|---|---|---|
| `strain.day` | Strain | — | `decimal1` | 12,4 | +1,6 so với nền | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `strain.target` | Strain mục tiêu | — | `decimal1` | 11,1–14,1 | — | Kinetiq tự tính | Có | — | `metrics` |
| `load.acute` | Tải 7 ngày | TRIMP | `integer` | 86 TRIMP | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `load.chronic` | Tải 28 ngày | TRIMP | `integer` | 79 TRIMP | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `load.acwr` | Tỷ lệ tải 7/28 ngày | — | `decimal2` | 1,09 | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `hr.min` | Nhịp tim thấp nhất ngày | nhịp/phút | `bpm` | 48 nhịp/phút | — | Garmin | Có | — | `metrics` |
| `hr.max` | Nhịp tim cao nhất ngày | nhịp/phút | `bpm` | 171 nhịp/phút | — | Garmin | Có | 7/30/90 | `metrics` |
| `hr.series` | Nhịp tim trong ngày | nhịp/phút | `series` | Chuỗi trong ngày | — | Garmin | Có | — | Đường trong ngày 24 giờ (charts.md §5) |
| `activity_day.intensity_min.moderate` | Phút vận động vừa | phút | `duration` | 34p | — | Garmin | Có | 7/30/90 | `metrics` |
| `activity_day.intensity_min.vigorous` | Phút vận động mạnh | phút | `duration` | 28p | — | Garmin | Có | 7/30/90 | `metrics` |
| `activity_day.intensity_min.goal` | Mục tiêu phút vận động trong tuần | phút | `duration` | 2g30p | — | Garmin | Có | — | `metrics` |
| `fitness.training_status` | Training Status | — | `label` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |
| `load.vendor_acute` | Acute Load (Garmin) | — | `integer` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |
| `load.vendor_ratio` | Tỷ lệ tải (Garmin) | — | `decimal2` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |

### Stress và năng lượng (`stress`, 32 mã)

| Mã | Tên tiếng Việt | Đơn vị API | Định dạng | Ví dụ hiển thị | So với nền | Nguồn | Hỗ trợ | Xu hướng | Nằm ở |
|---|---|---|---|---|---|---|---|---|---|
| `stress.avg` | Stress trung bình (Garmin) | — | `integer` | 32 | — | Garmin | Có | 7/30/90 | `metrics` |
| `stress.max` | Stress cao nhất (Garmin) | — | `integer` | 88 | — | Garmin | Có | — | `metrics` |
| `stress.duration.rest` | Thời gian Nghỉ (Garmin) | giây | `duration` | 6g52p | — | Garmin | Có | — | `metrics` |
| `stress.duration.low` | Thời gian Thấp (Garmin) | giây | `duration` | 3g06p | — | Garmin | Có | — | `metrics` |
| `stress.duration.medium` | Thời gian Vừa (Garmin) | giây | `duration` | 1g32p | — | Garmin | Có | — | `metrics` |
| `stress.duration.high` | Thời gian Cao (Garmin) | giây | `duration` | 28p | — | Garmin | Có | — | `metrics` |
| `stress.duration.activity` | Thời gian Vận động (Garmin) | giây | `duration` | 1g17p | — | Garmin | Có | — | `metrics` |
| `stress.duration.uncategorized` | Thời gian không phân loại (Garmin) | giây | `duration` | 1g04p | — | Garmin | Có | — | `metrics` |
| `stress.qualifier` | Mức stress ngày (Garmin) | — | `label` | Cân bằng (`BALANCED`) | — | Garmin | Có | — | `metrics` |
| `stress.vendor_series` | Stress theo giờ (Garmin) | — | `series` | Thiết bị không hỗ trợ | — | Garmin | Không | — | Không vẽ: gói Personal không có stress theo giờ; trục 24 giờ dùng Căng thẳng tự tính |
| `energy.vendor_max` | Body Battery cao nhất (Garmin) | — | `integer` | 92 | — | Garmin | Có | 7/30/90 | `metrics` |
| `energy.vendor_min` | Body Battery thấp nhất (Garmin) | — | `integer` | 24 | — | Garmin | Có | — | `metrics` |
| `energy.vendor_latest` | Body Battery (Garmin) | — | `integer` | 41 | — | Garmin | Có | — | `metrics` |
| `energy.vendor_charged` | Body Battery nạp (Garmin) | — | `integer` | 63 | — | Garmin | Có | — | `metrics` |
| `energy.vendor_drained` | Body Battery tiêu (Garmin) | — | `integer` | 68 | — | Garmin | Có | — | `metrics` |
| `energy.vendor_series` | Body Battery trong ngày (Garmin) | — | `series` | Chuỗi trong ngày | — | Garmin | Có | — | Đường phụ trong ngày 24 giờ để đối chiếu (charts.md §5) |
| `energy.vendor_events` | Sự kiện Body Battery (Garmin) | — | `list` | Ngủ trưa · 25p · +6 | — | Garmin | Có | — | Trường `bodyBatteryEvents` |
| `stress.self_avg` | Căng thẳng | — | `integer` | 38 | +7 so với nền | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `stress.self_max` | Căng thẳng cao nhất | — | `integer` | 93 | — | Kinetiq tự tính | Có | — | `metrics` |
| `stress.self_sleep_avg` | Căng thẳng khi ngủ | — | `integer` | 12 | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `stress.self_duration.rest` | Thời gian Nghỉ | giây | `duration` | 4g56p | — | Kinetiq tự tính | Có | — | `metrics` |
| `stress.self_duration.low` | Thời gian Thấp | giây | `duration` | 5g06p | — | Kinetiq tự tính | Có | — | `metrics` |
| `stress.self_duration.medium` | Thời gian Vừa | giây | `duration` | 2g06p | — | Kinetiq tự tính | Có | — | `metrics` |
| `stress.self_duration.high` | Thời gian Cao | giây | `duration` | 56p | — | Kinetiq tự tính | Có | — | `metrics` |
| `stress.self_duration.activity` | Thời gian Vận động | giây | `duration` | 2g16p | — | Kinetiq tự tính | Có | — | `metrics` |
| `stress.self_duration.unmeasured` | Thời gian Không đo | giây | `duration` | 1g00p | — | Kinetiq tự tính | Có | — | `metrics` |
| `stress.self_coverage` | Độ phủ dữ liệu đeo | % | `percent` | 94% | — | Kinetiq tự tính | Có | — | `metrics` |
| `energy.self_wake` | Năng lượng lúc dậy | — | `integer` | 94 | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `energy.self_bed` | Năng lượng lúc đi ngủ | — | `integer` | 29 | — | Kinetiq tự tính | Có | 7/30/90 | `metrics` |
| `energy.self_min` | Năng lượng thấp nhất | — | `integer` | 28 | — | Kinetiq tự tính | Có | — | `metrics` |
| `energy.self_charged` | Năng lượng nạp | — | `integer` | 65 | — | Kinetiq tự tính | Có | — | `metrics` |
| `energy.self_drained` | Năng lượng tiêu | — | `integer` | 66 | — | Kinetiq tự tính | Có | — | `metrics` |

### Thể lực (`fitness`, 13 mã)

| Mã | Tên tiếng Việt | Đơn vị API | Định dạng | Ví dụ hiển thị | So với nền | Nguồn | Hỗ trợ | Xu hướng | Nằm ở |
|---|---|---|---|---|---|---|---|---|---|
| `fitness.vo2max` | VO2 max | ml/kg/phút | `decimal1` | 48,6 ml/kg/phút | — | Garmin | Có | 7/30/90 | `metrics` |
| `fitness.vendor_age` | Tuổi thể lực (Garmin) | tuổi | `integer` | 34 tuổi | — | Garmin | Có | 7/30/90 | `metrics` |
| `fitness.vendor_age.components` | Thành phần tuổi thể lực (Garmin) | — | `list` | BMI 22,6 · 52 nhịp/phút | — | Garmin | Có | — | Trường `fitnessAgeComponents` |
| `zones.hr_max` | Nhịp tim tối đa dùng cho vùng | nhịp/phút | `bpm` | 184 nhịp/phút | — | Garmin | Có | — | `metrics` |
| `zones.hr_rest` | Nhịp tim nghỉ dùng cho vùng | nhịp/phút | `bpm` | 54 nhịp/phút | — | Garmin | Có | — | `metrics` |
| `zones.lthr` | Nhịp tim ngưỡng lactate | nhịp/phút | `bpm` | 166 nhịp/phút | — | Garmin | Có | — | `metrics` |
| `zones.floor` | Mốc dưới năm vùng nhịp tim | nhịp/phút | `list` | Vùng 2 từ 129 nhịp/phút | — | Garmin | Có | — | Trường `hrZoneFloors` |
| `zones.method` | Cách tính vùng nhịp tim | — | `label` | Theo ngưỡng lactate (`LACTATE_THRESHOLD`) | — | Garmin | Có | — | `metrics` |
| `fitness.endurance_score` | Endurance Score | — | `integer` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |
| `fitness.hill_score` | Hill Score | — | `integer` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |
| `fitness.race_prediction` | Dự đoán thành tích | phút | `duration` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |
| `fitness.heat_acclimation` | Thích nghi nhiệt | % | `percent` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |
| `fitness.altitude_acclimation` | Thích nghi độ cao | m | `integer` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |

### Sinh hoạt và cơ thể (`body`, 22 mã)

| Mã | Tên tiếng Việt | Đơn vị API | Định dạng | Ví dụ hiển thị | So với nền | Nguồn | Hỗ trợ | Xu hướng | Nằm ở |
|---|---|---|---|---|---|---|---|---|---|
| `activity_day.steps` | Bước chân | bước | `steps` | 8.432 bước | +782 bước so với nền | Garmin | Có | 7/30/90 | `metrics` |
| `activity_day.steps_goal` | Mục tiêu bước | bước | `steps` | 8.000 bước | — | Garmin | Có | — | `metrics` |
| `activity_day.distance` | Quãng đường đi bộ | m | `distance` | 6,1 km | — | Garmin | Có | 7/30/90 | `metrics` |
| `activity_day.floors_up` | Tầng leo | tầng | `integer` | 9 tầng | — | Garmin | Có | 7/30/90 | `metrics` |
| `activity_day.floors_down` | Tầng xuống | tầng | `integer` | 7 tầng | — | Garmin | Có | — | `metrics` |
| `activity_day.kcal_active` | Calo vận động | kcal | `kcal` | 612 kcal | — | Garmin | Có | 7/30/90 | `metrics` |
| `activity_day.kcal_resting` | Calo nghỉ | kcal | `kcal` | 1.655 kcal | — | Garmin | Có | — | `metrics` |
| `activity_day.kcal_total` | Tổng calo | kcal | `kcal` | 2.267 kcal | — | Garmin | Có | 7/30/90 | `metrics` |
| `body.weight` | Cân nặng | kg | `decimal1` | 58,4 kg | — | Garmin | Có | 7/30/90 | `metrics` |
| `body.bmi` | BMI | — | `decimal1` | 21,7 | — | Garmin | Có | 7/30/90 | `metrics` |
| `body.fat_pct` | Tỷ lệ mỡ | % | `decimal1` | 24,6% | — | Garmin | Có | 7/30/90 | `metrics` |
| `body.muscle` | Khối lượng cơ | kg | `decimal1` | 41,2 kg | — | Garmin | Có | 7/30/90 | `metrics` |
| `body.bone` | Khối lượng xương | kg | `decimal1` | 2,4 kg | — | Garmin | Có | — | `metrics` |
| `body.water_pct` | Tỷ lệ nước | % | `decimal1` | 53,8% | — | Garmin | Có | — | `metrics` |
| `body.visceral_fat` | Mỡ nội tạng | — | `integer` | 4 | — | Garmin | Có | — | `metrics` |
| `body.metabolic_age` | Tuổi trao đổi chất | tuổi | `integer` | 29 tuổi | — | Garmin | Có | — | `metrics` |
| `body.weight_goal` | Cân nặng mục tiêu | kg | `decimal1` | 57,0 kg | — | Garmin | Có | — | `metrics` |
| `nutrition.water_ml` | Nước đã uống | ml | `integer` | 1.750 ml | — | Garmin | Có | 7/30/90 | `metrics` |
| `nutrition.water_goal_ml` | Mục tiêu nước | ml | `integer` | 2.450 ml | — | Garmin | Có | — | `metrics` |
| `cycle.phase` | Giai đoạn chu kỳ | — | `label` | Nang noãn (`follicular`) | — | Garmin | Có | — | `metrics` |
| `device.model` | Mẫu thiết bị | — | `label` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |
| `device.battery` | Pin thiết bị | % | `percent` | Thiết bị không hỗ trợ | — | Garmin | Không | — | `metrics` |

### Chi tiết hoạt động (`activity`, 53 mã)

| Mã | Tên tiếng Việt | Đơn vị API | Định dạng | Ví dụ hiển thị | So với nền | Nguồn | Hỗ trợ | Xu hướng | Nằm ở |
|---|---|---|---|---|---|---|---|---|---|
| `workout.strain` | Strain buổi tập | — | `decimal1` | 8,9 | — | Kinetiq tự tính | Có | — | `metrics` |
| `workout.muscular_load` | Tải cơ bắp | kg | `integer` | 3.300 kg | — | Kinetiq tự tính | Có | — | `metrics` |
| `workout.duration` | Thời lượng | phút | `duration` | 42p | — | Garmin | Có | — | `metrics` |
| `workout.moving` | Thời gian di chuyển | phút | `duration` | 42p | — | Garmin | Có | — | `metrics` |
| `workout.elapsed` | Tổng thời gian | phút | `duration` | 43p | — | Garmin | Có | — | `metrics` |
| `workout.distance` | Quãng đường | m | `distance` | 7,4 km | — | Garmin | Có | — | `metrics` |
| `workout.speed_avg` | Tốc độ trung bình | m/s | `pace` | 5:42/km | — | Garmin | Có | — | `metrics` |
| `workout.speed_max` | Tốc độ tối đa | m/s | `pace` | 4:20/km | — | Garmin | Có | — | `metrics` |
| `workout.gap` | Tốc độ quy đổi dốc | m/s | `pace` | 5:37/km | — | Garmin | Có | — | `metrics` |
| `workout.hr_avg` | Nhịp tim trung bình | nhịp/phút | `bpm` | 152 nhịp/phút | — | Garmin | Có | — | `metrics` |
| `workout.hr_max` | Nhịp tim cao nhất | nhịp/phút | `bpm` | 171 nhịp/phút | — | Garmin | Có | — | `metrics` |
| `workout.hr_min` | Nhịp tim thấp nhất | nhịp/phút | `bpm` | 98 nhịp/phút | — | Garmin | Có | — | `metrics` |
| `workout.hr_zone_time` | Thời gian theo vùng nhịp tim | phút | `list` | Vùng 2 · 32p | — | Garmin | Có | — | Trường `hrZones` |
| `workout.power_avg` | Công suất trung bình | W | `integer` | 268 W | — | Garmin | Có | — | `metrics` |
| `workout.power_max` | Công suất tối đa | W | `integer` | 412 W | — | Garmin | Có | — | `metrics` |
| `workout.power_norm` | Công suất chuẩn hoá | W | `integer` | 276 W | — | Garmin | Có | — | `metrics` |
| `workout.power_zone_time` | Thời gian theo vùng công suất | phút | `list` | Vùng 3 · 18p | — | Garmin | Có | — | Trường `powerZones` |
| `workout.cadence_avg` | Guồng chân trung bình | bước/phút | `integer` | 172 bước/phút | — | Garmin | Có | — | `metrics` |
| `workout.cadence_max` | Guồng chân tối đa | bước/phút | `integer` | 186 bước/phút | — | Garmin | Có | — | `metrics` |
| `workout.running_dynamics.ground_contact` | Thời gian tiếp đất | ms | `ms` | 248 ms | — | Garmin | Có | — | `metrics` |
| `workout.running_dynamics.vertical_oscillation` | Dao động dọc | cm | `decimal1` | 8,6 cm | — | Garmin | Có | — | `metrics` |
| `workout.running_dynamics.vertical_ratio` | Tỷ lệ dọc | % | `decimal1` | 7,9% | — | Garmin | Có | — | `metrics` |
| `workout.running_dynamics.stride_length` | Sải chân | cm | `integer` | 102 cm | — | Garmin | Có | — | `metrics` |
| `workout.elevation_gain` | Độ cao leo | m | `integer` | 38 m | — | Garmin | Có | — | `metrics` |
| `workout.elevation_loss` | Độ cao xuống | m | `integer` | 36 m | — | Garmin | Có | — | `metrics` |
| `workout.elevation_min` | Độ cao thấp nhất | m | `integer` | 4 m | — | Garmin | Có | — | `metrics` |
| `workout.elevation_max` | Độ cao cao nhất | m | `integer` | 21 m | — | Garmin | Có | — | `metrics` |
| `workout.te_aerobic` | Hiệu quả tập hiếu khí | — | `decimal1` | 3,4 | — | Garmin | Có | — | `metrics` |
| `workout.te_anaerobic` | Hiệu quả tập kỵ khí | — | `decimal1` | 1,2 | — | Garmin | Có | — | `metrics` |
| `workout.te_label` | Nhận xét hiệu quả tập (Garmin) | — | `label` | Tempo (`TEMPO`) | — | Garmin | Có | — | `metrics` |
| `workout.vendor_load` | Tải buổi tập (Garmin) | — | `integer` | 112 | — | Garmin | Có | — | `metrics` |
| `workout.kcal` | Calo | kcal | `kcal` | 486 kcal | — | Garmin | Có | — | `metrics` |
| `workout.kcal_bmr` | Calo nền trong buổi | kcal | `kcal` | 61 kcal | — | Garmin | Có | — | `metrics` |
| `workout.intensity_min.moderate` | Phút vận động vừa | phút | `duration` | 6p | — | Garmin | Có | — | `metrics` |
| `workout.intensity_min.vigorous` | Phút vận động mạnh | phút | `duration` | 34p | — | Garmin | Có | — | `metrics` |
| `workout.body_battery_delta` | Body Battery thay đổi (Garmin) | — | `integer` | −11 | — | Garmin | Có | — | `metrics` |
| `workout.water_loss_est` | Nước mất ước tính | ml | `integer` | 620 ml | — | Garmin | Có | — | `metrics` |
| `workout.stamina_begin` | Sức bền tiềm năng lúc bắt đầu | % | `percent` | 100% | — | Garmin | Có | — | `metrics` |
| `workout.stamina_end` | Sức bền tiềm năng lúc kết thúc | % | `percent` | 71% | — | Garmin | Có | — | `metrics` |
| `workout.stamina_min` | Sức bền khả dụng thấp nhất | % | `percent` | 68% | — | Garmin | Có | — | `metrics` |
| `workout.impact_load` | Tải va chạm | — | `decimal1` | 54,2 | — | Garmin | Có | — | `metrics` |
| `workout.temp_avg` | Nhiệt độ trung bình | °C | `decimal1` | 26,4 °C | — | Garmin | Có | — | `metrics` |
| `workout.temp_min` | Nhiệt độ thấp nhất | °C | `decimal1` | 25,1 °C | — | Garmin | Có | — | `metrics` |
| `workout.temp_max` | Nhiệt độ cao nhất | °C | `decimal1` | 28,2 °C | — | Garmin | Có | — | `metrics` |
| `workout.recovery_hr` | Nhịp tim hồi phục | nhịp/phút | `bpm` | 31 nhịp/phút | — | Garmin | Có | — | `metrics` |
| `workout.rpe` | Cảm nhận gắng sức | — | `integer` | 6 | — | Garmin | Có | — | `metrics` |
| `workout.feel` | Cảm giác sau buổi tập | — | `integer` | 75 | — | Garmin | Có | — | `metrics` |
| `workout.compliance` | Mức tuân thủ giáo án | % | `percent` | 92% | — | Garmin | Có | — | `metrics` |
| `workout.splits` | Các đoạn | — | `list` | Đoạn 3 · 1,0 km · 5:12/km | — | Garmin | Có | — | Trường `laps` |
| `workout.best_splits` | Thời gian tốt nhất theo cự ly | phút | `list` | 5 km · 26:48 | — | Garmin | Có | — | Trường `bestSplits` |
| `workout.strength_sets` | Bài tập sức mạnh | — | `list` | Squat · 4 hiệp × 8 lần · 60 kg | — | Garmin | Có | — | Trường `strengthSets` |
| `workout.plan_steps` | Các bước giáo án | — | `list` | Bước 2 · Chạy 20p · Vùng 2 | — | Garmin | Có | — | Trường `planSteps` |
| `workout.route` | Đường chạy | — | `series` | Chưa hỗ trợ bản đồ | — | Garmin | Không | — | Không vẽ: ô `Chưa hỗ trợ bản đồ` (charts.md §8) |

## 5. Bản dịch nhãn chữ Garmin

So khớp không phân biệt hoa thường (`follicular` = `FOLLICULAR`). Giá trị Garmin chưa có trong bảng
hiện `Chưa có bản dịch` và ghi log phía máy chủ; không hiện chữ thô tiếng Anh.

### `sleep.breathing_disruption`: Mức gián đoạn hô hấp

| Garmin trả | Hiển thị |
|---|---|
| `NONE` | Không có |
| `LOW` | Thấp |
| `MODERATE` | Vừa |
| `HIGH` | Cao |

### `circadian.alignment_status`: Độ khớp nhịp sinh học

| Garmin trả | Hiển thị |
|---|---|
| `ALIGNED` | Khớp nhịp sinh học |
| `SLIGHTLY_MISALIGNED` | Hơi lệch nhịp sinh học |
| `MISALIGNED` | Lệch nhịp sinh học |

### `hrv.vendor_status`: HRV Status (Garmin)

| Garmin trả | Hiển thị |
|---|---|
| `BALANCED` | Cân bằng |
| `UNBALANCED` | Mất cân bằng |
| `LOW` | Thấp |
| `POOR` | Kém |
| `NONE` | Chưa có trạng thái |

### `stress.qualifier`: Mức stress ngày (Garmin)

| Garmin trả | Hiển thị |
|---|---|
| `CALM` | Thư thái |
| `BALANCED` | Cân bằng |
| `STRESSFUL` | Stress cao |
| `VERY_STRESSFUL` | Stress rất cao |
| `UNKNOWN` | Chưa xác định |

### `zones.method`: Cách tính vùng nhịp tim

| Garmin trả | Hiển thị |
|---|---|
| `LACTATE_THRESHOLD` | Theo ngưỡng lactate |
| `HR_RESERVE` | Theo dự trữ nhịp tim |
| `HR_MAX` | Theo nhịp tim tối đa |

### `cycle.phase`: Giai đoạn chu kỳ

| Garmin trả | Hiển thị |
|---|---|
| `MENSTRUAL` | Hành kinh |
| `FOLLICULAR` | Nang noãn |
| `OVULATION` | Rụng trứng |
| `LUTEAL` | Hoàng thể |

### `workout.te_label`: Nhận xét hiệu quả tập (Garmin)

| Garmin trả | Hiển thị |
|---|---|
| `RECOVERY` | Hồi phục |
| `AEROBIC_BASE` | Nền hiếu khí |
| `TEMPO` | Tempo |
| `LACTATE_THRESHOLD` | Ngưỡng lactate |
| `VO2MAX` | VO2 max |
| `ANAEROBIC_CAPACITY` | Sức bền kỵ khí |
| `SPRINT` | Nước rút |
| `NO_BENEFIT` | Chưa rõ tác dụng |
| `UNKNOWN` | Chưa xác định |

### `energy.vendor_events`: Sự kiện Body Battery (Garmin) (trường `type`)

| Garmin trả | Hiển thị |
|---|---|
| `SLEEP` | Ngủ |
| `NAP` | Ngủ trưa |
| `ACTIVITY` | Vận động |
| `RECOVERY` | Nghỉ ngơi |
| `STRESS` | Stress |

Mã `label` không cần bảng dịch:

- `fitness.training_status`: `unsupported`: gói Personal không trả.
- `device.model`: `unsupported`; nếu sau này có, là tên riêng của thiết bị (Fenix 8, Cirqa), giữ nguyên.

