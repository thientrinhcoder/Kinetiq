# Manual test #15: Chính sách RLS cho mọi bảng cá nhân và hàm `withUserContext` (BE)

AC của story: A truy vấn `sleeps` nhận 0 dòng của B; truy vấn thiếu ngữ cảnh nhận 0 dòng; Admin đọc
được nhưng không ghi được dòng của người khác. Evidence là câu lệnh SQL (hoặc lệnh) và kết quả, lưu ở
`evidence/15/MT-15-NN.txt`, che mọi mật khẩu.

## Chuẩn bị

- Postgres dev: container `kinetiq-postgres`, cổng **5433**. Không dùng cổng 5432.
- Database của lượt chạy lấy từ `KINETIQ_DATABASE_URL` trong `.env` gốc (luồng rls:
  `kinetiq_f11_rls`; agent QA: `kinetiq_f11_qa`). Thay `DB` dưới đây cho đúng.
- `pnpm install` rồi `pnpm build` ở gốc worktree (MT-15-11 dùng bản build của `@kinetiq/db`).
- Nạp biến từ `.env` vào shell, **không in giá trị**:

```bash
set -a; source .env; set +a
export DB=kinetiq_f11_rls
# Superuser postgres: chỉ dùng để dọn dữ liệu thử và đổi RLS ở MT-15-10. Superuser luôn vượt RLS.
psql_su() { docker exec -i kinetiq-postgres psql -U postgres -d "$DB" -v ON_ERROR_STOP=0 "$@"; }
# Đăng nhập thật bằng kinetiq_app (role lúc chạy của API), mật khẩu đi qua biến môi trường.
psql_app() { docker exec -i -e PGPASSWORD="$KINETIQ_APP_PASSWORD" kinetiq-postgres \
  psql -h 127.0.0.1 -U kinetiq_app -d "$DB" -v ON_ERROR_STOP=0 "$@"; }
# Đăng nhập thật bằng kinetiq_owner (chủ bảng) cho MT-15-09.
psql_owner() { docker exec -i -e PGPASSWORD="$KINETIQ_OWNER_PASSWORD" kinetiq-postgres \
  psql -h 127.0.0.1 -U kinetiq_owner -d "$DB" -v ON_ERROR_STOP=0 "$@"; }
```

Ngữ cảnh trong psql đặt giống hệt `withUserContext`: trong một transaction,
`select set_config('app.user_id', '<id>', true), set_config('app.role', '<role>', true);`.

Người dùng thử (MT-15-03 dựng):

| Vai | id | Họ tên | Email | Role |
|---|---|---|---|---|
| A | `u-lan` | Trần Thị Lan | `lan.tran@kinetiq.local` | `member` |
| B | `u-minh` | Nguyễn Minh Anh | `minh.nguyen@kinetiq.local` | `member` |
| C | `u-hoa` | Lê Văn Hoà | `hoa.le@kinetiq.local` | `admin` |

Dữ liệu `sleeps`: A có 2 đêm (06/12/2026 ngủ 23.400 giây, 07/12/2026 ngủ 24.720 giây, đêm 07/12 trỏ tới
bản thô của A); B có 1 đêm (07/12/2026 ngủ 26.100 giây, trỏ tới bản thô của B). C không có dữ liệu.
Ca MT-15-06 đến MT-15-09 chạy trong `begin … rollback` hoặc chỉ thử ghi bị chặn, nên dữ liệu gốc giữ
nguyên giữa các ca; MT-15-12 kiểm lại.

## Các ca

### MT-15-01 Máy sạch: migrate xong và `rls:check` thoát 0

```bash
docker exec kinetiq-postgres psql -U postgres -c "DROP DATABASE IF EXISTS $DB WITH (FORCE)"
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate
pnpm --filter @kinetiq/db rls:check; echo "exit=$?"
```

