# Báo cáo luồng `fe-recovery-body` (#97, #101, #102, #104, trang `/chi-so`)

Nhánh `feat/e5-fe-recovery-body`. Không thêm dependency, không sửa contracts, frame, charts.

## Đã làm

- `/chi-so/hoi-phuc`: cảnh báo lệch nền (bốn mẫu câu đã duyệt, câu `illness` theo `signCount` và hôm nay hay ngày khác), thẻ tóm tắt, sáu xu hướng có dải nền, `Đêm qua` (HRV trong đêm theo khoảng ngủ của chuỗi, SpO2 theo giờ), nhịp tim cao bất thường, **lịch sử cảnh báo 90 ngày** (`alertHistory`), năm nhóm chi tiết, `Liên quan`. `baselineBands` dùng làm nền cho dòng so với nền ở thẻ tóm tắt khi mã không mang nền.
- `/chi-so/the-luc`: VO2 max, tuổi thể lực + lưới thành phần, vùng nhịp tim, năm mã không hỗ trợ. Tài khoản chỉ Cirqa: VO2 max thành khối `Thiết bị không hỗ trợ`, không gọi xu hướng.
- `/chi-so/sinh-hoat`: bảy thẻ Sinh hoạt (`8.432 bước`), giai đoạn chu kỳ (chỉ khi `cycle.phase` ok), bốn thẻ cân nặng, thành phần cơ thể khác, khối gộp khi chưa từng có số cân, Nước, hai mã không hỗ trợ. Lớp chu kỳ trên biểu đồ do `TrendChart` vẽ khi API trả `cycle`.
- `/chi-so`: sáu liên kết, giữ `?ngay=` `?khoang=`, bỏ `Sắp có`.
- Mock `alert`: `mock.ts` phần `METRIC_SCREEN_FIXTURES` thêm `alert` trả `recoveryScreenAlertFixture` (chỉ phần này, thêm import một dòng).
- Thêm tệp `lib/metrics/metric-values.ts` (+ test case). Test: chỉ `it.todo` tiếng Việt.
- Manual test: `manual-tests/{97,101,102,104}-*.md`, `chi-so-index.md`.

## Tệp chính

`apps/web/src/app/chi-so/{page.tsx,hoi-phuc,the-luc,sinh-hoat}`, `components/metrics/{recovery,fitness,body,cycle}/*`, `lib/metrics/metric-values.ts`. Bộ chọn khoảng, thẻ xu hướng riêng và khối không hỗ trợ dùng chung của Thể lực và Sinh hoạt nằm ở `components/metrics/fitness/`.

## Lệch so với thiết kế

- Mục `Lịch sử cảnh báo 90 ngày` (`data-slot="alert-history"`, giữa `Nhịp tim cao bất thường` và `Chi tiết`): thiết kế chưa có, tôi dựng theo contracts.
- Thể lực và Sinh hoạt dùng khung một hàng của frame (không phải bản hai hàng cũ trong `metrics-fitness.md`, `metrics-body.md`); bộ chọn khoảng dính ngay dưới hàng tiêu đề, không có `h2 Xu hướng`.
- Tuổi thể lực: thẻ biểu đồ và thẻ lưới là hai thẻ liền nhau, không lồng `Card` trong `Card`.
- Chú giải thêm (`Mục tiêu 8.000 bước`, `Calo nghỉ …`, câu VO2 max) là dòng chữ ngay dưới thẻ, vì `TrendChart` không có chỗ nhận chú giải.
- Khoảng nền `Garmin không cung cấp` có thêm câu mô tả nhóm.

## Việc cần luồng khác

1. **`fe-charts`, nghiêm trọng về lời chữ**: `isTrendLearning` coi mọi xu hướng `ok` mà `baseline = null` là đang học. API chỉ trả nền cho HRV, nhịp tim nghỉ, nhịp thở khi ngủ, nên ở chế độ api mọi thẻ còn lại (Hồi phục, SpO2, Body Battery, mọi thẻ Sinh hoạt, cân nặng, VO2 max, tuổi thể lực) hiện chip `Đang học cơ thể bạn (14/14 ngày)` và câu đọc `Đang học cơ thể bạn … chưa có dải nền`, VO2 max còn ẩn dòng số ngày thiếu. Gợi ý: chỉ coi là học khi `calibration?.stage === "learning"` hoặc mã thuộc nhóm có nền (`hrv.night_avg`, `hr.resting`, `sleep.resp_avg`, `recovery.score`). Mock không lộ lỗi vì fixture mang nền.
2. **`fe-charts`**: prop chú giải tuỳ chỉnh cho `TrendChart` (VO2 max thay dòng số ngày thiếu; mục tiêu bước, nước).
3. **contracts (fixture)**: `trendSteps90Fixture` không có `8.432` ở ngày cuối, mock không thấy AC `8.432 bước` qua biểu đồ; mock chỉ có ba xu hướng nên nhiều thẻ mock ra `Chưa có dữ liệu`.
4. Seed `seed:days` không sinh vùng nhịp tim: api ra `Chưa có vùng nhịp tim`.

## Kiểm tra

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` | exit 0 (lint còn 1 cảnh báo có sẵn ở `garmin-key-form.tsx`) |
| `node docs/design/metric-dictionary.mjs --check` | `KHỚP 196 mã` |
| Chromium headless 402×874, 430×932, DPR 3, 4 trang api + 11 URL mock | `scrollWidth = clientWidth` mọi ca; không phần tử bấm được dưới 44; 0 lỗi console (trừ 2 prefetch 404 tới `/chi-so/strain`, `/chi-so/stress` chưa có trên nhánh); 0 request ngoài localhost; `h1` đúng |

Chưa chạy: chạm biểu đồ, ca `illness` bằng SQL, dừng API để xem lỗi, tương phản, VoiceOver (ghi trong từng manual test).

## Tiến trình nền

`pnpm start` API (PID 22962, cổng 4925), `next start` (PID 24247, cổng 4936), `next dev` mock cổng 4936: đã dừng, cổng trống. Database `kinetiq_e5_ferb` còn trên `kinetiq-postgres:5433` (seed 90 ngày). Tệp tạm ở `/private/tmp/claude-501/s/456787442818/scratchpad/ferb-mt/` (đã chuyển `install.log` vào đó).

## Câu hỏi còn mở

- Có chấp nhận mục `Lịch sử cảnh báo 90 ngày` như đã dựng không, hay `ds-screens-a` bổ sung thiết kế?
