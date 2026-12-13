# Báo cáo fe-polish: sửa và đánh bóng phần web dùng chung sau đợt 3

Trạng thái: xong. Nhánh `feat/e5-fe-polish`, đã merge `feat/e5-metrics` (có bản sửa ngủ trưa của be-fix-w3) không xung đột.

## Đã làm

| # | Việc | Cách làm | Tệp chính |
|---|---|---|---|
| 1 | Ngủ trưa | Tổng hiện khi `nap.total` `ok` kể cả danh sách rỗng; `ok` bằng 0 hiện `0p` + `Không có giấc ngủ trưa trong ngày này.`; `ok` > 0 mà rỗng hiện tổng + `Chưa có giờ của từng giấc.`; `no_data` hiện `Không có dữ liệu`; `no_data` mà có giấc thì cộng thời lượng. `source` null không ảnh hưởng. Fixture `sleepScreenFullFixture` (01/12) đã có giấc 12:40–13:05 nên không thêm | `components/metrics/sleep/sleep-naps.tsx`, `docs/design/metrics-sleep.md` §2.3 |
| 2 | Thẻ Năng lượng | `energyCardHref(date, today)` dùng `screenHref` rồi nối `#nang-luong`; `?ngay=` chỉ ghi khi khác hôm nay. Đã sửa `today-screen.md` §10.2 | `components/today/energy-card.tsx` |
| 3 | Gộp bộ đọc chỉ số | Giữ `lib/metrics/metric-display.ts` (`viewMetric`), xoá `metric-values.ts` và test. `text` null của mã nhãn luôn là `no_data`. `baselineNote(view, fallbackBand?)` thay `baselineDelta*`. Bỏ cả bản `findMetric`/`metricNumber`/`garminText` lặp ở `stress-format.ts`. `recoveryScoreState` nhận số thay `MetricValue` | `lib/metrics/metric-display.ts` và các màn recovery, body, fitness, stress, cycle |
| 4 | `‹ Chỉ số` | Thêm `focusRing` | `metrics-screen-frame.tsx` |
| 5 | Bộ chọn ngày | Chọn nhãn gọn: khi tiêu đề dài hơn 12 ký tự (`Stress và năng lượng`, `Sinh hoạt và cơ thể`) nhãn là `T3, 01/12`, `Hôm nay`, `Hôm qua` (`dateLabelShort`), nhãn đầy đủ vẫn có cho trình đọc màn hình. Tiêu đề ngắn giữ nhãn đầy đủ. Không co chữ tiêu đề | `metrics-date-stepper.tsx`, `metrics-screen-frame.tsx`, `lib/today/today-date.ts` |
| 6 | Charts | `DayCurve` có `footer`; dòng đọc số Căng thẳng `Trung bình hôm nay · cao nhất 93 · khi ngủ 12`, ngày cũ `Trung bình ngày 01/12 · …` (câu tóm tắt cũng có `khi ngủ`); `TrendChart` có `aside` (mọi trạng thái); `MiniRing` có `name`, `detail`, `flat` (bỏ `RING_FLAT_CLASS`/twMerge); vòng buổi tập tên `Strain buổi tập`; `HrZoneBars` không hỗ trợ ghi `Gói Garmin Personal không trả chỉ số này.` Màn Stress bỏ lớp phủ tuyệt đối và hai dòng chữ nằm ngoài thẻ | `components/charts/*`, `components/metrics/stress/*`, `components/metrics/activity/activity-summary.tsx` |
| 7 | `metricsDataSource` | Xuất từ `load-metrics.ts`, `load-activity-detail.ts` dùng lại | `lib/metrics/*` |
| 8 | Khung xương Hôm nay | Thêm `Skeleton block h-42` (168) giữa thẻ khuyến nghị và lưới chỉ số | `components/today/today-skeleton.tsx` |
| 9 | Neo `#nang-luong` | `ScrollToHash` (client) trong `StressScreenBody`: cuộn sau khi nội dung hiện, `auto` khi `prefers-reduced-motion` | `components/metrics/frame/scroll-to-hash.tsx` |
| 10 | Fixture xu hướng | `stressEnergyTrendFixtures` (sáu mã × 7/30/90 ngày, ngày cuối đúng số màn: 38, 12, 32, 94, 29, 92; nền 25–37 chỉ cho `stress.self_avg`) nối vào `trendFixtures`; `trendSteps90Fixture` kết thúc 8.432 | `packages/contracts/src/fixtures/metrics.ts` |

Manual test cập nhật: 87 (06, 13, 14), 100 (11–14), 107 (07, 15, 23–25), 235 (06, 09, 10), `chi-so-index` (05). Test case mới là `it.todo` tiếng Việt.

## Kiểm tra

- `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint` (0 lỗi, 1 cảnh báo có sẵn ở `garmin-key-form.tsx`), `pnpm typecheck`, `pnpm test`, `contracts:probe` (65 ca), `metric-dictionary.mjs --check` (196 mã): xanh sau khi merge `feat/e5-metrics`.
- Chromium headless, web mock cổng 4955 (đăng nhập giả bằng `localStorage kinetiq.mockAuth`), 402×874 và 430×932, 12 URL (`/`, `/?ngay=2026-12-10`, `/chi-so`, sáu màn có và không `?ngay=2026-12-01`, `/chi-so/hoat-dong/act-20261201-0612`): `scrollWidth = clientWidth`, 0 vùng chạm < 44, 0 lỗi console, 0 request ra ngoài localhost.
- Cụ thể: ngủ trưa `25p` + `12:40–13:05 · 25p`, ngày không dữ liệu `Không có dữ liệu`; href thẻ Năng lượng `/chi-so/stress?ngay=2026-12-10#nang-luong`; `‹ Chỉ số` có outline 2px khi Tab; hàng tiêu đề Stress và Sinh hoạt cao 44, nhãn một dòng cao 18; dòng đọc `Trung bình ngày 01/12 · cao nhất 93 · khi ngủ 12`; sáu thẻ xu hướng có số; vòng buổi tập `Strain buổi tập 8,9 trên 21, mức Nhẹ.`; mở thẳng hay bấm từ Hôm nay tới `#nang-luong` thì đỉnh mục ở y = 52 (dưới đầu trang), cả khi `reducedMotion`.
- Chưa kiểm bằng mắt: khung xương Hôm nay khi mạng chậm, nhãn `Thiết bị không hỗ trợ` của vùng công suất (mock không có ca), chế độ api.
- Ảnh ở `scratchpad/fepolish-mt/shots/`, không commit. Tiến trình: `next dev` cổng 4955 (PID 42077 rồi khởi động lại) đã dừng, cổng trống, Chromium đã thoát.

## Lệch và ghi chú

- Ngủ trưa `ok` bằng 0 nay hiện `0p` (theo điều phối), khác bản thiết kế cũ ghi `—`; đã sửa `metrics-sleep.md` §2.3.
- Mock của `stress.self_avg` có `baseline` (theo thiết kế §8). API hiện chỉ trả nền cho ba mã trong `TREND_BASELINE_KEYS`, nên chế độ api không có dải nền cho Căng thẳng; cần quyết định nếu muốn đồng nhất.
- `MiniRing` `detail` được thêm theo yêu cầu "dòng phụ" nhưng chưa có nơi dùng.
- Nhãn gọn chọn theo độ dài tiêu đề (> 12 ký tự), không đo bề rộng thật.

## Câu hỏi còn mở

- Có thêm dải nền Căng thẳng cho API (đưa `stress.self_avg` vào `TREND_BASELINE_KEYS`) không?
