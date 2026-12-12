# Màn Thể lực

Đặc tả màn `/chi-so/the-luc` (tab **Chỉ số** → **Thể lực**): VO2 max, tuổi thể lực của Garmin và thành phần
của nó, vùng nhịp tim, các chỉ số Garmin không có trong gói Personal. Khung màn (liên kết quay lại, `h1`,
bộ chọn ngày, bộ chọn khoảng dính, trạng thái cả màn, cách hiểu "mỗi chỉ số có xu hướng 7/30/90") dùng
chung với màn Stress và năng lượng: [`metrics-stress-energy.md`](metrics-stress-energy.md) §1.

| Nội dung | Nguồn |
|---|---|
| Hình dạng dữ liệu | `FitnessScreenResponse` (`metrics`, `hrZoneFloors`, `fitnessAgeComponents`), `TrendResponse` trong `packages/contracts/src/metrics.ts` |
| Tên, đơn vị, định dạng | [`metric-dictionary.md`](metric-dictionary.md) §4 "Thể lực", §5 `zones.method` |
| Biểu đồ xu hướng, bộ chọn khoảng, khối `Thiết bị không hỗ trợ` | [`charts.md`](charts.md) §1.3, §3, §4 |
| Tên vùng nhịp tim | [Đặc tả công thức](../health-metrics-formula-spec.md) §8, cùng tên với `charts.md` §7 |

Không cần token mới. Số đo sinh lý dùng màu `text` (trung tính, `charts.md` §1.2).

## 1. Thứ tự khối

```text
402×874                                     y
 ├──────────────────────────────────────┤ 122
 │ ‹ Chỉ số                             │      H1 44
 │ Thể lực                              │ 178  H2 h1
 │ [‹]       Hôm nay, 12/12        [›]  │ 222  H3
 │ [ 7 ngày │▐ 30 ngày ▌│ 90 ngày ]     │ 278  R, dính khi cuộn (44 + đệm 16)
 │ ┌ VO2 max ─────────────────────────┐ │ 350  (1) h2
 │ │ 48,6 ml/kg/phút                  │ │
 │ │ Lần đo gần nhất · Thứ Ba, 01/12  │ │
 │ │  ·    ·──·       ·───·      ●    │ │      đường, điểm đứng riêng chấm r 3
 │ │ 02/11 09/11 16/11 23/11 30/11    │ │
 │ └──────────────────────────────────┘ │ 682
 │ ┌ Tuổi thể lực (Garmin) ───────────┐ │ 694  (2) h2, lộ đầu thẻ
 ├──────────────────────────────────────┤ 776
   (3) Vùng nhịp tim, h2
   (4) Không có trong gói Garmin Personal, h2
```

| # | Khối | `data-slot` | Thành phần | Cao (402) |
|---|---|---|---|---|
| H1–H3, R | Khung chung | | `metrics-stress-energy.md` §1 | 156 + 72 |
| 1 | VO2 max | `vo2max` | `TrendChart` đường, `headingLevel={2}` | 332 |
| 2 | Tuổi thể lực (Garmin) | `fitness-age` | `Card` bọc `TrendChart` đường + `dl` thành phần | 453 |
| 3 | Vùng nhịp tim | `hr-zones` | `Card` + `dl` + `ListGroup` 5 `ListRow` tĩnh | 504 |
| 4 | Không có trong gói Garmin Personal | `unsupported` | `Card` + `ListGroup` 5 `ListRow` tĩnh | 376 |

Màn đầu ở 402×874: khối 1 bắt đầu ở 278 + 60 + 12 = **350**, đáy ở **682** (còn 94 tới 776); đầu khối 2 (tiêu
đề và số `34 tuổi`) lộ trong màn đầu. Ở 430×932: bắt đầu 347, đáy khối 1 ở 679, giới hạn 834, nên cả dòng
đọc số của khối 2 cũng lộ.

## 2. Khối 1: VO2 max

