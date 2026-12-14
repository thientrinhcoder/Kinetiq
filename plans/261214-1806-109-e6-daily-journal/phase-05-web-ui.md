---
phase: 5
title: "Giao diện"
status: pending
priority: P1
effort: "2 ngày"
dependencies: [1, 4]
---

# Phase 5: Giao diện (#114, #281)

## Goal
Dựng ba bề mặt theo `docs/design/journal-screen.md`, nối DataSource `api` (thật) và `mock` (cho đủ giao diện kiểu, không dùng để kiểm thử).

## Files (chỉ phase này được sửa)
- Modify: `apps/web/src/lib/data-source/types.ts`, `api.ts`, `mock.ts` (nhóm hàm journal).
- Create: `apps/web/src/components/journal/` (form, dòng mục, sheet sửa liều, thẻ điền bù, lịch sử, `journal-prompt-host.tsx`, logic thuần `*-logic.ts`), kèm `*.test.ts`.
- Replace: `apps/web/src/app/nhat-ky/page.tsx` (form + lịch sử, đọc `?ngay=YYYY-MM-DD`).
- Create: `apps/web/src/app/toi/nhat-ky/page.tsx` (+ panel); Modify: `apps/web/src/app/toi/page.tsx` (liên kết "Danh mục nhật ký").
- Modify: `apps/web/src/app/layout.tsx` (gắn `JournalPromptHost` sau `AuthGate`, chỉ khi đã đăng nhập).

## Hành vi
- `JournalPromptHost` gọi `GET /me/journal/prompt` khi tải app và khi `visibilitychange` sang hiện; nếu có lời nhắc và `localStorage["kinetiq:journal-prompt:<kind>:<date>"]` chưa có thì mở bottom sheet; đóng thì ghi khoá đó.
- "Dùng lại" gọi `suggestion` rồi điền sẵn form, chưa lưu. "Bỏ qua" gọi `skip`. Lưu xong toast "Đã lưu nhật ký 14/12/2026" và `router.refresh()`.
- Sửa liều trên form chỉ đổi entry của ngày đó, không đổi liều mặc định.

## Test case trước (it.todo)
- Logic: dựng giá trị form từ danh mục + entry; đổi liều; chuyển form → request PUT; nhóm và thứ tự; khoá `localStorage` theo ngày.
- Thành phần: dòng `dose` có chip liều; `scale` năm nút có nhãn đọc màn hình; nút ≥ 44×44.

## Verification
- `pnpm --filter @kinetiq/web test typecheck lint`; chạy local với API thật (cổng 4111/4211 theo checkout chính) và tự xem ở 402×874.