Dữ liệu: database `$DB` bị xoá hoàn toàn trước khi chạy.
Mong đợi:
- `migrate` in `[✓] migrations applied successfully!`.
- `rls:check` in 9 dòng `ĐẠT   <bảng>` (`activities`, `daily_metrics`, `hr_samples`,
  `notification_prefs`, `raw_payloads`, `scores`, `sleeps`, `source_connections`, `sync_runs`), rồi
  `RLS phủ đủ 9 bảng cá nhân (loại trừ: user, session, account, verification, passkey, login_throttle)`;
  `exit=0`.

### MT-15-02 Catalog: RLS bật, ép và đủ bốn policy trên chín bảng

```bash
psql_su <<'SQL'
select c.relname, c.relrowsecurity as enabled, c.relforcerowsecurity as forced,
       (select string_agg(p.cmd, ',' order by p.cmd) from pg_policies p
         where p.schemaname = 'public' and p.tablename = c.relname) as policies
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' order by 1;
select policyname, cmd, roles, qual, with_check from pg_policies where tablename = 'sleeps' order by 1;
select proname, provolatile, pg_get_functiondef(oid) like '%nullif(current_setting%' as dung_nullif
  from pg_proc where proname in ('app_user_id', 'app_role') order by 1;
SQL
```

Mong đợi:
- Chín bảng cá nhân: `enabled = t`, `forced = t`, `policies = DELETE,INSERT,SELECT,UPDATE`.
- Sáu bảng auth (`account`, `login_throttle`, `passkey`, `session`, `user`, `verification`):
  `enabled = f`, `forced = f`, `policies` rỗng.
- Bốn policy của `sleeps`, `roles = {public}`:
  - `sleeps_delete | DELETE | (user_id = app_user_id())` và `with_check` rỗng;
  - `sleeps_insert | INSERT |` `qual` rỗng, `with_check = (user_id = app_user_id())`;
  - `sleeps_select | SELECT | ((user_id = app_user_id()) OR (app_role() = 'admin'::text))`;
  - `sleeps_update | UPDATE | (user_id = app_user_id())`, `with_check = (user_id = app_user_id())`.
- `app_role` và `app_user_id`: `provolatile = s` (stable), `dung_nullif = t`.

### MT-15-03 Dựng dữ liệu A, B, C bằng `kinetiq_app` dưới FORCE RLS

Bảng `user` không có RLS. Dữ liệu cá nhân ghi trong ngữ cảnh của chính chủ, kể cả `sleeps` có
`raw_payload_id` trỏ tới bản thô của chính mình (khoá ngoại ghép kiểm dưới FORCE RLS).

```bash
psql_su -c "delete from \"user\" where id in ('u-lan', 'u-minh', 'u-hoa')"
psql_app <<'SQL'
insert into "user"(id, name, email, role) values
  ('u-lan',  'Trần Thị Lan',    'lan.tran@kinetiq.local',    'member'),
  ('u-minh', 'Nguyễn Minh Anh', 'minh.nguyen@kinetiq.local', 'member'),
  ('u-hoa',  'Lê Văn Hoà',      'hoa.le@kinetiq.local',      'admin');
begin;
select set_config('app.user_id', 'u-lan', true), set_config('app.role', 'member', true);
insert into raw_payloads(id, user_id, endpoint, window_start, window_end, payload, payload_hash)
  values ('0d6f2c1e-6a1b-4c39-9d0e-3f6b7a2c9e14', 'u-lan', 'sleep-daily', '2026-12-06', '2026-12-07',
          '{"sleepTimeSeconds": 24720}', 'a3f1c2');
insert into sleeps(user_id, sleep_date, raw_payload_id, sleep_start, sleep_end, asleep_seconds) values
  ('u-lan', '2026-12-06', null, '2026-12-05 23:05+07', '2026-12-06 06:10+07', 23400),
  ('u-lan', '2026-12-07', '0d6f2c1e-6a1b-4c39-9d0e-3f6b7a2c9e14', '2026-12-06 23:12+07', '2026-12-07 06:24+07', 24720);
commit;
begin;
select set_config('app.user_id', 'u-minh', true), set_config('app.role', 'member', true);
insert into raw_payloads(id, user_id, endpoint, window_start, window_end, payload, payload_hash)
  values ('7b2e9a40-3c1d-4e8f-a512-6d0c9b3e1f27', 'u-minh', 'sleep-daily', '2026-12-07', '2026-12-07',
          '{"sleepTimeSeconds": 26100}', 'b81d07');
insert into sleeps(user_id, sleep_date, raw_payload_id, sleep_start, sleep_end, asleep_seconds) values
  ('u-minh', '2026-12-07', '7b2e9a40-3c1d-4e8f-a512-6d0c9b3e1f27', '2026-12-06 22:40+07', '2026-12-07 05:55+07', 26100);
commit;
SQL
psql_su -c "select user_id, sleep_date, asleep_seconds, raw_payload_id is not null as co_ban_tho from sleeps order by 1, 2"
```