| Phần | Nội dung |
|---|---|
| Mã | `fitness.vo2max` (`decimal1`, `ml/kg/phút`), xu hướng `GET /api/metrics/trend?metric=fitness.vo2max&range=30&end=2026-12-01` |
| Kiểu | Đường `text` (`charts.md` §4), miền theo dữ liệu, ví dụ `46`, `48`, `50` |
| Dòng đọc số mặc định | **Giá trị gần nhất trong khoảng**, không phải hôm nay: `48,6 ml/kg/phút`, dòng phụ `Lần đo gần nhất · Thứ Ba, 01/12`. Garmin chỉ cập nhật VO2 max sau buổi chạy hoặc đạp xe ngoài trời, nên phần lớn ngày là `null`; mặc định "hôm nay" sẽ hầu như luôn hiện `—` |
| Khi chọn ngày có số | `Thứ Bảy, 28/11 · 48,4 ml/kg/phút` |
| Khi chọn ngày trống | `—`, `Thứ Hai, 30/11 · Không có dữ liệu` |
| Chú giải | `Garmin tính VO2 max từ buổi chạy hoặc đạp xe ngoài trời có GPS và nhịp tim.` (`text-caption text-text-muted`), thay dòng số ngày thiếu (ngày thiếu là bình thường với chỉ số này) |

Luồng FE thêm prop `readoutDefault: "end" | "latest"` cho `TrendChart` (mặc định `end` như `charts.md` §1.4);
màn này và bốn thẻ cân nặng, thành phần cơ thể của [`metrics-body.md`](metrics-body.md) dùng `latest`.

| Trạng thái | Khi nào | Hiển thị |
|---|---|---|
| Đầy đủ | Xu hướng `ok` | Như trên |
| Trống | Xu hướng `no_data` (đã có VO2 max trước đây, khoảng này không có lần đo) | `charts.md` §1.3: `Chưa có dữ liệu trong 30 ngày` + `Đồng bộ Garmin để xem xu hướng.`; bộ chọn vẫn bấm được (90 ngày có thể có số) |
| Chưa từng có (tài khoản chỉ đeo Cirqa) | Mã màn `fitness.vo2max` `status: "unsupported"` trong khi catalog `support: "supported"` (quyết định plan: chưa từng có giá trị) | Khối `Thiết bị không hỗ trợ` (`CircleSlash`), dòng phụ riêng `Tài khoản Garmin của bạn chưa từng có VO2 max. Garmin tính chỉ số này từ buổi chạy hoặc đạp xe ngoài trời có GPS và nhịp tim.`; không gọi xu hướng; cao 332 |
| Đang tải | Chờ lần đầu | Khung xương `charts.md` §4.8 |

Câu đọc: `Xu hướng VO2 max 30 ngày, từ 02/11 tới 01/12. 4 lần đo, gần nhất 48,6 mililit mỗi ki lô gam mỗi
phút ngày 01/12.` Chưa từng có: `VO2 max: thiết bị không hỗ trợ. Tài khoản Garmin của bạn chưa từng có VO2
max.`

## 3. Khối 2: Tuổi thể lực (Garmin)

```text
┌ Card (p-4, gap-3) ──────────────────────────────────────── 338 ┐
│ <TrendChart fitness.vendor_age, h2, không vỏ Card riêng>       │ 300 (332 trừ đệm thẻ)
│ 34 tuổi                                                         │
│ Lần cập nhật gần nhất · Thứ Ba, 01/12                           │
│ … đường …                                                       │
│ ─────────────────────────────────────────────────────────────── │
│ Garmin tính từ                                                  │ caption muted 16
│ BMI                     Nhịp tim nghỉ                           │ lưới 2 cột, dt caption muted
│ 22,4                    54 nhịp/phút                            │ dd font-numeric footnote text
│ Ngày vận động mạnh      Phút vận động mạnh                      │
│ 3,1 ngày/tuần           2g22p/tuần                              │
└─────────────────────────────────────────────────────────────────┘
```

| Phần | Nội dung |
|---|---|
| Mã | `fitness.vendor_age` (`integer`, `tuổi`), đường `text`, `readoutDefault="latest"` |
| Dòng đọc số mặc định | `34 tuổi`, `Lần cập nhật gần nhất · Thứ Ba, 01/12` |
| Thành phần (`fitnessAgeComponents`, mã `fitness.vendor_age.components`) | `BMI` `formatNumber(bmi, 1)`; `Nhịp tim nghỉ` `formatWithUnit(restingHr, "nhịp/phút")`; `Ngày vận động mạnh` `formatNumber(vigorousDaysAvg, 1)` + ` ngày/tuần`; `Phút vận động mạnh` `formatDuration(vigorousMinutesAvg)` + `/tuần` |
| Ví dụ | `fitnessScreenFullFixture`: `BMI 22,4`, `Nhịp tim nghỉ 54 nhịp/phút`, `Ngày vận động mạnh 3,1 ngày/tuần`, `Phút vận động mạnh 2g22p/tuần`. `fitnessScreenCirqaFixture`: `38 tuổi`, `23,1`, `58 nhịp/phút`, `1,4 ngày/tuần`, `46p/tuần` |
| Thành phần thiếu | `fitnessAgeComponents = null`: bỏ đường kẻ và lưới (thẻ còn 332); một ô `null` hiện `—` |

