# Báo cáo luồng `fe-charts` (#107 Thư viện biểu đồ dùng chung)

Nhánh `feat/e5-fe-charts`. SVG viết tay, không thêm thư viện, không sửa `@kinetiq/contracts`. Trang mẫu
`/thu-bieu-do` dựng mọi thành phần ở mọi trạng thái của `charts.md` §11 từ fixture; đã chụp hai cỡ 402×874 và
430×932, không cuộn ngang. Manual test: [`107-chart-library.md`](../manual-tests/107-chart-library.md).

## Đã làm

- **Thành phần** (`apps/web/src/components/charts/`). Thành phần server chọn trạng thái và câu tóm tắt;
  phần chạm là client nhỏ.
  - `TrendChart` (server) và `TrendFigure` (client): đường hoặc cột 7/30/90 ngày, dải nền `low…high` có mép
    nét đứt, ngày `null` cắt đường, vạch ngày thiếu, dải chu kỳ, lớp phủ `role="slider"` (chạm, kéo, phím
    ← → PageUp/PageDown Home End Esc).
  - `DayCurve` (server) và `DayCurveFigure` (client) cho Căng thẳng, Năng lượng và chuỗi Garmin:
    - dải trạng thái Ngủ, Vận động (gạch 45°), Không đo (gạch −45°);
    - đường `Bây giờ`; hôm nay không vẽ gì sau "bây giờ";
    - thanh thời gian và chú giải Căng thẳng (giây chia 60);
    - Năng lượng tô theo dải, nét đứt trong khoảng ước tính, Body Battery đối chiếu.
  - `StageBars` + `StageColumns` (`Sâu · 1g05p`) và `HrZoneBars` + `ZoneRows` (`Vùng 2 · 24p`, khoảng nhịp
    lấy từ `hrZoneFloors`; biến thể công suất).
  - `RangeSwitch` + `RangeScope`: ghi `?khoang=` bằng `router.replace` trong transition. Các biểu đồ cùng
    scope nhận `aria-busy`; sau 400ms hiện `Đang tải N ngày…`.
  - `MiniRing` (sm 56px, theo `ScoreRing`) và `RouteUnsupported` (`Chưa hỗ trợ bản đồ`).
  - Mọi trạng thái (trống, đang học, thiếu dữ liệu, không hỗ trợ, đang tải, lỗi) giữ cùng chiều cao.
  - Mỗi biểu đồ là `figure` có `aria-labelledby` và câu tóm tắt ẩn; mọi SVG `aria-hidden`; vùng chạm
    ≥ 44×44; chuyển động chỉ dùng lớp có sẵn tôn trọng `prefers-reduced-motion`.
- **Hàm thuần.**
  - `chart-geometry.ts`: toạ độ, miền trục, nhãn trục, khối 10 phút, đoạn đường, dải trạng thái, chiều cao.
  - `chart-a11y.ts`: câu đọc tiếng Việt.
  - `chart-tones.ts`: màu theo dải, kèm `trendBandFor` dùng chung cho màu cột và chip.
- **`lib/format`**: thêm `formatClock`, `formatDurationDelta`, `formatDistance`, `formatPace`.
  `formatMetricValue/Parts/Range/Delta` đọc đơn vị danh mục, nên `duration` có đơn vị `giây` chia 60.
- **`lib/metrics`**:
  - `labels.ts`: bảng dịch lúc chạy, một nguồn với từ điển; thêm bảng `type` của sự kiện Body Battery.
  - `trend-range.ts`: `?khoang=7|30|90`, mặc định 30.
  - `load-metrics.ts` (chỉ server, không vào barrel): chuyển cookie như `load-today.ts`; bản mock đọc
    fixture qua data-source. `loadMetricTrends` dùng `Promise.allSettled`.
  - `day-ranges.ts`: phút từ 00:00 giờ Việt Nam cho hoạt động và giấc ngủ; `vnNow()`.