Mong đợi: `INSERT 0 3`; mỗi khối `INSERT 0 1` (raw_payloads), `INSERT 0 2` (A) hoặc `INSERT 0 1` (B),
`COMMIT`, không lỗi khoá ngoại. Kiểm bằng superuser thấy 3 dòng:

```
 user_id | sleep_date | asleep_seconds | co_ban_tho
---------+------------+----------------+------------
 u-lan   | 2026-12-06 |          23400 | f
 u-lan   | 2026-12-07 |          24720 | t
 u-minh  | 2026-12-07 |          26100 | t
```

### MT-15-04 (AC 1) A truy vấn `sleeps` nhận 0 dòng của B

```bash
psql_app <<'SQL'
begin;
select set_config('app.user_id', 'u-lan', true), set_config('app.role', 'member', true);
select user_id, sleep_date, asleep_seconds from sleeps order by 1, 2;
select count(*) as dong_cua_b from sleeps where user_id = 'u-minh';
select count(*) as ban_tho_cua_b from raw_payloads where user_id = 'u-minh';
commit;
SQL
```

Mong đợi: lệnh đầu chỉ trả 2 dòng của `u-lan` (06/12 `23400`, 07/12 `24720`); `dong_cua_b = 0`;
`ban_tho_cua_b = 0`.

### MT-15-05 (AC 2) Truy vấn thiếu ngữ cảnh nhận 0 dòng

```bash
psql_app <<'SQL'
select nullif(current_setting('app.user_id', true), '') as user_id, app_role() as role;
select count(*) as sleeps_khong_ngu_canh from sleeps;
select count(*) as raw_khong_ngu_canh from raw_payloads;
begin;
select set_config('app.user_id', 'u-lan', true), set_config('app.role', 'member', true);
select count(*) as trong_transaction_cua_a from sleeps;
commit;
select app_user_id() as sau_commit, count(*) as sleeps_sau_commit from sleeps;
insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds)
  values ('u-lan', '2026-12-08', '2026-12-07 23:00+07', '2026-12-08 06:00+07', 25200);
SQL
```

Mong đợi:
- Đầu phiên: `user_id` và `role` đều rỗng (null); `sleeps_khong_ngu_canh = 0`, `raw_khong_ngu_canh = 0`
  dù database có 3 dòng `sleeps` và 2 bản thô.
- Trong transaction của A: `2`. Sau `commit` trên **cùng phiên**: `sau_commit` rỗng,
  `sleeps_sau_commit = 0` (ngữ cảnh cấp transaction không ở lại).
- `insert` không ngữ cảnh: `ERROR:  new row violates row-level security policy for table "sleeps"`.

### MT-15-06 (AC 3) Admin đọc được nhưng không ghi được dòng của người khác

