# Báo cáo luồng `fe-stress-energy` (#100, #228, #235)

Nhánh `feat/e5-fe-stress-energy`. Không thêm thư viện, không sửa frame, charts, contracts, `lib/metrics`.

## Đã làm

- `/chi-so/stress` (`app/chi-so/stress/page.tsx`, `components/metrics/stress/*`): dùng `MetricsScreenFrame`, sáu khối theo
  `metrics-stress-energy.md`: Căng thẳng 24 giờ (`DayCurve` kind stress, `h2`), số Garmin đối chiếu, Năng lượng
  (`DayCurve` kind energy, neo `#nang-luong`), bảng đối chiếu Body Battery, sự kiện Body Battery (ẩn khi rỗng),
  Xu hướng 6 thẻ (mỗi thẻ `Suspense` riêng, lỗi một thẻ không làm hỏng thẻ khác). `?kich-ban=` được đọc (chỉ mock).
- Ngày trống dùng đối tượng rỗng (`avg`/`current` null) để biểu đồ hiện trạng thái trống; ô thiếu là `—`, không `0`.
- `components/today/energy-card.tsx` gắn vào `(today)/page.tsx` sau thẻ khuyến nghị: vòng, ba số, Body Battery,
  `Cập nhật lúc HH:MM` (thêm `, dd/mm` khi mốc khác ngày xem), ngày cũ `Số cuối ngày dd/mm`, trạng thái
  `Chưa có Năng lượng` khi `energy` vắng hoặc null. Câu đọc theo `today-screen.md` mục 10.4.
- `it.todo` tiếng Việt: `stress-format.test.ts`, `stress-screen.test.ts`, `energy-card.test.ts`.
- Manual test: `manual-tests/100-stress-screen.md`, `228-stress-curve.md`, `235-energy-card.md`.

## Kiểm tra

`pnpm install --frozen-lockfile`, `build`, `lint`, `typecheck`, `test` (web 63 passed, 2.358 todo), `node docs/design/metric-dictionary.mjs --check` (KHỚP 196 mã): đều xanh.

Chromium headless (CDP tự viết, không cài gói), 402×874 và 430×932:

| Ca | Kết quả |
|---|---|
| Mock `ready`, `?ngay=2026-12-01` | Không cuộn ngang, không vùng chạm < 44, 0 lỗi console, 0 request ngoài; sáu khối đúng thứ tự |
| Mock `learning`, `stress-low-wear`, `no-data` | Chip `Đang học cơ thể bạn (4/14 ngày)`, `Thiếu dữ liệu đeo` + `Độ phủ dữ liệu đeo 48%`, trạng thái trống; Hôm nay giữ nguyên |
| Hôm nay mock `ready`, `learning` | Thẻ cao 170/176, `aria-label` đúng mẫu, không cuộn ngang |
| Bấm thẻ Năng lượng | Tới `/chi-so/stress#nang-luong`, khối cách đầu trang đúng `--header-total` |
| Api (`kinetiq_e5_fese`, đồng bộ 16/10–14/11 từ garmin-fake, `derived:recompute`), `?ngay=2026-11-12&khoang=7`, `?ngay=2026-11-14`, ngày hôm nay | Số thật, xu hướng 6 thẻ, ngày thiếu đeo hiện cảnh báo, hôm nay không có dữ liệu hiện trạng thái trống; Hôm nay hiện `Chưa có Năng lượng` vì API nhánh này chưa trả `energy` |

Tiến trình đã dừng: garmin-fake cổng 4948 (PID 20860), api 4926 (27082), web 4937 (27109 và bản mock 17201), worker (21654); cổng trống.

## Lệch so với thiết kế

- Chữ cuối thẻ (câu giải thích, `Độ phủ…`, `Cập nhật lúc …` của Năng lượng) nằm trong cùng nền với thẻ biểu đồ nhưng là phần tử riêng, vì `DayCurve` không có chỗ cho chữ cuối thẻ.
- `Ước tính từ nhịp tim` ở thẻ xu hướng là chữ phủ tuyệt đối bên phải tiêu đề, vì `TrendChart` không có `aside`.
- Không có `scroll-behavior: smooth` cho neo; tải trực tiếp URL có `#nang-luong` không tự cuộn vì khối nằm trong `Suspense` (đi từ thẻ Hôm nay thì đúng).
- Chưa có khung xương thẻ Năng lượng ở `today-skeleton.tsx` (tệp không thuộc luồng).

## Việc cần luồng khác

| Việc | Luồng |
|---|---|
| `DayCurve`: slot/prop chữ cuối thẻ và `aside` cho Năng lượng; dòng đọc số Căng thẳng thiếu `khi ngủ 12` và ngày cũ ghi `Trung bình cả ngày` thay `Trung bình ngày 01/12`; chữ trống của Năng lượng đúng thiết kế (`Chưa có Năng lượng hôm nay`) | fe-charts |
| `TrendChart`: prop `aside`; chú giải `Số của Garmin, để đối chiếu`; `Chưa tới giờ đi ngủ`; chip `Đang hiệu chỉnh` cho Năng lượng | fe-charts |
| Fixture xu hướng cho 6 mã stress/energy (mock hiện chỉ có HRV, nhịp tim nghỉ, bước nên 6 thẻ ở mock hiện `Chưa có dữ liệu`) | contracts |
| Nhãn ngày của bộ chọn ngày xuống 3 dòng ở 402 khi tiêu đề dài `Stress và năng lượng` | fe-frame |
| Khung xương thẻ Năng lượng (`Skeleton h-42`) ở `today-skeleton.tsx` | fe-today |

## Sự cố ghi chú

Ban đầu tôi ghi `fake.log`, `fake.pid` ở gốc thư mục tạm dùng chung (có thể ghi đè tệp của luồng khác) trước khi nhận yêu cầu dùng `fese-mt/`; sau đó mọi tệp tạm nằm trong `fese-mt/`. Tôi cũng đã dùng nhầm thư mục con `fese/` trong vài phút và đã chuyển hết sang `fese-mt/`.
