---
phase: 3
title: "Ốm vào điểm và khuyến nghị"
status: pending
priority: P1
effort: "1 ngày"
dependencies: [1]
---

# Phase 3: Ốm vào điểm và khuyến nghị (#117)

## Goal
Ngày có mục `sick` không vào nền 28 ngày, Hồi phục có trần 50 và cờ `cap_journal_sick`, Strain mục tiêu ≤ 8.

## Files (chỉ phase này được sửa)
- Modify: `packages/scoring/src/score-day.ts` (`ScoreDataset` thêm `sickDates: ReadonlySet<string>`; truyền `sick` vào `validateDay`,
  `journalSick` vào `computeRecovery`, `sickJournal` vào `targetStrain` thay cho `false` cứng ở dòng ~376), cùng test.
- Modify: `packages/scoring/src/recovery.test.ts` (đổi `it.todo` sẵn có thành test thật nếu rẻ, không bắt buộc).
- Modify: `apps/worker/src/scores/score-store.ts` (`loadScoreDataset` gọi `readSickDates`).
- Modify: `apps/api/src/today/recommend-input.ts` và chỗ đọc dữ liệu Hôm nay để `sickJournal` lấy từ nhật ký ngày đang xem.
- Modify: `docs/health-metrics-formula-spec.md` (dòng 58, 340, 481 và ghi chú triển khai: nguồn là mục "Ốm / mệt"; bỏ câu `/nhat-ky` chỉ là chỗ giữ).

## Test case trước
- Ngày D có `sick` → baseline của D + 1 … D + 28 không gồm D.
- Hồi phục D ≤ 50 và có cờ `cap_journal_sick`; Strain mục tiêu D ≤ 8 và lý do "ốm".
- Không có nhật ký → điểm y như trước (so với snapshot điểm hiện tại của user thật trong 28 ngày).

## Verification
- `pnpm --filter @kinetiq/scoring test`, `pnpm --filter @kinetiq/worker test typecheck`, `pnpm --filter @kinetiq/api test typecheck`.
