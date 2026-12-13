# Màn Strain, vùng nhịp tim và chi tiết hoạt động

Đặc tả giao diện màn `/chi-so/strain` và màn chi tiết hoạt động `/chi-so/hoat-dong/[id]`. Khung chung (route,
`?ngay=`, `?khoang=`, khối đầu màn, thẻ tóm tắt, mục Xu hướng, danh sách chi tiết, trạng thái cấp màn) ở
[`metrics-sleep.md`](metrics-sleep.md) §1; tệp này chỉ ghi phần riêng. Biểu đồ lấy nguyên từ
[`charts.md`](charts.md).

| Nội dung | Nguồn dùng lại |
|---|---|
| Hình dạng dữ liệu | `StrainScreenResponse` (`metrics.ts`), `ActivityDetail` (`activity-detail.ts`), `FitnessScreenResponse.hrZoneFloors` |
| Tên, đơn vị, định dạng | [`metric-dictionary.md`](metric-dictionary.md) §4 "Strain", "Chi tiết hoạt động" |
| Vòng `sm`, bộ chọn khoảng, xu hướng, trong ngày, vùng nhịp tim, ô bản đồ | [`charts.md`](charts.md) §2, §3, §4, §5.5, §7, §8 |
| Dòng hoạt động | [`today-screen.md`](today-screen.md) §6.2 (biểu tượng theo `type`, `activityTypeLabel`) |
| Dải Strain | [`score-bands.md`](score-bands.md) (Ít vận động, Nhẹ, Vừa, Cao, Rất cao) |
| Công thức | [đặc tả công thức](../health-metrics-formula-spec.md) §6 (Strain, Strain mục tiêu), §7 (tải 7/28), §8 (tên vùng) |
| Chốt PO | #89: không vẽ đường chạy, ô `Chưa hỗ trợ bản đồ` ([po-decisions](../../plans/261212-1556-79-e5-metrics/reports/po-decisions.md)) |

Mốc dưới năm vùng (`hrZoneFloors`) chỉ có ở màn Thể lực. Màn Strain và chi tiết hoạt động gọi thêm
`getMetricsScreen("fitness", { date })` song song để có dòng phụ `129–146 nhịp/phút · Nền hiếu khí`; không có
mốc thì dòng phụ chỉ ghi tên vùng (charts §7). Không cần đổi hợp đồng.

## 1. Màn Strain: thứ tự khối

Route `/chi-so/strain?ngay=2026-12-01&khoang=30`. `h1` là `Strain`.

```text
402×874                                                   y
 │ ‹ Chỉ số                                           │ 122  (1)
 │ Strain               [‹]  Thứ Ba, 01/12  [›]       │ 178  (2)
 │ ┌ Tóm tắt ───────────────────────────────────────┐ │ 234  (3)
 │ │ (12,4) Strain · ▂▄ Vừa       Cập nhật lúc 14:02│ │
 │ │        +1,6 so với nền                         │ │
 │ │ Strain mục tiêu 11,1–14,1   Phút vận động mạnh │ │
 │ │                             28p                │ │
 │ │ Phút vận động vừa 34p       Mục tiêu tuần 2g30p│ │
 │ └────────────────────────────────────────────────┘ │ 448
 │ Hoạt động trong ngày                               │ 460  (4) h2
 │ ┌────────────────────────────────────────────────┐ │
 │ │ [F]  Chạy bộ buổi sáng            8,9  Strain › │ │ 500
 │ │      Chạy bộ · 06:12 · 42p                     │ │
 │ │ [D]  Tập sức mạnh                  6,1  Strain › │ │ 566
 │ │      17:45 · 35p                               │ │
 │ └────────────────────────────────────────────────┘ │ 632
 │ ┌ Vùng nhịp tim ─────────────────────────────────┐ │ 644  (5)
 │ │ Tổng 1g25p trong năm vùng                      │ │
 │ │ Vùng 1 ━━━━━━━━━━━━━━━━━━━────────────── 15p    │ │ 748
 ├────────────────────────────────────────────────────┤ 776  thanh đáy
   … cuộn: Vùng 2–5, (6) Nhịp tim trong ngày, (7) Tải luyện tập, (8) Xu hướng
```

Trong sơ đồ, `[F]` là biểu tượng `Footprints`, `[D]` là `Dumbbell` (today-screen §6.2).

| # | Khối | `data-slot` | Thành phần (tên theo charts.md) | Mã `METRIC_CATALOG` |
|---|---|---|---|---|
| 1–2 | Quay lại, `Strain`, bộ chọn ngày | `back`, `title` | metrics-sleep §1.2 | — |
| 3 | Tóm tắt | `summary` | Thẻ tóm tắt (metrics-sleep §1.3): vòng `sm` màu `strain`, cột chữ thêm dòng `+1,6 so với nền`; bốn ô số | `strain.day`; `strain.target`, `activity_day.intensity_min.vigorous`, `.moderate`, `.goal` |
| 4 | Hoạt động trong ngày | `activities` | `SectionHeader` + `ListGroup` + `ListRow` có `href` (mục 1.2) | Trường `activities` (`TodayActivity`) |
| 5 | Vùng nhịp tim | `zones` | **Thanh vùng nhịp tim** (charts §7), `data-chart="hr-zones"` | Trường `hrZones`; mốc từ `hrZoneFloors` (màn `fitness`) |
| 6 | Nhịp tim trong ngày | `heart-rate` | **Đường cong trong ngày 24 giờ** biến thể `hr.series` (charts §5.5) | `hr.series`, `hr.min`, `hr.max` |
| 7 | Tải luyện tập | `load` (chứa `details`) | `SectionHeader` + `ListGroup` (mục 1.4), dựng bằng khung nhóm chi tiết dùng chung nên có `section data-slot="details"` lồng trong `load` | `load.acute`, `load.chronic`, `load.acwr`, `fitness.training_status`, `load.vendor_acute`, `load.vendor_ratio` |
| 8 | Xu hướng | `trends` | **Bộ chọn khoảng** + bốn **Biểu đồ xu hướng** (mục 1.5) | `strain.day`, `load.acute`, `load.acwr`, `activity_day.intensity_min.vigorous` |

