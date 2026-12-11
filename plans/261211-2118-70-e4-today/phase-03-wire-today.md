---
phase: 3
title: "Ghép màn với API thật"
status: in-progress
priority: P0
effort: "1 luồng"
dependencies: [2]
---

# Phase 3: Ghép màn Hôm nay với API thật

## `fe-wire`

- Lấp các `data-slot` của `page.tsx` bằng component của `fe-cards`; bỏ trang mẫu `/mau/hom-nay` nếu
  không còn dùng cho QA (giữ nếu `qa-ui` cần chụp trạng thái khó dựng bằng dữ liệu thật, ghi lý do).
- `endpoints.today` bỏ ghi chú "API chưa có endpoint này"; `getToday({ date })` ở server chuyển cookie
  như `lib/scores/load-score-day.ts`; 401 chuyển về đăng nhập như các trang khác.
- `TodaySync` dùng `updatedAt` mới; sau khi đồng bộ xong làm mới trang.
- Đo LCP bằng Playwright theo quyết định trong [plan.md](./plan.md) trên bản `pnpm build` + `start`,
  database `kinetiq_e4_wire` đã seed 90 ngày; dưới 2 giây ở 402×874. Vượt thì tối ưu (không thêm thư
  viện), ghi số trước và sau.
- Test case `it.todo` cho trang (có dữ liệu, đang học, lỗi API, 401) và hàm đọc `?ngay=`.

- [x] Ghép component, đọc API thật, cookie (đọc API thật chưa chạy được, xem reports/fe-wire-report.md)
- [ ] LCP dưới 2 giây, số đo lưu `evidence/78/lcp-*.json` (chặn: chưa có thông tin đăng nhập Postgres cho database `kinetiq_e4_wire`)
- [x] Cập nhật `manual-tests/77-*.md`, `78-*.md` cho đường API thật