- **Từ điển**: `metric-dictionary.mjs` nạp `labels.ts` và định dạng qua `lib/format`.
  - Sửa 12 ví dụ thời lượng Căng thẳng (`412g00p` thành `6g52p`).
  - §5 có thêm bảng `energy.vendor_events`; `--check` báo LỆCH khi fixture có `type` chưa dịch.
- **Theo yêu cầu điều phối**:
  - Prop `headingLevel` (2 hoặc 3) cho mọi biểu đồ; `readoutDefault: "end" | "latest"` cho `TrendChart`.
  - Chip dải trong dòng đọc số xu hướng Căng thẳng và Năng lượng. `self_charged` và `self_drained` là lượng
    nạp, tiêu nên không có dải.
  - `MiniRing kind="energy"` (và `"stress"`).
  - Mock: `ready` trả `todayEnergyFixture`, `learning` trả `todayEnergyCalibratingFixture`, thêm kịch bản
    `stress-low-wear`. Mốc đồng bộ ban đầu bằng `updatedAt` của màn Hôm nay cùng kịch bản.
- **Test**: chỉ `it.todo` tiếng Việt, cho hình học, câu đọc, tông màu, thành phần, định dạng, nhãn, khoảng,
  bộ nạp, khoảng phút, mock và trang mẫu.

## Tệp chính

| Tệp | Nội dung |
|---|---|
| `apps/web/src/components/charts/*` | 16 tệp thành phần và hàm, 4 tệp test |
| `apps/web/src/app/thu-bieu-do/page.tsx`, `page.test.ts` | Trang mẫu, `robots` noindex |
| `apps/web/src/lib/format/{metric,distance,date-time,duration,index}.ts` | Bộ định dạng |
| `apps/web/src/lib/metrics/*` | Nhãn, khoảng, bộ nạp, khoảng phút |
| `apps/web/src/lib/data-source/{mock,config}.ts`, `mock.test.ts` | Kịch bản mock (được điều phối cho phép) |
| `docs/design/metric-dictionary.mjs`, `metric-dictionary.md` | Một nguồn nhãn; tệp sinh lại |

## Hợp đồng thêm vào

Không có hợp đồng API mới. Giao diện công khai mới của web:

- Props `TrendChart`, `DayCurve`, `StageBars`, `HrZoneBars`, `MiniRing`, `RangeSwitch`/`RangeScope`.
- Các hàm `loadMetricsScreen`, `loadMetricTrends`, `loadMetricTrend`, `parseTrendRange`, `translateLabel`,
  `formatMetric*`, `vnNow`.
- Kịch bản mock `stress-low-wear`.

`today` là prop **bắt buộc** của `TrendChart`, `DayCurve`; `nowMinute` tuỳ chọn. Thành phần không tự đọc
đồng hồ (luật `react-hooks/purity`); trang server truyền `vnNow()`.

