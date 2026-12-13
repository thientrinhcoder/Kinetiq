---
phase: 3
title: "Các màn Chỉ số, thẻ Năng lượng, Hôm nay, spike"
status: completed
priority: P1
effort: "4 luồng song song"
dependencies: [2]
---

# Phase 3: Các màn Chỉ số, thẻ Năng lượng, Hôm nay, spike

Mọi luồng FE dùng agent `fullstack-developer`, skill `ak:frontend-development`, đọc tệp thiết kế của màn
mình, dùng `components/charts/*` và `lib/metrics/*`, chạy được ở cả `mock` và `api`. Định dạng qua
`@/lib/format`. Test case `it.todo` cho hàm định dạng và mô tả trình đọc màn hình của mỗi màn.

## `fe-sleep-strain` (#87, #91, #92)

`/chi-so/giac-ngu`, `/chi-so/strain`, `/chi-so/hoat-dong/[id]`. Bộ chọn ngày như Hôm nay, bộ chọn
7/30/90 trong URL (`?khoang=30`). Tải 7/28 chỉ khi đủ 28 ngày; chi tiết hoạt động có lap, vùng nhịp
tim, bài sức mạnh, ô `Chưa hỗ trợ bản đồ`; không request nào chứa toạ độ.

- [x] Ba màn
- [x] `manual-tests/87-sleep-screen.md` (gồm bảng đối chiếu với `raw_payloads` 3 ngày và ca để chủ dự án
      so với Garmin Connect), `91-strain-screen.md`, `92-activity-detail.md`

## `fe-recovery-body` (#97, #101, #102, #104, trang `/chi-so`)

`/chi-so/hoi-phuc` (ngày thiếu để trống, dải nền, thẻ cảnh báo), `/chi-so/the-luc` (tài khoản Cirqa
thấy `Thiết bị không hỗ trợ` đúng trường), `/chi-so/sinh-hoat` (`8.432 bước`), lớp chu kỳ trên biểu đồ
xu hướng (chỉ khi có dữ liệu chu kỳ). Trang `/chi-so` thay các dòng `Sắp có` bằng liên kết sáu màn.

- [x] Ba màn, lớp chu kỳ, trang mục lục
- [x] `manual-tests/97-recovery-screen.md`, `101-fitness-screen.md`, `102-body-screen.md`,
      `104-cycle-layer.md`

## `fe-stress-energy` (#100, #228, #235)

`/chi-so/stress`: đường Căng thẳng 24 giờ, khoảng không đeo và vận động khác màu bốn dải, thời gian theo
dải, số Garmin đối chiếu, phần Năng lượng. `components/today/energy-card.tsx` gắn vào `(today)/page.tsx`
theo `today-screen.md`, đọc `energy` của `GET /api/today`, `Cập nhật lúc 14:02`.

- [x] Màn Stress và năng lượng, thẻ Năng lượng
- [x] `manual-tests/100-stress-screen.md`, `228-stress-curve.md`, `235-energy-card.md`

## `be-today-spikes` (#233, #226, #232)

Agent `fullstack-developer`, skill `ak:backend-development`.

- #233: `GET /api/today` thêm `energy` và `stressYesterday` đọc `derived_days`; `facts` có căng thẳng
  và năng lượng; công cụ đọc cho trợ lý `getStressEnergy(date)` trong `packages/scoring` hoặc API (chỉ
  `facts`, E8 viết lời); tin sáng lấy cùng hàm tóm tắt. Sinh lại OpenAPI.
- #226, #232: sao lưu rồi tạo `kinetiq_e5_real` bằng `CREATE DATABASE … TEMPLATE kinetiq_e3_real`, chạy
  `renormalize` (không gọi Garmin) và `derived:recompute`, tính chỉ tiêu §12.3 (Spearman Căng thẳng ↔
  `stress.avg` Garmin ≥ 0,60; chênh dải cao ≤ 10 điểm %; Spearman Năng lượng lúc dậy ↔ Body Battery cao
  nhất ≥ 0,60; lúc đi ngủ ↔ thấp nhất ≥ 0,50). Báo cáo `docs/spikes/stress-energy-calibration-30d.md`
  chỉ số tổng hợp, kèm đề xuất tham số nếu không đạt; **không đổi tham số**. Nếu `raw_payloads` thiếu
  endpoint mới (`daily-stress`, `body-battery`) thì dùng số ngày đã có trong `daily_metrics` và ghi rõ.

- [x] #233, OpenAPI
- [x] Báo cáo spike
- [x] `manual-tests/233-today-stress-energy.md`, `226-stress-spike.md`, `232-energy-spike.md`

## Cổng chất lượng của đợt

Merge, bốn lệnh; `code-reviewer` đọc diff; điều phối mở web ở chế độ `api` trên database có seed, mở
từng màn một lần trước khi sang đợt 4.
