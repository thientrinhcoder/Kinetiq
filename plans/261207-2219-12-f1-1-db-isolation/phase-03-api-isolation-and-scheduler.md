---
phase: 3
title: "Cách ly tầng API và ngữ cảnh scheduler"
status: completed
priority: P0
effort: "2 agent song song"
dependencies: [2]
---

# Phase 3: Cách ly tầng API và ngữ cảnh scheduler

Hai luồng không chung tệp nên chạy song song, cùng tách từ đầu nhánh tích hợp sau phase 2.

## Luồng `api-iso` (#16): test cách ly ở tầng API

AC: phiên của A gọi mọi route với mã của B nhận 403 hoặc rỗng.

Sở hữu: `apps/api/**` (trừ những gì F1.2 đã chốt về hành vi auth), script `isolation:check` trong
`apps/api/package.json`, `manual-tests/16-api-isolation.md`. Không sửa `packages/db/**`.

1. Provider `UserContextService` trong `apps/api/src/database/`: lấy phiên hiện tại và chạy
   `withUserContext(db, { userId: session.user.id, role: session.user.role }, fn)`. Mọi truy cập
   bảng cá nhân từ controller về sau đi qua đây. Ghi quy ước này vào chú thích của provider.
2. Lệnh `pnpm --filter @kinetiq/api isolation:check` (`src/scripts/isolation-check.ts`):
   - dựng app Nest trên cổng tạm, tạo A (member), B (member), C (admin) trong database của luồng,
     chèn dữ liệu cho B vào cả 9 bảng bằng `withUserContext` của B;
   - liệt kê mọi route từ router của Nest (cùng `/api/auth/*` cần kiểm: `get-session`, `list-sessions`,
     passkey list), thay mọi tham số đường dẫn (`:id`, `:userId`…) bằng mã của B, gọi bằng bearer của A;
   - đạt khi mỗi route trả 401/403/404 hoặc trả thân không chứa mã và dữ liệu của B; route mới chưa
     có quy tắc thì lệnh báo "chưa phân loại" và thoát mã khác 0;
   - thêm ca tầng DB qua API process: gọi `UserContextService` với phiên A đọc `sleeps` nhận 0 dòng
     của B;
   - in bảng kết quả, ghi JSON từng lượt gọi (che token) ra thư mục do tham số `--out` chỉ định.
3. `*.test.ts` chỉ `it.todo`.
4. Kịch bản manual test bằng `curl` cho từng route hiện có, cộng một ca chạy `isolation:check`.

## Luồng `worker-ctx` (#17): ngữ cảnh hệ thống cho scheduler

AC: scheduler đọc được danh sách người dùng mà không mở quyền đọc bảng dữ liệu cá nhân.

Sở hữu: `packages/db/src/scripts/setup-database.ts` (+ test), `packages/db/sql/**`,
`packages/db/drizzle/0004_*` (custom) và `meta/`, `packages/db/src/system-context.ts` (+ `.test.ts`),
`packages/db/src/index.ts`, `apps/worker/**`, cập nhật `docs/database-schema.md`,
`manual-tests/17-scheduler-context.md`.

1. `setup-database.ts` tạo thêm role `kinetiq_scheduler` (`NOLOGIN NOBYPASSRLS`, không mật khẩu) và
   `GRANT kinetiq_scheduler TO kinetiq_owner` để migration đổi được chủ hàm. Không cấp cho
   `kinetiq_app`.
2. Migration `0004` (custom):
   - `GRANT SELECT (user_id, source, status) ON source_connections` và `GRANT SELECT (user_id,
     morning_time) ON notification_prefs` cho `kinetiq_scheduler`; `GRANT SELECT (id, banned) ON
     "user"`;
   - policy `select` riêng `to kinetiq_scheduler using (true)` trên hai bảng đó;
   - hàm `list_sync_targets()` `SECURITY DEFINER`, `SET search_path = public, pg_temp`, chủ là
     `kinetiq_scheduler`, trả người dùng không bị khoá có kết nối `status = 'active'` kèm
     `morning_time` (mặc định `06:30` khi chưa có dòng prefs); `REVOKE ALL … FROM PUBLIC`, `GRANT
     EXECUTE` cho `kinetiq_app`.
3. `listSyncTargets(db)` trong `system-context.ts`, trả mảng có kiểu.
4. `apps/worker/src/list-sync-targets.ts`: hàm thuần gọi `listSyncTargets` và trả danh sách cho
   scheduler sau này; chưa dựng pg-boss.
5. `*.test.ts` chỉ `it.todo`: thấy đủ người có kết nối active, bỏ người bị ban và kết nối lỗi,
   không có ngữ cảnh vẫn chạy, `kinetiq_app` gọi `set role kinetiq_scheduler` bị từ chối,
   `kinetiq_scheduler` đọc `sleeps` bị từ chối quyền, đọc cột `encrypted_key` bị từ chối quyền.
6. Kịch bản manual test bằng `psql` cho các ca trên.

## Verification

- `db:setup` chạy lại không lỗi; `migrate` xong trên database mới tinh; `rls:check` vẫn qua.
- `isolation:check` thoát mã 0 trên database `kinetiq_f11_api`.
- Merge hai nhánh, bốn lệnh kiểm tra xanh trên nhánh tích hợp.