Cao: 16 + 300 (biểu đồ không vỏ, 332 − 2 × 16) + 12 + 1 + 12 + 16 + 4 + (2 × 34 + 8) + 16 = **453**; không có
thành phần thì **332**. Câu đọc lưới: `dl` đọc từng cặp; thời lượng `aria-label` `2 giờ 22 phút mỗi tuần`.

## 4. Khối 3: Vùng nhịp tim

```text
┌ Card (p-4, gap-3) ──────────────────────────────────────── 338 ┐
│ Vùng nhịp tim                                                   │ h2 text-headline 24
│ Theo ngưỡng lactate                                             │ caption muted (zones.method)
│ Nhịp tim tối đa        184 nhịp/phút                            │ dl 3 dòng × 24
│ Nhịp tim nghỉ           54 nhịp/phút                            │
│ Ngưỡng lactate         166 nhịp/phút                            │
│ ┌ ListGroup ──────────────────────────────────────────────────┐ │
│ │ Vùng 1 · Hồi phục chủ động              110–128 nhịp/phút   │ │ ListRow tĩnh, cao 56
│ │ Vùng 2 · Nền hiếu khí                   129–146 nhịp/phút   │ │
│ │ Vùng 3 · Tempo                          147–159 nhịp/phút   │ │
│ │ Vùng 4 · Ngưỡng                         160–169 nhịp/phút   │ │
│ │ Vùng 5 · Tối đa                         từ 170 nhịp/phút    │ │
│ └─────────────────────────────────────────────────────────────┘ │
│ Garmin đặt vùng theo cài đặt trên đồng hồ. Kinetiq dùng các mốc │ caption subtle
│ này để tính thời gian theo vùng của buổi tập.                   │
└─────────────────────────────────────────────────────────────────┘
```

| Phần | Mã | Ví dụ (`fitnessScreenFullFixture`) |
|---|---|---|
| Cách tính | `zones.method` (dịch theo `metric-dictionary.md` §5) | `Theo ngưỡng lactate` |
| Ba mốc | `zones.hr_max`, `zones.hr_rest`, `zones.lthr` | `184 nhịp/phút`, `54 nhịp/phút`, `166 nhịp/phút` |
| Năm vùng | `hrZoneFloors` (mã `zones.floor`): vùng n từ mốc n tới mốc n+1 − 1, vùng 5 `từ` mốc 5 | `[110, 129, 147, 160, 170]` → như sơ đồ |

- Hàng vùng không bấm được (đây là cấu hình, không phải thời gian trong vùng); không vẽ thanh để không lẫn
  với thanh vùng nhịp tim của buổi tập (`charts.md` §7). Tên vùng là chữ, không dùng màu phân biệt.
- `zones.lthr` `no_data` (cách tính không theo ngưỡng lactate) thì bỏ dòng đó; `zones.method` `no_data` thì bỏ
  dòng cách tính.
- `hrZoneFloors = null`: thay danh sách bằng `Chưa có vùng nhịp tim` + `Đồng bộ Garmin để lấy vùng nhịp tim
  từ cài đặt đồng hồ.`
- Cao: 16 + 24 + 4 + 16 + 12 + 80 + 12 + 5 × 56 + 12 + 32 + 16 = **504**.
- Câu đọc hàng: `Vùng 2, nền hiếu khí, từ 129 tới 146 nhịp mỗi phút.`

Không có xu hướng: catalog ghi `trend: false` cho mọi mã `zones.*` (cấu hình đồng hồ, không phải số đo).

## 5. Khối 4: Không có trong gói Garmin Personal

```text
┌ Card (p-4, gap-3) ──────────────────────────────────────── 338 ┐
│ Không có trong gói Garmin Personal                              │ h2 text-headline
│ ┌ ListGroup ──────────────────────────────────────────────────┐ │
│ │ ⊘ Endurance Score                    Thiết bị không hỗ trợ  │ │ ListRow tĩnh 56
│ │ ⊘ Hill Score                         Thiết bị không hỗ trợ  │ │
│ │ ⊘ Dự đoán thành tích                 Thiết bị không hỗ trợ  │ │
│ │ ⊘ Thích nghi nhiệt                   Thiết bị không hỗ trợ  │ │
│ │ ⊘ Thích nghi độ cao                  Thiết bị không hỗ trợ  │ │
│ └─────────────────────────────────────────────────────────────┘ │
│ Gói Garmin Personal không trả các chỉ số này.                   │ caption subtle
└─────────────────────────────────────────────────────────────────┘
```

