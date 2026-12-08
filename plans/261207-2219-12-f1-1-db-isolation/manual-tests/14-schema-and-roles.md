# Manual test #14: Schema Drizzle, role `kinetiq_owner` và `kinetiq_app`, migration đầu (BE)

AC của story: `kinetiq_app` không có quyền bỏ qua RLS; máy sạch migrate xong. Evidence là câu lệnh
SQL và kết quả, lưu ở `evidence/14/MT-14-NN.txt`, che mọi mật khẩu.

## Chuẩn bị

- Postgres dev: container `kinetiq-postgres`, cổng **5433**. Không dùng cổng 5432.
- Database của lượt chạy lấy từ `KINETIQ_DATABASE_OWNER_URL` trong `.env` gốc (luồng schema:
  `kinetiq_f11_schema`; agent QA: `kinetiq_f11_qa`). Thay `DB` dưới đây cho đúng.
- `pnpm install` ở gốc worktree.
- Nạp biến từ `.env` vào shell, **không in giá trị**:

```bash
set -a; source .env; set +a
export DB=kinetiq_f11_schema
# Superuser postgres: dựng dữ liệu thử. Superuser luôn vượt RLS, nên các ca dữ liệu vẫn chạy
# được sau khi migration RLS (#15) đã áp.
psql_su() { docker exec -i kinetiq-postgres psql -U postgres -d "$DB" -v ON_ERROR_STOP=0 "$@"; }
# Đăng nhập thật bằng kinetiq_app qua TCP (mật khẩu truyền bằng biến môi trường, không lên dòng lệnh).
psql_app() { docker exec -i -e PGPASSWORD="$KINETIQ_APP_PASSWORD" kinetiq-postgres \
  psql -h 127.0.0.1 -U kinetiq_app -d "$DB" -v ON_ERROR_STOP=0 "$@"; }
```

Dữ liệu thử dùng hai thành viên `u-lan` (Trần Thị Lan, `lan.tran@kinetiq.local`) và `u-minh` (Nguyễn
Minh Anh, `minh.nguyen@kinetiq.local`). Ca MT-14-05 đến MT-14-09 chạy trong `begin … rollback` nên
không để lại dữ liệu.

## Các ca

### MT-14-01 Máy sạch: drop database rồi setup và migrate

```bash
docker exec kinetiq-postgres psql -U postgres -c "DROP DATABASE IF EXISTS $DB WITH (FORCE)"
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate
psql_su -Atc "select tablename from pg_tables where schemaname='public' order by 1"
psql_su -Atc "select count(*) from drizzle.__drizzle_migrations"
```

Dữ liệu: database `$DB` bị xoá hoàn toàn trước khi chạy.
Mong đợi:
- `db:setup` in `Đã cập nhật role kinetiq_owner` (hoặc `Đã tạo` nếu cụm Postgres mới), tương tự cho
  `kinetiq_app`, rồi `Đã tạo database …` và `Đã cấp quyền DML trên … cho kinetiq_app`; exit 0.
- `migrate` in `[✓] migrations applied successfully!`; exit 0.
- Danh sách bảng có đủ 15 bảng: `account`, `activities`, `daily_metrics`, `hr_samples`,
  `login_throttle`, `notification_prefs`, `passkey`, `raw_payloads`, `scores`, `session`, `sleeps`,
  `source_connections`, `sync_runs`, `user`, `verification`.
- Số migration đã áp bằng số dòng của `packages/db/drizzle/meta/_journal.json` (sau #14 là `3`; sau
  khi có migration RLS và scheduler thì lớn hơn tương ứng).

### MT-14-02 Không role nào của Kinetiq vượt được RLS

```bash
psql_su -c "select rolname, rolbypassrls, rolsuper, rolcreaterole, rolcreatedb from pg_roles where rolname in ('kinetiq_owner','kinetiq_app') order by 1"
```

Mong đợi: hai dòng, mọi cột thuộc tính đều `f`:

