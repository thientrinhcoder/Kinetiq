---
phase: 2
title: "Thư viện biểu đồ, API theo màn, lưu Căng thẳng và Năng lượng, thiết kế màn"
status: completed
priority: P0
effort: "5 luồng song song"
dependencies: [1]
---

# Phase 2: Thư viện biểu đồ, API theo màn, lưu Căng thẳng và Năng lượng, thiết kế màn

## `fe-charts` (#107 P0)

Agent `fullstack-developer`, skill `ak:frontend-development` và `ak:frontend-design`. Theo
`docs/design/charts.md`: `apps/web/src/components/charts/` gồm `trend-chart.tsx`, `day-curve.tsx`,
`stage-bars.tsx`, `hr-zone-bars.tsx`, `range-switch.tsx`, `mini-ring.tsx` (dựa `ScoreRing`), hàm toạ độ
thuần trong `chart-geometry.ts`. SVG, không thư viện mới; server component khi không cần tương tác;
`role="img"` và `aria-label` tóm tắt; khoảng `null` cắt đường; tôn trọng `prefers-reduced-motion`.
`apps/web/src/lib/metrics/` loader dùng chung (chuyển cookie như `lib/today/load-today.ts`, mock đọc
fixture). Trang mẫu `/thu-bieu-do` hiện mọi thành phần với mọi biến thể (AC: trang mẫu và ảnh hai kích
thước). Test case `it.todo` cho hàm toạ độ và mô tả trình đọc màn hình.

- [x] Thành phần, trang mẫu, loader
- [x] `manual-tests/107-chart-library.md`

## `be-metrics-api` (#83, #82 phần API, #95 phần API)

Agent `fullstack-developer`, skill `ak:backend-development`. Module `apps/api/src/metrics/` và
`apps/api/src/activities/` theo mẫu `today` (mọi truy cập qua `UserContextService.run`, zod từ
`@kinetiq/contracts`, kiểm phản hồi bằng schema trước khi trả):

- `GET /api/metrics/catalog`, `GET /api/metrics/:screen?date=`, `GET /api/metrics/trend?metric=&range=&end=`
  (một truy vấn tổng hợp theo ngày, `null` cho ngày thiếu), `GET /api/activities/:id` (404 tiếng Việt khi
  không phải của người dùng). Mỗi mã có `status` `ok|no_data|unsupported` theo catalog và dữ liệu thật.
  Màn Hồi phục kèm dải nền và lịch sử cảnh báo (#95); màn Strain kèm ACWR chỉ khi đủ 28 ngày (AC #91).
- Ngày sai dạng hoặc tương lai trả 400 tiếng Việt như `GET /api/today`.
- Sinh lại `apps/api/openapi.json`; mở rộng `isolation-check` cho route mới (người B không đọc được của A).
- Test case `it.todo`.

- [x] Route, isolation, OpenAPI
- [x] `manual-tests/83-metrics-api.md`, `manual-tests/95-baseline-deviation.md`

## `be-derived` (#224, #225)

Agent `fullstack-developer`, skill `ak:backend-development` và `ak:databases`. Sao lưu database luồng
trước migration.

- Migration `0015_derived_days.sql`: bảng `derived_days` (xem quyết định trong plan), RLS, `rls:check`.
- Worker: job `recompute-derived` xếp sau `recompute-scores` (cùng ngày thay đổi); Căng thẳng tính lại
  các ngày đổi, Năng lượng tính lại từ ngày sớm nhất đổi tới hôm nay; nền 28 ngày của `stress.avg`.
  Script `derived:recompute -- --user --from` cho dev và spike.
- `packages/scoring/src/recommend/`: luật thở §10.6 (avg hôm qua ≥ μ+1σ hoặc tỷ lệ dải cao ≥ μ+1σ →
  thở chậm 5 phút vào khung 1 giờ có Căng thẳng TB cao nhất 7 ngày trong 08:00–20:00; chưa đủ 7 ngày thì
  `15:00`), Năng lượng 14:00 < 30 → nghỉ 10–20 phút. Thêm vào `facts`, không đổi thứ tự ưu tiên §10.1.
- Test case `it.todo`; ca dữ liệu về muộn (AC #224).

- [x] Migration, job, luật, script
- [x] `manual-tests/224-stress-storage.md`, `manual-tests/225-breathing-rule.md`

## `ds-screens-a` (#86, #90, #96) và `ds-screens-b` (#99, #227, #234)

Agent `ui-ux-designer`, skill `ak:frontend-design`. Mỗi màn một tệp `docs/design/metrics-<màn>.md`:
thứ tự khối, thành phần biểu đồ dùng, chữ tiếng Việt chính xác, trạng thái (đầy đủ, đang học, thiếu dữ
liệu, không hỗ trợ, lỗi, đang tải), phép tính chiều cao màn đầu ở 402×874.

- `metrics-sleep.md` (#86): ca mẫu 23:30–06:10, cột giai đoạn, nhu cầu, nợ ngủ, hiệu suất, độ đều, ngủ
  trưa, nhịp thở, SpO2, giờ nên đi ngủ.
- `metrics-strain.md` (#90): Strain ngày và từng buổi, Strain mục tiêu, tải 7/28 (ẩn khi chưa đủ 28
  ngày), danh sách hoạt động, chi tiết hoạt động (lap, `Vùng 2 · 32p`, bài sức mạnh, ô `Chưa hỗ trợ bản đồ`).
- `metrics-recovery.md` (#96): HRV, nhịp nghỉ, nhịp thở với dải nền, Body Battery, thẻ cảnh báo theo
  lời văn #94, `Nhiệt độ da` và `Training Readiness` là `Thiết bị không hỗ trợ`.
- `metrics-stress-energy.md` (#99, #227, #234): đường Căng thẳng 24 giờ, bốn dải + vận động + không đo,
  `Ước tính từ nhịp tim`, `Thiếu dữ liệu đeo`, số Garmin đối chiếu; phần Năng lượng (mức hiện tại, nạp,
  rút, Body Battery); thẻ Năng lượng trên Hôm nay (vị trí trong `today-screen.md`, `Cập nhật lúc 14:02`).
- `metrics-fitness.md`, `metrics-body.md` (#99): VO2 max, tuổi thể lực, các trường không hỗ trợ; bước
  `8.432 bước`, tầng, calo, cân nặng, lớp chu kỳ.

- [x] Sáu tệp thiết kế
- [x] `manual-tests/86-…`, `90-…`, `96-…`, `99-…`, `227-…`, `234-…` (ca chụp hai kích thước)

## Cổng chất lượng của đợt

Merge, bốn lệnh, `rls:check`, `isolation-check` trên database `kinetiq_e5_api`; `code-reviewer` đọc diff.
