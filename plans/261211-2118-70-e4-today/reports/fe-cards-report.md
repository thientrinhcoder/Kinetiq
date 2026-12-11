# Báo cáo fe-cards

Trạng thái: hoàn tất phần dựng và kiểm tra; ghép vào `page.tsx` thuộc `fe-wire`.

## Đã làm

- `apps/web/src/components/today/`: `recommendation-card.tsx`, `metric-grid.tsx`, `activity-list.tsx`,
  `journal-button.tsx`, cùng hàm thuần `today-format.ts` (ô chỉ số, hoạt động, thời lượng đọc thành lời) và
  `recommendation-alert.ts` (mẫu câu cảnh báo §9 từ `facts.alerts`).
- Dùng lại `MetricTile`, `Card`, `Badge`/`RecoveryBadge`, `ListGroup`/`ListRow`, `SectionHeader`,
  `buttonVariants`, `formatNumber/formatDelta/formatDuration/formatRange/formatTime`, `activityTypeLabel`.
  Chỉ thiếu định dạng chênh lệch thời lượng (`+12p`, `−1g05p`) nên thêm `formatDurationDelta` trong `today-format.ts`.
- Cảnh báo: đoạn "dưới nền 61 ms" chỉ thêm khi có `baseline` (đọc hẹp `"baseline" in alert && typeof alert.baseline === "number"`),
  biên dịch được trước khi lane khác thêm trường.
- Biểu tượng lucide 1.83.0 đã kiểm tra tồn tại: Dumbbell, BatteryCharging, BedDouble, Utensils, TriangleAlert,
  CircleAlert, CalendarClock, CircleSlash, Footprints, Mountain, Bike, Waves, PersonStanding, Timer, Watch, NotebookPen.
- Trang mẫu `app/mau/hom-nay/page.tsx`: `?mau=ready|learning|provisional|alert` cộng `alert-baseline`,
  `alert-no-baseline`, `alert-multi`, `no-activities`, `insufficient` (dẫn xuất từ fixture trong chính trang mẫu).
- Test: chỉ `it.todo` tiếng Việt cạnh mã, đúng chính sách (không có thân test).
- Tài liệu: `manual-tests/78-recommendation-metrics-activities.md` (có ca LCP giữ chỗ MT-78-12); ảnh
  `evidence/78/dev-<mẫu>-402x874.png` và `-430x932.png` (18 ảnh).

## Kiểm tra

- `pnpm install`, `pnpm build`, `pnpm lint` (0 lỗi, 1 cảnh báo cũ ở `garmin-key-form.tsx`), `pnpm typecheck`, `pnpm test`
  (38 đạt, 1911 todo) đều chạy được.
- Playwright (cài `playwright-core` ở thư mục tạm ngoài repo, dùng Chromium sẵn có): 9 mẫu × 2 cỡ, không cuộn
  ngang, không `role="alert"`, mọi vùng chạm của ô chỉ số và nút Ghi nhật ký ≥ 44×44.

## Lưu ý cho luồng khác

- Fixture `todayReadyFixture`, `todayAlertFixture` có chữ "Strain mục tiêu …" nằm sẵn trong `items[].text` của dòng
  tập luyện, nên thẻ hiện hai lần (chữ dòng và dòng Strain mục tiêu dựng từ `targetStrain`). Đặc tả §3.3 nói chữ
  dòng là nguyên văn và Strain mục tiêu là dòng riêng; `be-recommend` nên bỏ phần đó khỏi `text`, hoặc fixture nên sửa.
- `MetricTile` ở trạng thái `learning` hiện cả thanh tiến độ lẫn chip "Đang học cơ thể bạn (5/14 ngày)" trên cả bốn ô
  (hành vi có sẵn của `CalibrationNotes`); đặc tả §4 mong chỉ thanh tiến độ. Chưa sửa vì `components/score/*` ngoài phạm vi.
- `/mau/*` yêu cầu đăng nhập (route guard chỉ mở `/thu-*`); đã đăng nhập bằng Admin mock khi chụp.
- Cổng 4833 dùng chung với lane khác; một lần máy chủ dev bị dừng giữa chừng, đã khởi động lại và dừng sau khi chụp.