Thứ tự `data-slot` đọc từ trên xuống trên màn thật: `back`, `title`, `summary`, `activities`, `zones`, `heart-rate`, `load`, `details` (lồng trong `load`, là mục Tải luyện tập), `trends`. `details` không phải khối riêng.

### 1.1 Thẻ tóm tắt

| Phần | Chữ (ca mẫu) | Ghi chú |
|---|---|---|
| Vòng `sm` | `12,4`, nhãn dải `Vừa` (biểu tượng hai vạch) | `strain.day`; dải theo score-bands |
| Dòng so với nền | `+1,6 so với nền` | `formatDelta(value − baseline.mean)`, `text-caption text-text-muted`, dòng thứ ba của cột chữ; không có nền thì bỏ |
| Ô 1 | `Strain mục tiêu` · `11,1–14,1` (`font-numeric text-headline text-strain`) | `strain.target` (`range`); `no_data`: `—` |
| Ô 2 | `Phút vận động mạnh` · `28p` | `activity_day.intensity_min.vigorous` |
| Ô 3 | `Phút vận động vừa` · `34p` | `activity_day.intensity_min.moderate` |
| Ô 4 | `Mục tiêu phút vận động trong tuần` · `2g30p` | `activity_day.intensity_min.goal`; nhãn xuống hai dòng ở 402 (ô 163), ô cao 58 |

Cao: 16 + hàng vòng 58 (tên 18 + 4 + nhãn 16 + 4 + dòng so với nền 16) + 12 + ô số (42 + 12 + 58) + 16 = **214**.
Hàng hai cao 58 vì nhãn ô 4 hai dòng; ở 430 (ô 177) nhãn vẫn hai dòng, giữ 214.

### 1.2 Hoạt động trong ngày

`SectionHeader level={2} title="Hoạt động trong ngày"`, rồi `ListGroup label="Hoạt động trong ngày"`, mỗi buổi
một `ListRow` có `href="/chi-so/hoat-dong/<activityId>"`, sắp theo `startAt`. Nội dung dòng giữ đúng
today-screen §6.2 (biểu tượng, tiêu đề, mô tả `Chạy bộ · 06:12 · 42p`, số Strain `text-strain` + chữ `Strain`),
thêm mũi tên của dòng bấm được.

| Ca | Hiển thị |
|---|---|
| Có buổi | `Chạy bộ buổi sáng` / `Chạy bộ · 06:12 · 42p` / `8,9 Strain`; `Tập sức mạnh` / `17:45 · 35p` / `6,1 Strain` |
| `strain = null` | Số `—` `text-subtle`, chữ `Strain` vẫn hiện |
| `activities = []`, hôm nay | Dòng tĩnh biểu tượng `Watch`: `Chưa có hoạt động` / `Buổi tập từ Garmin sẽ hiện ở đây sau lần đồng bộ tới.` |
| `activities = []`, ngày khác | `Chưa có hoạt động` / `Ngày này không có buổi tập nào.` |

Dòng có mô tả cao 66.

### 1.3 Vùng nhịp tim và nhịp tim trong ngày

**Vùng nhịp tim** (khối 5): thành phần charts §7 nguyên vẹn, `h3` `Vùng nhịp tim`, dữ liệu `hrZones` (tổng các
buổi của ngày).

| Phần | Chữ (ca mẫu) |
|---|---|
| Dòng đọc số mặc định | `Tổng 1g25p trong năm vùng` |
| Năm hàng | `Vùng 1 15p`, `Vùng 2 32p`, `Vùng 3 22p`, `Vùng 4 13p`, `Vùng 5 3p` |
| Chạm hàng Vùng 2 | Dòng đọc số **`Vùng 2 · 32p`**, dòng phụ `129–146 nhịp/phút · Nền hiếu khí`, hàng nền `surface-raised`, `aria-pressed="true"` |
| Không có mốc vùng | Dòng phụ chỉ `Nền hiếu khí` |
| `hrZones = null` | Khối cao 5 × 44: `Không có dữ liệu vùng nhịp tim` |

Cao: 16 + `h3` 24 + 12 + dòng đọc số 24 + dòng phụ 16 + 12 + 5 × 44 + 16 = **340**.

**Nhịp tim trong ngày** (khối 6): thành phần charts §5.5 biến thể `hr.series` (đường 1,5px `strain`, dải trạng
thái trên cùng hiện Ngủ, Vận động, Không đo), `h3` `Nhịp tim trong ngày`.

