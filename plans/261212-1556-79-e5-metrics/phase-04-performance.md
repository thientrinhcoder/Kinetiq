---
phase: 4
title: "Hiệu năng 90 ngày"
status: completed
priority: P1
effort: "1 luồng"
dependencies: [3]
---

# Phase 4: Hiệu năng 90 ngày (#108)

Agent `tester`, skill `ak:web-testing`. Database `kinetiq_e5_perf`, seed 90 ngày
(`seed:days -- --days 90`), `scores:recompute`, `derived:recompute`. Bản `pnpm build` chạy `start`.

- Playwright WebKit giả lập iPhone (402×874, DPR 3, touch), Fast 4G (1,6 Mb/s, 150 ms), CPU chậm 4× (đo
  thêm bằng Chromium nếu WebKit không hỗ trợ giới hạn CPU, ghi rõ). Đo cho bảy màn và trang mẫu
  biểu đồ: LCP, thời điểm biểu đồ 90 ngày vẽ xong, thời gian đổi 7 → 90 ngày, khung hình dài khi chạm cột.
  Mục tiêu: mỗi màn tải dưới 2 giây; không khung hình nào dài hơn 50 ms khi tương tác.
- API: p95 mỗi route `metrics` với 90 ngày, `EXPLAIN ANALYZE` truy vấn trend; mỗi truy vấn dưới 500 ms.
- Script đo đặt ở `tools/perf/metrics-screens.mjs` (theo mẫu `today-p95.mjs`).
- Vượt ngưỡng: ghi luồng sở hữu và nguyên nhân; điều phối giao sửa, đo lại.

- [x] Số đo, `evidence/108/` (đạt một phần: tải tới khi sẵn sàng 2,05–2,16 s vượt ngưỡng 2 s; sửa để sau E5)
- [x] `manual-tests/108-chart-performance.md` (gồm ca iPhone thật để chủ dự án chạy)