```
    rolname    | rolbypassrls | rolsuper | rolcreaterole | rolcreatedb
---------------+--------------+----------+---------------+-------------
 kinetiq_app   | f            | f        | f             | f
 kinetiq_owner | f            | f        | f             | f
```

### MT-14-03 `kinetiq_app` không tạo được bảng, không tự cấp được BYPASSRLS

```bash
psql_app <<'SQL'
select current_user;
create table app_probe (id int);
alter role kinetiq_app bypassrls;
SQL
```

Mong đợi:
- `current_user` là `kinetiq_app` (đăng nhập thật, không phải `SET ROLE`).
- `create table` báo `ERROR:  permission denied for schema public`.
- `alter role` báo `ERROR:  permission denied to alter role`, `DETAIL:  Only roles with the
  CREATEROLE attribute and the ADMIN option on role "kinetiq_app" may alter this role.`
- `psql_su -Atc "select to_regclass('public.app_probe')"` trả rỗng.

### MT-14-04 `kinetiq_owner` sở hữu mọi bảng, `kinetiq_app` không sở hữu bảng nào, chỉ có DML

```bash
psql_su <<'SQL'
select tableowner, count(*) from pg_tables where schemaname = 'public' group by 1;
select count(*) as app_owned from pg_class c join pg_roles r on r.oid = c.relowner
  where r.rolname = 'kinetiq_app';
select table_name, string_agg(privilege_type, ',' order by privilege_type) as privileges
  from information_schema.role_table_grants
  where grantee = 'kinetiq_app' and table_schema = 'public'
    and table_name in ('source_connections','sync_runs','raw_payloads','daily_metrics','sleeps',
                       'hr_samples','activities','scores','notification_prefs')
  group by 1 order by 1;
SQL
```

Mong đợi:
- Một dòng `kinetiq_owner | 15`.
- `app_owned` = `0` (kể cả index, sequence).
- Chín dòng, mỗi dòng `DELETE,INSERT,SELECT,UPDATE` (không có `TRUNCATE`, `REFERENCES`, `TRIGGER`).

### MT-14-05 Khoá chống trùng của chín bảng cá nhân

```bash
psql_su -c "select conrelid::regclass as bang, conname, pg_get_constraintdef(oid) as dinh_nghia
  from pg_constraint
  where contype in ('u','p') and conrelid::regclass::text in ('source_connections','sync_runs',
    'raw_payloads','daily_metrics','sleeps','hr_samples','activities','scores','notification_prefs')
  order by 1, 2"
```

Mong đợi (thứ tự cột đúng như dưới, cột đầu luôn là `user_id` trừ khoá chính `id`):

| Bảng | Ràng buộc | Cột |
|---|---|---|
| `activities` | `activities_natural_key` | `(user_id, source, source_activity_id)` |
| `daily_metrics` | `daily_metrics_natural_key` | `(user_id, source, metric_date)` |
| `hr_samples` | `hr_samples_pkey` | `(user_id, source, ts)` |
| `notification_prefs` | `notification_prefs_pkey` | `(user_id)` |
| `raw_payloads` | `raw_payloads_natural_key` | `(user_id, source, endpoint, window_start)` |
| `raw_payloads` | `raw_payloads_user_id_id_key` | `(user_id, id)` |
| `scores` | `scores_natural_key` | `(user_id, score_date, kind, algo_version)` |
| `sleeps` | `sleeps_natural_key` | `(user_id, source, sleep_date)` |
| `source_connections` | `source_connections_user_source_key` | `(user_id, source)` |

Cùng các khoá chính `…_pkey (id)` của bảng có cột `id`.

Thử ghi trùng và upsert:

```bash
psql_su <<'SQL'
begin;
insert into "user"(id, name, email) values
  ('u-lan', 'Trần Thị Lan', 'lan.tran@kinetiq.local'),
  ('u-minh', 'Nguyễn Minh Anh', 'minh.nguyen@kinetiq.local');
insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds)
  values ('u-lan', '2026-12-07', '2026-12-06 23:12+07', '2026-12-07 06:24+07', 24720);
savepoint s;
insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds)
  values ('u-lan', '2026-12-07', '2026-12-06 23:40+07', '2026-12-07 06:05+07', 21900);
rollback to s;
insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds)
  values ('u-lan', '2026-12-07', '2026-12-06 23:40+07', '2026-12-07 06:05+07', 21900)
  on conflict on constraint sleeps_natural_key do update set asleep_seconds = excluded.asleep_seconds;
select count(*), max(asleep_seconds) from sleeps where user_id = 'u-lan';
insert into activities(user_id, source_activity_id, activity_type, start_at, duration_seconds) values
  ('u-lan',  '21345678901', 'running', '2026-12-07 17:30+07', 2710.5),
  ('u-minh', '21345678901', 'running', '2026-12-07 05:45+07', 1834);
insert into hr_samples(user_id, ts, bpm) values ('u-lan', '2026-12-07 08:00+07', 62);
savepoint s;
insert into hr_samples(user_id, ts, bpm) values ('u-lan', '2026-12-07 08:00+07', 64);
rollback to s;
insert into scores(user_id, score_date, kind, value, algo_version, confidence) values
  ('u-lan', '2026-12-07', 'recovery', 62.4, '1.0.0', 'provisional'),
  ('u-lan', '2026-12-07', 'recovery', 58.9, '1.1.0', 'provisional');
savepoint s;
insert into scores(user_id, score_date, kind, value, algo_version, confidence)
  values ('u-lan', '2026-12-07', 'recovery', 70, '1.0.0', 'full');
rollback to s;
rollback;
SQL
```

Mong đợi:
- Lần ghi `sleeps` thứ hai báo `duplicate key value violates unique constraint "sleeps_natural_key"`.
- Bản `on conflict … do update` thành công; `select` trả `1 | 21900` (một dòng, đã ghi đè).
- Hai `activities` cùng `source_activity_id` `21345678901` nhưng khác người: `INSERT 0 2`.
- `hr_samples` trùng `(u-lan, garmin, 08:00)` báo `duplicate key … "hr_samples_pkey"`.
- `scores` khác `algo_version` (`1.0.0`, `1.1.0`): `INSERT 0 2`; ghi lại `1.0.0` báo
  `duplicate key … "scores_natural_key"`.

### MT-14-06 Bản chuẩn hoá chỉ trỏ được tới bản thô của chính người đó

```bash
psql_su <<'SQL'
begin;
insert into "user"(id, name, email) values
  ('u-lan', 'Trần Thị Lan', 'lan.tran@kinetiq.local'),
  ('u-minh', 'Nguyễn Minh Anh', 'minh.nguyen@kinetiq.local');
insert into raw_payloads(id, user_id, endpoint, window_start, window_end, payload, payload_hash)
  values ('0d6f2c1e-6a1b-4c39-9d0e-3f6b7a2c9e14', 'u-lan', 'sleep-daily', '2026-12-07', '2026-12-07',
          '{"sleepTimeSeconds": 24720}', 'a3f1c2');
insert into daily_metrics(user_id, metric_date, raw_payload_id, resting_hr_bpm)
  values ('u-lan', '2026-12-07', '0d6f2c1e-6a1b-4c39-9d0e-3f6b7a2c9e14', 54);
savepoint s;
insert into daily_metrics(user_id, metric_date, raw_payload_id, resting_hr_bpm)
  values ('u-minh', '2026-12-07', '0d6f2c1e-6a1b-4c39-9d0e-3f6b7a2c9e14', 61);
rollback to s;
delete from raw_payloads where id = '0d6f2c1e-6a1b-4c39-9d0e-3f6b7a2c9e14';
rollback;
SQL
```