| Phần | Chữ (ca mẫu) |
|---|---|
| Dòng đọc số mặc định | `48–171 nhịp/phút` + dòng phụ `Thấp nhất và cao nhất trong ngày` (`hr.min`, `hr.max`) |
| Khi chọn | `152 nhịp/phút` + `06:30 · Vận động`; khối không có mẫu: `—` + `16:40 · Không đo: không có nhịp tim` |
| `hr.series` `no_data` | Trạng thái trống charts §5.6 với chữ `Chưa có dữ liệu nhịp tim ngày này` + `Đeo đồng hồ và đồng bộ Garmin để xem nhịp tim trong ngày.` |

Cao: 16 + 24 + 12 + 48 + 12 + SVG 172 + 16 = **300**.

### 1.4 Tải luyện tập

`SectionHeader level={2} title="Tải luyện tập"` + `ListGroup`. Spec §7: ACWR chỉ gợi ý, không cảnh báo chấn thương.

| Dòng | Đủ 28 ngày (`load.acwr` `ok`) | Chưa đủ (`load.acwr` không `ok`) |
|---|---|---|
| `load.acute` Tải 7 ngày | `86 TRIMP` | `41 TRIMP` (vẫn hiện) |
| `load.chronic` Tải 28 ngày | `79 TRIMP` | **Ẩn** |
| `load.acwr` Tỷ lệ tải 7/28 ngày | Số `1,09`, `trailing` `Badge tone="neutral" size="sm"` nhãn Spec §7 (`Tối ưu`), mô tả `Tải 7 ngày cao hơn 28 ngày 9%` | Dòng tĩnh không số: tiêu đề `Tỷ lệ tải 7/28 ngày`, mô tả `Hiện khi có đủ 28 ngày dữ liệu.` |
| `fitness.training_status` Training Status | `Thiết bị không hỗ trợ` | như trái |
| `load.vendor_acute` Acute Load (Garmin) | `Thiết bị không hỗ trợ` | như trái |
| `load.vendor_ratio` Tỷ lệ tải (Garmin) | `Thiết bị không hỗ trợ` | như trái |

- Nhãn ACWR (Spec §7, biên duyệt 11/12/2026): `< 0,8` `Tải đang giảm`; `0,8–1,3` `Tối ưu`; `> 1,3–1,5` `Cao`;
  `> 1,5` `Tăng quá nhanh`. Chênh `(ACWR − 1) × 100` làm tròn: dương `Tải 7 ngày cao hơn 28 ngày 9%`, âm
  `Tải 7 ngày thấp hơn 28 ngày 18%`, bằng 0 `Tải 7 ngày bằng 28 ngày`.