```bash
psql_app <<'SQL'
begin;
select set_config('app.user_id', 'u-hoa', true), set_config('app.role', 'admin', true);
select user_id, sleep_date, asleep_seconds from sleeps order by 1, 2;
update sleeps set asleep_seconds = 1 where user_id = 'u-minh';
delete from sleeps where user_id = 'u-lan';
savepoint s;
insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds)
  values ('u-minh', '2026-12-08', '2026-12-07 23:00+07', '2026-12-08 06:00+07', 25200);
rollback to s;
savepoint s;
insert into raw_payloads(user_id, endpoint, window_start, window_end, payload, payload_hash)
  values ('u-lan', 'sleep-daily', '2026-12-08', '2026-12-08', '{}', 'c0ffee');
rollback to s;
select user_id, sleep_date, asleep_seconds from sleeps order by 1, 2;
commit;
SQL
```

Mong đợi:
- `select` đầu trả đủ 3 dòng của A và B.
- `update` trả `UPDATE 0`; `delete` trả `DELETE 0` (dòng của người khác không lọt qua `using` của
  policy ghi).
- Hai `insert` mang `user_id` người khác đều báo
  `ERROR:  new row violates row-level security policy for table "sleeps"` (rồi `"raw_payloads"`).
- `select` cuối vẫn 3 dòng, `asleep_seconds` của `u-minh` vẫn `26100`.

### MT-15-07 Thành viên update/delete chéo: A không sửa, không xoá được dòng của B

```bash
psql_app <<'SQL'
begin;
select set_config('app.user_id', 'u-lan', true), set_config('app.role', 'member', true);
update sleeps set asleep_seconds = 1 where user_id = 'u-minh';
delete from sleeps where user_id = 'u-minh';
delete from raw_payloads where user_id = 'u-minh';
update sleeps set asleep_seconds = 23460 where user_id = 'u-lan' and sleep_date = '2026-12-06';
rollback;
SQL
psql_su -c "select user_id, sleep_date, asleep_seconds from sleeps order by 1, 2"
```

Mong đợi: `UPDATE 0`, `DELETE 0`, `DELETE 0` cho dòng của B; `UPDATE 1` cho dòng của chính A (đối
chứng rằng quyền ghi của A vẫn chạy). Sau `rollback`, superuser vẫn thấy 3 dòng với số giây như
MT-15-03.

### MT-15-08 `with check`: không ghi được dòng mang `user_id` của người khác

```bash
psql_app <<'SQL'
begin;
select set_config('app.user_id', 'u-lan', true), set_config('app.role', 'member', true);
savepoint s;
insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds)
  values ('u-minh', '2026-12-08', '2026-12-07 23:00+07', '2026-12-08 06:00+07', 25200);
rollback to s;
savepoint s;
update sleeps set user_id = 'u-minh' where user_id = 'u-lan' and sleep_date = '2026-12-06';
rollback to s;
savepoint s;
insert into sleeps(user_id, sleep_date, raw_payload_id, sleep_start, sleep_end, asleep_seconds)
  values ('u-lan', '2026-12-05', '7b2e9a40-3c1d-4e8f-a512-6d0c9b3e1f27', '2026-12-04 23:00+07', '2026-12-05 06:00+07', 25200);
rollback to s;
insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds)
  values ('u-lan', '2026-12-07', '2026-12-06 23:40+07', '2026-12-07 06:05+07', 21900)
  on conflict on constraint sleeps_natural_key do update set asleep_seconds = excluded.asleep_seconds
  returning user_id, sleep_date, asleep_seconds;
rollback;
SQL
```

Mong đợi:
- `insert` mang `user_id = 'u-minh'`: `ERROR:  new row violates row-level security policy for table "sleeps"`.
- `update` đổi `user_id` sang `u-minh`: cùng lỗi trên (`with check` của policy update).
- Dòng của A trỏ tới bản thô của B: `ERROR:  insert or update on table "sleeps" violates foreign key
  constraint "sleeps_raw_payload_fk"`, `DETAIL:  Key is not present in table "raw_payloads".`
- Upsert dòng của chính A: trả `u-lan | 2026-12-07 | 21900` (RLS không cản `on conflict … do update`
  trên dòng của mình).

### MT-15-09 `kinetiq_owner` (chủ bảng) cũng bị RLS

