# Màn Stress và năng lượng

Đặc tả màn `/chi-so/stress` (tab **Chỉ số** → **Stress và năng lượng**): Căng thẳng tự tính trong 24 giờ,
số của Garmin để đối chiếu, Năng lượng tự tính, Body Battery (Garmin) để đối chiếu, xu hướng 7/30/90 của
mọi chỉ số có xu hướng. Màn chỉ chọn thành phần và chỉ số; hình vẽ, kích thước, trạng thái của từng biểu đồ
nằm ở [`charts.md`](charts.md) và không lặp lại ở đây. Thẻ `Năng lượng (Kinetiq)` trên màn Hôm nay nằm ở
[`today-screen.md`](today-screen.md) mục 10.

| Nội dung | Nguồn |
|---|---|
| Hình dạng dữ liệu | `StressScreenResponse` (`metrics`, `series`, `stressDay`, `energyDay`, `bodyBatteryEvents`), `TrendResponse` trong `packages/contracts/src/{metrics,derived}.ts`; tóm tắt ở [báo cáo contracts](../../plans/261212-1556-79-e5-metrics/reports/contracts-report.md) |
| Tên, đơn vị, định dạng từng mã | [`metric-dictionary.md`](metric-dictionary.md) §4 "Stress và năng lượng" |
| Biểu đồ trong ngày, xu hướng, bộ chọn khoảng | [`charts.md`](charts.md) §1, §3, §4, §5.3, §5.4 |
| Chữ bắt buộc | [Quyết định PO](../../plans/261212-1556-79-e5-metrics/reports/po-decisions.md) #222, #230 |
| Công thức | [Đặc tả công thức](../health-metrics-formula-spec.md) §16, §17 |

Không cần token mới. Mọi màu dùng token ở `charts.md` §9; mọi cặp chữ–nền đã có trong
[`contrast-report.md`](contrast-report.md).

## 1. Khung chung của màn Chỉ số chi tiết

Ba màn của tệp này (`metrics-stress-energy.md`, [`metrics-fitness.md`](metrics-fitness.md),
[`metrics-body.md`](metrics-body.md)) cùng một khung. Màn là `<section aria-labelledby>` trỏ vào `h1`,
`flex min-w-0 flex-col gap-3`.

| # | Khối | `data-slot` | Thành phần | Cao |
|---|---|---|---|---|
| H1 | Liên kết quay lại `‹ Chỉ số` | `back` | `Link` như trang `chi-so/giac-ngu/page.tsx` hiện có (`min-h-touch`, `ChevronLeft`) | 44 |
| H2 | Tên màn | `title` | `h1` `text-title-2` | 32 |
| H3 | Bộ chọn ngày | `date-stepper` | Như [`today-screen.md`](today-screen.md) §5, nhưng nhãn là `p` (không phải `h1`); URL `?ngay=2026-12-11`, giữ `?khoang=` khi đổi ngày | 44 |
| R | Bộ chọn khoảng `7 ngày \| 30 ngày \| 90 ngày` | `range` | `charts.md` §3, **một bộ chọn cho mọi biểu đồ xu hướng của màn**; bọc `div` `sticky top-(--header-total) z-10 bg-bg py-2` để luôn bấm được khi cuộn qua nhiều biểu đồ | 44 + 16 |

- Vùng nội dung bắt đầu ở 122 (402×874) và 119 (430×932) như màn Hôm nay. Ba khối H1–H3 cộng hai khe 12
  và khe sau H3: 44 + 12 + 32 + 12 + 44 + 12 = **156**, nên khối nội dung đầu tiên bắt đầu ở **278**
  (402) và **275** (430). Giới hạn màn đầu là đỉnh thanh đáy: **776** (402) và **834** (430).
- Ngày mặc định là hôm nay theo giờ `Asia/Ho_Chi_Minh`. Ngày tương lai hoặc `?ngay=` sai dạng chuyển hướng
  về ngày hôm nay trước khi gọi API. Mọi xu hướng dùng `end` = ngày đang xem.
- Bộ chọn khoảng mặc định `30 ngày`, giữ trên URL `?khoang=30`. Đổi khoảng thì mọi biểu đồ xu hướng của
  màn đổi theo, mỗi biểu đồ giữ hình cũ với `aria-busy="true"` tới khi có dữ liệu mới (`charts.md` §3).
- Tiêu đề thẻ: thẻ đứng ở cấp mục dùng `h2`, thẻ nằm trong một mục có `SectionHeader` dùng `h3`. Biểu đồ
  của `charts.md` §1.4 mặc định `h3`; luồng FE thêm prop `headingLevel` (2 hoặc 3) cho `figure`.
- **Mỗi chỉ số có xu hướng 7/30/90** nghĩa là: mọi mã của màn có cột **Xu hướng** `7/30/90` trong
  `metric-dictionary.md` có đúng một thẻ xu hướng trên màn. Mã không có xu hướng (giới hạn, thời lượng
  theo dải, mục tiêu, cấu hình vùng, thành phần) là chi tiết đi kèm một thẻ, liệt kê ở bảng ánh xạ của
  từng màn kèm lý do.