- **Không** hiện số ACWR, nhãn hay thẻ xu hướng ACWR khi chưa đủ 28 ngày (AC #91); không bịa số từ tải 7 ngày.

### 1.5 Bốn thẻ xu hướng

| # | Mã | `h3` | Kiểu (charts §4) | Màu | Dòng đọc số mặc định (ca mẫu) | Điều kiện |
|---|---|---|---|---|---|---|
| 1 | `strain.day` | `Strain` | Cột, trục 0–21 | `strain` | `12,4` · `Thứ Ba, 01/12 · +1,6 so với nền` | Chú giải `Nền của bạn 8,2–13,4` |
| 2 | `load.acute` | `Tải 7 ngày` | Cột (`TRIMP`) | `strain` | `86 TRIMP` · `Thứ Ba, 01/12` | — |
| 3 | `load.acwr` | `Tỷ lệ tải 7/28 ngày` | Đường `decimal2` | `strain` | `1,09` · `Thứ Ba, 01/12 · Tối ưu` | **Chỉ hiện khi `load.acwr` của màn là `ok`**; không thì không dựng thẻ (không giữ chỗ) |
| 4 | `activity_day.intensity_min.vigorous` | `Phút vận động mạnh` | Cột | `strain` | `28p` · `Thứ Ba, 01/12` | — |

Nền `strain.day` của fixture là 10,8 ± 2,6: dải `8,2–13,4`. Các mã còn lại có xu hướng (`load.chronic`,
`hr.max`, `activity_day.intensity_min.moderate`) chỉ hiện số trong ngày ở khối 3, 6, 7.

### 1.6 Ánh xạ đủ 14 mã

| Mã | Khối |
|---|---|
| `strain.day` | 3 vòng; 8 thẻ 1 |
| `strain.target`, `activity_day.intensity_min.moderate`, `.vigorous`, `.goal` | 3 ô số; `.vigorous` thêm 8 thẻ 4 |
| `hr.min`, `hr.max`, `hr.series` | 6 |
| `load.acute`, `load.chronic`, `load.acwr` | 7; `load.acute` thêm 8 thẻ 2; `load.acwr` thêm 8 thẻ 3 khi đủ 28 ngày |
| `fitness.training_status`, `load.vendor_acute`, `load.vendor_ratio` | 7, luôn `Thiết bị không hỗ trợ` |

### 1.7 Trạng thái theo khối

| Trạng thái | 3 Tóm tắt | 4 Hoạt động | 5 Vùng | 6 Nhịp tim | 7 Tải | 8 Xu hướng |
|---|---|---|---|---|---|---|
| Đầy đủ (`strainScreenFullFixture`) | `12,4` `Vừa`, `+1,6 so với nền`, `11,1–14,1` | Hai buổi | Năm hàng (fixture: Vùng 2 `32p`) | Đường 24 giờ | Sáu dòng, ACWR `1,09 Tối ưu` | Bốn thẻ |
| Đang học (`strainScreenLearningFixture`, 5/14) | `8,7` `Nhẹ`, không dòng so với nền; chip `Đang học cơ thể bạn (5/14 ngày)`; `Strain mục tiêu —` | `Chưa có hoạt động` | `Không có dữ liệu vùng nhịp tim` | Đường 24 giờ | `Tải 7 ngày 41 TRIMP`, dòng `Hiện khi có đủ 28 ngày dữ liệu.`, ba dòng không hỗ trợ | Ba thẻ (không ACWR), không dải nền |
| Không có dữ liệu (`strainScreenNoDataFixture`) | Vòng `—`, bốn ô `—` | `Chưa có hoạt động` | `Không có dữ liệu vùng nhịp tim` | Trống | `Tải 7 ngày` `Không có dữ liệu`, dòng 28 ngày, ba dòng không hỗ trợ | Ba thẻ trống |
| Thiết bị không hỗ trợ | — | — | — | — | Ba dòng Garmin | — |
| Đang tải | Khung xương 214 | `Skeleton shape="block"` 132 | Năm hàng khung xương | Khung xương charts §5.6 | `Skeleton shape="block"` 200 | Khung xương charts §4.8 |
| Lỗi | metrics-sleep §1.6 | | | | | |

### 1.8 Phép tính màn đầu

Mốc cần nằm trên thanh đáy: **đáy dòng hoạt động thứ hai** (mở được chi tiết buổi tập mà không cuộn).

| Bước | 402×874 | 430×932 |
|---|---|---|
| Khối 3 bắt đầu (metrics-sleep §1.2) | 234 | 231 |
| + Tóm tắt 214 + 12 | 460 | 457 |
| + `SectionHeader` 28 + 12 | 500 | 497 |
| + dòng 1 66 | 566 | 563 |
| + dòng 2 66 → **đáy dòng 2** | **632** | **629** |
| Đỉnh thanh đáy | 776 | 834 |
| Còn trống | 144 | 205 |

Ba buổi: 698; bốn buổi: 764, vẫn trên 776. Thẻ Vùng nhịp tim bắt đầu ở 644 (402): hàng Vùng 1 ở 748–792 nằm
dưới mép, cần cuộn; ở 430 hàng Vùng 1 kết thúc ở 789, còn 45.

### 1.9 Trình đọc màn hình

| Phần tử | Câu đọc |
|---|---|
| Vòng | `Strain 12,4 trên 21, mức Vừa.` (`describeScore`), tiếp theo `sr-only` `tăng 1,6 so với nền` |
| Ô `Strain mục tiêu` | `Strain mục tiêu từ 11,1 đến 14,1.` |
| Dòng hoạt động | Phần nhìn thấy `aria-hidden`, `sr-only`: `Chạy bộ buổi sáng, chạy bộ, bắt đầu 06:12, 42 phút, Strain 8,9. Xem chi tiết.` |
| Vùng nhịp tim | charts §7: `Thời gian theo vùng nhịp tim, tổng 1 giờ 25 phút: Vùng 1 15 phút, Vùng 2 32 phút, Vùng 3 22 phút, Vùng 4 13 phút, Vùng 5 3 phút.`; hàng `Vùng 2, 32 phút, nền hiếu khí` |
| Nhịp tim trong ngày | `Nhịp tim trong ngày 01/12/2026: thấp nhất 48, cao nhất 171 nhịp mỗi phút.` |
| ACWR | `Tỷ lệ tải 7 trên 28 ngày 1,09, mức Tối ưu. Tải 7 ngày cao hơn 28 ngày 9 phần trăm.`; chưa đủ: `Tỷ lệ tải 7 trên 28 ngày: hiện khi có đủ 28 ngày dữ liệu.` |

## 2. Chi tiết hoạt động: route và khung

Route `/chi-so/hoat-dong/[id]`, `id` là `activityId` (ví dụ `/chi-so/hoat-dong/act-20261201-0612`). Không có
`?ngay=` hay `?khoang=` (một buổi, không có xu hướng). API `GET /api/activities/:id`.

| # | Khối | `data-slot` | Thành phần | Mã, trường |
|---|---|---|---|---|
| 1 | Quay lại | `back` | `Link href="/chi-so/strain?ngay=<date>"`, chữ `Strain` (`date` là ngày sinh lý của buổi) | `date` |
| 2 | Tiêu đề | `title` | `h1` `text-title-2` = `name` hoặc `activityTypeLabel(type)`; dưới là `p` `text-footnote text-text-muted` `Chạy bộ · Thứ Ba, 01/12 · 06:12`; `isPr` thì thêm `Badge tone="strain" size="sm"` `Kỷ lục cá nhân` | `name`, `type`, `startAt`, `isPr` |
| 3 | Tóm tắt | `summary` | Thẻ tóm tắt (metrics-sleep §1.3): vòng `sm` `Strain buổi tập`, sáu ô số theo loại (mục 2.1) | `workout.strain` + sáu mã |
| 4 | Vùng nhịp tim | `zones` | **Thanh vùng nhịp tim** (charts §7) | `hrZones` (`workout.hr_zone_time`) |
| 5 | Đường chạy | `route` | `SectionHeader level={2} title="Đường chạy"` + **Ô `Chưa hỗ trợ bản đồ`** (charts §8) | `route` (`workout.route`, luôn `unsupported`) |
| 6 | Vùng công suất | `power-zones` | **Thanh vùng nhịp tim** biến thể `Vùng công suất` (charts §7) | `powerZones` (`workout.power_zone_time`) |
| 7 | Các đoạn | `splits` | `SectionHeader` + `ListGroup` (mục 2.2) | `splitSummaries` (`workout.splits`) |
| 8 | Thời gian tốt nhất | `best-splits` | `SectionHeader` + `ListGroup` | `bestSplits` (`workout.best_splits`) |
| 9 | Bài tập sức mạnh | `strength` | `SectionHeader` + `ListGroup` (mục 2.3) | `strengthSets` (`workout.strength_sets`) |
| 10 | Giáo án | `plan` | `SectionHeader` + `ListGroup` | `planSteps` (`workout.plan_steps`), `workout.compliance` |
| 11 | Chi tiết | `details` | Nhóm `ListGroup` theo metrics-sleep §1.5 (mục 2.4) | Mọi mã `workout.*` còn lại |

Ô bản đồ đứng **ngay sau** vùng nhịp tim: số của buổi tập (khối 3, 4) quan trọng hơn ô không có bản đồ, và màn
đầu ở 402 đủ chỗ cho hàng Vùng 2. Ô có ở mọi buổi tập (charts §8: `route` luôn `unsupported`), kể cả tập sức
mạnh. Không ảnh bản đồ, không ô gạch giả đường chạy, không request nào chứa `lat`, `lon`.

### 2.1 Sáu ô số theo loại buổi

| Loại (`type`) | Ô 1–6 |
|---|---|
| Có quãng đường: `running`, `trail_running`, `treadmill_running`, `walking`, `hiking`, `cycling`, `indoor_cycling`, `swimming`, `lap_swimming` | `workout.duration`, `workout.distance`, `workout.speed_avg`, `workout.hr_avg`, `workout.kcal`, `workout.te_aerobic` |
| `strength_training` | `workout.duration`, `workout.muscular_load`, `workout.hr_avg`, `workout.hr_max`, `workout.kcal`, `workout.te_aerobic` |
| Loại khác | `workout.duration`, `workout.hr_avg`, `workout.hr_max`, `workout.kcal`, `workout.te_aerobic`, `workout.intensity_min.vigorous` |

Nhãn ô là `nameVi` (`Thời lượng`, `Quãng đường`, `Tốc độ trung bình`, `Nhịp tim trung bình`, `Calo`,
`Hiệu quả tập hiếu khí`, `Tải cơ bắp`, `Nhịp tim cao nhất`, `Phút vận động mạnh`). Ô `Hiệu quả tập hiếu khí` có
dòng phụ là `workout.te_label` đã dịch (`Tempo`). Mã không `ok` hiện `—` hoặc `Thiết bị không hỗ trợ` như
metrics-sleep §1.3, không đổi sang mã khác. Ca mẫu:

| Buổi | Ô |
|---|---|
| `activityRunFixture` | `Thời lượng 42p` · `Quãng đường 7,4 km` · `Tốc độ trung bình 5:42/km` · `Nhịp tim trung bình 152 nhịp/phút` · `Calo 486 kcal` · `Hiệu quả tập hiếu khí 3,4` / `Tempo` |
| `activityStrengthFixture` | `Thời lượng 35p` · `Tải cơ bắp 3.300 kg` · `Nhịp tim trung bình 118 nhịp/phút` · `Nhịp tim cao nhất 149 nhịp/phút` · `Calo 214 kcal` · `Hiệu quả tập hiếu khí 1,8` / `Hồi phục` |
| `activityCirqaWalkFixture` | `Thời lượng 28p` · `Quãng đường 2,3 km` · `Tốc độ trung bình 11:25/km` · `Nhịp tim trung bình 104 nhịp/phút` · `Calo 132 kcal` · `Hiệu quả tập hiếu khí —` |

Vòng `sm`: `8,9` `Nhẹ` (chạy), `6,1` `Nhẹ` (sức mạnh), `3,2` `Ít vận động` (đi bộ). Ô số xếp ba hàng hai cột;
hàng một, hai cao 42, hàng ba cao 58 vì ô `Hiệu quả tập hiếu khí` có dòng nhãn Garmin. Cao thẻ:
16 + 56 + 12 + 42 + 12 + 42 + 12 + 58 + 16 = **266**; mọi loại buổi giữ 266 (ô thiếu nhãn vẫn giữ chỗ dòng).

### 2.2 Các đoạn và thời gian tốt nhất

Gói Personal chỉ trả **tổng theo loại đoạn** (`splitSummaries`), không trả từng lap; tiêu đề nhóm là `Các đoạn`,
mô tả nhóm `Tổng theo loại đoạn Garmin ghi được.`. Mỗi `splitType` một dòng tĩnh, giữ thứ tự API:

| Phần `ListRow` | Nội dung | Ví dụ |
|---|---|---|
| `title` | Tên loại đoạn + số đoạn | `Chạy · 8 đoạn` |
| `description` | Quãng đường · tốc độ · nhịp tim TB (vế nào `null` thì bỏ) | `7,1 km · 5:22/km · 155 nhịp/phút` |
| `value` | `formatDuration(durationMin)` | `38p` |

Ca mẫu (`activityRunFixture`): `Chạy · 8 đoạn` / `7,1 km · 5:22/km · 155 nhịp/phút` / `38p`;
`Đi bộ · 7 đoạn` / `0,3 km · 11:20/km · 124 nhịp/phút` / `3p`; `Đứng nghỉ · 3 đoạn` / `118 nhịp/phút` / `1p`.

| `splitType` | Tên |
|---|---|
| `RWD_RUN` | Chạy |
| `RWD_WALK` | Đi bộ |
| `RWD_STAND` | Đứng nghỉ |
| `INTERVAL_WARMUP` | Khởi động |
| `INTERVAL_COOLDOWN` | Thả lỏng |
| `INTERVAL_RECOVERY` | Hồi phục |
| `INTERVAL_REST` | Nghỉ |
| khác | `Chưa có bản dịch` (ghi log phía máy chủ, không hiện chữ thô) |

`Thời gian tốt nhất`: mỗi mốc một dòng, `title` cự ly, `value` thời gian `m:ss` (≥ 1 giờ `g:mm:ss`):

| `distanceM` | Tên | Ví dụ |
|---|---|---|
| 1000 | `1 km` | `5:12` |
| 1609 | `1 dặm` | `8:35` |
| 5000 | `5 km` | `28:08` |
| 10000 | `10 km` | — |
| 21098 | `Bán marathon` | — |

`splitSummaries = []` thì nhóm `Các đoạn` là một dòng `Các đoạn` + `Không có dữ liệu`; `bestSplits = []` thì
không dựng nhóm `Thời gian tốt nhất` cho buổi không có quãng đường, còn buổi có quãng đường hiện một dòng
`Chưa có cự ly nào đủ dài`.

### 2.3 Bài tập sức mạnh và giáo án

`Bài tập sức mạnh`: chỉ dựng khi `strengthSets` có phần tử. Mỗi bài một dòng tĩnh:

| Phần | Nội dung | Ví dụ (`activityStrengthFixture`) |
|---|---|---|
| `title` | Tên bài theo `category` | `Squat` |
| `description` | `<sets> hiệp · <reps> lần` + ` · tối đa <maxWeightKg> kg` khi có | `4 hiệp · 32 lần · tối đa 60 kg` |
| `value` | `volumeKg` dạng `1.680 kg`; `null` thì bỏ | `1.680 kg` |

Ca mẫu còn lại: `Đẩy ngực` / `4 hiệp · 36 lần · tối đa 50 kg` / `1.620 kg`; `Kéo xà` / `3 hiệp · 24 lần`.
Dưới nhóm, `Tải cơ bắp 3.300 kg` nằm ở thẻ tóm tắt (không lặp). `reps` là tổng số lần của mọi hiệp (hợp đồng
không trả số lần từng hiệp), nên không ghi dạng `4 × 8`.

| `category` | Tên | `category` | Tên |
|---|---|---|---|
| `SQUAT` | Squat | `DEADLIFT` | Deadlift |
| `BENCH_PRESS` | Đẩy ngực | `LUNGE` | Chùng chân |
| `PULL_UP` | Kéo xà | `PUSH_UP` | Chống đẩy |
| `ROW` | Kéo lưng | `SHOULDER_PRESS` | Đẩy vai |
| `CURL` | Cuốn tay | `PLANK` | Plank |
| `CORE` | Bài bụng | khác | `Chưa có bản dịch` |

`Giáo án`: chỉ dựng khi `planSteps` có phần tử hoặc `workout.compliance` `ok`. Dòng đầu `Mức tuân thủ giáo án`
`92%`; mỗi bước một dòng `Bước 1 · Khởi động` / `10p · Vùng 1`. Loại bước: `warmup` Khởi động, `interval`
Bài chính, `recovery` Hồi phục, `rest` Nghỉ, `cooldown` Thả lỏng, khác `Chưa có bản dịch`. `durationMin`,
`target` `null` thì bỏ vế đó.

### 2.4 Chi tiết

Nhóm theo metrics-sleep §1.5, đúng thứ tự. Nhóm mà mọi mã `no_data` gộp thành một dòng `<tên nhóm>` +
`Không có dữ liệu cho buổi tập này` (ví dụ `Động lực chạy` của buổi sức mạnh). Mã đã ở thẻ tóm tắt không lặp.

| Nhóm | Mã (theo thứ tự) |
|---|---|
| `Thời gian` | `workout.duration`, `workout.moving`, `workout.elapsed` |
| `Tốc độ và quãng đường` | `workout.distance`, `workout.speed_avg`, `workout.speed_max`, `workout.gap` |
| `Nhịp tim` | `workout.hr_avg`, `workout.hr_max`, `workout.hr_min`, `workout.recovery_hr` |
| `Công suất và guồng chân` | `workout.power_avg`, `workout.power_max`, `workout.power_norm`, `workout.cadence_avg`, `workout.cadence_max` |
| `Động lực chạy` | `workout.running_dynamics.ground_contact`, `.vertical_oscillation`, `.vertical_ratio`, `.stride_length` |
| `Độ cao` | `workout.elevation_gain`, `workout.elevation_loss`, `workout.elevation_min`, `workout.elevation_max` |
| `Hiệu quả tập` | `workout.te_aerobic`, `workout.te_anaerobic`, `workout.te_label`, `workout.vendor_load`, `workout.impact_load`, `workout.intensity_min.moderate`, `workout.intensity_min.vigorous` |
| `Sức bền` | `workout.stamina_begin`, `workout.stamina_end`, `workout.stamina_min` |
| `Năng lượng và môi trường` | `workout.kcal`, `workout.kcal_bmr`, `workout.water_loss_est`, `workout.body_battery_delta`, `workout.temp_avg`, `workout.temp_min`, `workout.temp_max` |
| `Cảm nhận` | `workout.rpe` (`6`, mô tả `Thang 1–10`), `workout.feel` (`75`, mô tả `Thang 0–100`) |

Ghi chú: "mã đã ở thẻ tóm tắt không lặp" nghĩa là sáu mã của mục 2.1 bị bỏ khỏi nhóm của chúng; nhóm còn trống
sau khi bỏ thì không dựng. Ví dụ buổi chạy: nhóm `Thời gian` còn `Thời gian di chuyển 42p`, `Tổng thời gian 43p`.

Ca mẫu chạy bộ: `Tốc độ tối đa 4:20/km`, `Tốc độ quy đổi dốc 5:37/km`, `Nhịp tim cao nhất 171 nhịp/phút`,
`Nhịp tim thấp nhất 98 nhịp/phút`, `Nhịp tim hồi phục 31 nhịp/phút`, `Công suất trung bình 268 W`,
`Guồng chân trung bình 172 bước/phút`, `Thời gian tiếp đất 248 ms`, `Dao động dọc 8,6 cm`, `Tỷ lệ dọc 7,9%`,
`Sải chân 102 cm`, `Độ cao leo 38 m`, `Hiệu quả tập kỵ khí 1,2`, `Tải buổi tập (Garmin) 112`,
`Tải va chạm 54,2`, `Sức bền tiềm năng lúc kết thúc 71%`, `Nước mất ước tính 620 ml`,
`Body Battery thay đổi (Garmin) −11`, `Nhiệt độ trung bình 26,4 °C`.

### 2.5 Ánh xạ đủ 53 mã

| Mã | Khối |
|---|---|
| `workout.strain` | 3 vòng |
| Sáu mã mục 2.1 theo loại | 3 ô số |
| `workout.hr_zone_time` | 4 |
| `workout.route` | 5 |
| `workout.power_zone_time` | 6 |
| `workout.splits`, `workout.best_splits` | 7, 8 |
| `workout.strength_sets` | 9 |
| `workout.plan_steps`, `workout.compliance` | 10 |
| Các mã `workout.*` còn lại | 11 theo bảng mục 2.4 |

`workout.muscular_load` không thuộc nhóm nào ở mục 2.4: buổi sức mạnh có ở ô số; buổi khác thêm dòng
`Tải cơ bắp` vào nhóm `Hiệu quả tập` (thường `Không có dữ liệu`).

### 2.6 Vùng công suất

Chỉ dựng cho loại "có quãng đường" (mục 2.1); buổi sức mạnh, yoga không có khối này, còn mã
`workout.power_*` vẫn hiện ở nhóm `Công suất và guồng chân`.

| Ca | Hiển thị |
|---|---|
| `powerZones` có số (`activityRunFixture`) | Năm hàng `Vùng 1 2p` … `Vùng 3 18p` …; chạm `Vùng 3 · 18p`, dòng phụ `Tempo` (không khoảng nhịp) |
| `powerZones = null`, `workout.power_avg` `no_data` (`activityCirqaWalkFixture`) | Khối `Không có dữ liệu vùng công suất` |
| `powerZones = null`, `workout.power_avg` `unsupported` | Khối `Thiết bị không hỗ trợ` + `Gói Garmin Personal không trả chỉ số này.` |

### 2.7 Trạng thái màn chi tiết hoạt động

| Trạng thái | Khi nào | Hiển thị |
|---|---|---|
| Đầy đủ | `200` | Mục 2 |
| Thiếu dữ liệu | Mã `no_data`, `hrZones = null` | Ô `—`; vùng nhịp tim `Không có dữ liệu vùng nhịp tim`; nhóm gộp |
| Thiết bị không hỗ trợ | Mã `unsupported`; `route` | Dòng `Thiết bị không hỗ trợ`; ô bản đồ luôn có |
| Đang học | Không áp dụng: số buổi tập là số đo Garmin hoặc Strain theo công thức, không cần nền | — |
| Không tìm thấy | API `404` (không có, hoặc không phải của người dùng) | Khối 1 vẫn hiện (liên kết `Strain` không có `?ngay=`); thay phần còn lại bằng `EmptyState layout="section"`: `Không tìm thấy buổi tập`, `Buổi tập này không có hoặc không thuộc tài khoản của bạn.`, nút `Về Strain` (`Link` tô `buttonVariants({ variant: "secondary", size: "sm" })`) |
| Lỗi | Lỗi mạng, 5xx | `ErrorState layout="section"`: `Không tải được buổi tập`, mô tả mặc định như metrics-sleep §1.6, nút `Thử lại` |
| Đang tải | Lần đầu | `LoadingState` chữ ẩn `Đang tải buổi tập…`; khung xương: tiêu đề 52, thẻ 266, năm hàng vùng, khối 120 |

### 2.8 Phép tính màn đầu

Mốc: **đáy hàng Vùng 2** của khối 4.

| Bước | 402×874 | 430×932 |
|---|---|---|
| Đỉnh vùng nội dung | 122 | 119 |
| + Quay lại 44 + 12 | 178 | 175 |
| + Tiêu đề: `h1` 32 + 4 + dòng phụ 18 + 12 | 244 | 241 |
| + Tóm tắt 266 + 12 | 522 | 519 |
| + 16 + `h3` 24 + 12 + dòng đọc số 40 + 12 | 626 | 623 |
| + Vùng 1 44 + Vùng 2 44 → **đáy Vùng 2** | **714** | **711** |
| Đỉnh thanh đáy | 776 | 834 |
| Còn trống | 62 | 123 |

Tên buổi hai dòng (`h1` 64): đáy Vùng 2 là 746 (402), vẫn trên 776.

### 2.9 Trình đọc màn hình

| Phần tử | Câu đọc |
|---|---|
| `h1` + dòng phụ | `Chạy bộ buổi sáng`, rồi `Chạy bộ, Thứ Ba 01/12, bắt đầu 06:12.` |
| Vòng | `Strain buổi tập 8,9 trên 21, mức Nhẹ.` |
| Ô số | `dl`: `Quãng đường, 7,4 ki lô mét`; `Tốc độ trung bình, 5 phút 42 giây mỗi ki lô mét` |
| Vùng nhịp tim | charts §7, với số của buổi: `Thời gian theo vùng nhịp tim, tổng 42 phút: Vùng 1 3 phút, Vùng 2 9 phút, Vùng 3 16 phút, Vùng 4 11 phút, Vùng 5 3 phút.` |
| Ô bản đồ | Đọc theo thứ tự chữ: `Đường chạy`, `Chưa hỗ trợ bản đồ`, `Kinetiq không tải và không lưu toạ độ GPS của buổi tập.` |
| Dòng đoạn | `Chạy, 8 đoạn, 7,1 ki lô mét, 5 phút 22 giây mỗi ki lô mét, 155 nhịp mỗi phút, 38 phút.` |
| Dòng sức mạnh | `Squat, 4 hiệp, 32 lần, tối đa 60 ki lô gam, khối lượng 1.680 ki lô gam.` |

## 3. Màu, vùng chạm, chuyển động

- Màu `strain` cho vòng, số Strain, Strain mục tiêu, thanh vùng, đường nhịp tim, cột xu hướng; số sinh lý khác
  `text`. Nhãn dải Strain có chữ và biểu tượng vạch; vùng phân biệt bằng nhãn `Vùng n`, không bằng màu.
- Vùng chạm: dòng hoạt động 370×66 (398×66); hàng vùng 338×44 (366×44); `‹ ›` 44×44; liên kết quay lại cao 44;
  đoạn bộ chọn khoảng ≥ 123×44; ô bản đồ không bấm được.
- Chuyển động như metrics-sleep §6; không hoạt ảnh thanh vùng.

## 4. Dữ liệu mẫu

Ngày Thứ Ba 01/12/2026 (fixture, mock trả đúng ngày này), hôm nay Thứ Bảy 12/12/2026.

| Trường | Ví dụ hiển thị |
|---|---|
| Strain ngày | `12,4` `Vừa`, `+1,6 so với nền`, mục tiêu `11,1–14,1` |
| Phút vận động | mạnh `28p`, vừa `34p`, mục tiêu tuần `2g30p` |
| Hoạt động | `Chạy bộ buổi sáng · Chạy bộ · 06:12 · 42p · 8,9 Strain`; `Tập sức mạnh · 17:45 · 35p · 6,1 Strain` |
| Vùng nhịp tim (ví dụ của AC) | `Vùng 1 15p`, **`Vùng 2 · 32p`** (`129–146 nhịp/phút · Nền hiếu khí`), `Vùng 3 22p`, `Vùng 4 13p`, `Vùng 5 3p`; `Tổng 1g25p trong năm vùng` |
| Vùng nhịp tim (fixture) | `strainScreenFullFixture`: Vùng 2 `32p`, tổng `1g25p`; `activityRunFixture`: Vùng 2 `9p`, tổng `42p` |
| Nhịp tim trong ngày | `48–171 nhịp/phút` |
| Tải | `86 TRIMP`, `79 TRIMP`, `1,09` `Tối ưu`, `Tải 7 ngày cao hơn 28 ngày 9%` |
| Buổi chạy | `7,4 km`, `5:42/km`, `152 nhịp/phút`, `486 kcal`, `3,4` `Tempo`; `Chạy · 8 đoạn · 38p`; `1 km 5:12`, `5 km 28:08` |
| Buổi sức mạnh | `Tải cơ bắp 3.300 kg`; `Squat · 4 hiệp · 32 lần · tối đa 60 kg · 1.680 kg` |
| Ô bản đồ | `Chưa hỗ trợ bản đồ` / `Kinetiq không tải và không lưu toạ độ GPS của buổi tập.` |
