# Màn Hồi phục và thẻ cảnh báo lệch nền

Đặc tả giao diện màn `/chi-so/hoi-phuc`. Khung chung (route, `?ngay=`, `?khoang=`, khối đầu màn, thẻ tóm tắt,
mục Xu hướng, danh sách chi tiết, trạng thái cấp màn) ở [`metrics-sleep.md`](metrics-sleep.md) §1; tệp này
chỉ ghi phần riêng. Biểu đồ lấy nguyên từ [`charts.md`](charts.md).

| Nội dung | Nguồn dùng lại |
|---|---|
| Hình dạng dữ liệu | `RecoveryScreenResponse` (`alerts: RecommendationAlert[]`, `abnormalHr`), `TrendResponse` (`metrics.ts`) |
| Tên, đơn vị, định dạng | [`metric-dictionary.md`](metric-dictionary.md) §4 "Hồi phục" |
| Vòng `sm`, bộ chọn khoảng, xu hướng và **dải nền cá nhân**, trong ngày | [`charts.md`](charts.md) §2, §3, §4 (§4.4 dải nền, §4.5 ngày thiếu), §5.5 |
| Nhãn Hồi phục, chip hiệu chỉnh | [`score-states.md`](score-states.md), `RecoveryBadge` ([design guidelines](../design-guidelines.md) §4.6) |
| Màu khối cảnh báo | [`today-screen.md`](today-screen.md) §3.4 (cùng token, khác lời văn) |
| Lời văn cảnh báo | Chốt PO #94 ([po-decisions](../../plans/261212-1556-79-e5-metrics/reports/po-decisions.md), [phase-00](../../plans/261212-1556-79-e5-metrics/phase-00-contracts-and-po.md)) |
| Công thức | [đặc tả công thức](../health-metrics-formula-spec.md) §2.2 (nền), §4 (Hồi phục), §9 (cảnh báo) |

Ba quy tắc của màn:

