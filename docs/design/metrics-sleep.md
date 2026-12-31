# Màn Giấc ngủ

Đặc tả giao diện màn `/chi-so/giac-ngu` (tab **Chỉ số**): khung chung của màn chi tiết Chỉ số (mục 1, dùng
lại cho [`metrics-strain.md`](metrics-strain.md) và [`metrics-recovery.md`](metrics-recovery.md)), thứ tự khối,
chữ tiếng Việt, trạng thái, ánh xạ mã `METRIC_CATALOG`, phép tính màn đầu, trình đọc màn hình, dữ liệu mẫu.
Tệp này chỉ **chọn** thành phần; hình vẽ, số đo và trạng thái riêng của từng biểu đồ nằm ở
[`charts.md`](charts.md) và không vẽ lại ở đây.

| Nội dung | Nguồn dùng lại |
|---|---|
| Hình dạng dữ liệu | `SleepScreenResponse`, `TrendResponse` trong `packages/contracts/src/metrics.ts`; tóm tắt ở [báo cáo contracts](../../plans/261212-1556-79-e5-metrics/reports/contracts-report.md) |
| Tên, đơn vị, định dạng từng mã | [`metric-dictionary.md`](metric-dictionary.md) §4 "Giấc ngủ" |
| Vòng `sm`, bộ chọn khoảng, xu hướng, cột giai đoạn ngủ | [`charts.md`](charts.md) §2, §3, §4, §6 |
| Khung, safe-area, thanh đáy | [`app-frame.md`](app-frame.md) |
| Bộ chọn ngày, phép tính màn đầu kiểu Hôm nay | [`today-screen.md`](today-screen.md) §2, §5 |
| Nhãn dải, chip hiệu chỉnh | [`score-states.md`](score-states.md), [`score-bands.md`](score-bands.md) |
| `Card`, `ListGroup`, `ListRow`, `SectionHeader`, bốn trạng thái | [`design-guidelines.md`](../design-guidelines.md) §4, §5 |
| Công thức | [đặc tả công thức](../health-metrics-formula-spec.md) §5 |

Không cần token mới; mọi cặp màu dùng dưới đây đã có trong [`contrast-report.md`](contrast-report.md).

**Gói Garmin Personal không có hypnogram theo phút** (`sleep.hypnogram` là `unsupported`), nên "hypnogram" của
story là **cột giai đoạn ngủ** theo tổng thời lượng (charts §6). Chạm cột Sâu hiện `Sâu · 1g05p`.

## 1. Khung màn Chỉ số (chuẩn chung)

Mục này là **chuẩn chung** cho sáu màn chi tiết của tab Chỉ số: tệp này, `metrics-strain.md`,
`metrics-recovery.md` và ba màn của luồng `ds-screens-b` (`metrics-stress-energy.md`, `metrics-fitness.md`,
`metrics-body.md`). Màn chi tiết hoạt động dùng khung riêng (`metrics-strain.md` mục 2). Màn là
`<section aria-labelledby>` trỏ vào `h1`, `flex min-w-0 flex-col gap-3`. Chỗ khác với bản đầu của
`metrics-stress-energy.md` §1 ghi ở mục 1.7, chờ phiên điều phối chốt.

### 1.1 Route và tham số URL

| Màn | Route | API |
|---|---|---|
| Giấc ngủ | `/chi-so/giac-ngu` | `GET /api/metrics/sleep?date=` |
| Strain | `/chi-so/strain` | `GET /api/metrics/strain?date=` |
| Hồi phục | `/chi-so/hoi-phuc` | `GET /api/metrics/recovery?date=` |
| Chi tiết hoạt động | `/chi-so/hoat-dong/[id]` | `GET /api/activities/:id` |

| Tham số | Giá trị | Mặc định | Sai dạng, tương lai | Ghi chú |
|---|---|---|---|---|
| `?ngay=` | `YYYY-MM-DD`, ngày sinh lý (Spec §2.1) theo giờ `Asia/Ho_Chi_Minh` | Hôm nay (không ghi lên URL) | Chuyển hướng về route không có `?ngay=` (giữ `?khoang=`), không báo lỗi; giống Hôm nay | Truyền nguyên vào `date` của API màn và `end` của mọi `GET /api/metrics/trend` trên màn |
| `?ky=` | `ngay`, `tuan`, `thang`, `nam` | Không ghi (tự chọn, charts §3.1) | Bỏ qua, tự chọn lại | Chỉ có nghĩa từ 90 ngày; đổi khoảng thì bỏ |
| `?khoang=` | `7`, `30`, `90`, `365`, `tat-ca` (`TREND_RANGE_OPTIONS`) | `30` | Về `30`, không chuyển hướng | Một bộ chọn cho cả mục Xu hướng (charts §3); đổi khoảng dùng `router.replace` để nút Quay lại không đi qua từng khoảng |

- Đổi ngày là điều hướng thật (`push`), trang render ở server theo `?ngay=` như Hôm nay; `?khoang=` đi theo khi
  đổi ngày.
- Liên kết giữa các màn giữ cả hai tham số: từ Hôm nay (`/?ngay=2026-12-01`) bấm vòng Giấc ngủ tới
  `/chi-so/giac-ngu?ngay=2026-12-01`.

