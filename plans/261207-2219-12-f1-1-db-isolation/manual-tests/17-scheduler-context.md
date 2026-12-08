# Manual test #17: Ngữ cảnh hệ thống cho worker liệt kê người dùng (BE)

AC của story: scheduler đọc được danh sách người dùng mà không mở quyền đọc bảng dữ liệu cá nhân.
Evidence là câu lệnh SQL (hoặc lệnh) và kết quả, lưu ở `evidence/17/MT-17-NN.txt`, che mọi mật khẩu.

## Chuẩn bị

- Postgres dev: container `kinetiq-postgres`, cổng **5433**. Không dùng cổng 5432.
- Database của lượt chạy lấy từ `KINETIQ_DATABASE_URL` trong `.env` gốc (luồng worker-ctx:
  `kinetiq_f11_worker`; agent QA: `kinetiq_f11_qa`). Thay `DB` dưới đây cho đúng.
- `pnpm install` rồi `pnpm build` ở gốc worktree (MT-17-12 dùng `@kinetiq/db` đã build).
- Nạp biến từ `.env` vào shell, **không in giá trị**:

```bash
set -a; source .env; set +a
export DB=kinetiq_f11_worker
# Superuser postgres: dọn dữ liệu, đọc catalog, và `set role kinetiq_scheduler` để thử đúng quyền mà
# hàm SECURITY DEFINER có (kinetiq_scheduler là NOLOGIN nên không đăng nhập trực tiếp được).
psql_su() { docker exec -i kinetiq-postgres psql -U postgres -d "$DB" -v ON_ERROR_STOP=0 "$@"; }
# Đăng nhập thật bằng kinetiq_app (role lúc chạy của API và worker), mật khẩu đi qua biến môi trường.
psql_app() { docker exec -i -e PGPASSWORD="$KINETIQ_APP_PASSWORD" kinetiq-postgres \
  psql -h 127.0.0.1 -U kinetiq_app -d "$DB" -v ON_ERROR_STOP=0 "$@"; }
```

Người dùng thử (MT-17-04 dựng):

| Vai | id | Họ tên | Email | Role | Bị khoá | Kết nối Garmin | Giờ tin sáng |
|---|---|---|---|---|---|---|---|
| A | `u-lan` | Trần Thị Lan | `lan.tran@kinetiq.local` | `member` | không | `active` | 05:45 |
| B | `u-minh` | Nguyễn Minh Anh | `minh.nguyen@kinetiq.local` | `member` | không | `active` | chưa đặt (mặc định 06:30) |
| C | `u-hoa` | Lê Văn Hoà | `hoa.le@kinetiq.local` | `admin` | **có** | `active` | chưa đặt |
| D | `u-tuan` | Phạm Quốc Tuấn | `tuan.pham@kinetiq.local` | `member` | không | `invalid` | chưa đặt |

A còn có một đêm `sleeps` 07/12/2026 ngủ 24.720 giây để thử quyền đọc bảng cá nhân.

## Các ca

### MT-17-01 Máy sạch: migrate xong và `rls:check` thoát 0

```bash
docker exec kinetiq-postgres psql -U postgres -c "DROP DATABASE IF EXISTS $DB WITH (FORCE)"
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate
pnpm --filter @kinetiq/db rls:check; echo "exit=$?"
```

Dữ liệu: database `$DB` bị xoá hoàn toàn trước khi chạy. Role `kinetiq_scheduler` có thể đã có từ lượt
khác (role dùng chung cả cluster).
Mong đợi:
- `db:setup` in `Đã tạo role kinetiq_scheduler (NOLOGIN, thành viên: kinetiq_owner)` (hoặc `Đã cập nhật
  role kinetiq_scheduler …` nếu role đã có) và `Đã tạo database <DB>`.
- `migrate` in `[✓] migrations applied successfully!` (5 migration `0000` → `0004`).
- `rls:check` in 9 dòng `ĐẠT   <bảng>`, rồi `RLS phủ đủ 9 bảng cá nhân (loại trừ: user, session,
  account, verification, passkey, login_throttle)`; `exit=0`. Hai policy riêng của scheduler không làm
  lệnh trượt.

### MT-17-02 `db:setup` chạy lại không lỗi; role scheduler đúng thuộc tính và thành viên

```bash
pnpm --filter @kinetiq/db db:setup; echo "exit=$?"
pnpm --filter @kinetiq/db db:setup; echo "exit=$?"
psql_su <<'SQL'
select rolname, rolcanlogin, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb
  from pg_roles where rolname = 'kinetiq_scheduler';
select (select rolpassword is null from pg_authid where rolname = 'kinetiq_scheduler') as khong_mat_khau;
select r.rolname as role, m.rolname as member, am.inherit_option, am.set_option
  from pg_auth_members am join pg_roles r on r.oid = am.roleid join pg_roles m on m.oid = am.member
 where r.rolname = 'kinetiq_scheduler';
select pg_has_role('kinetiq_app', 'kinetiq_scheduler', 'MEMBER') as app_la_thanh_vien;
SQL
```