- **Dải nền cá nhân** (AC #96) vẽ trên ba biểu đồ HRV, nhịp tim nghỉ, nhịp thở khi ngủ, theo charts §4.4. Mép
  dải lấy `baseline.low`, `baseline.high` của `TrendResponse` (HRV tính trên thang log nên dải lệch, ví dụ
  `48,6–60,1 ms` quanh tâm 54); số "so với nền" lấy `giá trị − baseline.mean`.
- **Ngày thiếu để trống, không nối liền** (AC #97): charts §4.5.
- **Lời cảnh báo dùng đúng bốn mẫu câu của PO #94**: chỉ mô tả so với nền của chính người dùng, không tên bệnh,
  không chẩn đoán, không khuyên đi khám. `illness` theo Spec §9 (dấu hiệu tính theo ngày); ba cảnh báo chuỗi
  không bật từ dữ liệu một đêm (việc của API, giao diện chỉ hiện `alerts` nhận được).

## 1. Thứ tự khối

Route `/chi-so/hoi-phuc?ngay=2026-12-01&khoang=30`. `h1` là `Hồi phục`.

```text
402×874                                                    y
 │ ‹ Chỉ số                                            │ 122  (1)
 │ Hồi phục              [‹]  Thứ Ba, 01/12  [›]       │ 178  (2)
 │ ┌ Cảnh báo (chỉ khi có) ──────────────────────────┐ │      (3)
 │ ┌ Tóm tắt ────────────────────────────────────────┐ │ 234  (4)
 │ │ (72) Hồi phục · ✓ Hồi phục tốt  Cập nhật lúc 14:02│ │
 │ │ HRV đêm qua 58 ms          Nhịp tim nghỉ         │ │
 │ │ +4 ms so với nền           54 nhịp/phút          │ │
 │ │                            −2 nhịp/phút so với nền│ │
 │ └─────────────────────────────────────────────────┘ │ 392
 │ Xu hướng                                            │ 404  (5) h2
 │ [ 7 ngày |▐ 30 ngày ▌| 90 ngày ]                    │ 444
 │ ┌ HRV đêm qua ────────────────────────────────────┐ │ 500
 │ │ 58 ms                                           │ │
 │ │ Thứ Ba, 01/12 · +4 ms so với nền                │ │
 │ │ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─   62 │ │ 620  đỉnh vùng vẽ
 │ │ ░░░/\░░░░░░░░/\░░  ░░░░░░░░░░/\░░░░░●      54 │ │      dải nền 48,6–60,1
 │ │ ─ ─/─\─ ─ ─ ─/─\─  ─ ─ ─ ─ ─/─\─ ─/        46 │ │ 764  đáy vùng vẽ
 ├─────────────────────────────────────────────────────┤ 776  thanh đáy
   … cuộn: nhãn trục, chú giải "Nền của bạn 49–60 ms · 3 ngày không có dữ liệu",
       năm thẻ xu hướng còn lại, (6) Đêm qua, (7) Nhịp tim cao bất thường, (8) Chi tiết, (9) Liên quan
```

| # | Khối | `data-slot` | Thành phần (tên theo charts.md) | Mã `METRIC_CATALOG`, trường |
|---|---|---|---|---|
| 1–2 | Quay lại, `Hồi phục`, bộ chọn ngày | `back`, `title` | metrics-sleep §1.2 | — |
| 3 | Cảnh báo lệch nền | `alerts` | Thẻ cảnh báo mục 2 (chỉ khi `alerts` có phần tử) | Trường `alerts` |
| 4 | Tóm tắt | `summary` | Thẻ tóm tắt (metrics-sleep §1.3): vòng `sm` màu theo dải Hồi phục, `BandLabel` `Hồi phục tốt`; hai ô số có dòng so với nền | `recovery.score`; `hrv.night_avg`, `hr.resting` |
| 5 | Xu hướng | `trends` | **Bộ chọn khoảng** + sáu **Biểu đồ xu hướng** (mục 3) | `hrv.night_avg`, `hr.resting`, `sleep.resp_avg`, `recovery.score`, `spo2.day_avg`, `energy.vendor_max` |
| 6 | Đêm qua | `night` | Hai **Đường cong trong ngày** biến thể `hrv.night_series` và `spo2.hourly` (charts §5.5), mục 4 | `hrv.night_series`, `spo2.hourly` |
| 7 | Nhịp tim cao bất thường | `abnormal-hr` | `Card` + danh sách (mục 5) | `hr.abnormal_events` (trường `abnormalHr`) |
| 8 | Chi tiết | `details` | Năm nhóm `ListGroup` (mục 6) | Các mã còn lại, kể cả ba mã `Thiết bị không hỗ trợ` |
| 9 | Liên quan | `related` | `ListGroup` một `ListRow` có `href` | — |

Thẻ cảnh báo đứng **trên** thẻ tóm tắt: đó là thông tin cần biết trước con số, cùng thứ tự với khối cảnh báo
nằm đầu thẻ khuyến nghị ở Hôm nay.

Thẻ tóm tắt cao 16 + hàng vòng 56 + 12 + ô số 58 + 16 = **158**. Hai ô:

| Ô | Chữ (ca mẫu) | Mã |
|---|---|---|
| 1 | `HRV đêm qua` · `58 ms` · `+4 ms so với nền` | `hrv.night_avg` (`baseline.mean` 54) |
| 2 | `Nhịp tim nghỉ` · `54 nhịp/phút` · `−2 nhịp/phút so với nền` | `hr.resting` (`baseline.mean` 56) |

## 2. Thẻ cảnh báo lệch nền

`section data-slot="alerts" aria-labelledby="canh-bao-tieu-de"` có `h2 id="canh-bao-tieu-de" class="sr-only"`
`Cảnh báo lệch nền`. Mỗi cảnh báo một `Card` (`gap-3` giữa các thẻ), sắp theo thứ tự API (`illness`,
`hrv_low_streak`, `rhr_high_streak`, `resp_high`). Dưới thẻ cuối, **một lần**, câu chung.

```text
┌ Card bg-recovery-fair-soft border-recovery-fair ──────────── 370 ┐
│ (!)  HRV thấp hơn mức nền                                         │ tiêu đề footnote semibold 18
│      HRV của bạn thấp hơn mức nền 3 ngày liên tiếp               │ mô tả footnote 2 dòng 36
│      (29/11–01/12).                                               │
│      53 → 51 → 49 ms · nền 58 ms                                  │ chuỗi số caption 16
└───────────────────────────────────────────────────────────────────┘
Đây là so sánh với mức nền của bạn, không phải chẩn đoán.            caption text-muted
```

| Phần | Đặc tả |
|---|---|
| Vỏ | `Card` có `border` 1px; `illness`: `bg-recovery-low-soft border-danger`, biểu tượng `TriangleAlert` `text-danger`; ba mã chuỗi: `bg-recovery-fair-soft border-recovery-fair`, biểu tượng `CircleAlert` `text-recovery-fair`. Cùng cặp màu today-screen §3.4 (đã đo: `text` trên `recovery-fair-soft` 14,09:1, trên `recovery-low-soft` 15,32:1) |
| Hàng | `flex items-start gap-3`; biểu tượng 20 `aria-hidden`; cột chữ `min-w-0 flex-col` |
| Tiêu đề | `h3` `text-footnote font-semibold text-text`, đúng chữ PO; trước nó `span sr-only` `Cảnh báo:` (`illness`) hoặc `Lưu ý:` (ba mã còn lại) vì mức không được chỉ dựa vào màu và hình biểu tượng |
| Mô tả | `p` `text-footnote text-text` (`gap-0.5` dưới tiêu đề), đúng mẫu PO, thay biến theo bảng dưới |
| Chuỗi số | `p` `font-numeric text-caption text-text-muted tabular-nums` (cách 4): số của `series` nối ` → `, đơn vị một lần, rồi ` · nền ` + `baseline` cùng đơn vị. `illness` không có dòng này (`series` rỗng) |
| Câu chung | `p` `text-caption text-text-muted` ngay dưới thẻ cuối (cách 8), một lần cho cả mục: `Đây là so sánh với mức nền của bạn, không phải chẩn đoán.` |
| Bấm | Không bấm được; không có nút tắt; không `role="alert"` (nội dung lúc mở màn, như Hôm nay) |

Lời văn (PO #94, không đổi chữ):

| `code` | Tiêu đề | Mô tả | Biến | Chuỗi số (ví dụ) |
|---|---|---|---|---|
| `hrv_low_streak` | `HRV thấp hơn mức nền` | `HRV của bạn thấp hơn mức nền 3 ngày liên tiếp ({ngày đầu}–{ngày cuối}).` | `{ngày cuối}` = ngày đang xem; `{ngày đầu}` = ngày đang xem − (`series.length` − 1) ngày; dạng `dd/mm`, gạch en | `53 → 51 → 49 ms · nền 58 ms` |
| `rhr_high_streak` | `Nhịp tim nghỉ cao hơn mức nền` | `Nhịp tim nghỉ cao hơn mức nền {+n bpm} trong 3 ngày liên tiếp.` | `n` = `round(min(series) − baseline)`, viết `formatDelta(n, "bpm")` (`+5 bpm`): mức vượt nhỏ nhất, đúng với cả 3 ngày | `61 → 62 → 63 bpm · nền 56 bpm` |
| `resp_high` | `Nhịp thở khi ngủ cao hơn mức nền` | `Nhịp thở khi ngủ cao hơn mức nền 2 đêm liên tiếp.` | — | `16,9 → 17,2 nhịp thở/phút · nền 15,1 nhịp thở/phút` |
| `illness` | `Nhiều chỉ số cùng lệch nền` | `Hôm nay có {n} chỉ số cùng lệch khỏi mức nền. Nên ưu tiên nghỉ ngơi.` | `{n}` = số dấu hiệu (≥ 2). **Hợp đồng hiện chưa có trường này** (`series: []`), xem báo cáo luồng | — |

- Đơn vị `bpm` trong thẻ cảnh báo theo đúng mẫu PO; phần còn lại của màn dùng `nhịp/phút` của danh mục.
- Ví dụ `rhr_high_streak` tính theo Spec §9 với nền 56 ± 2,5: ngưỡng `μ + max(2σ, 5)` = 61; chuỗi 61, 62, 63 nên
  `n = 61 − 56 = +5`.

Cao: một thẻ 16 + 18 + 2 + 36 + 4 + 16 + 16 = **108**; `illness` 88 (không dòng chuỗi số). Mục có một cảnh báo:
108 + 8 + câu chung 16 = 132, cộng `gap-3` 12 tới thẻ tóm tắt.

## 3. Sáu thẻ xu hướng

Mục 1.4 của metrics-sleep: `SectionHeader` `Xu hướng`, một bộ chọn khoảng, các thẻ cùng khoảng. Ba thẻ đầu là AC
#96 (dải nền); dữ liệu lấy bằng `GET /api/metrics/trend` cho từng mã, kể cả hai mã thuộc màn khác
(`sleep.resp_avg` của Giấc ngủ, `energy.vendor_max` của Stress): xu hướng tra theo mã, không theo màn, nên không
đổi hợp đồng.

| # | Mã | `h3` | Kiểu | Màu | Dòng đọc số mặc định (ca mẫu) | Chú giải |
|---|---|---|---|---|---|---|
| 1 | `hrv.night_avg` | `HRV đêm qua` | Đường, **dải nền** | `text` | `58 ms` · `Thứ Ba, 01/12 · +4 ms so với nền` | `[┄] Nền của bạn 49–60 ms · 3 ngày không có dữ liệu` |
| 2 | `hr.resting` | `Nhịp tim nghỉ` | Đường, **dải nền** | `text` | `54 nhịp/phút` · `Thứ Ba, 01/12 · −2 nhịp/phút so với nền` | `[┄] Nền của bạn 54–59 nhịp/phút` |
| 3 | `sleep.resp_avg` | `Nhịp thở khi ngủ` | Đường, **dải nền** | `text` | `14,2 nhịp thở/phút` · `Thứ Ba, 01/12 · +0,2 nhịp thở/phút so với nền` | `[┄] Nền của bạn 13,4–14,6 nhịp thở/phút` |
| 4 | `recovery.score` | `Hồi phục` | Cột 0–100, màu từng cột theo `scoreBand()` | `recovery-good`, `-fair`, `-low` | `72%` · `Thứ Ba, 01/12 · Hồi phục tốt` | Số ngày thiếu; chip khi đang học |
| 5 | `spo2.day_avg` | `SpO2 trung bình ngày` | Đường, trục có `%` | `text` | `96%` · `Thứ Ba, 01/12` | Số ngày thiếu |
| 6 | `energy.vendor_max` | `Body Battery cao nhất (Garmin)` | Cột | `text-subtle` (số Garmin để đối chiếu, charts §1.2) | `92` · `Thứ Ba, 01/12` | Số ngày thiếu |

- Mép dải lấy `formatRange(baseline.low, baseline.high, đơn vị)` làm tròn theo `format` của mã: HRV `48,6–60,1`
  → `49–60 ms`; nhịp tim nghỉ `53,5–58,5` → `54–59 nhịp/phút`; nhịp thở `13,4–14,6 nhịp thở/phút`.
- Dải nền chỉ vẽ khi `baseline` khác `null` (đủ 7 ngày nền theo Spec §2.2); đang học thì không vẽ, không ghi "so
  với nền", có chip `Đang học cơ thể bạn (5/14 ngày)` (charts §4.8).
- Ngày thiếu: đường tách đoạn, vạch `unmeasured` ở đáy, chọn ngày thiếu đọc `—` và `Thứ Năm, 05/11 · Không có
  dữ liệu` (charts §4.5). Không nội suy, không vẽ 0.
- Ngày có cảnh báo không tô thêm gì trên biểu đồ (không thêm thành phần); thẻ cảnh báo ở mục 2 đã nêu khoảng ngày.

## 4. Đêm qua

`section data-slot="night"`, `SectionHeader level={2} title="Đêm qua"`, hai thẻ **Đường cong trong ngày**
(charts §5.5), mỗi thẻ cao **300** (16 + `h3` 24 + 12 + dòng đọc số 48 + 12 + SVG 172 + 16).

| Thẻ | Mã | Trục ngang | Dòng đọc số mặc định | Khi chọn | Trống |
|---|---|---|---|---|---|
| `HRV trong đêm` | `hrv.night_series` | Khoảng ngủ 23:30 → 06:10, mốc `00:00`, `02:00`, `04:00`, `06:00` | `58 ms` · `Trung bình đêm 30/11 → 01/12` | `61 ms` · `02:10` | `Chưa có HRV trong đêm` + `Đeo đồng hồ khi ngủ rồi đồng bộ Garmin.` |
| `SpO2 theo giờ` | `spo2.hourly` | 00:00–24:00 | `96%` · `Trung bình ngày · thấp nhất 90%` | `95%` · `03:00` | `Chưa có SpO2 theo giờ ngày này` + `Bật đo SpO2 trên đồng hồ để xem theo giờ.` |

Câu đọc: `HRV trong đêm 30/11 tới 01/12, từ 23:30 tới 06:10: trung bình 58 mili giây, thấp nhất 49, cao nhất 67
mili giây.`; `SpO2 theo giờ ngày 01/12/2026: trung bình 96 phần trăm, thấp nhất 95, cao nhất 97 phần trăm.`

## 5. Nhịp tim cao bất thường

`Card data-slot="abnormal-hr"`, `h3` `Nhịp tim cao bất thường`, dòng mô tả `text-footnote text-text-muted`, rồi
`ul` mỗi lần một dòng `font-numeric text-footnote text-text` cao 24: `14:22 · 128 nhịp/phút`
(`formatTime(at)` · `bpm`). Chỉ là số đo Garmin ghi lại; không lời khuyên, không "đi khám".

| Ca | Mô tả | Danh sách |
|---|---|---|
| `thresholdBpm` 120, có lần vượt | `Garmin ghi lại khi nhịp tim lúc nghỉ vượt 120 nhịp/phút.` | `14:22 · 128 nhịp/phút`, sắp theo giờ |
| `thresholdBpm` 120, `events = []` (fixture) | như trên | `Không có lần nào trong ngày này.` |
| `thresholdBpm = null`, `events = []` | `Chưa đặt ngưỡng nhịp tim cao trên Garmin.` | — |
| `hr.abnormal_events` `unsupported` | `Thiết bị không hỗ trợ` | — |

## 6. Chi tiết

Năm nhóm theo metrics-sleep §1.5, đúng thứ tự:

| Nhóm | Dòng (mã → ví dụ) |
|---|---|
| `HRV` | `hrv.night_5min_high` HRV cao nhất trong 5 phút `81 ms` · `hrv.vendor_weekly_avg` HRV trung bình 7 ngày (Garmin) `55 ms` · `hrv.vendor_baseline` Khoảng nền HRV (Garmin) `48–63 ms` · `hrv.vendor_status` HRV Status (Garmin) `Cân bằng` |
| `Nhịp tim nghỉ` | `hr.resting_7d` Nhịp tim nghỉ trung bình 7 ngày `55 nhịp/phút` |
| `SpO2` | `spo2.day_avg` SpO2 trung bình ngày `96%` · `spo2.day_min` SpO2 thấp nhất ngày `90%` · `spo2.latest` SpO2 gần nhất `97%` · `spo2.sleep_avg` SpO2 trung bình khi ngủ `95%` · `spo2.avg_7d` SpO2 trung bình 7 ngày `96%` |
| `Nhịp thở ban ngày` | `resp.day_avg` Nhịp thở ban ngày `15,1 nhịp thở/phút` · `resp.day_min` `10,2 nhịp thở/phút` · `resp.day_max` `22,4 nhịp thở/phút` |
| `Garmin không cung cấp` | `recovery.skin_temp` Nhiệt độ da khi ngủ · `fitness.training_readiness` Training Readiness · `recovery.vendor_recovery_time` Thời gian hồi phục (Garmin) — cả ba `Thiết bị không hỗ trợ` |

Nhóm `Garmin không cung cấp` luôn hiện, kể cả ngày không có dữ liệu, mô tả nhóm
`Gói Garmin Personal không trả các chỉ số này.` `Khoảng nền HRV (Garmin)` là số của Garmin, khác dải nền
Kinetiq tự tính trên biểu đồ; mô tả dòng `Để đối chiếu với nền của Kinetiq`.

**Liên quan** (khối 9): `ListRow` `href="/chi-so/stress?ngay=2026-12-01"`, tiêu đề `Năng lượng và Body Battery`,
mô tả `Xem Năng lượng tự tính và Body Battery (Garmin) trong ngày.`

### 6.1 Ánh xạ đủ 22 mã

| Mã | Khối |
|---|---|
| `recovery.score` | 4 vòng; 5 thẻ 4 |
| `hrv.night_avg`, `hr.resting` | 4 ô số; 5 thẻ 1, 2 |
| `hrv.night_series`, `spo2.hourly` | 6 |
| `hr.abnormal_events` | 7 |
| `hrv.night_5min_high`, `hrv.vendor_weekly_avg`, `hrv.vendor_baseline`, `hrv.vendor_status` | 8 HRV |
| `hr.resting_7d` | 8 Nhịp tim nghỉ |
| `spo2.day_avg`, `spo2.day_min`, `spo2.latest`, `spo2.sleep_avg`, `spo2.avg_7d` | 8 SpO2; `spo2.day_avg` thêm 5 thẻ 5 |
| `resp.day_avg`, `resp.day_min`, `resp.day_max` | 8 Nhịp thở ban ngày |
| `recovery.skin_temp`, `fitness.training_readiness`, `recovery.vendor_recovery_time` | 8 Garmin không cung cấp |
| Ngoài màn: `sleep.resp_avg`, `energy.vendor_max` | 5 thẻ 3, 6 (qua `GET /api/metrics/trend`) |

## 7. Trạng thái theo khối

| Trạng thái | 3 Cảnh báo | 4 Tóm tắt | 5 Xu hướng | 6 Đêm qua | 7 Nhịp tim cao | 8 Chi tiết |
|---|---|---|---|---|---|---|
| Đầy đủ (`recoveryScreenFullFixture`) | Không có | `72` `Hồi phục tốt`, `58 ms` `+4 ms so với nền`, `54 nhịp/phút` `−2 nhịp/phút so với nền` | Ba thẻ có dải nền | Hai đường | `Không có lần nào trong ngày này.` | Dòng có số; ba dòng không hỗ trợ |
| Có cảnh báo (`recoveryScreenAlertFixture`) | Thẻ `HRV thấp hơn mức nền` + câu chung | `49` `Hồi phục vừa`, `49 ms` `−9 ms so với nền` | Như đầy đủ | Như đầy đủ | Như đầy đủ | `HRV Status (Garmin)` `Mất cân bằng` |
| Đang học (`recoveryScreenLearningFixture`, 5/14) | Không có (cảnh báo cần nền) | Vòng `5/14` cung xám + chip `Đang học cơ thể bạn (5/14 ngày)`; `41 ms`, `63 nhịp/phút` không dòng so với nền | Không dải nền, chip đang học | `HRV trong đêm` có đường; SpO2 trống | Như đầy đủ | Như đầy đủ |
| Không có dữ liệu (`recoveryScreenNoDataFixture`) | Không có | Vòng `—`, hai ô `—` | Trống hoặc có số các ngày khác | Hai thẻ trống | `Chưa đặt ngưỡng nhịp tim cao trên Garmin.` | Bốn nhóm gộp `Không có dữ liệu`; nhóm không hỗ trợ giữ nguyên |
| Thiết bị không hỗ trợ | — | — | — | — | — | Ba dòng |
| Đang tải | — | Khung xương 158 | Khung xương charts §4.8 | Khung xương charts §5.6 | `Skeleton shape="block"` 96 | `Skeleton shape="block"` 240 |
| Lỗi | metrics-sleep §1.6 | | | | | |

Trong ca có cảnh báo, vòng Hồi phục dùng màu và nhãn dải bình thường (`Hồi phục vừa`); màn **không** đổi màu nền
hay thêm biểu tượng nào khác ngoài thẻ cảnh báo.

## 8. Phép tính màn đầu

Mốc khi không có cảnh báo: **đáy vùng vẽ biểu đồ HRV** (dải nền cá nhân thấy trọn trên màn đầu, AC #96). Khi có
cảnh báo: **đáy thẻ tóm tắt** (cảnh báo và con số hôm nay quan trọng hơn biểu đồ).

| Bước | 402×874 | 430×932 |
|---|---|---|
| Khối 3/4 bắt đầu (metrics-sleep §1.2) | 234 | 231 |
| + Tóm tắt 158 + 12 | 404 | 401 |
| + `SectionHeader` 28 + 4 | 436 | 433 |
| + khối bộ chọn dính 60 + 4 (metrics-sleep §1.4) | 500 | 497 |
| + đệm thẻ 16 + `h3` 24 + 12 + dòng đọc số 48 + 12 | 612 | 609 |
| + đỉnh vùng vẽ 8 → dải nền và đường | 620 | 617 |
| + vùng vẽ 144 → **đáy vùng vẽ** | **764** | **761** |
| Đỉnh thanh đáy | 776 | 834 |
| Còn trống | 12 | 73 |

Ca có một cảnh báo: cảnh báo 234–342, câu chung 350–366, thẻ tóm tắt 378–**536**, còn 240 (402). Ca xấu nhất bốn
cảnh báo (88 + 3 × 108 + 3 × 12 + 8 + 16 = 472): đáy thẻ tóm tắt 876, nằm dưới mép; chấp nhận vì bốn cảnh báo
cùng lúc là tình huống cần đọc cảnh báo trước. Ca Đang học (ô số 42, thẻ tóm tắt 142): đáy vùng vẽ 748.

Điều kiện: một bộ chọn khoảng cho cả mục (không mỗi thẻ một bộ chọn), không có dòng mô tả dưới `SectionHeader`
`Xu hướng`, ô số không xuống dòng (nhãn `Nhịp tim nghỉ` trong ô 163).

## 9. Trình đọc màn hình

| Phần tử | Câu đọc |
|---|---|
| Màn | `section aria-labelledby` trỏ `h1` `Hồi phục` |
| Thẻ cảnh báo | Theo thứ tự tài liệu, trước thẻ tóm tắt: `Cảnh báo lệch nền, tiêu đề cấp 2. Lưu ý: HRV thấp hơn mức nền, tiêu đề cấp 3. HRV của bạn thấp hơn mức nền 3 ngày liên tiếp, từ 29/11 tới 01/12. HRV 3 ngày gần nhất: 53, rồi 51, rồi 49 mili giây; nền 58 mili giây. Đây là so sánh với mức nền của bạn, không phải chẩn đoán.` Ngày và chuỗi số nhìn thấy `aria-hidden`, kèm bản `sr-only` như trên |
| `rhr_high_streak` | `Lưu ý: Nhịp tim nghỉ cao hơn mức nền. Nhịp tim nghỉ cao hơn mức nền tăng 5 nhịp mỗi phút trong 3 ngày liên tiếp. Nhịp tim nghỉ 3 ngày gần nhất: 61, rồi 62, rồi 63 nhịp mỗi phút; nền 56.` |
| Vòng | `Hồi phục 72%, hồi phục tốt.` (`describeScore`); đang học `Hồi phục: chưa có điểm. Đang học cơ thể bạn, đã có 5 trên 14 ngày dữ liệu.` |
| Ô số | `HRV đêm qua, 58 mili giây, tăng 4 so với nền.`; `Nhịp tim nghỉ, 54 nhịp mỗi phút, giảm 2 so với nền.` |
| Biểu đồ HRV | charts §4.8: `Xu hướng HRV đêm qua 30 ngày, từ 02/11 tới 01/12. Trung bình 55 mili giây, hôm 01/12 58 mili giây, tăng 4 so với nền. Nền của bạn từ 49 tới 60 mili giây. 3 ngày không có dữ liệu.`; slider đọc ngày thiếu `Thứ Năm, 05/11: không có dữ liệu` |
| Dòng không hỗ trợ | `Nhiệt độ da khi ngủ: thiết bị không hỗ trợ.`, `Training Readiness: thiết bị không hỗ trợ.` |

## 10. Màu, vùng chạm, chuyển động

- Đỏ, vàng, xanh lá chỉ ở vòng và cột Hồi phục, và nền thẻ cảnh báo (cặp `*-soft` đã đo). HRV, nhịp tim nghỉ,
  nhịp thở, SpO2 là `text` (trung tính, charts §1.2); Body Battery `text-subtle`. Dải nền là màu đặc
  `chart-baseline`, mép nét đứt `text-subtle`, không độ đục.
- Màu không là tín hiệu duy nhất: nhãn `Hồi phục tốt`/`Hồi phục vừa`/`Cần nghỉ ngơi` có biểu tượng; cảnh báo có
  biểu tượng khác hình và chữ ẩn `Cảnh báo:`/`Lưu ý:`; dải nền có mép nét đứt và chú giải chữ.
- Vùng chạm: `‹ ›` 44×44; đoạn bộ chọn khoảng 123,3×44 (132,7×44); vùng vẽ xu hướng 290×144 (318×144); vùng vẽ
  trong ngày 290×128; dòng Liên quan 370×66. Thẻ cảnh báo, thẻ tóm tắt không bấm được.
- Chuyển động như metrics-sleep §6; thẻ cảnh báo không trượt vào, không nhấp nháy.

## 11. Dữ liệu mẫu

Ngày Thứ Ba 01/12/2026 (fixture, mock trả đúng ngày này), hôm nay Thứ Bảy 12/12/2026.

| Trường | Ví dụ hiển thị |
|---|---|
| Hồi phục | `72` `Hồi phục tốt`, `Cập nhật lúc 14:02` |
| HRV | `58 ms`, `+4 ms so với nền`, dải `49–60 ms`, cao nhất 5 phút `81 ms`, Garmin `48–63 ms` `Cân bằng` |
| Nhịp tim nghỉ | `54 nhịp/phút`, `−2 nhịp/phút so với nền`, trung bình 7 ngày `55 nhịp/phút` |
| Nhịp thở khi ngủ | `14,2 nhịp thở/phút`, `+0,2 nhịp thở/phút so với nền`, dải `13,4–14,6 nhịp thở/phút` |
| SpO2 | trung bình ngày `96%`, thấp nhất `90%`, khi ngủ `95%` |
| Body Battery (Garmin) | cao nhất `92` |
| Cảnh báo HRV | `HRV thấp hơn mức nền` / `HRV của bạn thấp hơn mức nền 3 ngày liên tiếp (29/11–01/12).` / `53 → 51 → 49 ms · nền 58 ms` |
| Cảnh báo nhịp nghỉ | `Nhịp tim nghỉ cao hơn mức nền` / `Nhịp tim nghỉ cao hơn mức nền +5 bpm trong 3 ngày liên tiếp.` |
| Cảnh báo nhịp thở | `Nhịp thở khi ngủ cao hơn mức nền` / `Nhịp thở khi ngủ cao hơn mức nền 2 đêm liên tiếp.` |
| Cảnh báo nhiều chỉ số | `Nhiều chỉ số cùng lệch nền` / `Hôm nay có 2 chỉ số cùng lệch khỏi mức nền. Nên ưu tiên nghỉ ngơi.` |
| Câu chung | `Đây là so sánh với mức nền của bạn, không phải chẩn đoán.` |
| Không hỗ trợ | `Nhiệt độ da khi ngủ`, `Training Readiness`, `Thời gian hồi phục (Garmin)`: `Thiết bị không hỗ trợ` |
