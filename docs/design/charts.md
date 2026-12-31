# Biểu đồ dùng chung

Đặc tả thư viện biểu đồ của tab **Chỉ số** (E5): vòng điểm nhỏ, bộ chọn `7 ngày | 30 ngày | 90 ngày`, biểu đồ
xu hướng, đường cong trong ngày 24 giờ, cột giai đoạn ngủ, thanh vùng nhịp tim, ô `Chưa hỗ trợ bản đồ`.
Đủ để luồng FE dựng bằng SVG tự viết như `ScoreRing`, **không thư viện biểu đồ**. Sáu màn Chỉ số
(`metrics-*.md`) chỉ chọn thành phần và chỉ số, không vẽ lại.

| Nội dung | Nguồn |
|---|---|
| Hình dạng dữ liệu | `packages/contracts/src/{metric-catalog,metrics,derived,activity-detail}.ts`, tóm tắt ở [báo cáo contracts](../../plans/261212-1556-79-e5-metrics/reports/contracts-report.md) |
| Tên, đơn vị, định dạng từng mã | [`metric-dictionary.md`](metric-dictionary.md) (sinh từ `METRIC_CATALOG`) |
| Token màu, cặp được phép | `apps/web/src/styles/tokens.css`, [`contrast-report.md`](contrast-report.md) |
| Vòng điểm, dải, chip hiệu chỉnh | [`score-states.md`](score-states.md), [`score-bands.md`](score-bands.md), `components/score/*` |
| Chuyển động | [`motion.md`](motion.md) |
| Bốn trạng thái dữ liệu, thành phần cơ bản | [`design-guidelines.md`](../design-guidelines.md) §4, §5 |
| Công thức Căng thẳng, Năng lượng, nền cá nhân | [đặc tả công thức](../health-metrics-formula-spec.md) §2.2, §16, §17 |
| Trang mẫu cho ảnh chụp | `/thu-bieu-do` (luồng `fe-charts`, mục 11) |

Hai giới hạn của gói Garmin Personal quyết định hình dạng biểu đồ:

- **Không có hypnogram theo phút** (`sleep.hypnogram` là `unsupported`): giai đoạn ngủ vẽ thành **cột
  tổng thời lượng** từng giai đoạn (mục 6), không vẽ dải giai đoạn theo giờ.
