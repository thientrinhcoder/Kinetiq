---
phase: 9
title: "Hợp nhất, manual test, evidence, rà soát"
status: completed
priority: P1
effort: "1 ngày"
dependencies: [2, 3, 4, 5, 6, 7, 8]
---

# Phase 9: Hợp nhất và kiểm thử

## Steps
1. Gộp mọi nhánh vào `feat/e8-recommendations`, rồi chạy `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`,
   `pnpm --filter @kinetiq/api isolation:check`.
2. Sao lưu DB thật:
   `docker exec kinetiq-postgres pg_dump -U postgres -Fc kinetiq > data/db-backups/kinetiq-261215-pre-0023.dump`.
   Chạy migration 0023 trên DB `kinetiq`. Khởi động API và web từ worktree tích hợp với env của checkout chính (API 5212, web 5312),
   hoặc dừng tiến trình đang giữ 4111/4211 nếu chính điều phối đã bật.
3. Agent QA API chạy mọi ca `MT-E8-API-*` và `MT-E8-DB-*` của phase 1, 3, 4, 5, 6 với tài khoản admin có dữ liệu thật.
   - Mỗi ca lưu `evidence/api/MT-E8-API-xx.json` gồm `request` (method, path, query, body; cookie thay bằng `[redacted]`),
     `response` (status, body), `expected`, `result` (`pass`, `fail` hoặc `deferred`).
   - Ca hồ sơ an toàn sửa hồ sơ của admin, nên cuối buổi phải trả về trạng thái trống.
   - Giờ server cho ca khung giờ: dùng tham số `window` cho khung đã qua; ca ranh giới chứng minh bằng unit test, kèm ghi giờ server
     lúc chạy.
4. Agent QA UI chạy Playwright ở 402×874 và 430×932, `deviceScaleFactor: 2`, giả giờ bằng `page.clock`, chạy mọi ca
   `MT-E8-UI-*`. Ảnh lưu ở `evidence/ui/MT-E8-UI-xx-<kích thước>.png`.
5. Viết báo cáo `plans/reports/qa-api-261215-e8-manual-test.md`, `qa-ui-261215-e8-manual-test.md`. Rà soát code bằng `code-reviewer`
   và ghi kết quả vào `plans/reports/code-reviewer-261215-e8.md`. Sửa lỗi rồi chạy lại các ca hỏng.
6. Dọn dữ liệu thử trên DB thật. Cập nhật plan, issue (#151–#162) và đóng ticket đã đạt khi chủ dự án đồng ý.

## Tiêu chí xong
- Mọi ca `pass`, trừ `MT-E8-API-09` (Claude thật) được ghi `deferred`.
- Có đủ evidence API và ảnh UI. Cổng CI xanh.
