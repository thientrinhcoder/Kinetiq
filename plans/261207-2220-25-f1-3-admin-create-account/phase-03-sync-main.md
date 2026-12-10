---
phase: 3
title: "Đồng bộ main"
status: completed
priority: P0
effort: "phiên điều phối"
dependencies: [2]
---

# Phase 3: Đồng bộ main

Nhánh `feat/f1.3-admin-accounts` được cắt từ `feat/f1.2-auth` (`506f822`). Từ đó `main` đã nhận
F1.1 (RLS, lệnh `isolation:check`, PR #248), F1.2 (PR #249) và CI (PR #250, job `Quality` và
`Isolation`). Phase này đưa nhánh lên `main` trước khi QA, để QA chạy trên đúng mã sẽ vào `main`.

## Bối cảnh

- Merge thử `git merge-tree origin/main feat/f1.3-admin-accounts` không có xung đột.
- `apps/api/src/scripts/isolation-rules.ts` bắt mọi route Nest phải có đúng một quy tắc; route chưa
  phân loại làm `isolation:check` thoát mã khác 0, tức job CI `Isolation` đỏ. Hai route mới
  `GET /api/admin/users` và `POST /api/admin/users` chưa có quy tắc.
- Merge thay vì rebase: giữ nguyên các nhánh luồng `feat/f1.3-be-admin`, `-ds-admin`, `-fe-admin`
  và khớp cách F1.1 đã làm.

## Việc

Worktree `.worktrees/f13-int` của phiên điều phối (`.claude/worktrees/nostalgic-thompson-6ac350/`),
nhánh `feat/f1.3-admin-accounts`. Worktree cũ cùng tên ở phiên `nifty-zhukovsky-bdd1d9` sạch nên
được gỡ để lấy lại nhánh; các nhánh không mất commit.

- [x] `git merge origin/main` vào `feat/f1.3-admin-accounts`.
- [x] Thêm vào `ROUTE_RULES`: `GET /api/admin/users` (`admin`, danh sách tài khoản gia đình) và
      `POST /api/admin/users` (`admin`, tạo thành viên). Xem lại quy tắc `POST /api/auth/admin/create-user`
      cho khớp với việc F1.3 đã khép đường plugin.
- [x] Test case `it.todo` cho hai quy tắc mới trong `isolation-rules.test.ts`.
- [x] Database `kinetiq_f13_int` trên Postgres 5433: `db:setup`, `migrate`.
- [x] Năm lệnh xanh: `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test`,
      `pnpm --filter @kinetiq/api isolation:check` (api 4361).
- [x] Commit `df3d0b7` (quy tắc hai route mới) và `4d982c0` (fixture tạo thành viên qua `POST /api/admin/users`, loại `disabled` cho 11 đường ghi của plugin admin đã tắt: mọi người gọi phải nhận 404).

## Verification

Năm lệnh xanh trên đầu `feat/f1.3-admin-accounts`; đầu ra `isolation:check` lưu ở
`evidence/27/isolation-check-output.txt`.
