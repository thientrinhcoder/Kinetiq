---
phase: 5
title: "Giao diện"
status: completed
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

## Trạng thái hiện thực (14/12/2026)
- [x] DataSource `api` (route `/api/me/journal/...`, khớp báo cáo phase 2) và `mock` (danh mục, lịch sử 14 ngày, lời nhắc).
- [x] `/toi/nhat-ky`: bật, tắt, sắp xếp, sửa liều mặc định, thêm, lưu trữ mục riêng, giờ nhắc 18:00–23:30 bước 15 phút, tự hiện.
- [x] `/nhat-ky`: thẻ điền bù, form ngày (`?ngay=`, `&dung-lai=1`), tấm sửa liều của ngày, lịch sử 14 ngày.
- [x] `JournalPromptHost` trong `layout.tsx`: form tối, tấm điền bù, khoá `localStorage` theo loại và ngày.
- [x] Lối vào "Danh mục nhật ký" ở màn Tôi.
- [x] Test case trước: `journal-logic.test.ts`, `journal-catalog-logic.test.ts` (unit thuần + `it.todo` cho thành phần).
- [x] `test`, `typecheck`, `lint`, `build` của web đạt; tự xem ở 402×874 bằng mock.
- [ ] Chạy với API thật và DB `kinetiq` (phase 6).
- Báo cáo: [fullstack-dev-261214-e6-phase-05](../reports/fullstack-dev-261214-e6-phase-05.md).
