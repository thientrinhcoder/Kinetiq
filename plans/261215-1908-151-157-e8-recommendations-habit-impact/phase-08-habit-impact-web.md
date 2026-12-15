---
phase: 8
title: "Màn tác động thói quen và tổng kết tuần trong Nhật ký"
status: completed
priority: P1
effort: "1,5 ngày"
dependencies: [2, 4, 6]
---

# Phase 8: Web Nhật ký (#161)

## Goal
Dựng màn "Tác động thói quen" trong `/nhat-ky` theo `docs/design/habit-impact.md`, và thẻ "Tổng kết tuần" theo
`weekly-summary.md`, đọc API của phase 4 và phase 6.

## Files (chỉ phase này được sửa)
- Create: `apps/web/src/app/nhat-ky/tac-dong/page.tsx` (hoặc tab trong `/nhat-ky`, theo thiết kế).
- Create: `apps/web/src/components/journal/habit-impact-list.tsx`, `habit-impact-row.tsx`, `habit-impact-logic.ts` + test.
- Create: `apps/web/src/components/journal/weekly-summary-card.tsx` + test logic.
- Modify: `apps/web/src/app/nhat-ky/page.tsx` (lối vào màn tác động và thẻ tổng kết tuần).
- Modify: lớp gọi API có kiểu, thêm hàm `habitImpacts()` và `weeklySummaries()`.

## Test case (`it.todo` trước)
- Mỗi thói quen hiện `Có 7 lần · Không 21 lần`.
- `insufficient` hiện `3/5 lần` cùng thanh tiến độ có `aria-valuenow`, không có số Δ.
- `unclear` hiện "Chưa thấy liên quan rõ".
- `clear` hiện Δ kèm đơn vị và câu "liên quan tới".
- Chưa có nhật ký thì hiện trạng thái trống, có nút "Ghi nhật ký".
- Tổng kết tuần hiện tuần mới nhất; chưa có thì hiện "Tổng kết đầu tiên vào Chủ nhật 21:00".
- Không chuỗi nào chứa "gây ra".
- Không cuộn ngang ở hai kích thước.

## Steps
1. Viết `it.todo`.
2. Dựng và nối API thật.
3. Chạy `typecheck test lint build`. Commit.

Cổng thử: web 5313 nối API 5212.

## Kịch bản manual test
| Mã | Ca |
|---|---|
| MT-E8-UI-10 | Màn tác động thói quen với dữ liệu thật: số lần có/không mỗi dòng |
| MT-E8-UI-11 | Dòng `3/5 lần` |
| MT-E8-UI-12 | Thẻ tổng kết tuần 07/12–13/12/2026 |
| MT-E8-UI-13 | 402×874 và 430×932 không cuộn ngang |
