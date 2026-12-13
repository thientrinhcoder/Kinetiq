---
phase: 6
title: "Kiểm thử, tài liệu, rà soát"
status: completed
priority: P1
effort: "2h"
dependencies: [1, 2, 3, 4, 5]
---

# Phase 6: Kiểm thử, tài liệu, rà soát

## Goal
Toàn bộ thay đổi qua kiểm tra, tài liệu khớp hành vi mới, có một lượt review trước khi mở PR.

## Files to Create / Modify
- Modify: `docs/database-schema.md` (`body_measurements.source`, bỏ `profiles.weight_kg`).
- Modify: `docs/health-metrics-formula-spec.md`. Dòng `weight_kg` ở bảng nguồn và §10.5 nước ghi "lần cân mới nhất không sau ngày tính, Garmin hoặc nhập tay; trùng ngày lấy nhập tay". §15.2 BMI đã khớp.
- Create: `plans/reports/code-reviewer-261213-…-manual-body-measurements.md`.

## Tasks & Steps
1. Chạy `pnpm -r typecheck`, `pnpm -r test` và `pnpm lint`.
2. Review với `ak:code-review` (hoặc agent `code-reviewer`). Tập trung vào migration (mất dữ liệu, lùi lại), RLS, và cách gộp nguồn cùng ngày.
3. Đối chiếu từng mục trong tiêu chí nghiệm thu ở `plan.md`.

## Verification
- Các lệnh ở bước 1 đều qua. Báo cáo review không còn phát hiện nặng nào chưa xử lý.
