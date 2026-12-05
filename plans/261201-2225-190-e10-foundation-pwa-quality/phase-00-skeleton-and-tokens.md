---
phase: 0
title: "Skeleton và token thiết kế"
status: completed
priority: P1
effort: "2 agent nối tiếp"
dependencies: []
---

# Phase 0: Skeleton và token thiết kế

## Goal

Có monorepo pnpm xanh cả bốn lệnh kiểm tra và bộ token nền tối để mọi luồng sau bám vào.

## Luồng `skeleton` (BE, #242), nhánh `feat/e10-foundation`

Files to Create / Modify:
- Modify: `package.json` (thêm script `lint`, `test`, `build`; giữ `typecheck`, `spike:*`)
- Create: `tsconfig.base.json`, `eslint.config.mjs`, cấu hình Vitest dùng chung, `.nvmrc`
- Create: `apps/api`, `apps/web`, `apps/worker`, `packages/db`, `packages/sources`,
  `packages/scoring`, `packages/contracts`; mỗi gói có `package.json`, `tsconfig.json`,
  `src/index.ts` và một tệp `src/index.test.ts` chứa `it.todo`

Tasks & Steps:
1. Cấu hình TypeScript strict, ESM, dùng chung qua `tsconfig.base.json`.
2. ESLint flat config dùng chung, bỏ qua `data/`, `.worktrees/`, `dist/`, `.next/`.
3. Vitest dùng chung; `pnpm test` xanh khi chỉ có `it.todo`.
4. Mỗi gói có script `lint`, `typecheck`, `test`, `build`. `apps/web` và `apps/api` ở phase này chỉ
   là gói TypeScript rỗng; khung thật do phase 1 dựng.
5. Không đổi hành vi của `tools/garmin-spike`.

## Luồng `ds-tokens` (Design, #192 → #194), nhánh `feat/e10-ds-tokens`

Chạy sau khi `skeleton` xong, tách nhánh từ `feat/e10-foundation`.

Files to Create:
- `apps/web/src/styles/tokens.css`: biến Tailwind v4 trong `@theme` cho màu nền tối, màu chữ, màu
  trạng thái hồi phục (xanh, vàng, đỏ), khoảng cách, bo góc, cỡ chữ, safe-area
- `apps/web/src/styles/motion.css`: thời lượng, đường cong, keyframe và khối
  `@media (prefers-reduced-motion: reduce)`
- `docs/design/contrast-report.md`: bảng mọi cặp chữ–nền kèm tỉ lệ tương phản tính được
- `docs/design/typography-vi.md`: phông chữ, cỡ, chiều cao dòng cho tiếng Việt có dấu
- `docs/design/app-frame.md`: khung ứng dụng (vùng an toàn, đầu trang, vùng nội dung, thanh đáy)
- `apps/web/src/styles/tokens.test.ts`: test case dạng `it.todo`

Tasks & Steps:
1. Chọn phông có đủ dấu tiếng Việt, chiều cao dòng không cắt dấu chồng như "ễ", "ặ".
2. Chữ thường tương phản ≥ 4,5:1; chữ lớn và nét biểu đồ ≥ 3:1. Tính bằng script, không ước lượng.
3. Trạng thái hồi phục luôn có biểu tượng hoặc chữ đi kèm, màu không là tín hiệu duy nhất.
4. Không dựng thành phần React ở phase này.

## Verification

- `pnpm install && pnpm lint && pnpm typecheck && pnpm test && pnpm build` xanh trên `feat/e10-foundation`.
- `docs/design/contrast-report.md` không có cặp nào dưới ngưỡng.
