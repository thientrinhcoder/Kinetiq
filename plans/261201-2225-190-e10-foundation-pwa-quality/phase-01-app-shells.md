---
phase: 1
title: "Khung API, khung web, tài sản PWA"
status: completed
priority: P1
effort: "3 agent song song"
dependencies: [0]
---

# Phase 1: Khung API, khung web, tài sản PWA

## Goal

Có `apps/api` và `apps/web` chạy thật, gọi được `/api/health` cùng origin, kèm bộ biểu tượng PWA.

Ba luồng tách nhánh từ `feat/e10-foundation` sau phase 0 và không sửa tệp của nhau.

## Luồng `be-api` (BE): #202 → #243

Sở hữu: `packages/contracts/**`, `apps/api/**`.

1. #202: schema Zod và kiểu suy ra cho lỗi chung (`{ error: { code, message, details } }`), phản hồi
   `GET /api/health`, và các endpoint đã định hình trong kế hoạch tổng (hôm nay, điểm số, đồng bộ).
   Dữ liệu mẫu ẩn danh ở `packages/contracts/src/fixtures/`, phải parse qua chính schema đó. Gói
   không phụ thuộc NestJS hay Next.js để app mobile dùng lại được.
2. #243: NestJS, tiền tố `/api`, module theo miền (bắt đầu với `health`), pipe kiểm tra đầu vào bằng
   Zod trả 400 kèm `code`, bộ lọc lỗi toàn cục, giới hạn tần suất, sinh `openapi.json` khi build.

Kiểm tra: `curl localhost:4101/api/health` trả 200; đầu vào sai kiểu trả 400 có `code`;
`apps/api/openapi.json` sinh ra sau `pnpm --filter @kinetiq/api build`. Cổng dev của luồng: `4101`.

## Luồng `fe-shell` (FE): #197 → #198 → #200

Sở hữu: `apps/web/**`, trừ `apps/web/src/styles/tokens.css`, `apps/web/src/styles/motion.css`,
`apps/web/public/icons/**`, `apps/web/public/splash/**`.

1. #197: Next.js App Router, Tailwind v4, khởi tạo shadcn/ui, `globals.css` import `tokens.css` và
   `motion.css`, nền tối mặc định, `viewport-fit=cover`, đệm safe-area, rewrite `/api/:path*` tới
   `KINETIQ_API_URL`. Thêm sẵn phụ thuộc `@kinetiq/contracts`.
2. #198: thanh điều hướng đáy năm mục, cộng `safe-area-inset-bottom`, vùng chạm ≥ 44×44, mục đang
   chọn đúng ở trang con như `/chi-so/giac-ngu`. Tạo trang giữ chỗ cho năm tuyến.
3. #200: `apps/web/src/lib/format/` cho `7g12p`, `45p`, `22:45`, `14/11/2026`, `58 ms`, `72%`,
   `12,4`, `8.432 bước`, `12–14`, `+4 ms`; múi giờ `Asia/Ho_Chi_Minh`; tuần bắt đầu Thứ Hai.

Kiểm tra: `pnpm --filter @kinetiq/web build` xanh; không cuộn ngang ở 402×874 và 430×932. Cổng dev: `4201`.

## Luồng `ds-assets` (Design): #204

Sở hữu: `apps/web/public/icons/**`, `apps/web/public/splash/**`, `docs/design/pwa-assets.md`,
`docs/design/add-to-home-screen-guide.md`.

Biểu tượng nguồn SVG, xuất đủ kích thước iOS (180, 167, 152, 120) và manifest (192, 512, maskable);
ảnh màn chờ cho hai khung hình; nội dung hướng dẫn "Thêm vào MH chính" bằng tiếng Việt.

## Verification

Sau khi merge ba nhánh: bốn lệnh kiểm tra và `pnpm build` xanh; chạy api và web cùng lúc, mở
`/api/health` qua cổng web nhận 200.