| Phần | Đặc tả |
|---|---|
| Dòng | `icon` `CircleSlash` `text-subtle` (`aria-hidden`), `title` = `nameVi` của catalog, `value` `Thiết bị không hỗ trợ` `text-footnote text-text-subtle` |
| Mã, thứ tự catalog | `fitness.endurance_score`, `fitness.hill_score`, `fitness.race_prediction`, `fitness.heat_acclimation`, `fitness.altitude_acclimation` |
| Ở mọi tài khoản | Năm mã này `unsupported` trong catalog nên khối luôn hiện như nhau, kể cả ngày không có dữ liệu |
| Câu đọc dòng | `Endurance Score: thiết bị không hỗ trợ.` |

Gộp năm mã vào một thẻ thay vì năm khối `Thiết bị không hỗ trợ` cao 332 (`charts.md` §1.3): mỗi mã vẫn có
đúng một dòng ghi đúng chữ, mà màn không dài thêm 1.700 điểm ảnh cho chỗ trống.

Cao: 16 + 24 + 12 + 5 × 56 + 12 + 16 + 16 = **376**.

## 6. Ánh xạ mã catalog

| Mã | Khối | Xu hướng | Ghi chú |
|---|---|---|---|
| `fitness.vo2max` | 1 | Có | Chưa từng có giá trị → `Thiết bị không hỗ trợ` |
| `fitness.vendor_age` | 2 | Có | |
| `fitness.vendor_age.components` | 2 (lưới) | — | Trường `fitnessAgeComponents` |
| `zones.hr_max`, `zones.hr_rest`, `zones.lthr`, `zones.method` | 3 | — | Cấu hình vùng, `trend: false` |
| `zones.floor` | 3 (năm hàng) | — | Trường `hrZoneFloors` |
| `fitness.endurance_score`, `fitness.hill_score`, `fitness.race_prediction`, `fitness.heat_acclimation`, `fitness.altitude_acclimation` | 4 | — | `unsupported` |

Hai mã có xu hướng (`fitness.vo2max`, `fitness.vendor_age`) đều có thẻ xu hướng.

## 7. Trạng thái của màn

| Ca (kịch bản mock) | Khối 1 | Khối 2 | Khối 3 | Khối 4 |
|---|---|---|---|---|
| Đầy đủ (`ready`, `fitnessScreenFullFixture`) | `48,6 ml/kg/phút` | `34 tuổi` + lưới | Năm vùng | Năm dòng |
| Chỉ Cirqa (`cirqa-only`, `fitnessScreenCirqaFixture`) | `Thiết bị không hỗ trợ` + câu chưa từng có (khi API trả `unsupported`; fixture hiện trả `no_data`, xem báo cáo luồng) | `38 tuổi` + lưới | Năm vùng | Năm dòng |
| Không có dữ liệu (`no-data`) | Khối trống | Khối trống, không lưới | `Chưa có vùng nhịp tim` | Năm dòng |
| Đang tải, lỗi | `metrics-stress-energy.md` §1 | | | |

Không có trạng thái "Đang học": VO2 max, tuổi thể lực, vùng là số của Garmin, không cần nền 14 ngày.

## 8. Trình đọc màn hình, màu, vùng chạm

- Đúng một `h1` `Thể lực`; bốn khối là bốn `h2`; thứ tự đọc theo thứ tự khối.
- Câu tóm tắt khối 2: `Xu hướng tuổi thể lực của Garmin 30 ngày. Gần nhất 34 tuổi ngày 01/12. Garmin tính từ
  BMI 22,4, nhịp tim nghỉ 54 nhịp mỗi phút, 3,1 ngày vận động mạnh mỗi tuần, 2 giờ 22 phút vận động mạnh mỗi
  tuần.`
- Chữ `text` trên `surface` cho số; `text-muted` cho nhãn; `text-subtle` cho `Thiết bị không hỗ trợ` và
  ghi chú (6,29:1 trên `surface`). Không màu nào mang nghĩa một mình.
- Vùng chạm: chỉ bộ chọn ngày, bộ chọn khoảng, vùng vẽ (290×144) và liên kết quay lại; hàng vùng và hàng
  không hỗ trợ không bấm được.
- Không cuộn ngang: đơn vị dài `ml/kg/phút` xuống dòng cùng số trong dòng đọc số (`flex-wrap`), không cắt.