### 1.2 Khối đầu màn

```text
402×874                                            y
 ┌───────────────────────────────────────────────┐  0
 │ ░░░░░░░░░ [ Dynamic Island ] ░░░░░░░░░░░░░░░░ │     --safe-top 62
 ├───────────────────────────────────────────────┤  62
 │ Kinetiq                                       │     đầu trang 52
 ├───────────────────────────────────────────────┤ 114  pt-2 = 8
 │ ‹ Chỉ số                                      │ 122  (1) liên kết quay lại, cao 44
 │ Giấc ngủ          [‹]  Thứ Ba, 01/12  [›]     │ 178  (2) h1 + bộ chọn ngày, cao 44
 │ ┌ Card tóm tắt ─────────────────────────────┐ │ 234  (3) khối riêng của màn
```

| # | Khối | `data-slot` | Thành phần | Cao |
|---|---|---|---|---|
| 1 | Quay lại | `back` | `Link href="/chi-so"` như trang hiện tại: `ChevronLeft` 20 + `Chỉ số` (`text-body text-text-muted`), `min-h-touch` | 44 |
| 2 | Tiêu đề và ngày | `title` | Hàng `flex items-center gap-3`: `h1` `text-title-2` (dòng 32) bên trái, bên phải bộ chọn ngày rút gọn (`div data-slot="date-stepper"`): hai `IconButton` ghost 44×44 kẹp nhãn `text-footnote font-semibold text-text` canh giữa | 44 |

Bộ chọn ngày rút gọn dùng đúng quy tắc của `today-screen.md` §5 (nhãn `Hôm nay, 12/12`, `Hôm qua, 11/12`,
`Thứ Ba, 01/12`, năm khác `Thứ Tư, 31/12/2025`; `›` tắt ở hôm nay, giữ chỗ 44×44; không vuốt ngang), chỉ khác
ở chỗ nhãn **không** là `h1` (màn đã có `h1` là tên màn). Bề rộng kiểm ở 402: `h1` dài nhất `Hồi phục` khoảng
104 + 12 + 44 + nhãn dài nhất `Chủ Nhật, 31/12/2025` khoảng 140 + 44 = 344 ≤ 370.

Mọi khối sau khối 2 cách nhau `gap-3` (12). Vùng nội dung bắt đầu ở 62 + 52 + 8 = **122** (402×874) và
59 + 52 + 8 = **119** (430×932); khối 3 bắt đầu ở 122 + 44 + 12 + 44 + 12 = **234** (402) và **231** (430).
Giới hạn màn đầu là đỉnh thanh đáy: 874 − 34 − 64 = **776** và 932 − 34 − 64 = **834**.

### 1.3 Thẻ tóm tắt

`Card` (`p-4 gap-3`), `data-slot="summary"`, không bấm được.

```text
┌ Card tóm tắt ─────────────────────────────────────────────── 338 ┐
│ ( 84 )  Giấc ngủ                          Cập nhật lúc 14:02     │ hàng vòng 56
│  56     ◐ Đủ                                                     │
│ Tổng thời gian ngủ            Nhu cầu ngủ                        │ ô số 2 cột
│ 6g12p                         7g30p                              │
│ −42p so với nền                                                  │
│ Nợ ngủ                        Hiệu quả giấc ngủ                  │
│ 25p                           93%                                │
└──────────────────────────────────────────────────────────────────┘
```

| Phần | Đặc tả |
|---|---|
| Hàng vòng | Bố cục `ScoreRing size="sm"` của charts §2 (vòng 56, cột chữ: tên `text-footnote font-semibold text-text-muted`, `BandLabel`, `CalibrationNotes align="start"`), **không** có mũi tên vì không phải liên kết. Bên phải, canh trên: `Cập nhật lúc 14:02` (`text-caption text-text-subtle`, từ `updatedAt` qua `formatTime`); `updatedAt = null` thì `Chưa đồng bộ` |
| Ô số | `dl` `grid grid-cols-2 gap-3`. Mỗi ô: `dt` `text-caption text-text-muted` (16), `dd` số `font-numeric text-headline tabular-nums text-text` (24) + đơn vị `text-footnote text-text-muted`, cách nhau `gap-0.5`; dòng so với nền `text-caption text-text-muted` (16) khi mã có `baseline`. Ô 163 (402) · 177 (430) rộng |
| Giá trị thiếu | `no_data`: số `—` `text-subtle` + `sr-only` `Không có dữ liệu`; `unsupported`: chữ `Thiết bị không hỗ trợ` `text-footnote text-text-subtle` thay số |
| Cao | 16 + hàng vòng 56 + 12 + ô số + 16. Hàng vòng cao 62 khi có chip (tên 18 + 4 + nhãn 16 + 4 + chip 20) |

### 1.4 Mục Xu hướng

`section data-slot="trends" aria-labelledby="xu-huong"`: `SectionHeader level={2} title="Xu hướng"` (28), rồi
khối bộ chọn `data-slot="range"`, rồi các thẻ `TrendChart` (charts §4, cao 332, có dải chu kỳ 352) cách nhau 12.