Mong đợi:
- Dòng của `u-lan` trỏ tới bản thô của `u-lan`: `INSERT 0 1`.
- Dòng của `u-minh` trỏ tới bản thô của `u-lan` báo
  `violates foreign key constraint "daily_metrics_raw_payload_fk"`.
- Xoá lẻ bản thô đang được tham chiếu báo `violates foreign key constraint "daily_metrics_raw_payload_fk"`.

### MT-14-07 Xoá user thì xoá theo dữ liệu ở cả chín bảng

```bash
psql_su <<'SQL'
begin;
insert into "user"(id, name, email) values
  ('u-lan', 'Trần Thị Lan', 'lan.tran@kinetiq.local'),
  ('u-minh', 'Nguyễn Minh Anh', 'minh.nguyen@kinetiq.local');
insert into raw_payloads(id, user_id, endpoint, window_start, window_end, payload, payload_hash)
  values ('0d6f2c1e-6a1b-4c39-9d0e-3f6b7a2c9e14', 'u-lan', 'sleep-daily', '2026-12-07', '2026-12-07', '{}', 'a3f1c2');
insert into source_connections(user_id, encrypted_key, key_iv) values ('u-lan', '\x9f2c41aa', '\x0a1b2c3d4e5f60718293a4b5');
insert into sync_runs(user_id, trigger) values ('u-lan', 'manual');
insert into daily_metrics(user_id, metric_date, raw_payload_id, steps)
  values ('u-lan', '2026-12-07', '0d6f2c1e-6a1b-4c39-9d0e-3f6b7a2c9e14', 8432);
insert into sleeps(user_id, sleep_date, raw_payload_id, sleep_start, sleep_end, asleep_seconds)
  values ('u-lan', '2026-12-07', '0d6f2c1e-6a1b-4c39-9d0e-3f6b7a2c9e14', '2026-12-06 23:12+07', '2026-12-07 06:24+07', 24720);
insert into hr_samples(user_id, ts, bpm, raw_payload_id)
  values ('u-lan', '2026-12-07 08:00+07', 62, '0d6f2c1e-6a1b-4c39-9d0e-3f6b7a2c9e14');
insert into activities(user_id, source_activity_id, activity_type, start_at, duration_seconds) values
  ('u-lan', '21345678901', 'running', '2026-12-07 17:30+07', 2710.5),
  ('u-minh', '21345678902', 'strength_training', '2026-12-07 18:10+07', 2400);
insert into scores(user_id, score_date, kind, value, algo_version, confidence)
  values ('u-lan', '2026-12-07', 'strain', 11.1, '1.0.0', 'full');
insert into notification_prefs(user_id) values ('u-lan');
delete from "user" where id = 'u-lan';
select t, n from (
  select 'source_connections' t, count(*) n from source_connections where user_id = 'u-lan' union all
  select 'sync_runs', count(*) from sync_runs where user_id = 'u-lan' union all
  select 'raw_payloads', count(*) from raw_payloads where user_id = 'u-lan' union all
  select 'daily_metrics', count(*) from daily_metrics where user_id = 'u-lan' union all
  select 'sleeps', count(*) from sleeps where user_id = 'u-lan' union all
  select 'hr_samples', count(*) from hr_samples where user_id = 'u-lan' union all
  select 'activities', count(*) from activities where user_id = 'u-lan' union all
  select 'scores', count(*) from scores where user_id = 'u-lan' union all
  select 'notification_prefs', count(*) from notification_prefs where user_id = 'u-lan' union all
  select 'activities cua u-minh', count(*) from activities where user_id = 'u-minh') x;
rollback;
SQL
```

Mong đợi: `delete` trả `DELETE 1`, không lỗi khoá ngoại (khoá ngoại ghép tới `raw_payloads` không chặn
xoá dây chuyền); chín bảng của `u-lan` đều `0`; `activities cua u-minh` = `1`.

### MT-14-08 Ràng buộc CHECK và giá trị mặc định