Mong đợi:
- Cả hai lần `exit=0`; lần hai in `Đã cập nhật role kinetiq_scheduler (NOLOGIN, thành viên:
  kinetiq_owner)` và `Database <DB> đã có, giao lại cho kinetiq_owner`; dữ liệu và migration giữ nguyên.
- `kinetiq_scheduler`: `rolcanlogin = f`, `rolsuper = f`, `rolbypassrls = f`, `rolcreaterole = f`,
  `rolcreatedb = f`; `khong_mat_khau = t`.
- `pg_auth_members` có đúng một dòng: `kinetiq_scheduler | kinetiq_owner | f | t`.
- `app_la_thanh_vien = f`.

### MT-17-03 Catalog: hàm, quyền cột và policy riêng

```bash
psql_su <<'SQL'
select proname, pg_get_userbyid(proowner) as owner, prosecdef, provolatile, proconfig, proacl
  from pg_proc where proname = 'list_sync_targets';
select pg_get_function_result('list_sync_targets'::regproc) as tra_ve;
select table_name, privilege_type from information_schema.role_table_grants
 where grantee = 'kinetiq_scheduler';
select table_name, column_name from information_schema.column_privileges
 where grantee = 'kinetiq_scheduler' order by 1, 2;
select nspacl from pg_namespace where nspname = 'public';
select tablename, policyname, cmd, roles, qual from pg_policies
 where policyname like '%scheduler%' order by 1;
SQL
```

Mong đợi:
- Hàm: `owner = kinetiq_scheduler`, `prosecdef = t`, `provolatile = s`,
  `proconfig = {"search_path=public, pg_temp"}`,
  `proacl = {kinetiq_scheduler=X/kinetiq_scheduler,kinetiq_app=X/kinetiq_scheduler}` (không có mục
  `=X/…` cho PUBLIC).
- `tra_ve = TABLE(user_id text, source text, morning_time time without time zone)`.
- `role_table_grants` của `kinetiq_scheduler`: 0 dòng (không có quyền cả bảng nào).
- `column_privileges`: đúng 7 dòng `notification_prefs | morning_time`, `notification_prefs | user_id`,
  `source_connections | source`, `source_connections | status`, `source_connections | user_id`,
  `user | banned`, `user | id`.
- `nspacl` có `kinetiq_scheduler=U/…` (chỉ `USAGE`, **không** có `C`).
- Hai policy: `notification_prefs | notification_prefs_select_scheduler | SELECT | {kinetiq_scheduler} |
  true` và `source_connections | source_connections_select_scheduler | SELECT | {kinetiq_scheduler} | true`.

### MT-17-04 Dựng dữ liệu A, B, C, D bằng `kinetiq_app`

```bash
psql_su -c "delete from \"user\" where id in ('u-lan', 'u-minh', 'u-hoa', 'u-tuan')"
psql_app <<'SQL'
insert into "user"(id, name, email, role, banned) values
  ('u-lan',  'Trần Thị Lan',    'lan.tran@kinetiq.local',    'member', false),
  ('u-minh', 'Nguyễn Minh Anh', 'minh.nguyen@kinetiq.local', 'member', false),
  ('u-hoa',  'Lê Văn Hoà',      'hoa.le@kinetiq.local',      'admin',  true),
  ('u-tuan', 'Phạm Quốc Tuấn',  'tuan.pham@kinetiq.local',   'member', false);
begin; select set_config('app.user_id', 'u-lan', true), set_config('app.role', 'member', true);
insert into source_connections(user_id, status, encrypted_key, key_iv)
  values ('u-lan', 'active', '\x9f3a51c07be2d4186a0c'::bytea, '\x1b2c3d4e5f60718293a4b5c6'::bytea);
insert into notification_prefs(user_id, morning_time, telegram_enabled) values ('u-lan', '05:45', true);
insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds)
  values ('u-lan', '2026-12-07', '2026-12-06 23:12+07', '2026-12-07 06:24+07', 24720);
commit;
begin; select set_config('app.user_id', 'u-minh', true), set_config('app.role', 'member', true);
insert into source_connections(user_id, status, encrypted_key, key_iv)
  values ('u-minh', 'active', '\x47e1a90c3d5b28f6e1d2'::bytea, '\xa1b2c3d4e5f6a7b8c9d0e1f2'::bytea);
commit;
begin; select set_config('app.user_id', 'u-hoa', true), set_config('app.role', 'admin', true);
insert into source_connections(user_id, status, encrypted_key, key_iv)
  values ('u-hoa', 'active', '\x5c8d2e7f19a0b3c4d5e6'::bytea, '\x0f1e2d3c4b5a69788796a5b4'::bytea);
commit;
begin; select set_config('app.user_id', 'u-tuan', true), set_config('app.role', 'member', true);
insert into source_connections(user_id, status, encrypted_key, key_iv)
  values ('u-tuan', 'invalid', '\xd4c3b2a1908f7e6d5c4b'::bytea, '\x112233445566778899aabbcc'::bytea);
commit;
SQL
psql_su -c "select user_id, source, status from source_connections order by 1"
```

