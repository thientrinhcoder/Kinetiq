---
phase: 2
title: "API Hôm nay, giao diện bằng fixture"
status: todo
priority: P0
effort: "3 luồng song song"
dependencies: [1]
---

# Phase 2: API Hôm nay và giao diện bằng fixture

## `be-today` (#72)

`TodayModule` trong `apps/api/src/today/`: `GET /api/today?date=` theo `TodayResponseSchema`. Hàm tóm
tắt ngày dùng chung `buildTodaySummary(tx, userId, date)` (để Telegram ở E7 dùng lại) trong
`withUserContext`, một transaction:

- Điểm: dùng lại `pickAlgoVersion`, `calibrationFor`, `scoreDayFromRows` của `apps/api/src/scores`
  (tách phần dùng chung nếu cần, không chép); làm tròn rồi xếp dải.
- Bốn ô chỉ số: `daily_metrics` (HRV, nhịp nghỉ, bước) và `sleeps.asleep_seconds` của ngày D; chênh nền
  so với trung bình 28 ngày trước D, `null` khi dưới 14 ngày.
- Hoạt động: theo quyết định trong [plan.md](./plan.md).
- Đầu vào luật: điểm và thành phần 3 ngày gần nhất (z HRV, nhịp nghỉ, nhịp thở), Strain 7 ngày,
  `load`, `target`, nhu cầu và nợ ngủ, độ đều, giờ nên đi ngủ, cân nặng, giờ vận động, môn tập nhiều
  nhất 28 ngày; gọi `recommend()`.
- `updatedAt` theo quyết định trong [plan.md](./plan.md).
- Lỗi: ngày sai dạng hoặc tương lai 400 tiếng Việt (dùng lại `ScoreDatePipe` nếu khớp).

Seed và đo: `packages/db/src/scripts/seed-days.ts` (`seed:days --email --days 90 --seed`) ghi
`daily_metrics`, `sleeps`, `activities` xác định theo hạt giống cho database dev/QA, sau đó chạy
`scores:recompute`; `tools/perf/today-p95.mjs` (`--url --cookie-file --requests 500 --concurrency 10`)
in p50/p95/p99. Biến `KINETIQ_RATE_LIMIT_PER_MIN` (mặc định 60) cho máy đo. EXPLAIN các truy vấn trên
90 ngày, lưu `.txt`; chỉ thêm migration 0013 chỉ mục khi kế hoạch truy vấn là quét tuần tự và p95 vượt.

Test: test chạy thật cho phần thuần (chọn hoạt động, chênh nền, làm tròn, `updatedAt`); `it.todo` cho
controller (thường, ngày tương lai, chưa đăng nhập 401, người A không đọc được người B).

- [ ] `GET /api/today`, hàm tóm tắt dùng chung
- [ ] Seed 90 ngày, script p95, EXPLAIN
- [ ] `manual-tests/72-today-api.md` (gồm ca p95 và cách ly hai người)

## `fe-rings` (#77)

Sở hữu `apps/web/src/app/page.tsx` và `components/today/date-stepper.tsx`, `score-row.tsx`. Bố cục
trang theo `docs/design/today-screen.md` với vùng giữ chỗ có `data-slot` cho khuyến nghị, chỉ số, hoạt
động, nhật ký (`fe-cards` lấp ở đợt 3). Bộ chọn ngày đọc `?ngay=`, liên kết `‹ ›`, nhãn `Hôm nay`,
`Hôm qua`, `Thứ Ba, 09/12`; ba vòng dùng `ScoreRing` `md` theo `score-bands`. Hàm thuần
`ringLabel(kind, value)` có test chạy thật cho biên 0, 33, 34, 66, 67, 100 (đúng màu và nhãn
`Cần nghỉ ngơi`, `Hồi phục vừa`, `Hồi phục tốt`), Giấc ngủ 69/70/84/85, Strain 5,9/6/9,9/10/13,9/14/17,9/18.
Chạy bằng fixture (`NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock`, kịch bản `ready`, `learning`, thêm
`provisional`, `alert`).

- [ ] Bộ chọn ngày, hàng ba vòng, test biên
- [ ] `manual-tests/77-date-and-rings.md` (ảnh 402×874, 430×932)

## `fe-cards` (#78)

Tạo `components/today/recommendation-card.tsx`, `metric-grid.tsx`, `activity-list.tsx`,
`journal-button.tsx` theo `today-screen.md`, nhận đúng kiểu từ `TodayResponse`. Trang mẫu
`app/mau/hom-nay/page.tsx` dựng bốn component từ bốn fixture (`?mau=ready|learning|provisional|alert`)
để chụp ảnh trước khi ghép. Hàm định dạng thuần (`formatDuration` `7g12p`, `45p`; số `8.432`; chênh
`+4 ms`) có test chạy thật; dùng lại hàm sẵn có nếu đã có ở `lib/`. Không sửa `page.tsx`.

- [ ] Bốn component, trang mẫu, test định dạng
- [ ] `manual-tests/78-recommendation-metrics-activities.md` (ảnh, vùng chạm, trình đọc màn hình)