```bash
psql_su <<'SQL'
begin;
insert into "user"(id, name, email) values ('u-lan', 'Trần Thị Lan', 'lan.tran@kinetiq.local');
insert into notification_prefs(user_id) values ('u-lan') returning morning_time, telegram_enabled;
insert into source_connections(user_id, encrypted_key, key_iv)
  values ('u-lan', '\x9f2c41aa', '\x0a1b2c3d4e5f60718293a4b5') returning source, status;
insert into sync_runs(user_id, trigger) values ('u-lan', 'morning') returning status, requested_at is not null as co_requested_at;
savepoint s; insert into scores(user_id, score_date, kind, value, algo_version, confidence) values ('u-lan', '2026-12-07', 'strain', 21.5, '1.0.0', 'full'); rollback to s;
savepoint s; insert into scores(user_id, score_date, kind, value, algo_version, confidence) values ('u-lan', '2026-12-07', 'recovery', 101, '1.0.0', 'full'); rollback to s;
savepoint s; insert into scores(user_id, score_date, kind, value, algo_version, confidence) values ('u-lan', '2026-12-07', 'hrv', 50, '1.0.0', 'full'); rollback to s;
savepoint s; insert into sync_runs(user_id, trigger) values ('u-lan', 'hourly'); rollback to s;
savepoint s; insert into daily_metrics(user_id, source, metric_date) values ('u-lan', 'xiaomi', '2026-12-07'); rollback to s;
savepoint s; insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds) values ('u-lan', '2026-12-07', '2026-12-07 06:24+07', '2026-12-06 23:12+07', 24720); rollback to s;
savepoint s; insert into hr_samples(user_id, ts, bpm) values ('u-lan', '2026-12-07 08:00+07', 0); rollback to s;
savepoint s; insert into daily_metrics(user_id, metric_date) values ('u-khong-co', '2026-12-07'); rollback to s;
rollback;
SQL
```

Mong đợi:
- `notification_prefs` mặc định `06:30:00 | f`.
- `source_connections` mặc định `garmin | unverified`; `sync_runs` mặc định `queued | t`.
- Lần lượt bị từ chối bởi `scores_value_range_check` (Strain 21,5), `scores_value_range_check`
  (Hồi phục 101), `scores_kind_check`, `sync_runs_trigger_check`, `daily_metrics_source_check`,
  `sleeps_window_check`, `hr_samples_bpm_check`, và khoá ngoại `daily_metrics_user_id_user_id_fk`
  (user không tồn tại).

### MT-14-09 `kinetiq_app` ghi được dữ liệu cá nhân (trước khi có RLS)

Chỉ chạy trên database chưa áp migration RLS (#15). Sau #15, ca này thay bằng kịch bản của #15.

```bash
psql_app <<'SQL'
begin;
insert into "user"(id, name, email) values ('u-lan', 'Trần Thị Lan', 'lan.tran@kinetiq.local');
insert into notification_prefs(user_id, morning_time) values ('u-lan', '06:00') returning morning_time;
update notification_prefs set telegram_enabled = true where user_id = 'u-lan';
delete from notification_prefs where user_id = 'u-lan';
truncate notification_prefs;
rollback;
SQL
```

Mong đợi: `insert` trả `06:00:00`; `UPDATE 1`; `DELETE 1`; `truncate` báo
`ERROR:  permission denied for table notification_prefs`.

### MT-14-10 Chạy lại migrate trên database đã đủ không đổi gì

```bash
pnpm --filter @kinetiq/db migrate
psql_su -Atc "select count(*) from drizzle.__drizzle_migrations"
pnpm --filter @kinetiq/db db:generate
git status --short packages/db/drizzle
```

Mong đợi: `migrate` exit 0, số migration không đổi so với MT-14-01; `db:generate` in
`No schema changes, nothing to migrate 😴`; `git status` không có tệp mới trong `packages/db/drizzle`.