Mong đợi: mọi `INSERT 0 1`/`INSERT 0 4`, `COMMIT`; bảng kết quả 4 dòng `u-hoa | garmin | active`,
`u-lan | garmin | active`, `u-minh | garmin | active`, `u-tuan | garmin | invalid`.

### MT-17-05 Không ngữ cảnh: thấy đủ người active, bỏ người bị khoá và kết nối lỗi

```bash
psql_app <<'SQL'
select current_setting('app.user_id', true) as app_user_id;
select * from list_sync_targets();
select count(*) as source_connections_thay_duoc from source_connections;
SQL
```

Mong đợi:
- `app_user_id` rỗng (không có ngữ cảnh).
- `list_sync_targets()` trả đúng 2 dòng theo thứ tự: `u-lan | garmin | 05:45:00`,
  `u-minh | garmin | 06:30:00` (B chưa đặt giờ nên nhận mặc định). Không có `u-hoa` (bị khoá) và
  `u-tuan` (kết nối `invalid`).
- `source_connections_thay_duoc = 0`: chính `kinetiq_app` vẫn bị RLS chặn khi đọc bảng trực tiếp, hàm
  không mở rộng quyền của nó.

### MT-17-06 Trong ngữ cảnh A vẫn thấy cả B, bảng cá nhân vẫn chỉ của A

```bash
psql_app <<'SQL'
begin;
select set_config('app.user_id', 'u-lan', true), set_config('app.role', 'member', true);
select * from list_sync_targets();
select user_id from source_connections;
rollback;
SQL
```

Mong đợi: `list_sync_targets()` vẫn 2 dòng `u-lan`, `u-minh` như MT-17-05; `select user_id from
source_connections` chỉ 1 dòng `u-lan`.

### MT-17-07 Lỗi: `kinetiq_app` không chuyển sang `kinetiq_scheduler` được

```bash
psql_app <<'SQL'
set role kinetiq_scheduler;
select current_user;
SQL
```

Mong đợi: `ERROR:  permission denied to set role "kinetiq_scheduler"`; `current_user` vẫn là
`kinetiq_app`.

### MT-17-08 Lỗi: `kinetiq_scheduler` không đọc được bảng cá nhân khác

```bash
psql_su <<'SQL'
set role kinetiq_scheduler;
select current_user;
select count(*) from sleeps;
select user_id from sync_runs;
select user_id from raw_payloads;
select telegram_enabled from notification_prefs;
select email from "user";
SQL
```

Mong đợi: `current_user = kinetiq_scheduler`; năm câu sau lần lượt báo
`ERROR:  permission denied for table sleeps`, `… sync_runs`, `… raw_payloads`, `… notification_prefs`,
`… user`.

### MT-17-09 Lỗi: `kinetiq_scheduler` không đọc được cột key mã hoá

```bash
psql_su <<'SQL'
set role kinetiq_scheduler;
select encrypted_key from source_connections;
select key_iv from source_connections;
select * from source_connections;
select user_id, source, status from source_connections order by 1;
select user_id, morning_time from notification_prefs;
SQL
```

Mong đợi:
- Ba câu đầu báo `ERROR:  permission denied for table source_connections`.
- Câu thứ tư trả 4 dòng (`u-hoa`, `u-lan`, `u-minh` `active`; `u-tuan` `invalid`): policy riêng cho
  scheduler thấy mọi dòng, chỉ ở ba cột được cấp.
- Câu cuối trả 1 dòng `u-lan | 05:45:00`.

### MT-17-10 Lỗi: `kinetiq_app` không sửa hay đánh tráo được hàm

```bash
psql_app <<'SQL'
create or replace function list_sync_targets()
  returns table (user_id text, source text, morning_time time)
  language sql as $$ select 'u-gia', 'garmin', time '06:30' $$;
alter function list_sync_targets() security invoker;
create temp table "user"(id text, banned boolean);
create temp table source_connections(user_id text, source text, status text);
insert into source_connections values ('u-gia', 'garmin', 'active');
select * from list_sync_targets();
SQL
```

Mong đợi:
- `create or replace` báo `ERROR:  permission denied for schema public`.
- `alter function` báo `ERROR:  must be owner of function list_sync_targets`.
- Hai bảng tạm tạo được trong `pg_temp` của phiên, nhưng `list_sync_targets()` vẫn trả đúng 2 dòng
  `u-lan`, `u-minh`, không có `u-gia` (nhờ `search_path = public, pg_temp` và tên bảng ghi kèm schema).