- **Không vẽ đường chạy** (chốt PO #89, `workout.route` luôn `unsupported`): chi tiết hoạt động có ô
  `Chưa hỗ trợ bản đồ` (mục 8); không tải toạ độ, không gọi dịch vụ bản đồ.

## 1. Quy tắc chung

### 1.1 Khung và kích thước

Kích thước đích 402×874 và 430×932. Vùng nội dung rộng 402 − 2×16 = **370** và 430 − 2×16 = **398**.
Mọi biểu đồ nằm trong `Card` (`p-4`), nên lòng thẻ rộng **338** và **366**. Biểu đồ co theo bề rộng
(`viewBox` theo số đo thật của thẻ, `width="100%"`); không đặt bề rộng cố định, không cuộn ngang.

| Kích thước chung | Giá trị | Ghi chú |
|---|---|---|
| Lề nhãn trục dọc (bên phải) | 40 | Nhãn `text-caption` canh trái tại `x = P + 8` |
| Bề rộng vùng vẽ `P` | 338 − 48 = **290** · 366 − 48 = **318** | Dùng cho xu hướng và trong ngày |
| Đường lưới | 1px `border`, nét liền | Trang trí, không mang thông tin một mình |
| Nhãn trục | `text-caption` (12/16) `text-subtle`, `font-numeric tabular-nums` | 6,29:1 trên `surface` |
| Vùng chạm | Cả vùng vẽ là một vùng kéo; nút riêng ≥ 44×44 | Mục 1.5 |

Trục dọc đặt bên phải (như Garmin Connect, Whoop): ngón cái phải không che nhãn khi kéo, và điểm hôm nay
ở mép phải nằm sát nhãn số.

### 1.2 Màu nét theo màn

Màu nét lấy theo ý nghĩa, không trang trí; mọi cặp có trong [`contrast-report.md`](contrast-report.md).

| Dữ liệu | Màu | Ghi chú |
|---|---|---|
| `recovery.score` | `recovery-good`, `recovery-fair`, `recovery-low` theo `scoreBand()` từng cột | Như vòng điểm |
| `sleep.*`, `nap.*` | `sleep` | |
| `strain.day`, `load.*`, `hr.*` trên màn Strain, vùng nhịp tim | `strain` | |
| `stress.self_avg` (cột) và chuỗi Căng thẳng | `stress-rest`, `stress-low`, `stress-medium`, `stress-high` theo `stressBandOf()` | Mục 5.3 |
| `energy.self_*` (cột) và chuỗi Năng lượng | `energy-full`, `energy-ok`, `energy-low`, `energy-drained` theo `energyBandOf()` | Mục 5.4 |
| `stress.avg`, `energy.vendor_*` (số Garmin để đối chiếu) | `text-subtle` | Phụ, nét đứt khi vẽ chồng |
| Chỉ số sinh lý khác (HRV, nhịp nghỉ, nhịp thở, SpO2, VO2 max, cân nặng, bước, calo…) | `text` | Trung tính: không gợi tốt hay xấu |
| Dải nền cá nhân μ±σ | nền `chart-baseline`, mép nét đứt `text-subtle` | Mục 4.4 |
| Ngày thiếu (vạch ở đáy) | `unmeasured` | Mục 4.5 |

Đỏ, vàng, xanh lá chỉ dùng cho Hồi phục. Dải Căng thẳng theo Spec §16.2 (xanh dương, vàng nhạt, cam, đỏ
cam) dùng màu riêng: `stress-low` là vàng cát nhạt `#f2d38c`, khác `recovery-fair` `#f4c24d`; `stress-high`
là đỏ cam `#f5743a`, khác `recovery-low` `#ff6b66`. Màu không bao giờ là tín hiệu duy nhất: trục số 0–100
có vạch 25, 50, 75, dòng đọc số (mục 1.4) luôn ghi tên dải, chú giải ghi chữ, khoảng Vận động và Không
đo có mẫu gạch chéo khác chiều nhau.

### 1.3 Sáu trạng thái

Mọi thành phần có đủ sáu trạng thái. Chiều cao ở mọi trạng thái **bằng** trạng thái đầy đủ, để đổi
trạng thái hay đổi khoảng không làm trang nhảy.

| Trạng thái | Điều kiện từ API | Hiển thị chung |
|---|---|---|
| Đầy đủ | `status: "ok"`, nền đủ 14 ngày | Biểu đồ, dải nền, dòng đọc số |
| Trống | `status: "no_data"` (không ngày nào có số trong khoảng) | Vùng vẽ thay bằng khối trống: biểu tượng `ChartNoAxesColumn` 24px `text-subtle`, `Chưa có dữ liệu trong 30 ngày` (`text-footnote text-text`), `Đồng bộ Garmin để xem xu hướng.` (`text-caption text-subtle`). Bộ chọn khoảng vẫn bấm được |
| Đang học | `calibration.stage = "learning"` hoặc `TrendResponse.baseline = null` khi `status: "ok"` | Vẽ số đang có, **không** vẽ dải nền, không ghi "so với nền"; chip `Đang học cơ thể bạn (5/14 ngày)` (`CalibrationNotes`) thay dòng chú giải nền |
| Thiếu dữ liệu | `status: "ok"` nhưng có ngày `value: null`; hoặc `lowWear`; hoặc khoảng `unmeasured` | Khoảng trống không nối (mục 4.5, 5.2); chú giải `3 ngày không có dữ liệu`; Căng thẳng có chip `Thiếu dữ liệu đeo` |
| Thiết bị không hỗ trợ | Mã `support: "unsupported"` hoặc `status: "unsupported"` | Vùng vẽ thay bằng khối: `CircleSlash` 24px `text-subtle`, `Thiết bị không hỗ trợ`, `Gói Garmin Personal không trả chỉ số này.`; ẩn bộ chọn khoảng và dòng đọc số |
| Đang tải | Chờ lần đầu | Khung xương đúng kích thước (`Skeleton`, `animate-skeleton`) trong `LoadingState` có chữ ẩn `Đang tải biểu đồ HRV…` |

Lỗi gọi API dùng `ErrorState layout="section" headingLevel={3}` cùng chiều cao. Đổi khoảng mà dữ liệu cũ
còn: giữ biểu đồ cũ, đặt `aria-busy="true"` lên `figure`; quá 400ms chưa xong thì thêm dòng
`Đang tải 90 ngày…` (`text-caption text-subtle`) dưới dòng đọc số (design guidelines §5).

`Không có dữ liệu` (một ngày, một ô) và `Chưa có dữ liệu trong 30 ngày` (cả khoảng) khác nhau: câu thứ
hai nói rõ khoảng đang xem để người dùng thử khoảng dài hơn.

### 1.4 Cấu trúc DOM, dòng đọc số, trình đọc màn hình

Mỗi biểu đồ cùng một khung:

```html
<figure data-chart="trend" data-state="full" aria-labelledby="hrv-tieu-de" aria-describedby="hrv-tom-tat">
  <figcaption>
    <h3 id="hrv-tieu-de">HRV đêm qua</h3>              <!-- text-headline -->
    <div data-part="readout">…</div>                     <!-- dòng đọc số, xem dưới -->
  </figcaption>
  <p id="hrv-tom-tat" class="sr-only">Xu hướng HRV 30 ngày, …</p>
  <div class="relative">
    <svg aria-hidden="true" viewBox="0 0 338 176">…</svg>
    <div role="slider" tabindex="0" …></div>             <!-- lớp phủ chạm và bàn phím, mục 1.5 -->
  </div>
  <div data-part="legend">…</div>                        <!-- chú giải, chip hiệu chỉnh -->
</figure>
```

**Dòng đọc số** (`data-part="readout"`) thay cho chú thích nổi: không bao giờ tràn mép màn, không che
dữ liệu dưới ngón tay. Mặc định hiện **hôm nay** (hoặc ngày `end`); khi chạm hay kéo thì hiện điểm đang
chọn.

| Dòng | Lớp | Mặc định | Khi chọn |
|---|---|---|---|
| Số | `font-numeric text-title-2 tabular-nums text-text` + đơn vị `text-footnote text-text-muted` | `58 ms` | `61 ms` |
| Phụ | `text-caption text-text-muted` | `Hôm nay · +4 ms so với nền` | `Thứ Năm, 26/11 · +7 ms so với nền` |

Ngày không có số: số là `—` (`text-subtle`), dòng phụ `Thứ Năm, 05/11 · Không có dữ liệu`. Cao 32 + 16 = 48.

**Trình đọc màn hình.** SVG luôn `aria-hidden`. `<p class="sr-only">` tóm tắt bằng một đoạn câu; lớp phủ
`role="slider"` đọc từng điểm qua `aria-valuetext`. Dòng đọc số không đặt `aria-live` (slider đã đọc,
tránh đọc hai lần). Đơn vị trong câu đọc viết thành lời để VoiceOver tiếng Việt không đánh vần:

| Hiển thị | Trong câu đọc |
|---|---|
| `58 ms` | `58 mili giây` |
| `54 nhịp/phút` | `54 nhịp mỗi phút` |
| `14,2 nhịp thở/phút` | `14,2 nhịp thở mỗi phút` |
| `72%` | `72 phần trăm` |
| `1g05p`, `45p` | `1 giờ 5 phút`, `45 phút` |
| `5,2 km`, `5:32/km` | `5,2 ki lô mét`, `5 phút 32 giây mỗi ki lô mét` |
| `−3` | `giảm 3`; `+4` → `tăng 4` |

Câu mẫu theo trạng thái nằm trong từng mục; khoảng trống của ngày thiếu được đếm, không bỏ qua.

### 1.5 Chạm, kéo và bàn phím

| Thao tác | Kết quả |
|---|---|
| Chạm một điểm trong vùng vẽ | Chọn ngày (hoặc khối 10 phút) gần nhất; đường dọc 1px `text-subtle` cao hết vùng vẽ; dòng đọc số đổi |
| Kéo ngang | Chọn theo ngón tay, không trễ. Lớp phủ đặt `touch-action: pan-y` để kéo dọc vẫn cuộn trang |
| Chạm lại đúng điểm đang chọn, hoặc đổi khoảng | Về mặc định (hôm nay) |
| Tab | Vào lớp phủ; vòng tiêu điểm `focusRing` quanh vùng vẽ (`focus` ≥ 8,15:1) |
| ← → | Lùi, tiến một ngày (một khối 10 phút ở biểu đồ trong ngày) |
| Page Up / Page Down | Bảy ngày / một giờ |
| Home / End | Ngày đầu / ngày cuối (00:00 / bây giờ) |

Lớp phủ: `role="slider"`, `aria-label="Chọn ngày trên biểu đồ HRV"` (trong ngày: `Chọn giờ trên biểu đồ
Căng thẳng`), `aria-valuemin="1"`, `aria-valuemax` = số ngày (144 khối), `aria-valuenow` = vị trí,
`aria-valuetext="Thứ Năm, 26/11: 61 mili giây, tăng 7 so với nền"`.

Vùng chạm: vùng vẽ cao ≥ 128 và rộng ≥ 290, một vùng duy nhất nên đạt 44×44 dù mỗi ngày ở khoảng 90 ngày
chỉ rộng 3,2px. Thành phần có phần tử bấm riêng (bộ chọn khoảng, cột giai đoạn ngủ, hàng vùng nhịp tim)
dùng `button` ≥ 44×44 (bảng ở mục 10).

### 1.6 Chuyển động

Không thêm keyframe hay token mới; chỉ dùng lớp có sẵn ở [`motion.md`](motion.md).

| Chuyển động | Bình thường | `prefers-reduced-motion: reduce` |
|---|---|---|
| Biểu đồ hiện lần đầu, đổi khoảng | Nội dung SVG `animate-fade-in` 160ms | Giữ mờ dần 160ms (không dịch chuyển) |
| Cột mọc, đường tự vẽ | **Không làm**: SVG dựng ở máy chủ đã đủ hình, và 90 cột chạy hoạt ảnh tốn khung hình trên iPhone (#108) | — |
| Kéo chọn, đổi điểm chọn | Tức thì, không chuyển tiếp | Như bình thường |
| Vòng điểm nhỏ | `animate-ring-fill` 1100ms như vòng lớn | Tắt, hiện ngay giá trị cuối |
| Khung xương đang tải | `animate-skeleton` | Khối tĩnh `surface-raised` |
| Nhấn nút (bộ chọn, cột, hàng vùng) | Đổi nền `surface-pressed`; không thu nhỏ vì nút nằm sát nhau | Như bình thường |

Nội dung cuối luôn nằm trong style thường; tắt JavaScript hay CSS hoạt ảnh vẫn thấy đủ biểu đồ.

## 2. Vòng điểm

`ScoreRing` đã có hai cỡ (`lg` 160, `md` 104, xem [`score-states.md`](score-states.md) §2). Thêm biến thể
**`sm`** cho thẻ tóm tắt trên trang `/chi-so` và đầu thẻ màn chi tiết. Mọi quy tắc màu, trạng thái, câu
đọc giữ nguyên; chỉ đổi kích thước và bố cục.

```text
┌ Card interactive (Link, p-4) ─────────────────────────────── 338 ┐
│ ( 72 )  Hồi phục                                             [›]  │  vòng 56×56
│  56     ✓ Hồi phục tốt                                            │  cột chữ: tên, nhãn dải, chip
└───────────────────────────────────────────────────────────────────┘
```

| Thuộc tính | `sm` |
|---|---|
| Hộp | 56×56 (`size-14`) |
| Bán kính, nét (trong `viewBox` 120) | `RADIUS` 51, `STROKE` 12 (nét thật 5,6px; 10/120 ở cỡ này chỉ còn 4,7px, mảnh quá) |
| Số giữa vòng | `font-numeric text-headline tabular-nums`; `76`, `86`, `11,1` (rộng ≤ 36 trong lòng vòng 42) |
| Đơn vị `%` của Hồi phục | Không vẽ ở `sm` (không đủ chỗ); câu đọc vẫn có `phần trăm` |
| Đang học | `5/14` `text-caption`, không có chữ `ngày` |
| Chưa có điểm, không tính được | `—` `text-subtle` |
| Bố cục | Hàng `flex items-center gap-3`: vòng, cột chữ (`min-w-0`, tên `text-footnote font-semibold text-text-muted`, `BandLabel`, `CalibrationNotes align="start"`), mũi tên `ChevronRight` 20px `text-subtle` nếu là liên kết |
| Vùng chạm | Cả thẻ là `Link` (`cardVariants({ interactive: true })`), cao ≥ 88 |
| Chuyển động | `animate-ring-fill`, lệch `--stagger-ring` theo `order` |
| Câu đọc | `describeScore()` như cũ: `Hồi phục 72%, hồi phục tốt.` |

Màu cung: `recovery-*`, `sleep`, `strain` trên `ring-track` (5,11–8,58:1). Màu dải Căng thẳng và Năng lượng
cũng đã đo trên `ring-track` (5,04:1 trở lên) để luồng màn Stress và năng lượng dùng vòng `sm` cho
`Căng thẳng 34` hay `Năng lượng 29` nếu muốn; khi đó nhãn dải đi kèm là chữ `Thấp`, `Đang cạn`.

## 3. Bộ chọn khoảng `7 ngày | 30 ngày | 90 ngày | 1 năm | Tất cả`

```text
┌ surface-raised, rounded-md, cao 44 ───────────────────────── 370 ┐
│  7 ngày  │ ▐█ 30 ngày █▌ │  90 ngày  │   1 năm   │   Tất cả    │
└───────────────────────────────────────────────────────────────────┘
```

| Phần | Đặc tả |
|---|---|
| Vỏ | `div role="radiogroup" aria-label="Khoảng thời gian"`, `bg-surface-raised rounded-md`, cao 44, rộng 100% |
| Đoạn | Năm `button role="radio"` chia đều: 74 / 79,6 trên nền trang (370 / 398); 67,6 / 73,2 trong thẻ (338 / 366). Cao 44 |
| Viên chọn | Trong đoạn, cách mép 4px: cao 36, `rounded-sm` |
| Đang chọn | Viên `bg-action`, chữ `text-on-action` `font-semibold` (17,92:1), `aria-checked="true"` |
| Chưa chọn | Không nền, chữ `text-text-muted` (7,55:1 trên `surface-raised`) |
| Nhấn | Viên `bg-surface-pressed`, chữ `text-text` (13,54:1) |
| Tiêu điểm | `focusRingInset` trên đoạn (vẽ vào trong vì các đoạn sát nhau) |
| Chữ | `7 ngày`, `30 ngày`, `90 ngày`, `1 năm`, `Tất cả` (`text-footnote`), lấy từ `TREND_RANGE_OPTIONS` |
| Bàn phím | Một điểm Tab (roving `tabindex`); ← → đổi và chọn luôn; Home / End |
| Mặc định | `30 ngày`; giữ lựa chọn trên URL (`?khoang=30`, `365`, `tat-ca`) để quay lại màn không mất |
| Đổi khoảng | Biểu đồ cũ giữ nguyên, `aria-busy` tới khi có dữ liệu mới, rồi `animate-fade-in` |
| Không hỗ trợ | Ẩn bộ chọn (không có gì để chọn) |

Màn quyết định đặt một bộ chọn cho cả mục "Xu hướng" (khuyến nghị: một bộ chọn ở đầu mục, mọi biểu đồ
xu hướng của màn theo cùng khoảng) hay mỗi thẻ một bộ chọn.

### 3.1 Bộ chọn kỳ `Ngày | Tuần | Tháng | Năm`

Hiện dưới bộ chọn khoảng từ `90 ngày` trở lên, cùng hình dạng, không dính khi cuộn; `7 ngày` và `30 ngày` luôn theo ngày.
Bốn đoạn luôn có mặt để bố cục không nhảy. Đoạn tắt (`disabled`, chữ `text-subtle`) khi khoảng có chưa đủ hai kỳ hoặc quá
120 kỳ. Kỳ người dùng chọn ghi ở `?ky=ngay|tuan|thang|nam`; đổi khoảng thì bỏ `?ky=`. Kỳ tự chọn (`defaultTrendBucket`):

| Số ngày của khoảng | Kỳ tự chọn |
|---|---|
| tới 92 | Ngày |
| tới 2 năm (`1 năm` luôn là đây) | Tuần, bắt đầu Thứ Hai |
| tới 10 năm | Tháng |
| dài hơn | Năm |

Ở `Tất cả`, `?ky=` cho quá 120 kỳ thì biểu đồ tải lại theo kỳ tự chọn. Số ngày tính từ ngày đầu có dữ liệu, nên bộ chọn chỉ đánh dấu khi biểu đồ đầu tiên về. Các thẻ tự chọn kỳ khác
nhau thì không đoạn nào được đánh dấu.

## 4. Biểu đồ xu hướng

Một ngày một giá trị, `TrendResponse` (`points` đúng `range` ngày liên tiếp kết thúc ở `end`, `baseline`,
`cycle?`). Hai kiểu dấu:

| Kiểu | Dùng cho (`format` của danh mục) | Ví dụ |
|---|---|---|
| **Cột** | Tổng theo ngày và điểm: `duration`, `steps`, `kcal`, `distance`, `integer` có đơn vị đếm (`TRIMP`, `tầng`, `ml`, `phút`, `lần`), mọi điểm (`recovery.score`, `sleep.score`, `strain.day`, `stress.self_avg`, `energy.self_*`) | Bước chân 90 ngày, Hồi phục 7 ngày |
| **Đường** | Đo sinh lý liên tục: `ms`, `bpm`, `brpm`, `percent` (SpO2), `decimal1` (VO2 max, cân nặng, mỡ), `decimal2` (`load.acwr`), `clock` | HRV 30 ngày, nhịp tim nghỉ 7 ngày, giờ đi ngủ |

### 4.1 Giải phẫu

```text
┌ Card (p-4, gap-3) ─────────────────────────────────────────── 338 ┐
│ HRV đêm qua                                                        │ h3 text-headline, 24
│ 58 ms                                                              │ readout 32
│ Hôm nay · +4 ms so với nền                                         │ readout 16
│ ┌ SVG 338×176 ──────────────────────────────────────┐              │
│ │                                         ·      62 │  ← nhãn trục │ y 8: đỉnh vùng vẽ
│ │ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─    │  mép trên nền│
│ │ ░░░░░░/\░░░░░░░░░/\░░░  ░░░░░░░░░░░░/\░░░░░●  54 │  dải nền     │
│ │ ─ ─ ─/─ \─ ─ ─ ─/─ \ ─  ─ ─ ─ ─ ─ ─ /─ \─ ─/     │  mép dưới nền│
│ │     /    \_/\__/    \      \__/\___/    \_/   46 │              │
│ │ ▁        ▁                  ▁                     │ y 152: đáy;  │
│ │ 02/11   09/11   16/11   23/11   30/11             │ vạch ▁ = ngày thiếu
│ └───────────────────────────────────────────────────┘              │ x nhãn y 160–176
│ [┄] Nền của bạn 49–60 ms · 3 ngày không có dữ liệu                │ chú giải 16
└────────────────────────────────────────────────────────────────────┘
```

| Phần | Vị trí trong SVG | Đặc tả |
|---|---|---|
| Vùng vẽ | x 0…P, y 8…152 (cao 144) | P = 290 (402) · 318 (430) |
| Nhãn trục dọc | x = P + 8, ba mốc | `text-caption text-subtle`, canh giữa theo dòng lưới |
| Đường lưới | Ba mốc: đáy, giữa, đỉnh miền | 1px `border` |
| Nhãn trục ngang | y 160…176 | `text-caption text-subtle`; hôm nay `text-text font-semibold` |
| Dải chu kỳ (khi có `cycle`) | y 160…172, đẩy nhãn ngang xuống 20 (SVG cao 196) | Mục 4.7 |
| Chú giải | HTML dưới SVG, `text-caption text-text-muted`, `flex flex-wrap gap-x-3 gap-y-1` | Mẫu dải nền 16×10, số ngày thiếu, chip hiệu chỉnh |

Chiều cao thẻ ở trạng thái đầy đủ: 16 + 24 + 12 + 48 + 12 + 176 + 12 + 16 + 16 = **332** (có dải chu kỳ:
352). Mọi trạng thái giữ đúng chiều cao này.

### 4.2 Kích thước theo khoảng

`slot = P / range`. Cột canh giữa slot. Đường nối tâm slot.

| Khoảng | `slot` 402 · 430 | Bề rộng cột 402 · 430 | Bo đỉnh cột | Chấm trên đường | Nhãn trục ngang |
|---|---|---|---|---|---|
| 7 ngày | 41,4 · 45,4 | 24 · 24 (`min(24, slot × 0,6)`) | 4 | r 3 ở mọi ngày | Mỗi ngày: `T2` `T3` `T4` `T5` `T6` `T7` `CN` |
| 30 ngày | 9,7 · 10,6 | 6 · 6 (`floor(slot × 0,6)`) | 2 | Không (chỉ điểm đứng riêng và hôm nay) | Mỗi Thứ Hai: `02/11`, `09/11`, … |
| 90 ngày | 3,2 · 3,5 | 2,2 · 2,5 (`max(2, slot − 1)`) | 0 | Không | Ngày 1 mỗi tháng: `Tháng 10`, `Tháng 11`, `Tháng 12` |

Khi gộp theo kỳ, `slot = P / số kỳ` và cột theo cùng công thức. Mỗi cột hoặc điểm là **trung bình mỗi ngày** của các ngày
có số trong kỳ. Dòng phụ ghi kỳ, số ngày có số và khoảng thấp–cao: `Tháng 12/2026 · 31 ngày · 52–64 ms`. Chú giải ghi
`Trung bình mỗi ngày, theo tháng`; chỉ số cộng được (bước, quãng đường, calo…) thêm `Tổng 229.185 bước`. Không vẽ dải nền
và lớp chu kỳ, vì nền 28 ngày hiện tại không áp được cho trung bình của kỳ cũ. Nhãn trục ngang: tuần tới 26 kỳ ghi
`05/10`; dài hơn ghi đầu quý `04/2026`, đầu nửa năm, rồi chỉ ghi năm `2025` khi trên 30 tháng.

- Đường: `stroke-width` 2, `stroke-linejoin="round"`, `stroke-linecap="round"`, `fill="none"`.
- Điểm đứng riêng (hai bên đều thiếu): chấm r 3, vì một điểm không có đoạn nối sẽ không thấy.
- Nhãn trục ngang đè nhau hoặc vượt mép thì bỏ nhãn đó (ưu tiên giữ nhãn gần hôm nay).

### 4.3 Miền trục dọc

| Loại | Miền | Ba mốc nhãn |
|---|---|---|
| Hồi phục, Giấc ngủ, Căng thẳng, Năng lượng | 0–100 cố định | `0`, `50`, `100` |
| Strain | 0–21 cố định | `0`, `10`, `21` |
| Cột tổng khác | 0 tới mốc tròn trên `max(dữ liệu, μ + σ)` | `0`, giữa, đỉnh: bước 1, 2, 5 × 10ⁿ |
| Đường | `min/max` của dữ liệu và dải nền, đệm 10% khoảng, khoảng tối thiểu 4 đơn vị; làm tròn ra bước 1, 2, 5 × 10ⁿ | dưới, giữa, trên |
| `clock` | Như đường, theo phút; nhãn `22:30`; giờ sau nửa đêm nằm dưới giờ trước nửa đêm | |

Nhãn trục rút gọn: `duration` theo giờ (`6g`, `7g`, `8g`), `steps` không chữ `bước` (`8.000`), `percent` có
`%`, số khác qua `formatNumber`.

### 4.4 Dải nền cá nhân μ±σ

Vẽ khi `baseline` khác `null` (đủ 7 ngày nền theo Spec §2.2; giai đoạn học `null` thì không vẽ).

| Phần | Đặc tả |
|---|---|
| Nền | `rect` x 0…P, y từ `μ + σ` tới `μ − σ`, `fill: var(--color-chart-baseline)` (đặc, không độ đục) |
| Mép | Hai đường ngang 1px `text-subtle`, `stroke-dasharray="4 3"` (5,18:1 trên nền dải) |
| Thứ tự lớp | Lưới → dải nền → cột hoặc đường → vạch ngày thiếu → điểm hôm nay → đường chọn |
| Chú giải | Mẫu 16×10 (nền `chart-baseline`, viền nét đứt `text-subtle`) + `Nền của bạn 49–60 ms` (`formatRange(μ − σ, μ + σ, đơn vị)`) |
| Dòng đọc số | `+4 ms so với nền` = `formatDelta(giá trị − μ, đơn vị)`, chỉ khi có `baseline` |

Nét dữ liệu trên nền dải: 5,29:1 trở lên, vạch Không đo 3,53:1 (bảng tương phản), nên đường và cột luôn nổi trên dải.

### 4.5 Ngày thiếu

- **Không nối**: đường tách thành nhiều đoạn tại mỗi `value: null`; không nội suy, không vẽ 0.
- Cột: không vẽ cột. Ở đáy vùng vẽ, vạch 2px cao, rộng bằng bề rộng cột (tối thiểu 2), màu `unmeasured`,
  để khoảng trống đọc được là "thiếu" chứ không phải "bằng 0".
- Chọn ngày thiếu: dòng đọc số `—` và `Thứ Năm, 05/11 · Không có dữ liệu`.
- Chú giải: `3 ngày không có dữ liệu` (bỏ khi không thiếu ngày nào).

### 4.6 Hôm nay và điểm đang chọn

| Phần | Đặc tả |
|---|---|
| Điểm hôm nay (đường) | Chấm r 5, màu nét, viền 2px `surface` (tách khỏi đường) |
| Cột hôm nay | Như cột khác; nhãn trục ngang của hôm nay `text-text font-semibold` |
| Đường chọn | 1px `text-subtle`, cao hết vùng vẽ |
| Điểm đang chọn (đường) | Chấm r 5 như hôm nay |
| Cột đang chọn | Viền 2px `text` cách cột 1px (dấu hiệu hình, không chỉ màu) |

### 4.7 Lớp giai đoạn chu kỳ

Chỉ vẽ khi `TrendResponse.cycle` có phần tử (tài khoản có dữ liệu chu kỳ, #104).

- Dải cao 12 ở y 160…172, mỗi giai đoạn một `rect` từ slot `start` tới `end`, nền xen kẽ `surface-raised`
  và `surface-pressed`, cách nhau 2px.
- Tên giai đoạn (`Hành kinh`, `Nang noãn`, `Rụng trứng`, `Hoàng thể`, bảng dịch ở
  [`metric-dictionary.md`](metric-dictionary.md) §5) viết trong dải bằng `text-caption text-text-muted`
  khi đoạn rộng hơn chữ 8px; hẹp hơn thì bỏ chữ.
- Dòng đọc số thêm giai đoạn: `Thứ Năm, 19/11 · 52 ms · Hoàng thể`. Câu đọc thêm
  `Giai đoạn hoàng thể từ 19/11 tới 30/11.`
- Không đổi cảnh báo hay dải nền theo chu kỳ (chốt PO #103).

### 4.8 Trạng thái

| Trạng thái | Hình | Câu đọc (`sr-only`) |
|---|---|---|
| Đầy đủ (`trendHrv30Fixture`) | Đường, dải nền 49–60, ba vạch thiếu | `Xu hướng HRV 30 ngày, từ 02/11 tới 01/12. Trung bình 55 mili giây, hôm nay 58 mili giây, tăng 4 so với nền. Nền của bạn từ 49 tới 60 mili giây. 3 ngày không có dữ liệu.` |
| Đầy đủ, cột điểm | Cột theo dải Hồi phục | `Xu hướng Hồi phục 7 ngày, trung bình 64 phần trăm, hôm nay 72 phần trăm, hồi phục tốt.` |
| Trống (`trendWeightNoDataFixture`) | Khối trống `Chưa có dữ liệu trong 90 ngày` | `Xu hướng Cân nặng 90 ngày: chưa có dữ liệu.` |
| Đang học (`trendRecoveryLearning90Fixture`) | Năm cột cuối, không dải nền, chip `Đang học cơ thể bạn (5/14 ngày)` | `Xu hướng Hồi phục 90 ngày, có 5 ngày dữ liệu, hôm nay 64 phần trăm. Đang học cơ thể bạn, đã có 5 trên 14 ngày, chưa có dải nền.` |
| Đang học, chưa có số | Khối trống: `Kinetiq cần 14 ngày dữ liệu để tính Hồi phục.` + chip | `Xu hướng Hồi phục 30 ngày: chưa có điểm. Đang học cơ thể bạn, đã có 0 trên 14 ngày.` |
| Thiếu dữ liệu | Như đầy đủ, khoảng trống không nối | Như đầy đủ, có câu `N ngày không có dữ liệu.` |
| Thiết bị không hỗ trợ (`fitness.training_readiness`) | Khối `Thiết bị không hỗ trợ`, không bộ chọn | `Training Readiness: thiết bị không hỗ trợ.` |
| Đang tải | Khung xương: dòng tiêu đề, khối 120×32, khối P×144 `rounded-sm`, dòng 16 | `Đang tải biểu đồ HRV…` (chữ của `LoadingState`) |

Câu "trung bình" tính trên ngày có số, làm tròn theo `format` của mã.

## 5. Đường cong trong ngày 24 giờ

Một ngày, trục **00:00–24:00** giờ Việt Nam của ngày `date`. Dữ liệu là `IntradaySeries`
(`[phút, giá trị | null]`, phút từ 00:00, âm là hôm trước) và `gaps` (`DerivedGap`: `sleep`, `activity`,
`unmeasured`). Điểm ngoài 0…1440 bị cắt.

### 5.1 Giải phẫu

```text
┌ Card ──────────────────────────────────────────────────────── 338 ┐
│ Căng thẳng                                       Ước tính từ nhịp tim│ h3 + caption
│ 42  Thấp                                                           │ readout: số + chip dải
│ 14:20–14:30                                                        │
│ ┌ SVG 338×172 ──────────────────────────────────────┐              │
│ │ ████████████████ ▒▒▒      ▒▒▒▒       ╳╳╳╳╳╳        │ track y 0–10 │
│ │                                                100 │ vùng vẽ y 16 │
│ │ ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄  75 │              │
│ │   ☾ Ngủ        ▒▒▒      ▌▌  ▒▒▒▒ ╳╳╳╳╳╳          50 │              │
│ │ ┄┄┄┄┄┄┄┄┄┄┄┄┄┄ ▒▒▒ ▌▌▌▌▌▌▌▌ ▒▒▒▒ ╳╳╳╳╳╳ ▌▌┊     25 │              │
│ │                ▒▒▒▌▌▌▌▌▌▌▌▌ ▒▒▒▒ ╳╳╳╳╳╳ ▌▌┊      0 │ đáy y 144    │
│ │ 00:00   06:00   12:00   18:00   24:00              │ nhãn y 152–168│
│ └────────────────────────────────────────────────────┘             │
│ ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬ thanh thời gian 8      │
│ ■ Nghỉ 4g56p        ■ Thấp 5g06p                                   │ chú giải 2 cột
│ ■ Vừa 2g06p         ■ Cao 56p                                      │
│ ▨ Vận động 2g16p    ▧ Không đo 1g00p                               │
└────────────────────────────────────────────────────────────────────┘
▒ Vận động (gạch chéo 45°)   ╳ Không đo (gạch chéo −45°)   ┊ Bây giờ (nét đứt)
```

| Phần | Vị trí | Đặc tả |
|---|---|---|
| Dải trạng thái | y 0…10 | Đoạn `rect` cao 10, bo 2: Ngủ nền `sleep`; Vận động mẫu gạch `activity`; Không đo mẫu gạch `unmeasured`. Cho biết khoảng nào không tính, kể cả khi vùng vẽ hẹp |
| Vùng vẽ | x 0…P, y 16…144 (cao 128) | P = 290 · 318; 1 phút = 0,2014px · 0,2208px |
| Lưới | Căng thẳng, Năng lượng: 25, 50, 75 nét đứt `4 3` `border`; khác: ba mốc liền | Nhãn trục `0 25 50 75 100` |
| Trục ngang | y 152…168 | `00:00` `06:00` `12:00` `18:00` `24:00` (`text-caption text-subtle`), vạch 4px ở mỗi mốc |
| Khoảng ngủ trong vùng vẽ | Cao hết vùng vẽ | Không vẽ Căng thẳng (Spec §16.1 loại mẫu khi ngủ); biểu tượng `Moon` 16px + `Ngủ` (`text-caption text-text-muted`) ở giữa khi khoảng rộng ≥ 40px |
| Khoảng Vận động | Cao hết vùng vẽ | `pattern` gạch 45°, nét 1,5px `activity`, cách 6px; chữ `Vận động` khi rộng ≥ 56px |
| Khoảng Không đo | Cao hết vùng vẽ | `pattern` gạch −45°, nét 1px `unmeasured`, cách 6px; chữ `Không đo` khi rộng ≥ 56px |
| Bây giờ (ngày hôm nay) | Đường dọc nét đứt `2 3` 1px `text-muted` | Bên phải là tương lai: để trống, không gạch |
| Chú giải | HTML dưới SVG | Mục 5.3, 5.4 |

Nguồn khoảng ngủ: `gaps` loại `sleep`; nếu API không trả thì lấy `sleep.start`, `sleep.end` của màn Giấc ngủ
cùng ngày. Phút trước "bây giờ" không có mẫu và không thuộc khoảng nào vẽ như Không đo.

### 5.2 Không nối qua khoảng trống

Đường hoặc cột dừng ở mép khoảng `sleep`, `activity`, `unmeasured` và ở mẫu `null`; không nội suy qua.
Riêng Năng lượng vẫn tính trong khoảng Không đo (Spec §17.1 "ước tính"): vẽ đoạn đó **nét đứt** `4 3`
cùng màu dải, nền gạch Không đo, dòng đọc số ghi `ước tính`.

### 5.3 Căng thẳng (`StressDay`)

| Phần | Đặc tả |
|---|---|
| Dấu | Cột theo khối 10 phút: 144 khối, rộng 2,01 · 2,21px, không khe. Giá trị khối = trung bình các mẫu 2 phút được tính trong khối; khối có dưới một nửa mẫu được tính thì để trống |
| Màu cột | `stress-<dải>` theo `stressBandOf(giá trị khối)` (dải xếp trên số đã làm tròn, Spec §2.5) |
| Đầu thẻ | `Căng thẳng` + chữ `Ước tính từ nhịp tim` (`text-caption text-text-subtle`, chốt PO #222) |
| Dòng đọc số | Mặc định: `34` + chip dải `Thấp` (`Badge`, chữ màu dải trên `surface-raised`), dòng phụ `Trung bình hôm nay · cao nhất 71`. Khi chọn: `42 · Thấp`, `14:20–14:30`; trong khoảng: `—`, `02:10 · Đang ngủ` / `06:30 · Vận động` / `16:40 · Không đo: không có nhịp tim` |
| Thanh thời gian | Cao 8, rộng hết lòng thẻ (338 · 366), `rounded-full`; đoạn theo `durations` thứ tự Nghỉ, Thấp, Vừa, Cao, Vận động, Không đo; khe 2px; Vận động, Không đo dùng mẫu gạch như vùng vẽ |
| Chú giải | Lưới 2 cột `gap-x-4 gap-y-1`, mỗi dòng cao 20: ô màu 10×10 `rounded-xs` (gạch cho hai khoảng) + tên `text-caption text-text-muted` + thời lượng `font-numeric text-caption text-text` canh phải (`formatDuration(giây / 60)`) |
| Thiếu dữ liệu đeo | `lowWear` → chip `Thiếu dữ liệu đeo` (`CalibrationNotes`) dưới dòng đọc số |
| Đang học, Tạm tính | `calibration` theo Spec §16.2 → chip `Đang học cơ thể bạn (4/14 ngày)` hoặc `Tạm tính`; **vẫn vẽ** cột vì công thức dùng `hr_rest_used` khi chưa đủ nền |

Câu đọc (`stressDayFullFixture`): `Căng thẳng ngày 11/12/2026, ước tính từ nhịp tim. Trung bình 34, mức
Thấp; cao nhất 71. Nghỉ 5 giờ 38 phút, Thấp 4 giờ 20 phút, Vừa 1 giờ 48 phút, Cao 20 phút, Vận động 2 giờ
16 phút, Không đo 1 giờ 58 phút. Vận động từ 06:12 tới 07:24 và từ 17:45 tới 18:50.`

Thiếu dữ liệu đeo (`stressDayLowWearFixture`, phủ 48%): thêm `Thiếu dữ liệu đeo: đồng hồ đo được 48 phần
trăm thời gian thức. Không đo từ 10:00 tới 18:30.`

### 5.4 Năng lượng (`EnergyDay`)

| Phần | Đặc tả |
|---|---|
| Dấu | Đường 2px theo `series` (10 phút), tô từng đoạn theo dải của điểm đầu đoạn: `energy-full`, `energy-ok`, `energy-low`, `energy-drained` |
| Khoảng ngủ | Đường **vẫn vẽ** (đang nạp); dải trạng thái hiện Ngủ |
| Body Battery (Garmin) | Khi `energy.vendor_series` có điểm: đường 1,5px `text-subtle` nét đứt `2 3`, sau đường Năng lượng; chú giải `Body Battery (Garmin), để đối chiếu` |
| Dòng đọc số | Mặc định: `29` + chip `Đang cạn`, phụ `Lúc dậy 94 · nạp 65 · tiêu 66`. Khi chọn: `41 · Đang cạn`, `14:20` (thêm `· ước tính` trong khoảng Không đo) |
| Chú giải | Bốn dòng dải: ô màu + `Dồi dào 76–100`, `Ổn 51–75`, `Đang cạn 26–50`, `Cần nghỉ 5–25` |
| Đang hiệu chỉnh | `calibration.stage = "calibrating"` → chip `Đang hiệu chỉnh (2/3 ngày)` (biểu tượng `Hourglass`); vẫn vẽ |

Câu đọc (`energyDayTestVectorFixture`): `Năng lượng ngày 11/12/2026: lúc dậy 94, thấp nhất 28, hiện tại 29,
mức Đang cạn. Nạp 65, tiêu 66.`

### 5.5 Chuỗi Garmin trong ngày

| Mã | Dấu | Màu | Miền dọc |
|---|---|---|---|
| `hr.series` (màn Strain) | Đường 1,5px | `strain` | `floor(min/10)·10` tới `ceil(max/10)·10`, ba mốc |
| `spo2.hourly` | Đường 1,5px, chấm r 2,5 mỗi giờ | `text` | 80–100% |
| `energy.vendor_series` | Như Body Battery ở 5.4 khi vẽ riêng | `text-subtle` liền 2px | 0–100 |
| `hrv.night_series` | Đường 2px, trục ngang là **khoảng ngủ** (`sleep.start` → `sleep.end`), mốc mỗi 2 giờ `00:00`, `02:00`… | `text` | Như đường xu hướng |

Hoạt động hiện ở dải trạng thái (Vận động); khoảng không có mẫu là Không đo. Câu đọc:
`Nhịp tim trong ngày 11/12/2026: thấp nhất 48, cao nhất 171 nhịp mỗi phút.`

### 5.6 Trạng thái

| Trạng thái | Hình | Câu đọc |
|---|---|---|
| Đầy đủ | Như trên | Mục 5.3–5.5 |
| Trống (`stressDayNoDataFixture`, chuỗi rỗng) | Vùng vẽ trống, dải trạng thái chỉ Không đo, giữa vùng vẽ: `Chưa có dữ liệu hôm nay` + `Đeo đồng hồ và đồng bộ Garmin để xem Căng thẳng trong ngày.`; chú giải ẩn | `Căng thẳng ngày 11/12/2026: chưa có dữ liệu.` |
| Đang học | Vẽ đủ, chip `Đang học cơ thể bạn (4/14 ngày)` | Thêm `Đang học cơ thể bạn, đã có 4 trên 14 ngày.` |
| Thiếu dữ liệu | Gạch Không đo, chip `Thiếu dữ liệu đeo` khi `lowWear` | Mục 5.3 |
| Thiết bị không hỗ trợ (`stress.vendor_series`) | Khối `Thiết bị không hỗ trợ` | `Stress theo giờ (Garmin): thiết bị không hỗ trợ.` |
| Đang tải | Khung xương: dải 10, khối P×128, dòng nhãn | `Đang tải Căng thẳng trong ngày…` |

## 6. Cột giai đoạn ngủ

Gói Personal không có hypnogram theo phút, nên màn Giấc ngủ vẽ **bốn cột tổng** từ `sleep.stage.deep`,
`.light`, `.rem`, `.awake` (phút). Chạm cột hiện `Sâu · 1g05p`.

```text
┌ Card ──────────────────────────────────────────────────────── 338 ┐
│ Giai đoạn ngủ                                                      │ h3
│ Sâu · 1g05p                                                        │ readout text-headline
│ 23:30 → 06:10 · Trên giường 6g40p                                  │ text-caption muted
│                    3g30p                                           │
│                   ┌────┐                                           │
│                   │    │        1g37p                              │
│   1g05p           │    │       ┌────┐                              │ cao tối đa 112
│  ┏━━━━┓           │    │       │    │         28p                  │ ┏┓ = cột đang chọn
│  ┃    ┃           │    │       │    │        ┌────┐                │
│  ┗━━━━┛           └────┘       └────┘        └────┘                │
│   Sâu              Nông          REM          Thức                 │ text-footnote muted
│   18%              56%           26%                               │ text-caption subtle
│ Gói Garmin Personal không có giai đoạn ngủ theo phút, nên Kinetiq   │
│ hiện tổng thời lượng từng giai đoạn.                               │ text-caption subtle
└────────────────────────────────────────────────────────────────────┘
```

| Phần | Đặc tả |
|---|---|
| Thứ tự | Sâu, Nông, REM, Thức |
| Cột (nút) | Bốn `button` chia đều, khe 12: rộng **75,5** (402) · **82,5** (430); cao 176. Mỗi nút là vùng chạm |
| Thanh | Rộng 32, canh giữa nút, `rx` 6 ở đỉnh; cao = phút / phút lớn nhất × 112, tối thiểu 4 khi > 0; 0 phút không vẽ |
| Màu | Sâu, Nông, REM `sleep`; Thức `text-subtle`. Tên dưới cột phân biệt giai đoạn, không dựa vào màu |
| Số trên thanh | `formatDuration` `font-numeric text-footnote text-text`, cách thanh 4 |
| Tên, tỷ lệ | `text-footnote text-text-muted`; tỷ lệ `text-caption text-text-subtle` từ `sleep.stage_pct.*` (Garmin), thiếu thì tính trên `sleep.asleep`; Thức không có tỷ lệ |
| Dòng khung ngủ | `23:30 → 06:10 · Trên giường 6g40p` từ `sleep.start`, `sleep.end` |
| Chạm | Chọn cột: viền 2px `text` cách thanh 2px, `aria-pressed="true"`; dòng đọc số `Sâu · 1g05p`. Chạm lại bỏ chọn |
| Mặc định (chưa chọn) | Dòng đọc số `Ngủ 6g12p · Thức 28p` |
| Nhấn | Nền nút `surface-pressed` `rounded-sm` |
| Câu đọc nút | `aria-label="Sâu, 1 giờ 5 phút, 18 phần trăm thời gian ngủ"` |
| Ghi chú cố định | `Gói Garmin Personal không có giai đoạn ngủ theo phút, nên Kinetiq hiện tổng thời lượng từng giai đoạn.` |

Số liệu ví dụ lấy từ `sleepScreenFullFixture`: Sâu 65, Nông 210, REM 97, Thức 28 phút; 65 + 210 + 97 = 372
(`6g12p`), cộng 28 = 400 (`6g40p`, 23:30–06:10). Cao thanh: Nông 112, REM 51,7, Sâu 34,7, Thức 14,9.

| Trạng thái | Hình | Câu đọc (`figure`) |
|---|---|---|
| Đầy đủ | Như trên | `Giai đoạn ngủ đêm 10/12 tới 11/12, từ 23:30 tới 06:10. Ngủ 6 giờ 12 phút: Sâu 1 giờ 5 phút, Nông 3 giờ 30 phút, REM 1 giờ 37 phút. Thức 28 phút.` |
| Trống (không có giấc ngủ chính) | Bốn cột thay bằng khối cao 176: `Chưa có giấc ngủ đêm qua` + `Đeo đồng hồ khi ngủ rồi đồng bộ Garmin.` | `Giai đoạn ngủ: chưa có dữ liệu đêm qua.` |
| Đang học | Không áp dụng: số giai đoạn là số đo của Garmin, không cần nền 14 ngày; hiện như đầy đủ, không chip | — |
| Thiếu dữ liệu (một giai đoạn `no_data`) | Cột đó không thanh, số `—`; chạm: `REM · Không có dữ liệu` | `REM: không có dữ liệu.` |
| Thiết bị không hỗ trợ | Không có mã giai đoạn `unsupported`; giai đoạn theo phút (`sleep.hypnogram`) là lý do có thành phần này, không hiện khối riêng | — |
| Đang tải | Bốn khung xương 32×(112, 80, 56, 24) + dòng nhãn | `Đang tải giai đoạn ngủ…` |

## 7. Thanh vùng nhịp tim

Năm hàng `ZoneTime` (`hrZones`, `powerZones`). Nhãn khi chạm: `Vùng 2 · 32p`.

```text
┌ Card ──────────────────────────────────────────────────────── 338 ┐
│ Vùng nhịp tim                                                      │ h3
│ Vùng 2 · 32p                                                       │ readout text-headline
│ 129–146 nhịp/phút · Nền hiếu khí                                   │ text-caption muted
│ Vùng 1  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━──────────────     15p    │ hàng cao 44
│┃Vùng 2  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━     32p ┃ │ hàng đang chọn
│ Vùng 3  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━──────     22p    │
│ Vùng 4  ━━━━━━━━━━━━━━━━━━━━━━━━━━──────────────────────     13p    │
│ Vùng 5  ━━━━━━━──────────────────────────────────────────      3p    │
└────────────────────────────────────────────────────────────────────┘
```

| Phần | Đặc tả |
|---|---|
| Hàng (nút) | `button`, cao **44**, `flex items-center gap-3`, `rounded-sm` |
| Nhãn | `Vùng 1`…`Vùng 5`, `text-footnote text-text-muted`, rộng 52 |
| Rãnh | Cao 8, `rounded-full`, `bg-ring-track`; rộng 338 − 52 − 44 − 24 = **218** · **246** |
| Thanh | `bg-strain` (5,67:1 trên rãnh), dài = phút / phút lớn nhất của năm vùng × rãnh; 0 phút không vẽ |
| Số | `formatDuration(phút)` `font-numeric text-footnote text-text`, canh phải, rộng 44 |
| Chọn | Nền hàng `surface-raised`, `aria-pressed="true"`; dòng đọc số `Vùng 2 · 32p` |
| Dòng phụ khi chọn | Khoảng nhịp từ `hrZoneFloors` (vùng n: mốc n tới mốc n+1 − 1; vùng 5: từ mốc 5) + tên vùng Spec §8: Hồi phục chủ động, Nền hiếu khí, Tempo, Ngưỡng, Tối đa. Không có mốc thì chỉ tên vùng |
| Mặc định | Dòng đọc số `Tổng 1g25p trong năm vùng` |
| Vùng công suất | Cùng thành phần: đầu thẻ `Vùng công suất`, dòng phụ không có khoảng nhịp |
| Câu đọc hàng | `aria-label="Vùng 2, 32 phút, nền hiếu khí"` |

Màu không phân biệt vùng (mọi thanh `strain`); nhãn `Vùng n` làm việc đó. Ví dụ nhãn `Vùng 2 · 32p` là
tiêu chí chấp nhận của story; fixture `strainScreenFullFixture` cho `Vùng 2 · 32p`, `activityRunFixture`
cho `Vùng 2 · 9p`.

| Trạng thái | Hình | Câu đọc (`figure`) |
|---|---|---|
| Đầy đủ | Như trên | `Thời gian theo vùng nhịp tim, tổng 1 giờ 17 phút: Vùng 1 15 phút, Vùng 2 24 phút, Vùng 3 22 phút, Vùng 4 13 phút, Vùng 5 3 phút.` |
| Trống (`hrZones: null`, buổi tập không có nhịp) | Khối cao 5 × 44: `Không có dữ liệu vùng nhịp tim` | `Vùng nhịp tim: không có dữ liệu.` |
| Đang học | Không áp dụng (số Garmin), hiện như đầy đủ | — |
| Thiếu dữ liệu (một vùng 0 phút) | Hàng có rãnh, không thanh, số `0p` | Đọc `0 phút` |
| Thiết bị không hỗ trợ (`powerZones: null` và `workout.power_avg` là `unsupported`) | Khối `Thiết bị không hỗ trợ` | `Vùng công suất: thiết bị không hỗ trợ.` (nếu `no_data` thì `Không có dữ liệu`, như đi bộ của `activityCirqaWalkFixture`) |
| Đang tải | Năm hàng khung xương cao 44 | `Đang tải vùng nhịp tim…` |

## 8. Ô `Chưa hỗ trợ bản đồ`

Chi tiết hoạt động luôn có ô này ở chỗ bản đồ (`route: { status: "unsupported" }`, chốt PO #89).

```text
┌ Card variant="raised", cao 120 ──────────────────────────────── 338 ┐
│                         [MapPinOff]                                 │
│                     Chưa hỗ trợ bản đồ                              │
│        Kinetiq không tải và không lưu toạ độ GPS của buổi tập.      │
└─────────────────────────────────────────────────────────────────────┘
```

| Phần | Đặc tả |
|---|---|
| Vỏ | `Card variant="raised"`, cao cố định 120, canh giữa, `data-chart="route-unsupported"` |
| Biểu tượng | `MapPinOff` 24px `text-subtle`, `aria-hidden` |
| Tiêu đề | `Chưa hỗ trợ bản đồ`, `text-headline text-text` (thẻ `p`, không phải heading) |
| Mô tả | `Kinetiq không tải và không lưu toạ độ GPS của buổi tập.`, `text-footnote text-text-muted` |
| Bấm | Không bấm được; không ảnh bản đồ, không ô gạch giả đường chạy |
| Câu đọc | Đọc theo thứ tự chữ; không cần `aria-label` riêng |

Khối `Thiết bị không hỗ trợ` của mục 1.3 dùng cùng bố cục (biểu tượng `CircleSlash`), cao bằng thành
phần nó thay.

## 9. Token và tương phản

Token mới trong `apps/web/src/styles/tokens.css`; tên hậu tố trùng khoá enum của contracts để FE ghép
`stroke-stress-${band}`, `fill-energy-${band}` mà không cần bảng ánh xạ.

| Token | Hex | Dùng cho | Chữ trên `surface-pressed` (thấp nhất) | Nét trên `chart-baseline` |
|---|---|---|---|---|
| `stress-rest` | `#5aa2ee` | Căng thẳng Nghỉ 0–25 | 5,52:1 | 5,57:1 |
| `stress-low` | `#f2d38c` | Căng thẳng Thấp 26–50 | 10,19:1 | 10,28:1 |
| `stress-medium` | `#ff9f5a` (= `stress`) | Căng thẳng Vừa 51–75 | 7,29:1 | 7,36:1 |
| `stress-high` | `#f5743a` | Căng thẳng Cao 76–100 | 5,24:1 | 5,29:1 |
| `activity` | `#c7ced8` | Vận động (gạch) | — (chỉ nét, 9,33:1) | 9,41:1 |
| `unmeasured` | `#727c8b` | Không đo (gạch), vạch ngày thiếu | — (chỉ nét, 3,50:1) | 3,53:1 |
| `energy-full` | `#2fa84f` | Năng lượng Dồi dào 76–100 | 4,81:1 | 4,85:1 |
| `energy-ok` | `#22c7bd` | Năng lượng Ổn 51–75 | 7,02:1 | 7,08:1 |
| `energy-low` | `#ff8a2b` | Năng lượng Đang cạn 26–50 | 6,28:1 | 6,34:1 |
| `energy-drained` | `#ff5a5a` | Năng lượng Cần nghỉ 0–25 (Kinetiq 5–25) | 4,83:1 | 4,87:1 |
| `chart-baseline` | `#1e2833` | Nền dải μ±σ (trang trí) | — | — |

Số đo đủ ở [`contrast-report.md`](contrast-report.md) (`node docs/design/contrast-check.mjs --write`):
135 cặp, 135 đạt. Dải Căng thẳng và Năng lượng đo ở ngưỡng chữ thường 4,5:1 vì chúng làm cả số và nhãn
dải; Vận động, Không đo, mép dải nền đo ở ngưỡng nét 3:1. Không dùng độ đục ở bất cứ đâu (design
guidelines §2.1); dải nền là màu đặc.

## 10. Vùng chạm và checklist cho FE

| Phần tử | Kích thước chạm (402 · 430) |
|---|---|
| Vùng vẽ xu hướng (lớp phủ slider) | 290×144 · 318×144 |
| Vùng vẽ trong ngày | 290×128 · 318×128 |
| Đoạn bộ chọn khoảng | 123,3×44 · 132,7×44 (nền trang); 112,7×44 · 122×44 (trong thẻ) |
| Cột giai đoạn ngủ | 75,5×176 · 82,5×176 |
| Hàng vùng nhịp tim | 338×44 · 366×44 |
| Thẻ vòng điểm `sm` | 370×88 · 398×88 trở lên |

- [ ] SVG `aria-hidden`; `figure` có `aria-labelledby` và `aria-describedby` trỏ câu tóm tắt.
- [ ] Không chú thích nổi; mọi số khi chọn hiện ở dòng đọc số.
- [ ] Ngày, khối thiếu không nối, không vẽ 0; Năng lượng ước tính là nét đứt.
- [ ] Không dùng `opacity`, `color-mix`, `/50` cho màu dữ liệu; chỉ token ở mục 9.
- [ ] Cao mọi trạng thái bằng cao trạng thái đầy đủ (`data-state` đổi, khung không đổi).
- [ ] Bật "Giảm chuyển động": không có gì trượt, mọc hay tự vẽ; nội dung đủ.
- [ ] Định dạng qua `@/lib/format`; `clock`, `distance`, `pace`, chênh thời lượng theo bảng ở
      [`metric-dictionary.md`](metric-dictionary.md) §2.
- [ ] `data-chart` (`trend`, `intraday`, `sleep-stages`, `hr-zones`, `range-picker`, `route-unsupported`,
      `score-ring-sm`) và `data-state` (`full`, `empty`, `learning`, `partial`, `unsupported`, `loading`,
      `error`) có trên vỏ để QA đo.

## 11. Trang mẫu `/thu-bieu-do`

Luồng `fe-charts` dựng trang này từ fixture của `@kinetiq/contracts/fixtures` để chụp ảnh 402×874 và
430×932 (manual test `MT-106-*`). Mỗi mục là một `section` có `h2`, đúng thứ tự:

| # | Mục (`h2`) | Ca, fixture |
|---|---|---|
| 1 | Vòng điểm nhỏ | Hồi phục 72 đủ; Giấc ngủ 84 Tạm tính; Strain đang học 5/14; Hồi phục `Thiếu HRV đêm qua` |
| 2 | Bộ chọn khoảng | `30 ngày` đang chọn; một bản `demoState="focus"` |
| 3 | Xu hướng | `trendHrv30Fixture` (đường, dải nền, 3 ngày thiếu); `trendRestingHr7Fixture` (7 ngày); `trendSteps90Fixture` (cột 90 ngày); `trendRecoveryLearning90Fixture` (đang học); `trendWeightNoDataFixture` (trống); `fitness.training_readiness` (không hỗ trợ); `trendHrvCycleFixture` (dải chu kỳ); đang tải |
| 4 | Trong ngày | `stressDayFullFixture`; `stressDayLowWearFixture`; `stressDayLearningFixture`; `stressDayNoDataFixture`; `energyDayTestVectorFixture`; `energyDayCalibratingFixture`; `hr.series` của `strainScreenFullFixture`; đang tải |
| 5 | Giai đoạn ngủ | `sleepScreenFullFixture`; `sleepScreenNoDataFixture`; một cột đang chọn (`Sâu · 1g05p`) |
| 6 | Vùng nhịp tim | `strainScreenFullFixture.hrZones` có Vùng 2 đang chọn; `activityRunFixture.powerZones`; `activityCirqaWalkFixture` (công suất không có dữ liệu) |
| 7 | Bản đồ | Ô `Chưa hỗ trợ bản đồ` |

Trang mẫu chỉ dùng prop `demoSelected` (chọn sẵn một điểm, một cột, một hàng) để ảnh chụp tĩnh; màn thật
không truyền, giống quy ước `demoState` của `/thu-thanh-phan`.
