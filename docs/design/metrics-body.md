# Màn Sinh hoạt và cơ thể

Đặc tả màn `/chi-so/sinh-hoat` (tab **Chỉ số** → **Sinh hoạt và cơ thể**): bước chân, quãng đường, tầng, phút
vận động, calo, cân nặng và thành phần cơ thể, nước, lớp giai đoạn chu kỳ khi có dữ liệu. Khung màn (liên kết
quay lại, `h1`, bộ chọn ngày, bộ chọn khoảng dính, trạng thái cả màn, cách hiểu "mỗi chỉ số có xu hướng
7/30/90") dùng chung: [`metrics-stress-energy.md`](metrics-stress-energy.md) §1.

| Nội dung | Nguồn |
|---|---|
| Hình dạng dữ liệu | `BodyScreenResponse` (chỉ `metrics`, `series`), `TrendResponse` (có `cycle?`) trong `packages/contracts/src/metrics.ts` |
| Tên, đơn vị, định dạng | [`metric-dictionary.md`](metric-dictionary.md) §4 "Sinh hoạt và cơ thể", §5 `cycle.phase` |
| Biểu đồ xu hướng, lớp chu kỳ | [`charts.md`](charts.md) §4, §4.7 |
| Chu kỳ | [Quyết định PO](../../plans/261212-1556-79-e5-metrics/reports/po-decisions.md) #103: chỉ hiển thị lớp giai đoạn khi có dữ liệu |

Không cần token mới. Mọi cột và đường dùng `text` (trung tính, `charts.md` §1.2): bước chân hay cân nặng không
được tô như tốt hay xấu.

## 1. Thứ tự khối

```text
402×874                                     y
 ├──────────────────────────────────────┤ 122
 │ ‹ Chỉ số                             │      H1 44
 │ Sinh hoạt và cơ thể                  │ 178  H2 h1
 │ [‹]       Hôm nay, 12/12        [›]  │ 222  H3
 │ [ 7 ngày │▐ 30 ngày ▌│ 90 ngày ]     │ 278  R, dính khi cuộn
 │ Sinh hoạt                            │ 350  SectionHeader h2 28
 │ ┌ Bước chân ───────────────────────┐ │ 390  S1 h3
 │ │ 8.432 bước                       │ │
 │ │ Hôm nay · +782 bước so với nền   │ │
 │ │ ▁▃▅▂▇▆▃▅▆▂▄▇▅▃▆▅▇▄▃▆▅▄▃▇▅▆▄▃▅█   │ │      cột text, dải nền
 │ │ [┄] Nền 5.750–9.550 bước · Mục …  │ │
 │ └──────────────────────────────────┘ │ 722
 ├──────────────────────────────────────┤ 776
   S2 Quãng đường đi bộ · S3 Tầng leo · S4 Phút vận động vừa · S5 Phút vận động mạnh
   S6 Calo vận động · S7 Tổng calo
   Cơ thể (h2): C0 Giai đoạn chu kỳ (chỉ khi có) · C1 Cân nặng · C2 BMI · C3 Tỷ lệ mỡ
               · C4 Khối lượng cơ · C5 Thành phần cơ thể khác
   Nước (h2): W1 Nước đã uống
   N  Không có trong gói Garmin Personal (h2)
```

Màn đầu ở 402×874: R kết thúc ở 278 + 60 = 338, + 12, `SectionHeader` `Sinh hoạt` 28 + 12, thẻ Bước chân bắt
đầu ở **390**, đáy ở **722** (còn 54 tới 776). Số `8.432 bước` (AC #102) và dòng so với nền ở 442–490, luôn
trong màn đầu. Ở 430×932 thẻ Bước chân ở 387–719, còn 115.

Ba mục `section` có `SectionHeader` `h2`: `Sinh hoạt`, `Cơ thể`, `Nước`; thẻ trong mục dùng `h3`. Khối N dùng
`h2`.

## 2. Mục Sinh hoạt

Mọi thẻ là `TrendChart` (`charts.md` §4, cao 332; có lớp chu kỳ 352), mặc định đọc số ngày đang xem.

| # | Mã | Tiêu đề `h3` | Kiểu | Dòng đọc số mặc định (`bodyScreenFullFixture`, 01/12/2026) | Chú giải thêm |
|---|---|---|---|---|---|
| S1 | `activity_day.steps` | `Bước chân` | Cột | `8.432 bước`; `Hôm nay · +782 bước so với nền` | `Nền của bạn 5.750–9.550 bước · Mục tiêu 8.000 bước` (`activity_day.steps_goal`) |
| S2 | `activity_day.distance` | `Quãng đường đi bộ` | Cột | `6,1 km`; `Hôm nay` | |
| S3 | `activity_day.floors_up` | `Tầng leo` | Cột | `9 tầng`; `Hôm nay` | `Tầng xuống 7 tầng` (`activity_day.floors_down`) |
| S4 | `activity_day.intensity_min.moderate` | `Phút vận động vừa` | Cột | `34p`; `Hôm nay` | |
| S5 | `activity_day.intensity_min.vigorous` | `Phút vận động mạnh` | Cột | `28p`; `Hôm nay` | |
| S6 | `activity_day.kcal_active` | `Calo vận động` | Cột | `612 kcal`; `Hôm nay` | `Calo nghỉ 1.655 kcal` (`activity_day.kcal_resting`) |
| S7 | `activity_day.kcal_total` | `Tổng calo` | Cột | `2.267 kcal`; `Hôm nay` | |

- **Phút vận động (S4, S5) không nằm trong `BodyScreenResponse`**: catalog đặt hai mã này ở màn `strain`.
  Màn này lấy chúng qua `GET /api/metrics/trend?metric=activity_day.intensity_min.moderate&range=30&end=…` (xu
  hướng nhận mọi mã có `trend: true`, không theo màn); số ngày đang xem là điểm cuối của `points`. Không cần
  sửa hợp đồng. Số mẫu `34p`, `28p` lấy từ `strainScreenFullFixture`; khi chọn một ngày khác:
  `Thứ Năm, 26/11 · 45p`.
- Mục tiêu (`activity_day.steps_goal`) chỉ ghi bằng chữ trong chú giải; `TrendChart` không có đường mục tiêu
  và màn này không thêm thành phần mới cho nó.
- Chú giải dài xuống dòng (`flex-wrap`), làm thẻ cao thêm 20 (S1: 352 ở 402 nếu chú giải xuống hai dòng);
  phép tính màn đầu ở mục 1 vẫn đạt (đáy 742).
- Câu đọc S1: `Xu hướng Bước chân 30 ngày, từ 02/11 tới 01/12. Trung bình <trung bình các ngày có số> bước, hôm
  nay 8.432 bước, tăng 782 so với nền. Nền của bạn từ 5.750 tới 9.550 bước. Mục tiêu 8.000 bước.`

## 3. Mục Cơ thể

### 3.1 C0 Giai đoạn chu kỳ (chỉ khi có dữ liệu)

Hiện khi và chỉ khi mã `cycle.phase` có `status: "ok"`. Mọi trạng thái khác (`no_data`, `unsupported`, tài khoản
không theo dõi chu kỳ, Garmin trả 204) **không hiện gì**: không khối trống, không `Thiết bị không hỗ trợ`, để
màn không gợi ý chu kỳ với người không theo dõi.

```text
┌ Card (p-4, gap-1) ──────────────────────────────────────── 338 ┐
│ Giai đoạn chu kỳ hôm nay                                        │ h3 text-footnote semibold muted 18
│ Nang noãn                                                       │ text-headline text 24
│ Giai đoạn chu kỳ hiện thành dải dưới các biểu đồ xu hướng.      │ caption subtle 16
└─────────────────────────────────────────────────────────────────┘
```

- Chữ giai đoạn dịch theo `metric-dictionary.md` §5 (`follicular` → `Nang noãn`). Ngày cũ: `Giai đoạn chu kỳ
  ngày 01/12`.
- Lớp giai đoạn trên biểu đồ xu hướng theo `charts.md` §4.7, vẽ ở **mọi** thẻ xu hướng của màn mà
  `TrendResponse.cycle` có phần tử (API quyết định); thẻ đó cao 352.
- Không đổi cảnh báo lệch nền, dải nền hay mục tiêu theo chu kỳ (chốt PO #103: chờ người có chuyên môn y tế).
- Cao: 16 + 18 + 4 + 24 + 4 + 16 + 16 = **98**. Câu đọc: `Giai đoạn chu kỳ hôm nay: nang noãn.`

### 3.2 C1–C4 Cân nặng và thành phần cơ thể

| # | Mã | Tiêu đề `h3` | Kiểu | Dòng đọc số mặc định | Chú giải thêm |
|---|---|---|---|---|---|
| C1 | `body.weight` | `Cân nặng` | Đường | `58,4 kg`; `Lần cân gần nhất · Thứ Ba, 01/12` | `Mục tiêu 57,0 kg` (`body.weight_goal`) |
| C2 | `body.bmi` | `BMI` | Đường | `21,7`; `Lần cân gần nhất · Thứ Ba, 01/12` | |
| C3 | `body.fat_pct` | `Tỷ lệ mỡ` | Đường | `24,6%`; `Lần cân gần nhất · Thứ Ba, 01/12` | |
| C4 | `body.muscle` | `Khối lượng cơ` | Đường | `41,2 kg`; `Lần cân gần nhất · Thứ Ba, 01/12` | |

- Bốn thẻ dùng `readoutDefault="latest"` (như VO2 max ở [`metrics-fitness.md`](metrics-fitness.md) §2): người
  dùng không cân mỗi ngày, nên mặc định đọc số lần cân gần nhất trong khoảng thay vì `—` của hôm nay.
- Ngày không cân là bình thường: chú giải không ghi `N ngày không có dữ liệu`; đường nối các lần cân **không**
  được vẽ qua ngày trống (`charts.md` §4.5), mỗi lần cân đứng riêng là chấm r 3.
- Không dải nền cho bốn mã này trừ khi API trả `baseline` (thường `null` vì thiếu ngày).

### 3.3 C5 Thành phần cơ thể khác

```text
┌ Card (p-4, gap-3) ──────────────────────────────────────── 338 ┐
│ Thành phần cơ thể khác                                          │ h3 text-headline
│ Khối lượng xương        Tỷ lệ nước                              │ lưới 2 cột: dt caption muted
│ 2,4 kg                  53,8%                                   │            dd numeric footnote
│ Mỡ nội tạng             Tuổi trao đổi chất                      │
│ 4                       29 tuổi                                 │
│ Lần cân Thứ Ba, 01/12                                           │ caption subtle
└─────────────────────────────────────────────────────────────────┘
```

Mã `body.bone`, `body.water_pct`, `body.visceral_fat`, `body.metabolic_age` (catalog `trend: false`). Ô
`no_data` hiện `—`; cả bốn `no_data` thì ẩn thẻ. Cao: 16 + 24 + 12 + 76 + 12 + 16 + 16 = **172**.

### 3.3a Nguồn của số đo

Mỗi chỉ số `body.*` lấy lần đo mới nhất của cân Garmin hoặc lần khám người dùng tự nhập ở `/toi/so-do-co-the`
(trùng ngày thì lần khám thắng; BMI của lần khám tính từ cân nặng và chiều cao trong hồ sơ). Xu hướng cũng gộp theo
ngày như vậy. `BodyScreenResponse.bodySources` ghi từng mã có số lấy từ nguồn nào, đo ngày nào. Dưới C5 có khối
chữ `text-caption text-text-subtle`, mỗi nhóm nguồn và ngày một dòng, mới nhất trước, rồi liên kết
`Nhập số đo lần khám`:

```text
Garmin · 30/11/2026: Cân nặng, BMI
Nhập tay · 28/11/2026: Tỷ lệ mỡ, Khối lượng cơ, Khối lượng xương, Tỷ lệ nước, Mỡ nội tạng, Tuổi trao đổi chất
Nhập số đo lần khám
```

### 3.4 Tài khoản chưa từng có số cân

Khi `body.weight` có `status: "unsupported"` (không có cân Garmin lẫn lần khám có cân nặng) trong khi catalog ghi `support: "supported"` (quyết định plan:
mã chưa từng có giá trị), C1–C5 gộp thành **một** khối cao 120 (bố cục `charts.md` §8):

```text
┌ Card variant="raised", cao 120 ────────────────────────────── 338 ┐
│                          [CircleSlash]                            │
│                      Thiết bị không hỗ trợ                        │
│   Chưa có số cân từ Garmin hay lần khám nào. Kinetiq lấy cân nặng │
│   và thành phần cơ thể từ cân Garmin Index, số bạn ghi trong      │
│   Garmin Connect, hoặc số đo bạn nhập mỗi lần đi khám.            │
│                       Nhập số đo lần khám                         │
└───────────────────────────────────────────────────────────────────┘
```

Không gọi bốn xu hướng `body.*` trong ca này. Câu đọc: `Cân nặng và thành phần cơ thể: thiết bị không hỗ trợ.
Tài khoản Garmin của bạn chưa từng có số cân.` Nếu đã có lịch sử nhưng ngày đang xem trống (`no_data`), bốn thẻ
C1–C4 hiện bình thường với số gần nhất trong khoảng, hoặc khối trống `Chưa có dữ liệu trong 30 ngày` khi cả
khoảng không có lần cân.

## 4. Mục Nước

| # | Mã | Tiêu đề `h3` | Kiểu | Dòng đọc số mặc định | Chú giải thêm |
|---|---|---|---|---|---|
| W1 | `nutrition.water_ml` | `Nước đã uống` | Cột | `1.750 ml`; `Hôm nay` | `Mục tiêu 2.450 ml` (`nutrition.water_goal_ml`) |

Số nước do người dùng ghi trong Garmin Connect; ngày không ghi là `null`, không phải `0 ml`. Câu đọc:
`Xu hướng Nước đã uống 30 ngày, hôm nay 1.750 mi li lít, mục tiêu 2.450 mi li lít.`

## 5. Khối N: Không có trong gói Garmin Personal

Như khối 4 của [`metrics-fitness.md`](metrics-fitness.md) §5, hai dòng: `Mẫu thiết bị`, `Pin thiết bị`, mỗi dòng
`Thiết bị không hỗ trợ`; câu cuối `Gói Garmin Personal không trả các chỉ số này.` Cao 16 + 24 + 12 + 2 × 56 + 12
+ 16 + 16 = **208**.

## 6. Ánh xạ mã catalog

| Mã | Khối | Xu hướng | Ghi chú |
|---|---|---|---|
| `activity_day.steps` | S1 | Có | AC #102: `8.432 bước` |
| `activity_day.steps_goal` | S1 (chú giải) | — | |
| `activity_day.distance` | S2 | Có | Mét → `6,1 km` |
| `activity_day.floors_up` | S3 | Có | |
| `activity_day.floors_down` | S3 (chú giải) | — | |
| `activity_day.kcal_active` | S6 | Có | |
| `activity_day.kcal_resting` | S6 (chú giải) | — | |
| `activity_day.kcal_total` | S7 | Có | |
| `body.weight` | C1 | Có | Chưa từng có → mục 3.4 |
| `body.bmi` | C2 | Có | |
| `body.fat_pct` | C3 | Có | |
| `body.muscle` | C4 | Có | |
| `body.bone`, `body.water_pct`, `body.visceral_fat`, `body.metabolic_age` | C5 | — | |
| `body.weight_goal` | C1 (chú giải) | — | |
| `nutrition.water_ml` | W1 | Có | |
| `nutrition.water_goal_ml` | W1 (chú giải) | — | |
| `cycle.phase` | C0 | — | Chỉ khi `ok`; lớp trên biểu đồ theo `TrendResponse.cycle` |
| `device.model`, `device.battery` | N | — | `unsupported` |
| `activity_day.intensity_min.moderate`, `.vigorous` (màn `strain`) | S4, S5 | Có | Đọc qua xu hướng, không qua `BodyScreenResponse` |

Mười mã có xu hướng của màn `body` đều có thẻ; thêm hai thẻ phút vận động mượn từ màn Strain.

## 7. Trạng thái của màn

| Ca (kịch bản mock) | Sinh hoạt | Cơ thể | Nước |
|---|---|---|---|
| Đầy đủ (`ready`, `bodyScreenFullFixture`) | Bảy thẻ, `8.432 bước` | C0 `Nang noãn`, C1–C5 | `1.750 ml` |
| Chỉ Cirqa, chưa cân, không theo dõi chu kỳ (`cirqa-only`, `bodyScreenCirqaFixture`) | Như đầy đủ | Không C0; khối gộp mục 3.4 (API và fixture đều trả `unsupported`) | Như đầy đủ |
| Không có dữ liệu (`no-data`) | Mỗi thẻ khối trống `Chưa có dữ liệu trong 30 ngày` | Không C0; C1–C4 khối trống; C5 ẩn | Khối trống |
| Đang học (`learning`) | Màn `body` không có biến thể đang học (số Garmin); thẻ nào có `TrendResponse.baseline = null` thì không vẽ dải nền, không ghi `so với nền` (`charts.md` §1.3) | Như đầy đủ | Như đầy đủ |
| Đang tải, lỗi | `metrics-stress-energy.md` §1 | | |

## 8. Trình đọc màn hình, màu, vùng chạm

- Đúng một `h1` `Sinh hoạt và cơ thể`; ba `h2` mục và `h2` khối N; mỗi thẻ `h3`. VoiceOver nhảy theo tiêu đề:
  Sinh hoạt → Bước chân → … → Cơ thể → … → Nước.
- Đơn vị trong câu đọc viết thành lời (`charts.md` §1.4): `6,1 ki lô mét`, `612 ki lô calo`, `58,4 ki lô gam`,
  `24,6 phần trăm`, `34 phút`.
- Màu: mọi dữ liệu `text`; dải chu kỳ xen kẽ `surface-raised` / `surface-pressed` có chữ giai đoạn; không màu nào
  mang nghĩa tốt xấu.
- Vùng chạm: bộ chọn ngày, bộ chọn khoảng, vùng vẽ 290×144 (318×144), liên kết quay lại. Thẻ C0, C5, N không
  bấm được.
- Không cuộn ngang: chú giải và lưới `min-w-0`, xuống dòng.