### MT-17-11 `rls:check` vẫn bắt policy sai sau khi chấp nhận policy riêng của scheduler

```bash
psql_su -c "drop policy source_connections_select on source_connections"
psql_su -c "create policy sleeps_delete_scheduler on sleeps for delete to kinetiq_scheduler using (true)"
pnpm --filter @kinetiq/db rls:check; echo "exit=$?"
psql_su -c "create policy source_connections_select on source_connections for select using (user_id = app_user_id() or app_role() = 'admin')"
psql_su -c "drop policy sleeps_delete_scheduler on sleeps"
pnpm --filter @kinetiq/db rls:check; echo "exit=$?"
```

Mong đợi:
- Lần chạy đầu in `TRƯỢT sleeps: policy sleeps_delete_scheduler (DELETE cho kinetiq_scheduler) ngoài quy
  tắc: …` và `TRƯỢT source_connections: thiếu policy chung SELECT` (policy riêng của scheduler không bù
  được), dòng tổng `2/9 bảng cá nhân chưa đủ RLS`, `exit=1`.
- Sau khi khôi phục: 9 dòng `ĐẠT`, `exit=0`.

### MT-17-12 `listSyncTargets` qua `@kinetiq/db` và `loadSyncTargets` của worker

Chạy trong `apps/worker` (đã `pnpm build`), bằng chuỗi kết nối `kinetiq_app`, không bọc
`withUserContext`:

```bash
cd apps/worker
node --env-file=../../.env --input-type=module -e '
const { createDatabase } = await import("@kinetiq/db");
const { loadSyncTargets } = await import(new URL("./src/list-sync-targets.ts", "file://" + process.cwd() + "/").href);
const { db, pool } = createDatabase(process.env.KINETIQ_DATABASE_URL);
try { console.log(JSON.stringify(await loadSyncTargets(db))); } finally { await pool.end(); }'
cd ../..
```

Mong đợi: in đúng
`[{"userId":"u-lan","source":"garmin","morningTime":"05:45:00"},{"userId":"u-minh","source":"garmin","morningTime":"06:30:00"}]`;
không có `encryptedKey`, `keyIv` hay trường nào khác.

### MT-17-13 Dọn dữ liệu thử

```bash
psql_su -c "delete from \"user\" where id in ('u-lan', 'u-minh', 'u-hoa', 'u-tuan')"
psql_su -c "select count(*) from source_connections; select count(*) from notification_prefs; select count(*) from sleeps"
```

Mong đợi: `DELETE 4`; ba số đếm đều `0` (cascade từ `user`).

## MT-17-14 Khoá đã hết hạn không chặn đồng bộ

Better Auth chỉ gỡ cờ `banned` ở lần đăng nhập kế tiếp, nên `list_sync_targets()` (từ migration 0005) xét cả
`ban_expires`. Dữ liệu: bốn người, cùng có kết nối `garmin` `active`.

| Người | `banned` | `ban_expires` | Có trong danh sách |
|---|---|---|---|
| `t-perm` | true | null | không |
| `t-future` | true | now() + 2 giờ | không |
| `t-past` | true | now() − 1 phút | có |
| `t-stale` | false | now() + 1 ngày | có |

Bước: chạy khối SQL dưới đây bằng superuser (`psql_su`); khối tự `rollback` nên không để lại dữ liệu.

```sql
begin;
insert into "user"(id,name,email,role,banned,ban_expires) values
 ('t-perm','Khoá vĩnh viễn','t-perm@test.local','member',true,null),
 ('t-future','Khoá còn hạn','t-future@test.local','member',true,now()+interval '2 hours'),
 ('t-past','Hết hạn khoá','t-past@test.local','member',true,now()-interval '1 minute'),
 ('t-stale','Đã gỡ khoá','t-stale@test.local','member',false,now()+interval '1 day');
set local role kinetiq_app;
do $$ declare u text; begin foreach u in array array['t-perm','t-future','t-past','t-stale'] loop
  perform set_config('app.user_id', u, true);
  insert into source_connections(user_id, source, status, encrypted_key, key_iv)
    values (u, 'garmin', 'active', '\x00'::bytea, '\x00'::bytea);
end loop; perform set_config('app.user_id', '', true); end $$;
select current_user as role, string_agg(user_id, ',' order by user_id) as targets
  from list_sync_targets() where user_id like 't-%';
select count(*) as direct_read_rows from source_connections where user_id like 't-%';
rollback;
```

Mong đợi: `role = kinetiq_app`, `targets = t-past,t-stale`; `direct_read_rows = 0` (RLS vẫn chặn đọc thẳng
khi không có ngữ cảnh).
