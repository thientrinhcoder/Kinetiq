---
phase: 1
title: "Spike RLS với pool, schema và migration"
status: completed
priority: P0
effort: "2 agent song song"
dependencies: []
---

# Phase 1: Spike RLS với pool, schema và migration

Hai luồng không chung tệp nên chạy song song, cùng tách từ `feat/f1.1-db-isolation`.

## Luồng `spike` (#13): RLS với connection pool và Drizzle

AC: test tải song song không rò ngữ cảnh giữa hai request.

Sở hữu: `packages/db/src/spikes/**`, script `spike:rls-pool` trong `packages/db/package.json`,
`plans/261207-2219-12-f1-1-db-isolation/manual-tests/13-spike-rls-pool.md`. Báo cáo spike trả trong
báo cáo cuối của agent; phiên điều phối chép vào `reports/spike-13-rls-pool.md`.

1. Script `packages/db/src/spikes/rls-pool-spike.ts` tự tạo trong database của luồng một bảng thử
   `spike_notes(user_id, body)` có RLS và `FORCE` (chính sách theo bảng "Quyết định thiết kế" của
   [plan.md](./plan.md)), rồi xoá khi xong. Kết nối bằng role `kinetiq_app`.
2. Viết bản nháp `withUserContext` trong spike: `db.transaction` → hai `set_config(…, true)` →
   callback. Chạy qua Drizzle trên `pg.Pool` có `max: 2`.
3. Tải song song: ít nhất 200 tác vụ xen kẽ giữa A và B (`Promise.all`), mỗi tác vụ đọc rồi so: chỉ
   thấy dòng của mình. Thêm ca có `pg_sleep` ngắn để ép hai tác vụ dùng chung một kết nối nối tiếp.
4. Ca đối chứng: cùng tải nhưng dùng `set_config(…, false)` (cấp phiên), chứng minh có rò; ghi rõ vì
   sao bản `true` an toàn. Ca transaction lỗi giữa chừng: kết nối kế tiếp không còn ngữ cảnh.
5. Ca thiếu ngữ cảnh: truy vấn ngoài transaction nhận 0 dòng.
6. Script in bảng kết quả và thoát mã khác 0 nếu bản `true` rò bất kỳ dòng nào.
7. `rls-pool-spike.test.ts` chỉ chứa `it.todo` cho các ca trên.

## Luồng `schema` (#14): schema Drizzle, hai role, migration đầu

AC: `kinetiq_app` không có quyền bỏ qua RLS; máy sạch migrate xong.

Sở hữu: `packages/db/src/schema/health.ts` (+ `health.test.ts`), `packages/db/src/client.ts` (gộp
schema mới), `packages/db/src/index.ts`, `packages/db/drizzle/0002_*` và `meta/`,
`docs/database-schema.md`, `manual-tests/14-schema-and-roles.md`. Không sửa `package.json`.

1. Hai role đã có từ F1.2 (`setup-database.ts`). Rà lại: cả hai `NOBYPASSRLS`, `kinetiq_app` không
   sở hữu bảng nào. Chỉ sửa nếu lệch.
2. Viết schema 9 bảng cá nhân. Mỗi bảng: `user_id text not null` FK `user(id) on delete cascade`,
   index đầu bằng `user_id`, `created_at`/`updated_at` `timestamptz`. Khoá tự nhiên chống trùng khi
   đồng bộ lại (ví dụ `sleeps (user_id, source, sleep_date)`, `hr_samples (user_id, source, ts)`).
   - `source_connections`: `source` (`check source in ('garmin')`), `status`, `encrypted_key`
     (bytea), `key_iv`, `last_checked_at`; unique `(user_id, source)`.
   - `sync_runs`: `trigger` (`schedule` | `manual` | `morning`), `status`, `requested_at`,
     `started_at`, `finished_at`, `error_message`.
   - `raw_payloads`: `source`, `endpoint`, `window_start`, `window_end`, `payload jsonb`,
     `payload_hash`, `fetched_at`; unique `(user_id, source, endpoint, window_start)`.
   - `daily_metrics`, `sleeps`, `hr_samples`, `activities`: cột lõi theo
     `docs/garmin-connect-data-catalog.md` (ngày theo giờ dậy, các trường bắt buộc cho điểm số), cộng
     `raw_payload_id` tham chiếu bản thô.
   - `scores`: `score_date`, `kind` (`recovery` | `sleep` | `strain`), `value numeric`,
     `algo_version`, `confidence`; unique `(user_id, score_date, kind, algo_version)`.
   - `notification_prefs`: `morning_time time not null default '06:30'`, `telegram_enabled`;
     khoá chính `user_id`.
3. `pnpm --filter @kinetiq/db db:generate` sinh `0002_*`. Không viết RLS ở đây.
4. `docs/database-schema.md`: bảng, cột chính, khoá chống trùng; ghi bảng nào là "bảng cá nhân".
5. `health.test.ts` chỉ `it.todo`.

## Verification

- Database mới tinh: `db:setup` → `migrate` không lỗi; `select rolbypassrls from pg_roles where
  rolname in ('kinetiq_owner','kinetiq_app')` cả hai `false`.
- `pnpm --filter @kinetiq/db spike:rls-pool` thoát mã 0 và báo bản `false` có rò.
- Merge hai nhánh, bốn lệnh kiểm tra xanh trên nhánh tích hợp.
