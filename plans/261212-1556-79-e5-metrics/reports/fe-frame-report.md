# Báo cáo fe-frame: khung màn Chỉ số dùng chung

## Đã làm

- `apps/web/src/components/metrics/frame/`: `MetricsScreenFrame` (section `aria-labelledby`, liên kết `‹ Chỉ số`,
  hàng `h1` + bộ chọn ngày), `MetricsDateStepper` (liên kết `push` thật, mang `?khoang=`),
  `MetricsTrendsSection` (một `RangeSwitch` dính trong `RangeScope`), `MetricsDetailsSection`,
  `MetricsScreenLoading` (khung xương `LoadingState`, chữ ẩn `Đang tải <tên màn>…`),
  `MetricsScreenError` và `MetricsScreenSessionExpired` (tái dùng `TodayError`, `TodaySessionExpired`).
  `README.md` có mục "Cách dùng khung" (ví dụ import, bảng props).
- `apps/web/src/lib/metrics/screen-params.ts` (tệp mới) và dòng export thêm vào `index.ts`:
  `resolveScreenParams(pathname, searchParams, today)` và `screenHref(pathname, { date, today, range })`.
  Tái dùng `parseViewedDate` và `parseTrendRange`; không đọc đồng hồ.
- `apps/web/src/app/chi-so/giac-ngu/page.tsx` dùng khung với thân tạm "Đang xây".
- `it.todo` tiếng Việt: `screen-params.test.ts`, `metrics-screen-frame.test.ts`.

## Quyết định nhỏ

- `screenHref` bỏ `?khoang=` khi là 30 (mặc định) và bỏ `?ngay=` khi là hôm nay.
- Chuyển hướng ngày sai giữ `?khoang=` chỉ khi giá trị hợp lệ (7, 30, 90); `?khoang=14` bị bỏ.
- Không dựng trạng thái "chưa kết nối Garmin": §1.6 không có; ngoại tuyến do bộ chặn tuyến xử lý chung.
- Không có `loading.tsx` ở route; dùng `Suspense key={date}` (README ghi rõ) để khối đầu thật luôn hiện.

## Kiểm tra

- `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint` (0 lỗi, 1 cảnh báo sẵn có ở `garmin-key-form.tsx`),
  `pnpm typecheck`, `pnpm test`: xanh. (`typecheck` cần `build` trước vì `contracts` xuất ra `dist`.)
- Web chế độ mock, `next dev -p 4938` (PID đã dừng, cổng trống), Chromium Playwright có sẵn điều khiển bằng CDP
  (không có module Playwright trong repo), đăng nhập tài khoản giả:
  - 402×874 và 430×932: `scrollWidth = clientWidth` (không cuộn ngang); `‹ Chỉ số`, `‹`, `›` đều 44×44;
    nhãn dài nhất `Thứ Tư, 31/12/2025` vừa hàng.
  - `?ngay=2026-11-20&khoang=7`: bấm `‹` đi tới `?ngay=2026-11-19&khoang=7`; liên kết quay lại
    `/chi-so?ngay=2026-11-20&khoang=7`.
  - `?ngay=2099-01-01` về `/chi-so/giac-ngu`; kèm `&khoang=7` về `?khoang=7`; `?ngay=abc&khoang=14` về route gốc.
  - Ảnh để ở thư mục tạm của phiên, không commit.

## Câu hỏi còn mở

- `h1` ở y 122 là khi không có `--safe-top`; mốc 234/231 trong tài liệu chỉ kiểm được trên thiết bị có safe area.
