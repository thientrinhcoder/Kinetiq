---
phase: 2
title: "Lớp dữ liệu web, PWA, thành phần"
status: completed
priority: P1
effort: "3 agent song song"
dependencies: [1]
---

# Phase 2: Lớp dữ liệu web, PWA, thành phần

## Goal

Web gọi API có kiểu và chạy được bằng dữ liệu mẫu, cài được dạng PWA, có bộ thành phần cơ bản và
tài liệu hướng dẫn thiết kế.

Ba luồng tách nhánh từ `feat/e10-foundation` sau phase 1. Chỉ luồng `fe-pwa` được sửa
`apps/web/src/app/layout.tsx`. Mọi luồng có thể thêm phụ thuộc vào `apps/web/package.json`; xung
đột `pnpm-lock.yaml` do phiên điều phối xử lý khi merge.

## Luồng `fe-data` (FE): #199 → #201

Sở hữu: `apps/web/src/lib/api/**`, `apps/web/src/lib/data-source/**`.

1. #199: lớp gọi API lấy kiểu từ `@kinetiq/contracts`, parse phản hồi bằng schema, lỗi có kiểu cho
   401 (về đăng nhập), 403, 429 (đọc `Retry-After`). Sai kiểu thì `pnpm typecheck` hỏng.
2. #201: công tắc `NEXT_PUBLIC_KINETIQ_DATA_SOURCE`; ở chế độ `mock` lấy dữ liệu từ
   `packages/contracts/src/fixtures/`, không cần api hay worker.

## Luồng `fe-pwa` (FE): #205 → #206

Sở hữu: `apps/web/src/app/manifest.ts`, `apps/web/public/sw.js`, `apps/web/src/app/offline/**`,
`apps/web/src/lib/pwa/**`, `apps/web/src/app/thu-pwa/**`, `docs/spikes/ios-pwa.md`; được sửa
`apps/web/src/app/layout.tsx`.

1. #205: manifest tên và tên ngắn `Kinetiq`, service worker, trang ngoại tuyến, thẻ meta Apple,
   ghi nhớ tab cuối để mở lại đúng tab.
2. #206: trang thử `/thu-pwa` cho bàn phím, cookie, đăng nhập Google; `docs/spikes/ios-pwa.md` là checklist
   để chủ dự án chạy trên iPhone thật và ghi kết quả.

## Luồng `ds-components` (Design): #193 → #195

Sở hữu: `apps/web/src/components/ui/**`, `apps/web/src/components/states/**`,
`apps/web/src/app/thu-thanh-phan/**`, `docs/design-guidelines.md`.

1. #193: nút, thẻ, ô nhập, chip, khung xương; đủ trạng thái mặc định, nhấn, focus, vô hiệu. Bộ
   trạng thái trống, đang tải, lỗi, ngoại tuyến bằng tiếng Việt. Trang trưng bày `/thu-thanh-phan`.
2. #195: `docs/design-guidelines.md` đủ để FE dựng màn mới mà không hỏi lại.

## Verification

Sau khi merge: bốn lệnh kiểm tra và `pnpm build` xanh; web chạy ở chế độ `mock` khi api tắt; mở
`/thu-thanh-phan` ở 402×874 và 430×932 không cuộn ngang.
