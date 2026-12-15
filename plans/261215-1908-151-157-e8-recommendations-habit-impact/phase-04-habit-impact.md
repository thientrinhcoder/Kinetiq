---
phase: 4
title: "Tính tác động thói quen kèm độ tin cậy"
status: completed
priority: P1
effort: "1,5 ngày"
dependencies: [1]
---

# Phase 4: Tác động thói quen (#159)

## Goal
Viết hàm thuần theo Spec §10.7 và mục B của [plan](./plan.md), cùng route đọc. Dưới ngưỡng thì trả "chưa đủ dữ liệu", không trả số.

## Files (chỉ phase này được sửa)
- Create: `packages/scoring/src/habit-impact.ts` + test:
  - `habitImpacts({ userId, today, items, days, entries, mornings })`;
  - nhóm Có/Không theo ngày D gắn với sáng D + 1;
  - bootstrap 2.000 lần với PRNG có hạt giống từ `(userId, itemId, today)`;
  - dùng ngưỡng Hồi phục 5, HRV 3 ms, Giấc ngủ 5;
  - sinh câu "liên quan tới".
- Create: `packages/scoring/src/habit-impact-copy.ts` (câu và danh sách từ cấm "gây ra", "làm cho", "khiến", "do", "vì").
- Modify: `packages/scoring/src/index.ts` (export).
- Create: `apps/api/src/me/habit-impacts.controller.ts`, `habit-impacts.service.ts` + test:
  - `GET /api/me/journal/habit-impacts`;
  - đọc 90 ngày qua `UserContextService`;
  - bỏ mục riêng tư, `sick`, `scale`, `note`;
  - HRV là HRV đêm của sáng D + 1;
  - Hồi phục và Giấc ngủ lấy từ `scores` của D + 1.
- Modify: `apps/api/src/me/me.module.ts` (đăng ký controller), `apps/api/src/scripts/isolation-rules.ts` (route mới).

## Test case (`it.todo` trước)
- Thường:
  - Bia 7 lần có, 21 lần không, HRV thấp hơn 9 ms với khoảng tin cậy không chứa 0: `clear`, câu có "liên quan tới".
- Biên:
  - Đúng 5/5 mẫu thì được tính.
  - 4 mẫu "có" thì `insufficient`, `withCount = 4`, không có `delta`.
  - Ngày `skipped` không vào nhóm Không.
  - Entry ngày D nhưng sáng D + 1 chưa có điểm thì bỏ mẫu đó.
  - Cùng đầu vào gọi hai lần cho cùng khoảng tin cậy.
- `unclear`:
  - |Δ| = 2 điểm Hồi phục (dưới ngưỡng 5).
  - Khoảng tin cậy chứa 0.
- Riêng tư: mục `alcohol` (`is_private` mặc định) không có trong kết quả. Bật lại hiển thị thì có.
- Hiệu năng: 60 mục × 90 ngày chạy dưới 300 ms.
- Quét chữ: không câu nào chứa từ cấm.
- Cách ly: người A không thấy thói quen của B.

## Steps
1. Viết `it.todo`.
2. Hiện thực.
3. Chạy `typecheck test lint` của `scoring` và `api`, rồi `isolation:check` trên DB thử `kinetiq_e8_habit`.
4. Commit.

## Kịch bản manual test
| Mã | Ca | Mong đợi |
|---|---|---|
| MT-E8-API-20 | GET habit-impacts với nhật ký thật | 200, mỗi mục có `withCount`, `withoutCount` |
| MT-E8-API-21 | Mục có 3 lần ghi | `status = insufficient`, không có `delta` |
| MT-E8-API-22 | Mục riêng tư | không có trong danh sách |
| MT-E8-API-23 | Không có phiên đăng nhập | 401 |