```bash
psql_owner <<'SQL'
select current_user, (select rolbypassrls from pg_roles where rolname = current_user) as bypassrls;
select count(*) as owner_khong_ngu_canh from sleeps;
insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds)
  values ('u-lan', '2026-12-08', '2026-12-07 23:00+07', '2026-12-08 06:00+07', 25200);
begin;
select set_config('app.user_id', 'u-lan', true), set_config('app.role', 'member', true);
select count(*) as owner_ngu_canh_a from sleeps;
rollback;
begin;
delete from "user" where id = 'u-minh';
select set_config('app.user_id', 'u-hoa', true), set_config('app.role', 'admin', true);
select user_id, count(*) from sleeps group by 1 order by 1;
rollback;
SQL
```

Mong đợi:
- `current_user = kinetiq_owner`, `bypassrls = f`.
- `owner_khong_ngu_canh = 0` dù có 3 dòng; `insert` không ngữ cảnh báo
  `new row violates row-level security policy for table "sleeps"`.
- Trong ngữ cảnh A: `owner_ngu_canh_a = 2`.
- Xoá `user` B không ngữ cảnh vẫn `DELETE 1` (cascade xuống `sleeps`, `raw_payloads` không bị RLS
  chặn); trong cùng transaction admin chỉ còn thấy `u-lan | 2`. `rollback` trả lại B.

### MT-15-10 `rls:check` phát hiện bảng thiếu RLS hoặc thiếu policy

```bash
psql_su -c "alter table sleeps disable row level security"
pnpm --filter @kinetiq/db rls:check; echo "exit=$?"
psql_su -c "alter table sleeps enable row level security"
psql_su <<'SQL'
alter table scores no force row level security;
drop policy hr_samples_delete on hr_samples;
create table public.probe_notes (id int, user_id text);
SQL
pnpm --filter @kinetiq/db rls:check; echo "exit=$?"
psql_su <<'SQL'
alter table scores force row level security;
create policy hr_samples_delete on hr_samples for delete using (user_id = app_user_id());
drop table public.probe_notes;
SQL
pnpm --filter @kinetiq/db rls:check; echo "exit=$?"
```

Mong đợi:
- Lần 1: dòng `TRƯỢT sleeps: chưa ENABLE ROW LEVEL SECURITY`, dòng tổng `1/9 bảng cá nhân chưa đủ RLS`,
  exit khác 0 (pnpm báo `ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL … Exit status 1`).
- Lần 2: ba dòng `TRƯỢT hr_samples: thiếu policy chung DELETE`, `TRƯỢT probe_notes: chưa ENABLE ROW LEVEL
  SECURITY; chưa FORCE ROW LEVEL SECURITY; thiếu policy chung SELECT, INSERT, UPDATE, DELETE`,
  `TRƯỢT scores: chưa FORCE ROW LEVEL SECURITY`; tổng `3/10 bảng cá nhân chưa đủ RLS`; exit khác 0.
- Lần 3 (đã khôi phục): `RLS phủ đủ 9 bảng cá nhân …`, `exit=0`.

### MT-15-11 Gọi `withUserContext` từ script nhỏ

Script tạm đặt trong `packages/db` để tự tham chiếu gói `@kinetiq/db` (bản build), chạy bằng
`KINETIQ_DATABASE_URL` (role `kinetiq_app`), rồi xoá.

