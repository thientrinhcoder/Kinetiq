---
title: "F1.1: Nền cơ sở dữ liệu và cách ly"
description: "Schema bảng dữ liệu cá nhân, RLS và withUserContext, ngữ cảnh scheduler, test cách ly ở tầng DB và API."
status: completed
priority: P0
effort: "4 đợt agent"
issue: 12
branch: feat/f1.1-db-isolation
tags: [backend, database, security]
blockedBy: []
blocks: []
created: 2026-12-07
---

# F1.1: Nền cơ sở dữ liệu và cách ly

Feature [#12](https://github.com/thientrinhcoder/Kinetiq/issues/12) có 5 story, đều BE, đều P0:
#13, #14, #15, #16, #17. Không có story PO, Design hay FE, nên evidence là request/response API và
kết quả SQL, không có ảnh chụp UI. Kiến trúc và quyết định đã chốt nằm ở
[kế hoạch tổng](../261114-1052-family-health-tracker/plan.md) (mục Architecture của
[phase 2](../261114-1052-family-health-tracker/phase-02-foundation-and-today.md)); quy ước worktree,
commit và kiểm thử kế thừa từ kế hoạch E10 và F1.2.

## Hợp đồng

- **Outcome:** nhánh `feat/f1.1-db-isolation` (cắt từ `feat/f1.2-auth` tại `506f822`) có 9 bảng dữ
  liệu cá nhân, RLS bật và ép (`FORCE`) trên cả 9 bảng, hàm `withUserContext`, hàm hệ thống
  `list_sync_targets()` cho scheduler, và lệnh kiểm tra cách ly ở tầng DB và API.
- **Ràng buộc:** mỗi luồng một worktree trong `.worktrees/` của worktree phiên điều phối
  (`.claude/worktrees/relaxed-visvesvaraya-03560b/.worktrees/`); chỉ commit cục bộ, không push,
  không mở PR; conventional commit, không nhắc tới AI. Postgres dev là `kinetiq-postgres` cổng
  `5433` (cổng 5432 thuộc dự án khác). Bí mật chỉ nằm trong `.env` không commit.
- **Ngoài phạm vi:** adapter Garmin và chuẩn hoá payload (F2.2), worker pg-boss thật (F2.3), CI
  workflow (#209), trang Admin (F1.3), route đọc dữ liệu sức khoẻ.
- **Tiêu chí hoàn thành:** trên `feat/f1.1-db-isolation` bốn lệnh `pnpm lint`, `pnpm typecheck`,
  `pnpm test`, `pnpm build` xanh; mỗi story có test case `it.todo`; AC của 5 story được chứng minh
  bằng kịch bản manual test do agent QA chạy, evidence ở [evidence/](./evidence/).

## Quyết định thiết kế (07/12/2026)

| Quyết định | Lý do |
|---|---|
| Bảng auth (`user`, `session`, `account`, `verification`, `passkey`, `login_throttle`) không bật RLS | Better Auth đọc chúng lúc đăng nhập, trước khi có ngữ cảnh người dùng |
| 9 bảng cá nhân theo phase 2: `source_connections`, `sync_runs`, `raw_payloads`, `daily_metrics`, `sleeps`, `hr_samples`, `activities`, `scores`, `notification_prefs` | Danh sách đã chốt ở kế hoạch tổng; cột lấy theo `docs/garmin-connect-data-catalog.md`, F2.2 thêm cột bằng migration sau |
| `ENABLE` và `FORCE ROW LEVEL SECURITY` | Chính `kinetiq_owner` cũng không vượt RLS |
| Ngữ cảnh: `set_config('app.user_id', …, true)` và `set_config('app.role', …, true)` trong một transaction | `is_local = true` tự xoá khi transaction kết thúc, nên kết nối trả về pool không mang ngữ cảnh cũ (#13 chứng minh) |
| Chính sách: đọc khi `user_id = app.user_id` hoặc `app.role = 'admin'`; ghi (insert, update, delete) chỉ khi `user_id = app.user_id` | Theo phase 2; thiếu ngữ cảnh thì 0 dòng |
| #17: hàm `list_sync_targets()` `SECURITY DEFINER` thuộc role `kinetiq_scheduler` (`NOLOGIN`), role này chỉ được `SELECT` vài cột | `kinetiq_app` tự đặt được mọi GUC, nên ngữ cảnh "system" bằng GUC giả mạo được và lộ cột key mã hoá. `kinetiq_app` không là thành viên của `kinetiq_scheduler` |
| "Chạy trong CI" của #16 | Chưa có CI (#209). Giao lệnh `pnpm --filter @kinetiq/api isolation:check` chạy được một phát để #209 gắn vào |

## Quy ước kiểm thử

Không viết thân unit test. Mỗi story ghi test case bằng `it.todo("…")` tiếng Việt trong `*.test.ts`
cạnh code, đủ ca thường, ca biên, ca lỗi; `pnpm test` xanh. Script spike (#13) và lệnh kiểm tra cách
ly (#16) là sản phẩm của story, không phải unit test, nên được viết đầy đủ và chạy thật. Mỗi story
viết kịch bản manual test ở `manual-tests/<story>-<slug>.md` (mã ca `MT-<story>-NN`, chuẩn bị, bước,
dữ liệu, kết quả mong đợi). Agent QA chạy kịch bản và lưu evidence vào `evidence/<story>/`
(`MT-<story>-NN.json` cho API: request và response; `.txt` cho SQL: câu lệnh và kết quả), che mọi bí
mật.

## Thứ tự theo phụ thuộc

| Đợt | Luồng (worktree, nhánh) | Story | Phụ thuộc | Database dev |
|---|---|---|---|---|
| 0 | điều phối, `feat/f1.1-db-isolation` | tạo nhánh tích hợp | không | — |
| 1 | `spike`, `feat/f1.1-spike-rls-pool` | #13 | không | `kinetiq_f11_spike` |
| 1 | `schema`, `feat/f1.1-schema` | #14 | không | `kinetiq_f11_schema` |
| 2 | `rls`, `feat/f1.1-rls` | #15 | #13, #14 | `kinetiq_f11_rls` |
| 3 | `api-iso`, `feat/f1.1-api-isolation` | #16 | #15 | `kinetiq_f11_api`, api cổng 4511 |
| 3 | `worker-ctx`, `feat/f1.1-worker-context` | #17 | #14, #15 | `kinetiq_f11_worker` |
| 4 | `qa`, HEAD tách rời của `feat/f1.1-db-isolation` | chạy manual test 5 story | đợt 3 | `kinetiq_f11_qa`, api cổng 4551 |

Sau mỗi đợt, phiên điều phối merge các nhánh vào `feat/f1.1-db-isolation`, chạy lại bốn lệnh kiểm
tra, rồi mới mở đợt sau từ đầu nhánh tích hợp.

## Phases

| # | Phase | Status |
|---|---|---|
| 1 | [Spike RLS với pool, schema và migration](./phase-01-spike-and-schema.md) | Done: `002c87a`, `dc30256` |
| 2 | [Chính sách RLS và withUserContext](./phase-02-rls-and-user-context.md) | Done: `8b97d17` |
| 3 | [Cách ly tầng API và ngữ cảnh scheduler](./phase-03-api-isolation-and-scheduler.md) | Done: `3249b3a`, `0993b80` |
| 4 | [Manual test và evidence](./phase-04-manual-test-and-evidence.md) | Done: 54 Đạt, 1 Không áp dụng, 0 Không đạt ([kết quả](./evidence/results.md)) |

## Hợp đồng dùng chung giữa các luồng

| Hạng mục | Giá trị |
|---|---|
| Hàm ngữ cảnh | `withUserContext(db, { userId, role }, (tx) => …)` trong `packages/db/src/with-user-context.ts`; `role` là `'admin' \| 'member'` |
| Hàm SQL trợ giúp | `app_user_id()` và `app_role()` đọc `current_setting(…, true)`, trả `null` khi trống |
| Hàm hệ thống | `list_sync_targets()` trả `(user_id text, source text, morning_time time)`; TS: `listSyncTargets(db)` |
| Cột chung | mọi bảng cá nhân có `user_id text not null references "user"(id) on delete cascade` và index bắt đầu bằng `user_id` |
| Migration | drizzle-kit; SQL tay (RLS, role, hàm) bằng `drizzle-kit generate --custom`. Thứ tự: 0002 schema (#14), 0003 RLS (#15), 0004 scheduler (#17) |
| Env | `.env` gốc và `apps/api/.env` chép từ `.worktrees/be-auth` của phiên F1.2, đổi tên database và cổng; không in giá trị |
| Lệnh chuẩn bị DB | `pnpm --filter @kinetiq/db db:setup` rồi `pnpm --filter @kinetiq/db migrate` |

## Giới hạn đã biết

- #16: hiện API chỉ có `/api/me`, `/api/me/password`, `/api/admin/users/reset-password` (email trong thân),
  `/api/sync`, `/api/health` và `/api/auth/*`; chưa có route đọc dữ liệu sức khoẻ. Lệnh kiểm tra
  liệt kê route từ Nest nên route mới sau này tự vào danh sách kiểm.
- #16 chưa chạy trong CI vì chưa có #209.

<!-- slug: f1-1-db-isolation -->