- Biểu đồ dưới màn đầu nằm trong `Suspense` riêng (khung xương đúng chiều cao `charts.md` §1.3), để màn
  đầu hiện trước khi mọi xu hướng về (#108: dưới 2 giây với 90 ngày).
- Màn đầu: phép tính ở từng tệp chỉ dùng phần tử có thật trong code (`app-frame.md`,
  `today-screen.md` §2.1, `charts.md` §4.1, §5.1). Khi đo bằng Playwright, chèn
  `:root{--safe-top:62px;--safe-bottom:34px}` (402) hoặc `59px` / `34px` (430) như E4.

| Trạng thái cả màn | Hiển thị |
|---|---|
| Đang tải lần đầu, đổi ngày | `loading.tsx`: H1–H3 thật, phần dưới là khung xương từng thẻ đúng chiều cao; `LoadingState` chữ ẩn `Đang tải Stress và năng lượng…` (`Đang tải Thể lực…`, `Đang tải Sinh hoạt và cơ thể…`) |
| Lỗi `GET /api/metrics/:screen` | H1–H3 giữ nguyên; mọi khối dưới thay bằng một `ErrorState layout="section"`: `Không tải được dữ liệu`, mô tả `error.userMessage` hoặc `Máy chủ Kinetiq chưa phản hồi. Dữ liệu của bạn vẫn an toàn, hãy thử lại sau ít phút.`, nút `Thử lại` |
| Lỗi một xu hướng | Chỉ thẻ đó thành `ErrorState layout="section" headingLevel={3}` cùng chiều cao (`charts.md` §1.3) |
| Ngoại tuyến có bản lưu | `OfflineState layout="banner"` giữa H3 và nội dung, vẫn hiện bản lưu |
| Ngày không có dữ liệu | Không có trạng thái cả màn riêng: từng thẻ hiện trạng thái trống của nó, chiều cao giữ nguyên |

## 2. Thứ tự khối

```text
402×874                                     y
 ├──────────────────────────────────────┤ 122
 │ ‹ Chỉ số                             │      H1 44
 │ Stress và năng lượng                 │ 178  H2 h1 32
 │ [‹]       Hôm nay, 12/12        [›]  │ 222  H3 44
 │ ┌ Căng thẳng   Ước tính từ nhịp tim ┐│ 278  (1) thẻ Căng thẳng trong ngày, h2
 │ │ 38 [Thấp]                         ││
 │ │ Trung bình hôm nay · cao nhất 93 …││
 │ │ ████ ▒▒▒ ▌▌▌▌▌ ╳╳ ▌▌▌▌▌▌ ▒▒ ▌▌ ┊  ││       đường 24 giờ, khối 10 phút
 │ │ 00:00  06:00  12:00  18:00  24:00 ││
 │ │ ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬ ││       thanh thời gian theo dải
 │ │ ■ Nghỉ 4g56p    ■ Thấp 5g06p      ││
 │ │ ■ Vừa 2g06p     ■ Cao 56p         ││
 │ │ ▨ Vận động 2g16p ▧ Không đo 1g00p ││
 │ │ Căng thẳng ở đây là mức nhịp tim …││       câu giải thích bắt buộc
 │ │ Độ phủ dữ liệu đeo 94% · Cập nhật…││ 758
 ├──────────────────────────────────────┤ 776  thanh đáy
   (2) Số của Garmin để đối chiếu, h3
   (3) Năng lượng trong ngày, h2 (id nang-luong)
   (4) Đối chiếu với Body Battery (Garmin), h3
   (5) Sự kiện Body Battery (Garmin), h3
   (6) Xu hướng, h2 + bộ chọn khoảng + 6 thẻ xu hướng h3
```

| # | Khối | `data-slot` | Thành phần | Mục |
|---|---|---|---|---|
| 1 | Căng thẳng trong ngày (đầu mục `Căng thẳng`) | `stress-day` | `DayCurve` biến thể Căng thẳng (`charts.md` §5.3), `headingLevel={2}` | 3 |
| 2 | Số của Garmin để đối chiếu | `stress-vendor` | `Card` + `dl` | 4 |
| 3 | Năng lượng trong ngày (đầu mục `Năng lượng`, neo `#nang-luong`) | `energy-day` | `DayCurve` biến thể Năng lượng (`charts.md` §5.4), `headingLevel={2}` | 5 |
| 4 | Đối chiếu với Body Battery (Garmin) | `energy-vendor` | `Card` + `table` | 6 |
| 5 | Sự kiện Body Battery (Garmin) | `energy-events` | `Card` + `ListGroup` + `ListRow` tĩnh | 7 |
| 6 | Xu hướng | `trends` | `SectionHeader` h2 + bộ chọn khoảng + 6 `TrendChart` | 8 |

Hai mục `section` bọc khối 1–2 (`aria-labelledby` trỏ `h2` của khối 1) và khối 3–5 (trỏ `h2` của khối 3),
để trình đọc màn hình nhảy theo tiêu đề: `Căng thẳng` → `Năng lượng` → `Xu hướng`. Thẻ `Năng lượng (Kinetiq)` trên Hôm
nay liên kết tới `/chi-so/stress#nang-luong`; khi mở bằng neo, trang cuộn tới khối 3 với
`scroll-margin-top: var(--header-total)` để tiêu đề không nằm dưới đầu trang.

## 3. Khối 1: Căng thẳng trong ngày

Dùng nguyên `charts.md` §5.1–§5.3 với `stressDay`. Phần riêng của màn:

| Phần | Nội dung | Lớp |
|---|---|---|
| Hàng đầu | `h2` `Căng thẳng`; bên phải `Ước tính từ nhịp tim` | `text-headline`; `text-caption text-text-subtle` |
| Dòng đọc số mặc định | `38` + chip `Thấp`; dòng phụ `Trung bình hôm nay · cao nhất 93 · khi ngủ 12` (ngày cũ: `Trung bình ngày 01/12 · …`) | `charts.md` §1.4 |
| Chip (khi có) | `Thiếu dữ liệu đeo` khi `lowWear`; `Đang học cơ thể bạn (4/14 ngày)` khi `calibration.stage = "learning"`; `Tạm tính` khi `"provisional"` | `CalibrationNotes`, cùng một hàng `flex-wrap gap-1` |
| Đường 24 giờ | Cột khối 10 phút màu dải; khoảng `Ngủ`, `Vận động` (gạch 45°), `Không đo` (gạch −45°); đường `Bây giờ` chỉ khi ngày đang xem là hôm nay | `charts.md` §5.1, §5.3 |
| Thanh thời gian và chú giải | Sáu dòng `Nghỉ`, `Thấp`, `Vừa`, `Cao`, `Vận động`, `Không đo` kèm thời lượng từ `stressDay.durations` (giây → `formatDuration(giây / 60)`) | `charts.md` §5.3 |
| Câu giải thích (bắt buộc, chốt PO #222) | `Căng thẳng ở đây là mức nhịp tim cao hơn nhịp nghỉ của bạn khi không tập luyện. Đây không phải đo cảm xúc.` | `p` `text-caption text-text-muted`, ngay dưới chú giải |
| Dòng cuối | `Độ phủ dữ liệu đeo 94% · Cập nhật lúc 22:35` (`stress.self_coverage`, `formatTime(stressDay.updatedAt)`; khác ngày đang xem thì thêm `, 02/12`) | `text-caption text-text-subtle` |

Chữ `Ước tính từ nhịp tim` đi kèm **mọi** số Căng thẳng của Kinetiq trên màn: khối 1, thẻ xu hướng
`Căng thẳng` và `Căng thẳng khi ngủ` (mục 8). Số của Garmin không mang nhãn này vì tên đã có `(Garmin)`.

### 3.1 Chiều cao và màn đầu

| Phần | Cao |
|---|---|
| Đệm trên `p-4` | 16 |
| Hàng đầu | 24 |
| + 12 + dòng đọc số | 12 + 48 |
| (+ 12 + hàng chip 20, hai chip xuống hai dòng: 44) | (32 hoặc 56) |
| + 12 + SVG | 12 + 172 |
| + 12 + thanh thời gian | 12 + 8 |
| + 12 + chú giải 3 hàng × 20 + 2 × 4 | 12 + 68 |
| + 12 + câu giải thích (tính dư 3 dòng `text-caption`; 107 ký tự thường vừa 2 dòng ở 338) | 12 + 48 |
| + 12 + dòng cuối + đệm dưới | 12 + 16 + 16 |
| **Tổng** | **480** (một hàng chip 512, hai hàng 536) |

| Mốc ở 402×874 (bắt đầu 278, giới hạn 776) | Đủ | `Thiếu dữ liệu đeo` | Đang học + `Thiếu dữ liệu đeo` (hai hàng chip) |
|---|---|---|---|
| Đáy dòng đọc số | 378 | 378 | 378 |
| Đáy đường 24 giờ (SVG) | 562 | 594 | 618 |
| Đáy chú giải | 662 | 694 | 718 |
| Đáy câu giải thích (3 dòng) | 722 | 754 | 778 |
| Đáy thẻ | 758 | 790 | 814 |

Mốc bắt buộc trong màn đầu là **đáy chú giải** (đường 24 giờ, nhãn `Ước tính từ nhịp tim`, chip `Thiếu dữ
liệu đeo`, thời gian theo dải). Mốc này đạt ở mọi ca, còn ít nhất 58. Câu giải thích cũng nằm trọn trong
màn đầu ở mọi ca khi nó chiếm 2 dòng (đáy 762 ở ca xấu nhất); nếu bản dựng đo ra 3 dòng thì ca xấu nhất
lệch 2px, chấp nhận được vì đó là ca hai chip hiếm gặp. Ở 430×932 (bắt đầu 275, giới hạn 834) thẻ ca xấu
nhất đáy ở 811, trọn trong màn đầu.

### 3.2 Chạm và đọc số

| Chạm (dữ liệu `stressDayFullFixture`) | Dòng đọc số |
|---|---|
| Khối 14:20–14:30 | `37 · Thấp`, `14:20–14:30` |
| Khối 15:30–15:40 | `97 · Cao`, `15:30–15:40` |
| 06:30 (trong buổi chạy và 30 phút sau) | `—`, `06:30 · Vận động` |
| 13:30 (tháo đồng hồ) | `—`, `13:30 · Không đo: không có nhịp tim` |
| 03:00 (ngủ) | `—`, `03:00 · Đang ngủ` |

Slider: `aria-label="Chọn giờ trên biểu đồ Căng thẳng"`, `aria-valuetext="14:20 tới 14:30: 37, mức Thấp"`.

### 3.3 Trạng thái

| Trạng thái | Khi nào | Hiển thị |
|---|---|---|
| Đầy đủ | `stressDay` có `avg`, `lowWear = false`, `calibration.stage = "full"` | Như trên |
| Thiếu dữ liệu đeo | `stressDay.lowWear = true` (phủ dưới 60% giờ thức) | Vẫn vẽ phần có số; chip `Thiếu dữ liệu đeo`; khoảng không đeo gạch Không đo có chữ `Không đo`; dòng cuối `Độ phủ dữ liệu đeo 48% · Cập nhật lúc 22:35`; `data-state="partial"` |
| Đang học, Tạm tính | `calibration.stage` `learning` / `provisional` | Vẫn vẽ đủ (công thức dùng nhịp nghỉ hồ sơ); chip `Đang học cơ thể bạn (4/14 ngày)` hoặc `Tạm tính` |
| Trống | `stressDay = null` hoặc `series` rỗng | `charts.md` §5.6: `Chưa có dữ liệu hôm nay` (ngày cũ: `Chưa có dữ liệu ngày 01/12`) + `Đeo đồng hồ và đồng bộ Garmin để xem Căng thẳng trong ngày.`; chú giải và dòng cuối ẩn; **câu giải thích vẫn hiện**; chiều cao như đầy đủ |
| Đang tải | Chờ lần đầu | Khung xương `charts.md` §5.6 |

## 4. Khối 2: Số của Garmin để đối chiếu

```text
┌ Card (p-4, gap-3) ──────────────────────────────────────── 338 ┐
│ Số của Garmin để đối chiếu                                      │ h3 text-headline 24
│ Stress trung bình (Garmin)                                  32  │ dl: dt footnote muted,
│ Stress cao nhất (Garmin)                                    88  │     dd font-numeric footnote text
│ Mức stress ngày (Garmin)                              Cân bằng  │ 3 × 24 + 2 × 4 = 80
│ ─────────────────────────────────────────────────────────────── │ border 1
│ Thời gian theo mức (Garmin)                                     │ caption muted 16
│ Nghỉ 6g52p                    Thấp 3g06p                        │ lưới 2 cột, 3 × 20 + 2 × 4
│ Vừa 1g32p                     Cao 28p                           │
│ Vận động 1g17p                Không phân loại 1g04p             │
│ Gói Garmin Personal không có stress theo giờ, nên đường 24 giờ  │ caption subtle, 3 dòng
│ ở trên là Căng thẳng Kinetiq tự tính. Garmin tính stress theo   │
│ cách riêng nên hai số có thể lệch nhau.                         │
└─────────────────────────────────────────────────────────────────┘
```

| Phần | Mã | Ví dụ (`stressScreenFullFixture`) |
|---|---|---|
| Ba dòng `dl` | `stress.avg`, `stress.max`, `stress.qualifier` (dịch theo `metric-dictionary.md` §5) | `32`, `88`, `Cân bằng` |
| Thời gian theo mức | `stress.duration.rest`, `.low`, `.medium`, `.high`, `.activity`, `.uncategorized` (giây → phút) | `Nghỉ 6g52p`, `Thấp 3g06p`, `Vừa 1g32p`, `Cao 28p`, `Vận động 1g17p`, `Không phân loại 1g04p` |

- Thời gian của Garmin **không** có ô màu: màu dải là của Căng thẳng Kinetiq, tô cho số Garmin sẽ làm hai
  nguồn trông như một.
- Mã `no_data` hiện `Không có dữ liệu` (`text-subtle`) ở đúng dòng đó; cả bảy mã `no_data` thì thay nội dung
  bằng một dòng `Garmin chưa trả số stress cho ngày này.` và giữ câu cuối.
- Cao: 16 + 24 + 12 + 80 + 12 + 1 + 12 + 16 + 4 + 68 + 12 + 48 + 16 = **321**.
- Câu đọc (`sr-only` không cần; `dl` tự đọc theo cặp): `Stress trung bình (Garmin), 32. Stress cao nhất
  (Garmin), 88. Mức stress ngày (Garmin), Cân bằng. Thời gian theo mức (Garmin): Nghỉ 6 giờ 52 phút, …`.
  Thời lượng dùng `aria-label` đọc thành lời như `charts.md` §1.4.

## 5. Khối 3: Năng lượng trong ngày

Dùng nguyên `charts.md` §5.4 với `energyDay` và `series` mã `energy.vendor_series`. Phần riêng của màn:

| Phần | Nội dung | Lớp |
|---|---|---|
| Hàng đầu | `h2 id="nang-luong"` `Năng lượng`; bên phải `Cập nhật lúc 23:05` (`formatTime(energyDay.updatedAt)`) | `text-headline`; `text-caption text-text-subtle` |
| Dòng đọc số mặc định | `29` + chip `Đang cạn`; dòng phụ `Lúc dậy 94 · nạp 65 · tiêu 66` | `charts.md` §5.4 |
| Chip | `Đang hiệu chỉnh (2/3 ngày)` khi `calibration.stage = "calibrating"`, biểu tượng `Hourglass` | `CalibrationNotes` |
| Đường | Năng lượng 2px đổi màu theo dải; đoạn trong khoảng Không đo vẽ nét đứt `4 3` và dòng đọc số ghi `· ước tính`; Body Battery (Garmin) nét đứt `2 3` `text-subtle` | `charts.md` §5.2, §5.4 |
| Chú giải | Lưới 2 cột: `Dồi dào 76–100`, `Ổn 51–75`, `Đang cạn 26–50`, `Cần nghỉ 5–25`; hàng thứ ba: `┄ Body Battery (Garmin), để đối chiếu` và (khi có khoảng Không đo) `┄ Ước tính khi không có nhịp tim` | `charts.md` §5.4 |

Số hiển thị là số nguyên làm tròn của số thực API (`93,9` → `94`, `65,1` → `65`), dải theo số đã làm tròn
(`energyBandOf`). Dòng phụ gọi đúng tên catalog: `nạp` là `energy.self_charged`, `tiêu` là
`energy.self_drained` (`Năng lượng tiêu`), tức lượng rút ra trong cửa sổ từ giờ đi ngủ đêm qua tới lúc cập
nhật. Không có số `charged`, `drained` thì bỏ phần đó khỏi dòng phụ, không ghi `0`.

`Cập nhật lúc …` là bắt buộc (#230, #235): số liệu chỉ tới lần đồng bộ gần nhất, nên phần bên phải
đường `Bây giờ` để trống chứ không kéo dài đường. Khi `updatedAt` khác ngày đang xem: `Cập nhật lúc 23:05,
01/12`.

| Chạm (`energyDayTestVectorFixture`) | Dòng đọc số |
|---|---|
| 06:10 | `94 · Dồi dào`, `06:10` |
| 16:10 | `58 · Ổn`, `16:10` |
| 22:10 | `28 · Đang cạn`, `22:10` |
| 12:00, ngày `energyDayCalibratingFixture` (tháo đồng hồ 11:30–12:30) | `47 · Đang cạn`, `12:00 · ước tính` |

Cao: 16 + 24 + 12 + 48 + 12 + 172 + 12 + (3 × 20 + 2 × 4 = 68) + 16 = **380**; có chip `Đang hiệu chỉnh`
thì 412.

| Trạng thái | Khi nào | Hiển thị |
|---|---|---|
| Đầy đủ | `energyDay.current` khác `null`, `calibration.stage = "ready"` | Như trên |
| Đang hiệu chỉnh | `calibration.stage = "calibrating"` | Chip `Đang hiệu chỉnh (n/3 ngày)` với `n = daysCollected + 1` (ngày thứ mấy trong ba ngày, cùng cách `charts.md` §5.4 ghi `2/3` cho ngày thứ hai); vẫn vẽ |
| Không có Body Battery | `energy.vendor_series` `no_data` | Bỏ đường đứt và dòng chú giải Body Battery; khối 4 ghi `—` ở cột Garmin |
| Trống | `energyDay = null` hoặc `current = null` | Vùng vẽ trống: `Chưa có Năng lượng hôm nay` + `Kinetiq cần nhịp tim từ đồng hồ để tính Năng lượng. Đeo đồng hồ và đồng bộ Garmin.`; chú giải ẩn; chiều cao như đầy đủ |
| Đang tải | Chờ lần đầu | Khung xương như `charts.md` §5.6 |

## 6. Khối 4: Đối chiếu với Body Battery (Garmin)

```text
┌ Card (p-4, gap-3) ──────────────────────────────────────── 338 ┐
│ Đối chiếu với Body Battery (Garmin)                             │ h3 24
│                         Năng lượng      Body Battery (Garmin)   │ thead caption muted, 2 dòng 32
│ Hiện tại                        29                         41   │ tbody 4 × 32
│ Thấp nhất                       28                         24   │
│ Nạp                             65                         63   │
│ Tiêu                            66                         68   │
│ Body Battery là số của Garmin, chỉ để đối chiếu. Kinetiq tính   │ caption subtle, 2–3 dòng
│ Năng lượng theo cách riêng nên hai số có thể lệch nhau.         │
└─────────────────────────────────────────────────────────────────┘
```

| Dòng (`th scope="row"`) | Cột `Năng lượng` | Cột `Body Battery (Garmin)` |
|---|---|---|
| `Hiện tại` (ngày cũ: `Cuối ngày`) | `energyDay.current` (`energy.self_bed` khi ngày đã kết thúc) | `energy.vendor_latest` |
| `Thấp nhất` | `energy.self_min` | `energy.vendor_min` |
| `Nạp` | `energy.self_charged` | `energy.vendor_charged` |
| `Tiêu` | `energy.self_drained` | `energy.vendor_drained` |

- Bảng thật (`table`, `caption` `sr-only` "Năng lượng của Kinetiq và Body Battery của Garmin trong ngày
  01/12/2026"), cột số canh phải `font-numeric tabular-nums text-footnote text-text`, tên dòng
  `text-footnote text-text-muted`; cột: tên 110, hai cột số chia đều phần còn lại (114 ở 402, 128 ở 430).
- Ô thiếu là `—` `text-subtle` kèm `sr-only` `không có dữ liệu`; không ghi `0`.
- `Năng lượng lúc dậy` và `Body Battery cao nhất (Garmin)` không đặt chung một dòng vì không cùng ý nghĩa;
  cả hai có thẻ xu hướng riêng ở mục 8.
- Cao: 16 + 24 + 12 + 32 + 4 × 32 + 12 + 32 + 16 = **272**.

## 7. Khối 5: Sự kiện Body Battery (Garmin)

`bodyBatteryEvents` (sắp theo `startAt`), mỗi sự kiện một `ListRow` tĩnh trong `ListGroup label="Sự kiện
Body Battery (Garmin)"`.

| Phần `ListRow` | Nội dung | Ví dụ (`stressScreenFullFixture`) |
|---|---|---|
| `icon` | `BatteryCharging` khi `impact > 0`, `BatteryLow` khi `impact < 0` (`aria-hidden`) | |
| `title` | Tên theo `type` (bảng dưới) | `Ngủ` |
| `description` | `formatTime(startAt)` (khác ngày đang xem thì thêm `, dd/mm`) · `formatDuration(durationMin)` | `23:00, 30/11 · 7g12p` |
| `value` | `formatDelta(impact)` `font-numeric text-text` | `+62` |

Ba dòng mẫu: `Ngủ · 23:00, 30/11 · 7g12p · +62`; `Vận động · 06:12 · 42p · −11`; `Vận động · 17:45 · 35p ·
−8`. Câu đọc mỗi dòng: `Ngủ, bắt đầu 23:00 ngày 30/11, 7 giờ 12 phút, tăng 62.`

| `type` Garmin | Hiển thị |
|---|---|
| `SLEEP` | Ngủ |
| `NAP` | Ngủ trưa |
| `ACTIVITY` | Vận động |
| `RECOVERY` | Nghỉ ngơi |
| `STRESS` | Stress |
| khác | `Chưa có bản dịch` (ghi log phía máy chủ như `metric-dictionary.md` §5) |

Không có sự kiện (`bodyBatteryEvents = []`): ẩn cả khối 5 (không phải số đo nên không cần chỗ giữ).
Cao 16 + 24 + 12 + 3 × 56 + 16 = **236**.

## 8. Khối 6: Xu hướng

`SectionHeader title="Xu hướng" level={2}`, bộ chọn khoảng (mục 1, khối R), rồi sáu `TrendChart` (`charts.md`
§4, cao 332; có lớp chu kỳ 352) cách nhau 12, đúng thứ tự:

| # | Mã | Tiêu đề `h3` | Kiểu, màu | Dòng đọc số mặc định (`stressScreenFullFixture`) | Ghi thêm |
|---|---|---|---|---|---|
| 1 | `stress.self_avg` | `Căng thẳng` | Cột, màu theo `stressBandOf` từng cột, miền 0–100 | `38` + chip `Thấp`; `Hôm nay · +7 so với nền` | Bên phải tiêu đề: `Ước tính từ nhịp tim`; chú giải `Nền của bạn 25–37` |
| 2 | `stress.self_sleep_avg` | `Căng thẳng khi ngủ` | Như 1 | `12` + chip `Nghỉ`; `Hôm nay` | Bên phải tiêu đề: `Ước tính từ nhịp tim` |
| 3 | `stress.avg` | `Stress trung bình (Garmin)` | Cột `text-subtle`, 0–100 | `32`; `Hôm nay` | Chú giải `Số của Garmin, để đối chiếu` |
| 4 | `energy.self_wake` | `Năng lượng lúc dậy` | Cột, màu theo `energyBandOf`, 0–100 | `94` + chip `Dồi dào`; `Hôm nay` | Có `Đang hiệu chỉnh` thì chip ở chú giải |
| 5 | `energy.self_bed` | `Năng lượng lúc đi ngủ` | Như 4 | `29` + chip `Đang cạn`; `Hôm nay`. Hôm nay chưa tới giờ ngủ: `—`, `Hôm nay · Chưa tới giờ đi ngủ` | |
| 6 | `energy.vendor_max` | `Body Battery cao nhất (Garmin)` | Cột `text-subtle`, 0–100 | `92`; `Hôm nay` | Chú giải `Số của Garmin, để đối chiếu` |

- Chip dải trong dòng đọc số (`Badge`, chữ màu dải trên `surface-raised`) có ở thẻ 1, 2, 4, 5 để màu cột
  không là tín hiệu duy nhất; khi chọn ngày: `Thứ Năm, 26/11 · 45 · Thấp`.
- Dải nền chỉ vẽ khi `TrendResponse.baseline` khác `null` (`charts.md` §4.4).
- Câu đọc thẻ 1: `Xu hướng Căng thẳng 30 ngày, ước tính từ nhịp tim, từ 02/11 tới 01/12. Trung bình
  <trung bình các ngày có số>, hôm nay 38, mức Thấp, tăng 7 so với nền. Nền của bạn từ 25 tới 37.`
- Bảy mã có trong catalog nhưng chỉ dùng ở khối 1–5 vì không có xu hướng: xem bảng ánh xạ mục 9.

Cao mục 8: 28 (SectionHeader) + 12 + 60 (khối R) + 12 + 6 × 332 + 5 × 12 = **2.164**.

## 9. Ánh xạ mã catalog

Mỗi mã của màn `stress` (32 mã) nằm đúng một chỗ.

| Mã | Khối | Xu hướng | Ghi chú |
|---|---|---|---|
| `stress.self_avg` | 1 (dòng đọc số), 8.1 | Có | |
| `stress.self_max` | 1 (dòng phụ `cao nhất 93`) | — | Catalog `trend: false` |
| `stress.self_sleep_avg` | 1 (dòng phụ `khi ngủ 12`), 8.2 | Có | |
| `stress.self_duration.*` (6 mã) | 1 (chú giải, cùng số với `stressDay.durations`) | — | Thời lượng theo dải trong ngày |
| `stress.self_coverage` | 1 (dòng cuối) | — | Quyết định chip `Thiếu dữ liệu đeo` cùng `lowWear` |
| `stress.avg` | 2, 8.3 | Có | |
| `stress.max`, `stress.qualifier` | 2 | — | |
| `stress.duration.*` (6 mã) | 2 | — | |
| `stress.vendor_series` | Không vẽ | — | `unsupported`; câu cuối khối 2 giải thích vì sao đường 24 giờ là số tự tính |
| `energy.self_wake` | 3 (dòng phụ), 8.4 | Có | |
| `energy.self_bed` | 4 (`Cuối ngày` ở ngày cũ), 8.5 | Có | |
| `energy.self_min`, `energy.self_charged`, `energy.self_drained` | 3, 4 | — | |
| `energy.vendor_series` | 3 (đường đứt) | — | |
| `energy.vendor_latest`, `energy.vendor_min`, `energy.vendor_charged`, `energy.vendor_drained` | 4 | — | |
| `energy.vendor_max` | 8.6 | Có | |
| `energy.vendor_events` | 5 | — | Trường `bodyBatteryEvents` |

Sáu mã có xu hướng trong catalog (`stress.avg`, `energy.vendor_max`, `stress.self_avg`,
`stress.self_sleep_avg`, `energy.self_wake`, `energy.self_bed`) đều có thẻ ở mục 8.

## 10. Trình đọc màn hình

| Phần tử | Vai trò, câu đọc |
|---|---|
| Màn | `section aria-labelledby` trỏ `h1` `Stress và năng lượng`; đúng một `h1` |
| Bộ chọn ngày | Như `today-screen.md` §7, nhãn ngày là `p aria-live="off"` |
| Khối 1 | `figure` như `charts.md` §1.4; câu tóm tắt mục 10.1 |
| Khối 3 | `figure`; câu tóm tắt mục 10.1 |
| Khối 4 | `table` có `caption` ẩn, `th scope` cho dòng và cột |
| Khối 5 | `ListGroup` là `ul`, mỗi dòng một câu `sr-only` |
| Bộ chọn khoảng | `role="radiogroup" aria-label="Khoảng thời gian"` |

### 10.1 Câu tóm tắt (dữ liệu mẫu)

- Khối 1 (`stressDayFullFixture`): `Căng thẳng ngày 01/12/2026, ước tính từ nhịp tim. Trung bình 38, mức
  Thấp; cao nhất 93; khi ngủ 12. Nghỉ 4 giờ 56 phút, Thấp 5 giờ 6 phút, Vừa 2 giờ 6 phút, Cao 56 phút, Vận
  động 2 giờ 16 phút, Không đo 1 giờ. Vận động từ 06:12 tới 07:24 và từ 17:45 tới 18:50. Không đo từ 13:00
  tới 14:00. Căng thẳng ở đây là mức nhịp tim cao hơn nhịp nghỉ của bạn khi không tập luyện, không phải đo
  cảm xúc.`
- Khối 1, thiếu dữ liệu đeo (`stressDayLowWearFixture`): thêm `Thiếu dữ liệu đeo: đồng hồ đo được 48 phần
  trăm thời gian thức. Không đo từ 10:00 tới 18:30.`
- Khối 3 (`energyDayTestVectorFixture`): `Năng lượng ngày 01/12/2026: lúc dậy 94, thấp nhất 28, hiện tại 29,
  mức Đang cạn. Nạp 65, tiêu 66. Body Battery của Garmin hiện tại 41, để đối chiếu. Cập nhật lúc 23 giờ 5.`
- Khối 3, đang hiệu chỉnh (`energyDayCalibratingFixture`): `Năng lượng ngày 01/12/2026: lúc dậy 71, thấp
  nhất 46, hiện tại 49, mức Đang cạn. Nạp 32, tiêu 25. Đang hiệu chỉnh, ngày 2 trên 3. Từ 11:30 tới 12:30
  là số ước tính vì không có nhịp tim. Cập nhật lúc 14 giờ 2.`

## 11. Dữ liệu mẫu

Một người dùng (người dùng mẫu Spec §13: HRmax 184, nền nhịp nghỉ 54), ngày 01/12/2026, dậy 06:10, đi ngủ
22:30, chạy bộ 06:12–06:54, tập sức mạnh 17:45–18:20, tháo đồng hồ 13:00–14:00.

| Phần | Đầy đủ (`stressScreenFullFixture`) | Người mới (`stressScreenLearningFixture`) |
|---|---|---|
| Căng thẳng | `38` Thấp, cao nhất `93`, khi ngủ `12`, nền 25–37 | `38` Thấp, chip `Đang học cơ thể bạn (4/14 ngày)`, không có dải nền |
| Thời gian theo dải | Nghỉ `4g56p`, Thấp `5g06p`, Vừa `2g06p`, Cao `56p`, Vận động `2g16p`, Không đo `1g00p` (tổng 16g20p = 06:10–22:30) | Như đầy đủ |
| Độ phủ | `94%` | `94%` |
| Garmin | `32`, `88`, `Cân bằng`; Nghỉ `6g52p`, Thấp `3g06p`, Vừa `1g32p`, Cao `28p`, Vận động `1g17p`, Không phân loại `1g04p` | Như đầy đủ |
| Năng lượng | Hiện tại `29` Đang cạn, lúc dậy `94`, thấp nhất `28`, nạp `65`, tiêu `66`, `Cập nhật lúc 23:05` | Hiện tại `49` Đang cạn, lúc dậy `71`, thấp nhất `46`, nạp `32`, tiêu `25`, chip `Đang hiệu chỉnh (2/3 ngày)`, `Cập nhật lúc 14:02` |
| Body Battery (Garmin) | Hiện tại `41`, thấp nhất `24`, nạp `63`, tiêu `68`, cao nhất `92` | Như đầy đủ |
| Sự kiện | `Ngủ +62`, `Vận động −11`, `Vận động −8` | Không có (khối 5 ẩn) |

Ca `Thiếu dữ liệu đeo` dùng `stressDayLowWearFixture`: phủ `48%`, tháo đồng hồ 10:00–18:30, Nghỉ `2g46p`,
Thấp `2g50p`, Vừa `1g02p`, Cao `0p`, Vận động `1g12p`, Không đo `8g30p`, trung bình `33` Thấp.

## 12. Màu, vùng chạm, chuyển động

- Màu dải Căng thẳng, Năng lượng, mẫu gạch Vận động, Không đo theo `charts.md` §1.2, §9. Màu không là tín
  hiệu duy nhất: chip dải có chữ, hai mẫu gạch khác chiều có chữ `Vận động`, `Không đo`, đường Body Battery
  nét đứt và có chữ trong chú giải, số Garmin luôn có `(Garmin)`.
- Vùng chạm: vùng vẽ trong ngày 290×128 (318×128), bộ chọn ngày 44×44, đoạn bộ chọn khoảng 123,3×44
  (132,7×44), liên kết quay lại ≥ 44 cao. Bảng, `dl`, dòng sự kiện không bấm được.
- Không cuộn ngang: mọi thẻ `min-w-0`, tên dài (`Body Battery cao nhất (Garmin)`) xuống dòng, không cắt.
- Chuyển động: chỉ những gì `charts.md` §1.6 cho phép; neo `#nang-luong` cuộn `scroll-behavior: smooth`
  khi được phép, `auto` khi `prefers-reduced-motion: reduce`.
