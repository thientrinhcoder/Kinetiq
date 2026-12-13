---
phase: 3
title: "Cân nặng cho công thức"
status: completed
priority: P1
effort: "4h"
dependencies: [2]
---

# Phase 3: Cân nặng cho công thức

## Goal
Nước gợi ý và Strain dùng cân nặng mới nhất không sau ngày được tính, lấy từ cả hai nguồn, thay cho `profiles.weight_kg`.

## Files to Create / Modify
- Create: `packages/db/src/queries/latest-weight.ts` hoặc đặt cạnh schema. Chứa truy vấn dùng chung `latestWeightKgOnOrBefore(tx, userId, date)` và `weightSeries(tx, userId, from, to)`, theo cùng quy tắc `manual` thắng khi trùng ngày. API và worker cùng dùng.
- Modify: `apps/api/src/today/today-reads.ts` (`readWeightKg(tx, userId, date)`) và `build-today-summary.ts`.
- Modify: `apps/worker/src/scores/score-store.ts`. Bỏ `weightKg` khỏi phần select `profiles` và đọc chuỗi cân nặng.
- Modify: `packages/scoring/src/score-day.ts`, `strain-load-series.ts` và `training-status-day.ts`. `bodyWeightKg` lấy theo từng ngày, có thể là `bodyWeightKgOn(date)` hoặc một mảng `{ date, kg }` mà scoring chọn số mới nhất ≤ ngày.
- Modify: `apps/worker/src/sync/changed-days.ts`. Khi Garmin thêm hay đổi một lần cân ở ngày D, tính lại các ngày từ D tới hôm nay (tối đa 28 ngày), vì cân nặng ở D giờ ảnh hưởng mọi ngày sau D.

## Tasks & Steps
1. Viết test cho scoring trước: một buổi tập không tạ có 3×12 lần, cân nặng ngày 01/12 là 70 kg và ngày 05/12 là 68,4 kg. Strain ngày 04/12 tính theo 70 kg, ngày 06/12 tính theo 68,4 kg.
2. Đổi kiểu dữ liệu và người gọi, sau đó đổi score-store.
3. Đổi `readWeightKg` sang cân nặng tính tới ngày đang xem.
4. Đổi changed-days, kèm test.
5. Trước khi chạy lại điểm trên DB local thì sao lưu, rồi so điểm Strain cũ và mới của 28 ngày. Chỉ ngày có bài tập không tạ được phép đổi điểm.

## Verification
- `pnpm --filter @kinetiq/scoring test`, `pnpm --filter @kinetiq/worker test`, `pnpm --filter @kinetiq/api test -- today`.
