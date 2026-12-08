---
title: "E10: Hệ thống thiết kế, khung ứng dụng, PWA"
description: "Dựng nền của Kinetiq: skeleton monorepo, hệ thống thiết kế nền tối, khung API và web, hợp đồng API, PWA."
status: completed
priority: P1
effort: "3 đợt agent"
issue: 190
branch: feat/e10-foundation
tags: [backend, frontend, design, pwa]
blockedBy: []
blocks: []
created: 2026-12-01
---

# E10: Hệ thống thiết kế, khung ứng dụng, PWA

Epic [#190](https://github.com/thientrinhcoder/Kinetiq/issues/190) có 4 feature và 21 story. Kế
hoạch này làm F10.1 (#191), F10.2 (#196), F10.3 (#203), tổng 14 story, cộng riêng story #242 của
F10.4 vì nó chặn F10.2. Kiến trúc, quy ước đặt tên và các quyết định đã chốt nằm ở
[kế hoạch tổng](../261114-1052-family-health-tracker/plan.md).

## Hợp đồng

- **Outcome:** nhánh `feat/e10-foundation` có monorepo chạy được, `apps/api` (NestJS) và `apps/web`
  (Next.js PWA) nói chuyện qua `/api/*` cùng origin, `packages/contracts` dùng chung, hệ thống thiết
  kế nền tối và bộ tài sản PWA.
- **Ràng buộc:** agent implement chạy model Opus 5.5; mỗi luồng một worktree trong `.worktrees/`;
  chỉ commit cục bộ, không push, không mở PR; conventional commit, không nhắc tới AI.
- **Ngoài phạm vi:** phần còn lại của F10.4 (#208 Docker, #209 CI, #210 sao lưu, #211 log, #212
  Playwright, #213 rà soát máy thật), schema DB và RLS (F1.1), Better Auth (F1.2), worker đồng bộ,
  màn Hôm nay.
- **Tiêu chí hoàn thành:** trên nhánh tích hợp `pnpm install`, `pnpm lint`, `pnpm typecheck`,
  `pnpm test`, `pnpm build` đều xanh; gọi `/api/health` qua cổng web nhận 200; mỗi story có test case.

## Quy ước kiểm thử

Không viết thân unit test. Mỗi story ghi test case bằng `it.todo("…")` trong tệp `*.test.ts` cạnh
code, mô tả bằng tiếng Việt, đủ ca thường, ca biên và ca lỗi. `pnpm test` phải xanh với các
`it.todo` này.

## Thứ tự theo phụ thuộc

| Đợt | Luồng (worktree, nhánh) | Vai trò | Story theo thứ tự | Phụ thuộc |
|---|---|---|---|---|
| 0 | `skeleton`, `feat/e10-foundation` | BE | #242 | không |
| 0 | `ds-tokens`, `feat/e10-ds-tokens` | Design | #192 → #194 | #242 |
| 1 | `be-api`, `feat/e10-be-api` | BE | #202 → #243 | #242 |
| 1 | `fe-shell`, `feat/e10-fe-shell` | FE | #197 → #198 → #200 | #242, #192, #194 |
| 1 | `ds-assets`, `feat/e10-ds-assets` | Design | #204 | #192 |
| 2 | `fe-data`, `feat/e10-fe-data` | FE | #199 → #201 | #197, #202 |
| 2 | `fe-pwa`, `feat/e10-fe-pwa` | FE | #205 → #206 | #197, #204 |
| 2 | `ds-components`, `feat/e10-ds-components` | Design | #193 → #195 | #197, #192, #194 |

Mọi story đều P0. Sau mỗi đợt, phiên điều phối merge các nhánh vào `feat/e10-foundation`, chạy lại
các lệnh kiểm tra, rồi mới mở đợt sau từ đầu nhánh tích hợp.

## Phases

| # | Phase | Status |
|---|---|---|
| 0 | [Skeleton và token thiết kế](./phase-00-skeleton-and-tokens.md) | Done |
| 1 | [Khung API, khung web, tài sản PWA](./phase-01-app-shells.md) | Done |
| 2 | [Lớp dữ liệu web, PWA, thành phần](./phase-02-features-on-shells.md) | Done |

## Hợp đồng dùng chung giữa các luồng

| Hạng mục | Giá trị |
|---|---|
| Gói | `@kinetiq/api`, `@kinetiq/web`, `@kinetiq/worker`, `@kinetiq/db`, `@kinetiq/sources`, `@kinetiq/scoring`, `@kinetiq/contracts` |
| Lệnh gốc | `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` (đều chạy `pnpm -r`) |
| API | NestJS, tiền tố `/api`, cổng mặc định `3001` (`KINETIQ_API_PORT`), `GET /api/health` |
| Lỗi API | `{ "error": { "code": "VALIDATION_FAILED", "message": "…", "details": […] } }`, schema ở `packages/contracts` |
| Web | Next.js App Router, Tailwind v4, shadcn/ui, cổng `3000`; rewrite `/api/:path*` tới `KINETIQ_API_URL` (mặc định `http://localhost:3001`) |
| Token | `apps/web/src/styles/tokens.css` và `apps/web/src/styles/motion.css`, do luồng Design sở hữu |
| Điều hướng | Hôm nay `/`, Chỉ số `/chi-so`, Trợ lý `/tro-ly`, Nhật ký `/nhat-ky`, Tôi `/toi` |
| Công tắc dữ liệu | `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock` hoặc `api`; dữ liệu mẫu ở `packages/contracts/src/fixtures/` |
| Khung hình kiểm | iPhone 16 Pro 402×874 và iPhone 15 Pro Max 430×932 |

## Giới hạn đã biết

- #205 và #206 cần iPhone thật để xác nhận AC. Agent bàn giao code, trang thử và checklist; hai
  issue này để mở cho chủ dự án kiểm trên máy.
- #200: AC ghi "unit test có ca đổi ngày", nhưng theo quy ước kiểm thử ở trên chỉ có `it.todo`.

<!-- slug: e10-foundation-pwa-quality -->