## Lệnh và kết quả

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile` | exit 0 |
| `pnpm build` | exit 0 |
| `pnpm lint` | exit 0, 1 cảnh báo có sẵn ở `components/garmin/garmin-key-form.tsx` (không thuộc luồng) |
| `pnpm typecheck` | exit 0 |
| `pnpm test` | exit 0; web 63 passed, 2.270 todo; không ca bị bỏ qua |
| `node docs/design/metric-dictionary.mjs --check` | `KHỚP  196 mã, bảng dịch và tệp sinh ra đều khớp.` |
| Playwright `/thu-bieu-do` 402×874, 430×932 | `scrollWidth` = `clientWidth`; `smallTargets` rỗng; `svgNotHidden` 0; id không trùng; 0 lỗi console; 0 request ngoài; chạm Sâu, Vùng 3, slider Home/End, `?khoang=7` đúng như MT-107-14, 15, 18, 05 |

Dev server: `next dev -p 4932` (PID 75220, cha 75214) chạy để chụp, đã dừng bằng SIGTERM, cổng 4932 trống. Ảnh
và script chụp ở thư mục tạm của phiên, không commit. Playwright 1.65.2 cài riêng trong thư mục tạm cho khớp
Chromium 1255 đã có trên máy; `package.json` không đổi.

## Lệch so với plan và lý do

- **`barWidth` 30 ngày dùng `Math.round(khe × 0,6)`** thay vì `floor`, để ra đúng 6px như bảng §4.2.
- **`metric-dictionary.md` (thuộc ds-charts) sinh lại** vì bộ sinh đổi; chỉ cột ví dụ và bảng mới đổi.
- **`MiniBandLabel` chép từ `BandLabel`** trong `mini-ring.tsx` vì luồng không được sửa `components/score/*`;
  nên gộp khi luồng điểm mở lại.
- **Không sửa `docs/design-guidelines.md`**; ds-charts đề nghị thêm hàng token biểu đồ, để luồng tài liệu làm.
- **Trang mẫu dùng ngày fixture 01/12/2026 làm hôm nay và 14:20 làm "bây giờ"**, khớp giờ chụp của MT-106.
  Test vector Năng lượng là ngày trọn nên "bây giờ" là mốc cập nhật 23:05, để `29 Đang cạn` khớp đường.
- **Hôm nay không vẽ mẫu sau "bây giờ"**: fixture cả ngày có mẫu tới 22:35; API thật không có.
- **Nhãn trục sát mép đẩy vào trong SVG thay vì bỏ**, để `02/11` hiện như MT-106-07.
- **`Đang hiệu chỉnh (n/3 ngày)` với `n = daysCollected + 1`** theo `charts.md` §5.4 và báo cáo
  ds-screens-b; chú thích của `EnergyCalibrationSchema` trong contracts ghi `daysCollected/3`. Hàm
  `energyCalibrationProgress` là chỗ đổi duy nhất.
- **Neo mục trang mẫu có tiền tố `muc-`**: `#giai-doan-ngu` trùng id mặc định của biểu đồ.
- **Thêm ca không có trong §11**:
  - vòng Năng lượng, Căng thẳng;
  - giai đoạn ngủ đang tải;
  - vùng công suất không hỗ trợ;
  - vùng nhịp tim đang tải.
- **Kịch bản `stress-low-wear` dựng trong mock**: thay `stressDay` bằng `stressDayLowWearFixture`, lấy số
  `stress.self_*` từ chính ngày đó, nền giữ nguyên. Có parse lại bằng `StressScreenResponseSchema`. Lý do là
  contracts không export hàm dựng màn.

## Việc cần luồng khác

| Việc | Luồng | Lý do |
|---|---|---|
| `nameVi` của `fitness.training_readiness` là `Training Readiness` (tiếng Anh, hiện trên thẻ không hỗ trợ) | contracts (danh mục) | Giao diện không được hiện chữ tiếng Anh ngoài các tên đã duyệt |
| `StressDay.gaps` của fixture chưa có khoảng `sleep` | be-derived, contracts | Biểu đồ nhận prop `sleep` (từ `sleepMinuteRange`) để thay; API nên trả khoảng ngủ |
| Chú thích `EnergyCalibrationSchema` (`daysCollected/3`) lệch thiết kế (`+1`) | contracts | Một cách đếm |
| MT-106-10 ghi `Chưa có dữ liệu trong 90 ngày` cho `trendWeightNoDataFixture` (khoảng 7) | ds-charts | Màn hiện đúng `7 ngày` |
| `components/score`: dùng chung `BandLabel` cho `MiniRing` | luồng điểm | Bỏ bản chép |
| Kịch bản mock `ready` đổi `updatedAt` Hôm nay thành 16:12 | fe-today, QA | Ảnh E4 cũ chụp `Cập nhật lúc 14:02`; các kịch bản `sync-*`, `garmin-*` vẫn 14:02 |

## Câu hỏi còn mở

- Kịch bản `stress-low-wear` có cần thêm trên màn Hôm nay (`stressYesterday.lowWear`) không? Hiện Hôm nay
  của kịch bản này là `todayReadyFixture`.
- Trang `/chi-so/*` sẽ dùng `readoutDefault="latest"` cho VO2 max và cơ thể như ds-screens-b đề nghị. Khi
  khoảng không có ngày nào có số, dòng đọc số hiện `—` cho ngày cuối; có cần câu riêng không?
