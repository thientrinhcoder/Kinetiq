# Manual test #43: pg-boss chạy đúng giờ, không chạy trùng khi khởi động lại

Story: [#43](https://github.com/thientrinhcoder/Kinetiq/issues/43). AC: khởi động lại container giữa giờ
không sinh job trùng. Báo cáo spike: [docs/spikes/pg-boss.md](../../../docs/spikes/pg-boss.md).

## Chuẩn bị

- Postgres Docker `kinetiq-postgres` cổng **5433**; database của lần chạy QA (ví dụ `kinetiq_e2_qa`).
- `.env` gốc repo có `KINETIQ_DATABASE_ADMIN_URL`, `KINETIQ_DATABASE_OWNER_URL` (kinetiq_owner tới
  database QA), mật khẩu ba role; `apps/worker/.env` có `KINETIQ_DATABASE_URL` (kinetiq_app tới cùng
  database). Không in giá trị các biến này vào evidence.
- Chạy lần lượt ở gốc repo:

```sh
pnpm install
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate
pnpm --filter @kinetiq/worker queue:migrate
```

- Truy vấn SQL chạy bằng superuser trong container (chỉ đọc):
  `docker exec kinetiq-postgres psql -U postgres -d <database> -c "<SQL>"`.
- Evidence lưu ở `plans/261208-2208-29-e2-garmin-sync/evidence/43/` dạng `MT-43-NN.txt`.

## MT-43-01: queue:migrate tạo schema bằng kinetiq_owner, chạy lại không lỗi

**Bước**

1. Chạy `pnpm --filter @kinetiq/worker queue:migrate` hai lần.
2. Chạy SQL:

```sql
select n.nspname, n.nspowner::regrole as owner from pg_namespace n where nspname = 'pgboss';
select version from pgboss.version;
select name, policy, retry_limit, retry_delay, retry_backoff, retry_delay_max, expire_seconds
  from pgboss.queue where name in ('sync-user', 'recompute-scores') order by name;
```

**Kết quả mong đợi**

- Lần 1 in `Đã tạo hàng đợi: sync-user, recompute-scores` (hoặc `Hàng đợi đã đủ` nếu database đã có),
  lần 2 in `Hàng đợi đã đủ`; cả hai in dòng `Quyền: kinetiq_app có USAGE và DML trên mọi bảng, không
  CREATE, không sở hữu đối tượng nào`; mã thoát 0.
- Chủ schema `pgboss` là `kinetiq_owner`; `version` = 48.
- `sync-user`: `standard`, 3, 60, `t`, 1800, 900. `recompute-scores`: `short`, 3, 30, `t`, (trống), 300.
- Không có migration drizzle mới (`ls packages/db/drizzle` vẫn tới `0005_…`).

## MT-43-02: quyền của kinetiq_app trên schema pgboss chỉ là DML

**Bước:** chạy SQL:

```sql
select has_schema_privilege('kinetiq_app', 'pgboss', 'USAGE') as usage,
       has_schema_privilege('kinetiq_app', 'pgboss', 'CREATE') as can_create;
select count(*) filter (where not has_table_privilege('kinetiq_app', c.oid, 'SELECT, INSERT, UPDATE, DELETE')) as thieu_dml,
       count(*) filter (where has_table_privilege('kinetiq_app', c.oid, 'TRUNCATE')) as co_truncate,
       count(*) filter (where c.relowner = 'kinetiq_app'::regrole) as app_so_huu
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'pgboss' and c.relkind in ('r', 'p');
select count(*) as security_definer from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'pgboss' and p.prosecdef;
```

Rồi thử DDL dưới quyền kinetiq_app (superuser đổi role trong phiên, không cần mật khẩu), mỗi câu một
lệnh `psql -c "set role kinetiq_app; <câu>"`:

```sql
create table pgboss.thu_quyen (id int);
drop table pgboss.job;
```

**Kết quả mong đợi:** `usage = t`, `can_create = f`; `thieu_dml = 0`, `co_truncate = 0`,
`app_so_huu = 0`; `security_definer = 0`; `create table` báo `permission denied for schema pgboss`,
`drop table` báo `must be owner of table job`.

## MT-43-03: chạy spike, cron đúng giờ Asia/Ho_Chi_Minh, khởi động lại không trùng

**Bước**

1. Chạy `pnpm --filter @kinetiq/worker spike:pgboss > evidence/43/MT-43-03.txt 2>&1` (mất 6–8 phút,
   không chạm vào máy trong lúc chạy).
2. Ghi PID của các worker con trong log (`chạy worker A, pid …`); sau khi spike kết thúc, kiểm
   `ps -p <pid A>,<pid B>,<pid C>,<pid D>` không còn tiến trình nào.

**Kết quả mong đợi**

- Mã thoát 0, dòng cuối `Kết luận: ĐẠT`.
- Bảng "Job tick theo mốc": mỗi mốc phút một dòng, không mốc nào xuất hiện hai lần; trễ từ đầu phút
  tới lúc tạo job dưới 12 giây (đo được 0,06–11,06 s); thiếu đúng một mốc phút trong lúc dừng ở P4.
- `spike-tz` có đúng 1 job, mốc khớp dòng `mong đợi …Z` in ở đầu (giờ VN − 7 giờ = UTC).
- Diễn biến có đủ: `P2: giết worker A khi mốc … mới gửi 1/3` (hoặc 2/3), `P2 xong`, `P3 xong`, `P4 xong`.
- Bảng số job theo khoá: cột `spike-sync-user (id cố định)` toàn 1; cột `naive` có ít nhất một khoá = 2
  (đối chứng, ở mốc bị SIGKILL).
- `missed once: bù 1 job …`; `spike-sparse-skip: … có 0 job`.

## MT-43-04: đếm job theo singleton_key bằng SQL sau spike

**Bước:** ngay sau MT-43-03, chạy:

```sql
select name, singleton_key, count(*) as so_job
  from pgboss.job where name in ('spike-sync-user', 'spike-sync-user-naive')
 group by name, singleton_key having count(*) > 1 order by name, singleton_key;
select name, date_trunc('minute', created_on) as moc, count(*)
  from pgboss.job where name = 'spike-tick' group by 1, 2 having count(*) > 1;
select name, count(*) as so_job, count(distinct singleton_key) as so_khoa
  from pgboss.job where name like 'spike-sync-user%' group by name;
```

**Kết quả mong đợi:** truy vấn 1 chỉ có dòng của `spike-sync-user-naive` (không dòng nào của
`spike-sync-user`); truy vấn 2 rỗng; truy vấn 3: `spike-sync-user` có `so_job = so_khoa`,
`spike-sync-user-naive` có `so_job > so_khoa`.

## MT-43-05: khởi động lại worker thật giữa giờ, job theo lịch gửi lại không trùng

**Bước**

1. Terminal 1: `pnpm --filter @kinetiq/worker build && pnpm --filter @kinetiq/worker start`; ghi PID
   in ở dòng `[worker] đã chạy, pid …`.
2. Terminal 2, từ `apps/worker` (dùng `.env` của worker), gửi cùng một job theo lịch hai lần:

```sh
node --env-file=.env --input-type=module -e '
import { createBoss, sendSyncUser } from "@kinetiq/worker";
const boss = createBoss(process.env.KINETIQ_DATABASE_URL, { schedule: false, supervise: false });
await boss.start();
const job = { userId: "qa-user-lan", source: "garmin", trigger: "scheduled", slot: "2026-12-09T06:00+07:00" };
console.log("lần 1:", await sendSyncUser(boss, job));
await boss.stop();'
```

3. `kill -TERM <pid>` worker, chờ log `nhận SIGTERM, đang tắt êm` và tiến trình thoát; chạy lại bước 1.
4. Chạy lại lệnh bước 2 (in `lần 1:` lần nữa, giả lập worker mới gửi lại cùng mốc).
5. SQL: `select singleton_key, count(*), min(state::text) from pgboss.job where name = 'sync-user' and singleton_key = 'qa-user-lan:2026-12-09T06:00+07:00' group by 1;`
6. `kill -TERM <pid>` worker lần hai.

**Kết quả mong đợi**

- Bước 2 in một UUID; bước 4 in `null` (job đã có, không tạo mới).
- Bước 3: worker thoát mã 0 trong vòng 30 giây.
- Bước 5: đúng 1 dòng, `count = 1`; trạng thái `retry` hoặc `failed` với lỗi
  `Hàng đợi sync-user chưa có handler (#44)` (handler thật do #44 cắm vào).
- Sau bước 6 không còn tiến trình worker (`ps -p <pid>` rỗng).

## MT-43-06: worker báo lỗi rõ khi chưa chạy queue:migrate

**Bước:** trỏ `apps/worker/.env` tạm sang một database mới chưa chạy `queue:migrate` (tạo bằng
`db:setup` với database khác), chạy `pnpm --filter @kinetiq/worker start`.

**Kết quả mong đợi:** tiến trình thoát mã 1 với dòng `[worker] không khởi động được: …` nói schema
pg-boss chưa cài hoặc thiếu hàng đợi, kèm lệnh `queue:migrate`; không tạo schema `pgboss` trong database
đó (`select count(*) from pg_namespace where nspname = 'pgboss'` = 0). Trả `apps/worker/.env` về như cũ.