```bash
cat > packages/db/mt-15-with-user-context.mjs <<'EOF'
import { sql } from "drizzle-orm";
import { createDatabase, withUserContext } from "@kinetiq/db";

const { db, pool } = createDatabase(process.env.KINETIQ_DATABASE_URL ?? "");
const lan = { userId: "u-lan", role: "member" };
const hoa = { userId: "u-hoa", role: "admin" };
const owners = async (tx) =>
  (await tx.execute(sql`select user_id, sleep_date::text as d from sleeps order by 1, 2`)).rows
    .map((r) => `${r.user_id}@${r.d}`)
    .join(", ") || "(0 dòng)";
const pgCode = (e) => e?.cause?.code ?? e?.code ?? e?.message;

try {
  console.log("1. A (u-lan, member):", await withUserContext(db, lan, owners));
  console.log("2. Không ngữ cảnh (db gốc):", await owners(db));
  console.log("3. Admin (u-hoa):", await withUserContext(db, hoa, owners));
  const changed = await withUserContext(db, hoa, async (tx) =>
    (await tx.execute(sql`update sleeps set asleep_seconds = 1 where user_id = 'u-minh'`)).rowCount);
  console.log("4. Admin update dòng của B, số dòng bị sửa:", changed);
  try {
    await withUserContext(db, lan, (tx) =>
      tx.execute(sql`insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds)
        values ('u-minh', '2026-12-09', '2026-12-08 23:00+07', '2026-12-09 06:00+07', 25200)`));
    console.log("5. A insert dòng của B: KHÔNG bị chặn (SAI)");
  } catch (e) {
    console.log("5. A insert dòng của B bị chặn, mã:", pgCode(e));
  }
  try {
    await withUserContext(db, lan, async (tx) => {
      await tx.execute(sql`delete from sleeps where user_id = 'u-lan'`);
      throw new Error("lỗi giả lập");
    });
  } catch (e) {
    console.log("6. Lỗi trong callback được ném lại:", e.message);
  }
  console.log("7. Dòng của A sau transaction lỗi (phải còn đủ):", await withUserContext(db, lan, owners));
  const after = await db.execute(
    sql`select nullif(current_setting('app.user_id', true), '') as uid, (select count(*)::int from sleeps) as n`);
  console.log("8. Kết nối pool sau các transaction:", JSON.stringify(after.rows[0]));
  for (const ctx of [{ userId: " ", role: "member" }, { userId: "u-lan", role: "system" }]) {
    try {
      await withUserContext(db, ctx, owners);
      console.log("9. KHÔNG ném lỗi (SAI)");
    } catch (e) {
      console.log("9. Tham số sai bị từ chối:", e.message);
    }
  }
} finally {
  await pool.end();
}
EOF
(cd packages/db && node --env-file=../../.env mt-15-with-user-context.mjs; echo "exit=$?")
rm packages/db/mt-15-with-user-context.mjs
```

Mong đợi (đúng từng dòng):

```
1. A (u-lan, member): u-lan@2026-12-06, u-lan@2026-12-07
2. Không ngữ cảnh (db gốc): (0 dòng)
3. Admin (u-hoa): u-lan@2026-12-06, u-lan@2026-12-07, u-minh@2026-12-07
4. Admin update dòng của B, số dòng bị sửa: 0
5. A insert dòng của B bị chặn, mã: 42501
6. Lỗi trong callback được ném lại: lỗi giả lập
7. Dòng của A sau transaction lỗi (phải còn đủ): u-lan@2026-12-06, u-lan@2026-12-07
8. Kết nối pool sau các transaction: {"uid":null,"n":0}
9. Tham số sai bị từ chối: withUserContext: thiếu userId
9. Tham số sai bị từ chối: withUserContext: role không hợp lệ "system" (chỉ nhận admin hoặc member)
exit=0
```

### MT-15-12 Dữ liệu gốc còn nguyên, dọn dữ liệu thử

```bash
psql_su -c "select user_id, sleep_date, asleep_seconds from sleeps order by 1, 2"
psql_su -c "delete from \"user\" where id in ('u-lan', 'u-minh', 'u-hoa')"
psql_su -Atc "select count(*) from sleeps; select count(*) from raw_payloads"
pnpm --filter @kinetiq/db spike:rls-pool; echo "exit=$?"
```

Mong đợi: `select` đầu đúng 3 dòng như MT-15-03 (`23400`, `24720`, `26100`); `DELETE 3`; hai số đếm
sau đều `0` (cascade); `spike:rls-pool` in bảng kết quả, dòng `KẾT LUẬN: set_config(…, true) không rò;
…` và `exit=0`.