| Phần | Đặc tả |
|---|---|
| Khối bộ chọn | `div` bọc `RangeSwitch` (charts §3, rộng hết vùng nội dung 370 · 398, cao 44), **dính khi cuộn**: `sticky top-(--header-total) z-10 bg-bg py-2`, cao 44 + 16 = **60**. Dính trong phạm vi `section` Xu hướng, nên cuộn qua hết mục thì nhả |
| Khoảng cách | `SectionHeader` → khối bộ chọn 4, khối bộ chọn → thẻ đầu 4 (`py-2` đã cho 8 mỗi phía), nên khe nhìn thấy quanh bộ chọn vẫn là 12 và mục Xu hướng cao như bộ chọn không dính: 28 + 4 + 60 + 4 = 96 |
| Một bộ chọn | Mọi thẻ của màn cùng khoảng; mỗi thẻ giữ hình cũ với `aria-busy="true"` tới khi có dữ liệu mới |
| Tiêu đề thẻ | `h3` (mục có `h2` `Xu hướng`); thẻ đứng riêng ở cấp mục dùng `h2`: luồng FE thêm prop `headingLevel` (2 hoặc 3) cho `figure` của charts §1.4 |
| Tải chậm | Thẻ dưới màn đầu nằm trong `Suspense` riêng với khung xương đúng chiều cao (charts §1.3), để màn đầu hiện trước khi mọi xu hướng về (#108) |

Dòng đọc số mặc định của thẻ xu hướng là ngày `end`: hôm nay ghi `Hôm nay · …`, ngày khác ghi `Thứ Ba, 01/12 · …`.

### 1.5 Danh sách chi tiết

Các mã còn lại hiện thành `SectionHeader level={2}` + `ListGroup` các `ListRow` **tĩnh** (không bấm được),
`data-slot="details"`. Mỗi nhóm là một `section aria-labelledby`.

| `status` của mã | `title` | Bên phải | `description` |
|---|---|---|---|
| `ok` | `nameVi` của danh mục | `value` = giá trị đã định dạng (charts, metric-dictionary §2), đơn vị trong chuỗi | `+0,2 nhịp thở/phút so với nền` khi có `baseline`; không thì bỏ |
| `no_data` | `nameVi` | `trailing`: `Không có dữ liệu` (`text-footnote text-text-subtle`) | — |
| `unsupported` | `nameVi` | `trailing`: `CircleSlash` 16 `aria-hidden` + `Thiết bị không hỗ trợ` (`text-footnote text-text-subtle`) | — |

- Nhãn chữ Garmin (`format: "label"`) dịch theo metric-dictionary §5; giá trị lạ hiện `Chưa có bản dịch`, không
  hiện chữ thô tiếng Anh.
- **Gộp nhóm trống:** nhóm mà mọi mã đều `no_data` thu thành một dòng `<tên nhóm>` + `Không có dữ liệu`, để ngày
  không đeo đồng hồ không thành 20 dòng giống nhau. Dòng `unsupported` **không bao giờ** gộp hay ẩn: trường
  gói Personal không có (danh mục §11) luôn hiện `Thiết bị không hỗ trợ`.
- Dòng cao tối thiểu 56 (`ListRow`); có `description` khoảng 66.

### 1.6 Trạng thái cấp màn

Thứ tự chọn theo design guidelines §5: ngoại tuyến (banner) → đang tải lần đầu → lỗi → dữ liệu. Khối 1–2 luôn
hiện ở mọi trạng thái để người dùng đổi ngày hoặc quay lại.

| Trạng thái | Khi nào | Hiển thị |
|---|---|---|
| Đầy đủ | Màn `200`, mã chính `ok`, `calibration.stage = "full"` | Như mục thứ tự khối của từng màn |
| Tạm tính | `calibration.stage = "provisional"` | Chip `Tạm tính` dưới tên trong hàng vòng; thẻ xu hướng vẫn có dải nền |
| Đang học | `calibration.stage = "learning"` (ví dụ 5/14) | Vòng `5/14` cung xám + chip `Đang học cơ thể bạn (5/14 ngày)` khi điểm `no_data`; ô số không có dòng so với nền; thẻ xu hướng theo charts §4.8 "Đang học" |
| Thiếu dữ liệu | Một số mã `no_data` | Ô số `—`; dòng chi tiết `Không có dữ liệu`; biểu đồ theo trạng thái riêng ở charts |
| Không có dữ liệu cả ngày | Mọi mã của màn `no_data` (ví dụ `sleepScreenNoDataFixture`) | Vòng `—`; các khối giữ chỗ và hiện trạng thái trống riêng (mục thứ tự khối); nhóm chi tiết gộp theo mục 1.5 |
| Thiết bị không hỗ trợ | Mã `unsupported` | Ô hoặc dòng `Thiết bị không hỗ trợ`; biểu đồ là khối không hỗ trợ của charts §1.3 |
| Lỗi | API màn lỗi mạng, 5xx | Khối 3 trở đi thay bằng một `ErrorState layout="section"`: tiêu đề `Không tải được dữ liệu`, mô tả `error.userMessage` hoặc `Máy chủ Kinetiq chưa phản hồi. Dữ liệu của bạn vẫn an toàn, hãy thử lại sau ít phút.`, nút `Thử lại` (`router.refresh()`) |
| Lỗi một biểu đồ | `GET /api/metrics/trend` lỗi | Chỉ thẻ đó: `ErrorState layout="section" headingLevel={3}` cùng chiều cao (charts §1.3) |
| Đang tải | `loading.tsx` lần đầu hoặc đổi ngày | Khối 1–2 thật; phần dưới là `LoadingState` có `children` (khung xương đúng chiều cao từng khối), chữ ẩn `Đang tải Giấc ngủ…` (`Đang tải Strain…`, `Đang tải Hồi phục…`) |
| Ngoại tuyến | Như Hôm nay | `OfflineState layout="banner"` ngay dưới khối 2, vẫn hiện bản lưu |

### 1.7 Chỗ khác với `metrics-stress-energy.md` (chờ chốt)

| Điểm | Chuẩn ở mục này | Bản đầu của `ds-screens-b` | Lý do giữ chuẩn này |
|---|---|---|---|
| Tên màn và bộ chọn ngày | **Một hàng** 44: `h1` trái, bộ chọn ngày rút gọn phải (`data-slot="title"`, bộ chọn bên trong mang `data-slot="date-stepper"`); khối nội dung đầu bắt đầu ở **234** (402) · **231** (430) | Hai hàng: `h1` 32 (`title`) rồi bộ chọn ngày đầy đủ 44 (`date-stepper`); bắt đầu ở 278 · 275 | Hai hàng làm hỏng mốc màn đầu: đáy cột giai đoạn ngủ 738 → 782 (quá 776, AC #86 cần chạm `Sâu · 1g05p` không cuộn); đáy vùng vẽ HRV có dải nền 764 → 808 (AC #96). Màn của `ds-screens-b` không bị ảnh hưởng xấu khi đổi sang một hàng (khối đầu lên cao thêm 44) |
| Khe quanh bộ chọn khoảng dính | 4 trước, 4 sau khối 60 (khe nhìn thấy 12) | 12 trước, 12 sau khối 60 | Giữ chiều cao mục Xu hướng như khi chưa dính (96), để phép tính màn đầu Hồi phục không lệch 16 |
| Ngày sai dạng, tương lai | Chuyển về route không có `?ngay=`, **giữ `?khoang=`** | Chuyển về hôm nay | Cùng ý; chuẩn này nói rõ thêm việc giữ `?khoang=` |
| `?khoang=` lạ | Về `30`, không chuyển hướng | Không ghi | Bổ sung |
| Phạm vi xu hướng | Mỗi màn chọn thẻ theo AC của story; màn Giấc ngủ, Strain, Hồi phục vẽ 6, 4, 6 thẻ, mã có xu hướng còn lại hiện số trong ngày ở danh sách | Mọi mã có xu hướng có một thẻ (AC #99 của màn đó) | Khác AC: #99 yêu cầu, #86, #90, #96 không. Không cần thống nhất, ghi để QA không áp nhầm |

Đã nhận theo `ds-screens-b`: bộ chọn khoảng dính, chữ lỗi chung `Không tải được dữ liệu`, chữ đang tải
`Đang tải <tên màn>…`, prop `headingLevel`, `Suspense` cho thẻ dưới màn đầu, `data-slot="range"`.

## 2. Thứ tự khối

```text
402×874                                                  y
 │ ‹ Chỉ số                                          │ 122  (1)
 │ Giấc ngủ            [‹]  Thứ Ba, 01/12  [›]       │ 178  (2)
 │ ┌ Tóm tắt ──────────────────────────────────────┐ │ 234  (3)
 │ │ (84) Giấc ngủ · ◐ Đủ       Cập nhật lúc 14:02 │ │
 │ │ Tổng thời gian ngủ 6g12p   Nhu cầu ngủ 7g30p  │ │
 │ │ −42p so với nền                               │ │
 │ │ Nợ ngủ 25p                 Hiệu quả 93%       │ │
 │ └───────────────────────────────────────────────┘ │ 446
 │ ┌ Giai đoạn ngủ ────────────────────────────────┐ │ 458  (4)
 │ │ Ngủ 6g12p · Thức 28p                          │ │
 │ │ 23:30 → 06:10 · Trên giường 6g40p             │ │
 │ │  1g05p   3g30p   1g37p    28p                 │ │
 │ │  ▆▆      ████    ▅▅▅      ▂▂                  │ │
 │ │  Sâu     Nông    REM      Thức                │ │ 738  đáy cột
 ├───────────────────────────────────────────────────┤ 776  thanh đáy
   … cuộn: ghi chú gói Personal, (5) Tối 01/12, (6) Ngủ trưa,
       (7) Xu hướng, (8) Chi tiết đêm qua
```

| # | Khối | `data-slot` | Thành phần (tên theo charts.md) | Mã `METRIC_CATALOG` |
|---|---|---|---|---|
| 1–2 | Quay lại, tiêu đề `Giấc ngủ`, bộ chọn ngày | `back`, `title` | Mục 1.2 | — |
| 3 | Tóm tắt | `summary` | Thẻ tóm tắt mục 1.3: vòng `sm` màu `sleep`; ô `Tổng thời gian ngủ`, `Nhu cầu ngủ`, `Nợ ngủ`, `Hiệu quả giấc ngủ` | `sleep.score`; `sleep.asleep`, `sleep.need`, `sleep.debt`, `sleep.efficiency` |
| 4 | Giai đoạn ngủ | `stages` | **Cột giai đoạn ngủ** (charts §6), `data-chart="sleep-stages"` | `sleep.stage.deep`, `.light`, `.rem`, `.awake`; `sleep.stage_pct.deep`, `.light`, `.rem`; `sleep.start`, `sleep.end` (dòng khung ngủ) |
| 5 | Tối nay | `tonight` | `Card` mục 2.2 | `sleep.bedtime_recommended`, `sleep.vendor_bedtime_window`, `sleep_need.vendor_next` |
| 6 | Ngủ trưa | `naps` | `Card` + danh sách mục 2.3 | `nap.total`, `nap.sessions` (trường `naps`) |
| 7 | Xu hướng | `trends` | Mục 1.4: **Bộ chọn khoảng** + sáu **Biểu đồ xu hướng** (mục 2.4) | `sleep.score`, `sleep.asleep`, `sleep.debt`, `sleep.start`, `sleep.resp_avg`, `sleep.spo2_avg` |
| 8 | Chi tiết đêm qua | `details` | Bốn nhóm `ListGroup` mục 2.5 | Các mã còn lại, kể cả `sleep.hypnogram` (`Thiết bị không hỗ trợ`) |

Màn không có `section` khuyến nghị hay nút đồng bộ: đồng bộ nằm ở Hôm nay.

### 2.1 Cột giai đoạn ngủ

Dùng nguyên thành phần charts §6, không thêm gì. Chữ của ca mẫu:

| Phần | Chữ |
|---|---|
| `h3` | `Giai đoạn ngủ` |
| Dòng đọc số mặc định | `Ngủ 6g12p · Thức 28p` |
| Dòng khung ngủ | `23:30 → 06:10 · Trên giường 6g40p` |
| Số trên cột | `1g05p`, `3g30p`, `1g37p`, `28p` |
| Tên, tỷ lệ dưới cột | `Sâu 18%`, `Nông 56%`, `REM 26%`, `Thức` |
| Sau khi chạm cột Sâu | Dòng đọc số **`Sâu · 1g05p`**, cột có viền, `aria-pressed="true"`; chạm lại về `Ngủ 6g12p · Thức 28p` |
| Ghi chú cố định | `Gói Garmin Personal không có giai đoạn ngủ theo phút, nên Kinetiq hiện tổng thời lượng từng giai đoạn.` |

Cao thẻ: 16 + `h3` 24 + 12 + dòng đọc số 24 + dòng khung ngủ 16 + 12 + cột 176 + 12 + ghi chú 32 (hai dòng ở
cả 338 và 366) + 16 = **340**. Mọi trạng thái giữ 340 (charts §1.3).

### 2.2 Tối nay

`Card` `data-slot="tonight"`, `section aria-labelledby`.

```text
┌ Card ─────────────────────────────────────────────────────── 338 ┐
│ Tối 01/12                                                        │ h3 text-headline 24
│ Nên đi ngủ lúc 22:30                                             │ footnote muted + số title-2 32
│ Garmin gợi ý 22:00–23:00 · Nhu cầu ngủ đêm nay (Garmin) 7g50p    │ caption subtle, 1–2 dòng
└──────────────────────────────────────────────────────────────────┘
```

| Phần | Đặc tả |
|---|---|
| `h3` | Hôm nay: `Đêm nay`; ngày khác: `Tối 01/12` (đêm của ngày đang xem, Spec §5.4) |
| Dòng chính | `Nên đi ngủ lúc` (`text-footnote text-text-muted`) + `22:30` (`font-numeric text-title-2 tabular-nums text-sleep`, `sleep` trên `surface` đã đo) |
| Dòng phụ | `Garmin gợi ý 22:00–23:00 · Nhu cầu ngủ đêm nay (Garmin) 7g50p` (`text-caption text-text-subtle`); mã nào không `ok` thì bỏ vế đó; cả hai không có thì bỏ dòng |
| `sleep.bedtime_recommended` `no_data` | Dòng chính thành `Chưa tính được giờ nên đi ngủ` (`text-body text-text`) |
| Cao | 16 + 24 + 12 + 32 + 4 + 16 (hai dòng: 32) + 16 = 120 (136) |

### 2.3 Ngủ trưa

`Card` `data-slot="naps"`: hàng đầu `h3` `Ngủ trưa` bên trái, tổng `25p` (`nap.total`, `font-numeric
text-headline`) bên phải; dưới là `ul` mỗi giấc một dòng `text-footnote text-text` cao 24:
`12:40–13:05 · 25p` (`formatTime(startAt)`–`formatTime(endAt)` · `formatDuration(durationMin)`).

| Ca | Hiển thị |
|---|---|
| Có giấc | Như trên, sắp theo `startAt` |
| `naps = []`, `nap.total` `ok` bằng 0 (Garmin báo không ngủ trưa) | Tổng `0p`, một dòng `Không có giấc ngủ trưa trong ngày này.` (`text-footnote text-text-muted`) |
| `naps = []`, `nap.total` `ok` lớn hơn 0 | Tổng như API, một dòng `Chưa có giờ của từng giấc.` |
| `naps = []`, `nap.total` `no_data` | Chữ `Không có dữ liệu` (`text-footnote text-text-subtle`) thay tổng, không có dòng nào khác |
| `naps` có giấc, `nap.total` `no_data` | Tổng là cộng thời lượng các giấc |
| `nap.total` `unsupported` | Không xảy ra với gói Personal; nếu có thì `Thiết bị không hỗ trợ` thay tổng |

### 2.4 Sáu thẻ xu hướng

| # | Mã | `h3` | Kiểu (charts §4) | Màu | Dòng đọc số mặc định (ca mẫu) | Chú giải |
|---|---|---|---|---|---|---|
| 1 | `sleep.score` | `Giấc ngủ` | Cột, trục 0–100 | `sleep` | `84` · `Thứ Ba, 01/12 · Đủ` | Nền khi có |
| 2 | `sleep.asleep` | `Tổng thời gian ngủ` | Cột, trục `6g` `7g` `8g` | `sleep` | `6g12p` · `Thứ Ba, 01/12 · −42p so với nền` | `Nền của bạn 6g26p–7g22p` |
| 3 | `sleep.debt` | `Nợ ngủ` | Cột | `sleep` | `25p` · `Thứ Ba, 01/12` | Số ngày thiếu |
| 4 | `sleep.start` | `Giờ đi ngủ` | Đường `clock`, giờ sau nửa đêm nằm dưới | `sleep` | `23:30` · `Thứ Ba, 01/12` | Số ngày thiếu |
| 5 | `sleep.resp_avg` | `Nhịp thở khi ngủ` | Đường, dải nền | `text` | `14,2 nhịp thở/phút` · `Thứ Ba, 01/12 · +0,2 nhịp thở/phút so với nền` | `Nền của bạn 13,4–14,6 nhịp thở/phút` |
| 6 | `sleep.spo2_avg` | `SpO2 khi ngủ` | Đường, `%` | `text` | `95%` · `Thứ Ba, 01/12` | Số ngày thiếu |

Nền `sleep.asleep` của fixture là 414 ± 28 phút: dải 386–442 phút = `6g26p–7g22p`. Các mã có xu hướng khác của màn
(`sleep.need`, `.efficiency`, `.consistency`, `.restorative_pct`, `.end`, `.stage.*`, `.awake_count`,
`.hr_avg`, `.stress_avg`, `.vendor_score`, `sleep_need.vendor_actual`, `circadian.last_midpoint`, `nap.total`)
chỉ hiện số trong ngày ở danh sách chi tiết; E5 không vẽ thêm thẻ để màn không quá 2.000px.

### 2.5 Chi tiết đêm qua

Bốn nhóm theo mục 1.5, đúng thứ tự:

| Nhóm (`SectionHeader`) | Dòng (mã → ví dụ) |
|---|---|
| `Thời gian ngủ` | `sleep.start` Giờ đi ngủ `23:30` · `sleep.end` Giờ thức dậy `06:10` · `sleep.awake_count` Số lần thức `3 lần` · `sleep.unmeasurable` Không đo được `0p` · `circadian.last_midpoint` Điểm giữa giấc ngủ `02:50` · `sleep.consistency` Độ đều giờ ngủ `86%` · `sleep.restorative_pct` Ngủ phục hồi (sâu và REM) `44%` |
| `Cơ thể khi ngủ` | `sleep.hr_avg` Nhịp tim khi ngủ `52 nhịp/phút` · `sleep.resp_avg` Nhịp thở khi ngủ `14,2 nhịp thở/phút`, mô tả `+0,2 nhịp thở/phút so với nền` · `sleep.resp_min` `11,5 nhịp thở/phút` · `sleep.resp_max` `18,0 nhịp thở/phút` · `sleep.spo2_avg` SpO2 khi ngủ `95%` · `sleep.spo2_min` `89%` · `sleep.spo2_max` `99%` · `sleep.spo2_hr_avg` Nhịp tim lúc đo SpO2 `53 nhịp/phút` · `sleep.breathing_disruption` Mức gián đoạn hô hấp `Không có` · `sleep.stress_avg` Stress khi ngủ (Garmin) `14` |
| `Số của Garmin để đối chiếu` | `sleep.vendor_score` Sleep Score (Garmin) `82` · `sleep_need.vendor_baseline` Nhu cầu ngủ nền (Garmin) `8g00p` · `sleep_need.vendor_actual` Nhu cầu ngủ đêm qua (Garmin) `8g10p` · `circadian.optimal_window` Khung ngủ tối ưu theo nhịp sinh học `23:40–07:00` · `circadian.alignment_status` Độ khớp nhịp sinh học `Khớp nhịp sinh học` |
| `Garmin không cung cấp` | `sleep.hypnogram` Giai đoạn ngủ theo phút · `Thiết bị không hỗ trợ` |

Nhóm `Garmin không cung cấp` luôn hiện (kể cả ngày không có dữ liệu), mô tả nhóm dưới `SectionHeader`:
`Gói Garmin Personal không trả các chỉ số này.`

### 2.6 Ánh xạ đủ 40 mã

| Mã | Khối |
|---|---|
| `sleep.score` | 3 vòng; 7 thẻ 1 |
| `sleep.need`, `sleep.debt`, `sleep.efficiency`, `sleep.asleep` | 3 ô số; `sleep.debt`, `sleep.asleep` thêm 7 thẻ 3, 2 |
| `sleep.stage.deep`, `.light`, `.rem`, `.awake`, `sleep.stage_pct.deep`, `.light`, `.rem` | 4 |
| `sleep.start`, `sleep.end` | 4 dòng khung ngủ; 8 nhóm Thời gian ngủ; `sleep.start` thêm 7 thẻ 4 |
| `sleep.bedtime_recommended`, `sleep.vendor_bedtime_window`, `sleep_need.vendor_next` | 5 |
| `nap.total`, `nap.sessions` | 6 |
| `sleep.awake_count`, `sleep.unmeasurable`, `circadian.last_midpoint`, `sleep.consistency`, `sleep.restorative_pct` | 8 Thời gian ngủ |
| `sleep.hr_avg`, `sleep.resp_avg`, `.resp_min`, `.resp_max`, `sleep.spo2_avg`, `.spo2_min`, `.spo2_max`, `.spo2_hr_avg`, `sleep.breathing_disruption`, `sleep.stress_avg` | 8 Cơ thể khi ngủ; `sleep.resp_avg`, `sleep.spo2_avg` thêm 7 thẻ 5, 6 |
| `sleep.vendor_score`, `sleep_need.vendor_baseline`, `sleep_need.vendor_actual`, `circadian.optimal_window`, `circadian.alignment_status` | 8 Số của Garmin |
| `sleep.hypnogram` | 8 Garmin không cung cấp |

## 3. Trạng thái theo khối

| Trạng thái | 3 Tóm tắt | 4 Giai đoạn ngủ | 5 Tối nay | 6 Ngủ trưa | 7 Xu hướng | 8 Chi tiết |
|---|---|---|---|---|---|---|
| Đầy đủ (`sleepScreenFullFixture`) | `84` `Đủ`, bốn ô có số | charts §6 Đầy đủ | `22:30` | `25p`, một giấc | Thẻ có dải nền khi `baseline` | Dòng có số |
| Đang học (`sleepScreenLearningFixture`, 5/14) | Vòng `5/14` + chip `Đang học cơ thể bạn (5/14 ngày)` (điểm `no_data`); `Tổng thời gian ngủ 6g05p` không dòng so với nền; `Nợ ngủ —` | Đầy đủ (số Garmin không cần nền) | Như đầy đủ | Không có giấc | charts §4.8 Đang học | `Độ đều giờ ngủ` `Không có dữ liệu` |
| Không có dữ liệu (`sleepScreenNoDataFixture`) | Vòng `—`, bốn ô `—` | Khối `Chưa có giấc ngủ đêm qua` + `Đeo đồng hồ khi ngủ rồi đồng bộ Garmin.` | `Chưa tính được giờ nên đi ngủ` | `Không có giấc ngủ trưa trong ngày này.` | Trống hoặc có số các ngày khác | Ba nhóm gộp thành `Thời gian ngủ · Không có dữ liệu`, …; nhóm `Garmin không cung cấp` giữ nguyên |
| Một giai đoạn thiếu | — | Cột đó `—`, chạm: `REM · Không có dữ liệu` | — | — | — | — |
| Thiết bị không hỗ trợ | Không có ô nào `unsupported` | Không áp dụng (charts §6) | — | — | — | `Giai đoạn ngủ theo phút` |
| Đang tải | Khung xương 212 | Khung xương charts §6 | `Skeleton shape="block"` 120 | `Skeleton shape="block"` 96 | Khung xương charts §4.8 | `Skeleton shape="block"` 240 |
| Lỗi | Mục 1.6 | | | | | |

## 4. Phép tính màn đầu

Mốc cần nằm trên thanh đáy: **đáy cột giai đoạn ngủ** (để chạm được `Sâu · 1g05p` mà không cuộn).

| Bước | 402×874 | 430×932 |
|---|---|---|
| Đỉnh vùng nội dung (safe-area 62 / 59 + đầu trang 52 + 8) | 122 | 119 |
| + Quay lại 44 + 12 | 178 | 175 |
| + Tiêu đề 44 + 12 | 234 | 231 |
| + Tóm tắt: 16 + hàng vòng 56 + 12 + ô số (58 + 12 + 42) + 16 = 212 | 446 | 443 |
| + 12 | 458 | 455 |
| + đệm thẻ 16 + `h3` 24 + 12 + dòng đọc số 24 + khung ngủ 16 + 12 | 562 | 559 |
| + cột 176 → **đáy cột** | **738** | **735** |
| Đỉnh thanh đáy | 776 | 834 |
| Còn trống | 38 | 99 |

Ca xấu nhất (Đang học, hàng vòng 62 vì có chip): đáy cột 744 (402), còn 32. Ca có banner ngoại tuyến được phép
đẩy cột xuống dưới (như Hôm nay §2.4). Điều kiện: ô số không xuống dòng (nhãn dài nhất `Hiệu quả giấc ngủ`
khoảng 100px trong ô 163), không có dòng tiêu đề `text-title-2` riêng ngoài hàng 2.

## 5. Trình đọc màn hình

| Phần tử | Vai trò, câu đọc |
|---|---|
| Màn | `section aria-labelledby` trỏ `h1` `Giấc ngủ`; đúng một `h1` |
| Quay lại | Liên kết, tên `Chỉ số` |
| Bộ chọn ngày | `‹` `aria-label="Xem ngày trước, Thứ Hai 30/11"`; `›` `aria-label="Xem ngày sau, Thứ Tư 02/12"`; hôm nay `›` tắt `Không có ngày sau hôm nay`; nhãn ngày là `p` có `aria-live="off"` |
| Thẻ tóm tắt | `section` có `h2 sr-only` `Tóm tắt đêm 30/11 tới 01/12`; vòng `role="img"` `Giấc ngủ 84 trên 100, mức Đủ.`; `dl` đọc từng cặp; dòng so với nền có `sr-only` `giảm 42 phút so với nền`; `Cập nhật lúc 14:02` đọc nguyên |
| Giai đoạn ngủ | charts §6: `Giai đoạn ngủ đêm 30/11 tới 01/12, từ 23:30 tới 06:10. Ngủ 6 giờ 12 phút: Sâu 1 giờ 5 phút, Nông 3 giờ 30 phút, REM 1 giờ 37 phút. Thức 28 phút.`; nút cột `Sâu, 1 giờ 5 phút, 18 phần trăm thời gian ngủ` |
| Tối nay | `Tối 01/12. Nên đi ngủ lúc 22:30. Garmin gợi ý từ 22:00 tới 23:00. Nhu cầu ngủ đêm nay theo Garmin 7 giờ 50 phút.` (bản `sr-only`, chữ nhìn thấy `aria-hidden`) |
| Ngủ trưa | `Ngủ trưa, tổng 25 phút. Danh sách 1 mục. Từ 12:40 tới 13:05, 25 phút.` |
| Xu hướng | Mỗi thẻ đọc theo charts §4.8, ví dụ `Xu hướng Tổng thời gian ngủ 30 ngày, từ 02/11 tới 01/12. … hôm nay 6 giờ 12 phút, giảm 42 phút so với nền. Nền của bạn từ 6 giờ 26 phút tới 7 giờ 22 phút.` |
| Chi tiết | `ListGroup` là `ul` có tên nhóm; dòng đọc `Nhịp thở khi ngủ, 14,2 nhịp thở mỗi phút, tăng 0,2 so với nền.`; dòng không hỗ trợ `Giai đoạn ngủ theo phút: thiết bị không hỗ trợ.` |

Đơn vị trong câu đọc viết thành lời theo bảng charts §1.4.

## 6. Màu, vùng chạm, chuyển động

- Màu: vòng, cột ngủ, số giờ nên ngủ dùng `sleep`; số sinh lý `text`; không đỏ, vàng, xanh lá trên màn này.
  Nhãn dải Giấc ngủ có chữ và biểu tượng (`Tối ưu` `CircleCheck`, `Đủ` `CircleMinus`, `Thiếu` `TriangleAlert`).
- Vùng chạm: liên kết quay lại ≥ 44 cao; `‹ ›` 44×44; cột giai đoạn 75,5×176 (82,5×176 ở 430); đoạn bộ chọn
  khoảng 123,3×44 (132,7×44); vùng vẽ xu hướng 290×144 (318×144). Dòng chi tiết, ô số không bấm được.
- Chuyển động: vòng `animate-ring-fill`; trang `animate-page-enter`; biểu đồ `animate-fade-in`; giảm chuyển
  động theo charts §1.6. Không thêm keyframe.
- Không cuộn ngang: mọi khối `min-w-0`, chữ xuống dòng, không bề rộng cố định lớn hơn 370.

## 7. Dữ liệu mẫu

Người dùng xem `?ngay=2026-12-01` (Thứ Ba), hôm nay là Thứ Bảy 12/12/2026; số lấy từ `sleepScreenFullFixture`
(ngày 01/12/2026, bản mock trả đúng ngày này).

| Trường | Ví dụ hiển thị |
|---|---|
| Ca ngủ | `23:30 → 06:10 · Trên giường 6g40p` |
| Điểm | `84`, `Đủ` |
| Ngủ, nhu cầu, nợ, hiệu quả | `6g12p` (`−42p so với nền`), `7g30p`, `25p`, `93%` |
| Giai đoạn | `Sâu · 1g05p` (18%), `Nông · 3g30p` (56%), `REM · 1g37p` (26%), `Thức · 28p` |
| Tối nay | `Nên đi ngủ lúc 22:30`, `Garmin gợi ý 22:00–23:00 · Nhu cầu ngủ đêm nay (Garmin) 7g50p` |
| Ngủ trưa | `12:40–13:05 · 25p` |
| Nhịp thở khi ngủ | `14,2 nhịp thở/phút`, `+0,2 nhịp thở/phút so với nền` |
| SpO2 khi ngủ | `95%` (thấp nhất `89%`) |
| Cập nhật | `Cập nhật lúc 14:02` |
