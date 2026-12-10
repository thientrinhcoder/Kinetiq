# Manual test #44: lịch đồng bộ 6 mốc và 15 phút trước tin sáng

Story: [#44](https://github.com/thientrinhcoder/Kinetiq/issues/44). AC: test giả lập đồng hồ thấy đủ 7 job
mỗi người; ai đặt tin 07:00 thì chạy 06:45. Chủ dự án quyết định 10/12/2026: mốc trước tin sáng trùng một
mốc cố định (tin 06:15 → 06:00) được gộp, người đó còn 6 job (MT-44-10). Thiết kế: [docs/spikes/pg-boss.md](../../../docs/spikes/pg-boss.md)
mục "Đã áp dụng ở #44". Báo cáo: [reports/be-schedule-report.md](../reports/be-schedule-report.md).

## Chuẩn bị

- Postgres Docker `kinetiq-postgres` cổng **5433** (không dùng 5432); database của lần chạy QA (ví dụ
  `kinetiq_e2_qa`). `.env` gốc repo có `KINETIQ_DATABASE_ADMIN_URL`, `KINETIQ_DATABASE_OWNER_URL`;
  `apps/worker/.env` có `KINETIQ_DATABASE_URL` (kinetiq_app) và `KINETIQ_ENCRYPTION_KEY`. Không in giá trị
  các biến này vào evidence.
- Chạy lần lượt ở gốc repo:

```sh
pnpm install
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate
pnpm --filter @kinetiq/worker queue:migrate   # phải in hàng đợi sync-schedule (tạo mới hoặc đã đủ)
```

- SQL chạy bằng superuser trong container (chỉ đọc, trừ MT-44-08 có bước đổi giờ tin rồi trả lại):
  `docker exec kinetiq-postgres psql -U postgres -d <database> -c "<SQL>"`.
- Người thử do lệnh preview/simulate tạo (chạy lại không lỗi): `schedule-test-0630` (tin 06:30),
  `schedule-test-0700` (tin 07:00) và `schedule-test-0615` (tin 06:15), mỗi người một kết nối `garmin` `active` với key giả đã mã hoá.
- Evidence: `plans/261208-2208-29-e2-garmin-sync/evidence/44/MT-44-NN.txt`.
- Không để worker chạy trong lúc làm MT-44-01..05 (worker không làm sai số đếm, nhưng log dễ lẫn).

## MT-44-01: preview in đủ 7 job mỗi người

**Bước:** `pnpm --filter @kinetiq/worker schedule:preview -- --date 2026-12-09`

**Kết quả mong đợi**

- Mã thoát 0; tiêu đề `Lịch đồng bộ dự kiến ngày 2026-12-09 (Asia/Ho_Chi_Minh)`.
- 20 dòng, sắp theo người rồi mốc. `schedule-test-0630`: `02:00`, `06:00`, `06:15` (loại `morning (trước tin
  sáng)`), `10:00`, `14:00`, `18:00`, `22:00`; `schedule-test-0700` giống vậy nhưng mốc trước tin sáng là
  `2026-12-09T06:45+07:00`.
- Cột khoá: mốc cố định `<user>:2026-12-09T06:00+07:00`, mốc trước tin sáng có hậu tố `:morning`.
- Dòng cuối: `Tổng: 3 người, 20 job (schedule-test-0615: 6, schedule-test-0630: 7, schedule-test-0700: 7)`; `schedule-test-0615` không có dòng `morning` (xem MT-44-10).

## MT-44-02: simulate lần đầu đạt 7 job mỗi người

**Bước:** `pnpm --filter @kinetiq/worker schedule:simulate -- --date 2026-12-09` (database chưa có job
`sync-user` nào của ngày 09/12; nếu đã có từ lần chạy trước thì dòng "gửi mới" là 0, các dòng còn lại như dưới).

**Kết quả mong đợi**

- `Đồng hồ giả: 2026-12-08T23:45+07:00 → 2026-12-09T23:45+07:00 (mỗi phút), 3 kết nối, 20 job dự kiến`.
- `Lần chạy này: 1446 nhịp, gửi mới 20 job, 28 job đã có (bỏ qua)` (1.440 nhịp morning + 6 nhịp mốc cố
  định; 28 = mỗi người 14 nhịp morning sau mốc của mình gửi lại và bị bỏ qua nhờ id cố định).
- `schedule-test-0630: 7 job (đúng kế hoạch 7/7), trước tin sáng: 06:15`;
  `schedule-test-0700: 7 job (đúng kế hoạch 7/7), trước tin sáng: 06:45`.
- `Kết luận: ĐẠT, mỗi người đủ 7 job, không job trùng.`; mã thoát 0.

## MT-44-03: SQL đếm job theo người và theo mốc

**Bước:** sau MT-44-02, chạy:

```sql
select data->>'userId' as nguoi, count(*) as so_job,
       count(*) filter (where data->>'runTrigger' = 'morning') as truoc_tin_sang,
       count(distinct id) as so_id
  from pgboss.job
 where name = 'sync-user' and data->>'slot' like '2026-12-09%'
 group by 1 order by 1;

select data->>'userId' as nguoi, data->>'slot' as moc, data->>'runTrigger' as loai, count(*)
  from pgboss.job
 where name = 'sync-user' and data->>'slot' like '2026-12-09%'
 group by 1, 2, 3 order by 1, 2;
```

**Kết quả mong đợi**

- Truy vấn 1: mỗi người `so_job` 7, `truoc_tin_sang` 1, `so_id` 7.
- Truy vấn 2: 20 dòng, mỗi dòng `count` = 1; mốc cố định loại `schedule`; người tin 06:30 và 07:00 mỗi người đúng một dòng `morning`, người tin 06:15 không có.

## MT-44-04: người đặt tin 07:00 có job 06:45

**Bước:**

```sql
select data->>'userId' as nguoi, data->>'slot' as moc, data->>'trigger' as trigger,
       data->>'runTrigger' as loai, singleton_key
  from pgboss.job
 where name = 'sync-user' and data->>'runTrigger' = 'morning' and data->>'slot' like '2026-12-09%'
 order by 1;
select user_id, morning_time from notification_prefs where user_id like 'schedule-test-%' order by 1;
```

**Kết quả mong đợi**

- `schedule-test-0700`: mốc `2026-12-09T06:45+07:00`, `trigger` `scheduled`, `loai` `morning`, khoá
  `schedule-test-0700:2026-12-09T06:45+07:00:morning`.
- `schedule-test-0630`: mốc `2026-12-09T06:15+07:00`.
- `notification_prefs`: `06:30:00` và `07:00:00`.

## MT-44-05: chạy simulate lần hai không tăng số job

**Bước:** chạy lại lệnh của MT-44-02, rồi truy vấn 1 của MT-44-03.

**Kết quả mong đợi**

- `Lần chạy này: 1446 nhịp, gửi mới 0 job, 48 job đã có (bỏ qua)`; vẫn đúng kế hoạch (6/6, 7/7, 7/7);
  `ĐẠT`; mã thoát 0.
- Truy vấn SQL cho đúng số như MT-44-03 (7 mỗi người).

## MT-44-06: lịch có trong pgboss.schedule với múi giờ đúng

**Bước**

1. Chạy worker: `pnpm --filter @kinetiq/worker start`; chờ dòng `[worker] đã chạy, pid <PID>, hàng đợi:
   sync-user, recompute-scores, sync-schedule`. Ghi lại PID.
2. Chạy SQL:

```sql
select name, key, cron, timezone, data, options from pgboss.schedule order by key;
```

**Kết quả mong đợi:** đúng 7 dòng, `name` = `sync-schedule`, `timezone` = `Asia/Ho_Chi_Minh`,
`options` có `"missed": "once"`:

| key | cron | data |
|---|---|---|
| `morning` | `* * * * *` | `{"kind": "morning"}` |
| `slot-0200` | `0 2 * * *` | `{"kind": "schedule", "time": "02:00"}` |
| `slot-0600` | `0 6 * * *` | `{"kind": "schedule", "time": "06:00"}` |
| `slot-1000` | `0 10 * * *` | `{"kind": "schedule", "time": "10:00"}` |
| `slot-1400` | `0 14 * * *` | `{"kind": "schedule", "time": "14:00"}` |
| `slot-1800` | `0 18 * * *` | `{"kind": "schedule", "time": "18:00"}` |
| `slot-2200` | `0 22 * * *` | `{"kind": "schedule", "time": "22:00"}` |

Trong vòng ~70 giây, `pgboss.job` có job `sync-schedule` `{"kind": "morning"}` ở trạng thái `completed`
(nhịp mỗi phút).

## MT-44-07: worker khởi động lại không đăng ký trùng lịch, gỡ lịch lạ

**Bước** (worker của MT-44-06 đang chạy)

1. Ghi `created_on` của 7 lịch: `select key, created_on, updated_on from pgboss.schedule order by key;`
2. Thêm một lịch lạ giả làm lịch cũ:
   `insert into pgboss.schedule (name, key, cron, timezone, data, options) values ('sync-schedule',
   'slot-0300', '0 3 * * *', 'Asia/Ho_Chi_Minh', '{"kind":"schedule","time":"03:00"}', '{}');`
3. `kill -TERM <PID>`; chờ log `[worker] nhận SIGTERM, đang tắt êm` và tiến trình thoát (`ps -p <PID>` rỗng).
4. Chạy lại worker như MT-44-06, ghi PID mới; chạy lại SQL bước 1 và `select count(*) from pgboss.schedule;`.

**Kết quả mong đợi**

- Sau khi chạy lại: đúng 7 dòng (không có `slot-0300`), `created_on` không đổi, `updated_on` mới hơn.
- Không có job `sync-user` trùng: truy vấn 1 của MT-44-03 vẫn 7 mỗi người.

## MT-44-08: nhịp thật gửi job trước tin sáng đúng phút

**Bước** (worker đang chạy)

1. Đặt giờ tin của người 07:00 thành "17 phút nữa" (mốc = 2 phút nữa):

```sql
update notification_prefs
   set morning_time = (date_trunc('minute', now() at time zone 'Asia/Ho_Chi_Minh') + interval '17 minutes')::time
 where user_id = 'schedule-test-0700'
returning morning_time, morning_time - interval '15 minutes' as moc;
```

2. Chờ qua phút `moc` khoảng 15 giây, chạy:

```sql
select data->>'userId', data->>'slot', data->>'runTrigger', singleton_key,
       created_on at time zone 'Asia/Ho_Chi_Minh' as tao_luc
  from pgboss.job
 where name = 'sync-user' and data->>'runTrigger' = 'morning' and created_on > now() - interval '5 minutes';
```

3. Chờ thêm 1–2 phút; xem log worker.
4. Trả lại: `pnpm --filter @kinetiq/worker schedule:preview -- --date 2026-12-09` (đưa giờ tin về 07:00);
   xoá job thử: `delete from pgboss.job where name = 'sync-user' and singleton_key =
   'schedule-test-0700:<mốc ở bước 2>:morning';`

**Kết quả mong đợi**

- Bước 2: đúng 1 dòng của `schedule-test-0700`, mốc = phút `moc` hôm nay, khoá có hậu tố `:morning`,
  `tao_luc` trong phút `moc` (trễ dưới ~15 giây).
- Bước 3: log có `[worker] lịch trước tin sáng: 1 job mới, 0 job đã có`, các phút sau
  `0 job mới, 1 job đã có`; số dòng ở bước 2 vẫn là 1. Job `sync-user` ở `retry`/`failed` là bình thường
  khi handler `sync-user` chưa nối (`chưa có handler`).

## MT-44-09: lỗi tham số

**Bước:** `pnpm --filter @kinetiq/worker schedule:preview -- --date 2026-02-30`, rồi
`pnpm --filter @kinetiq/worker schedule:simulate -- --ngay 2026-12-09`.

**Kết quả mong đợi:** mã thoát khác 0; lần 1 in `[schedule:preview] lỗi: Ngày không hợp lệ "2026-02-30"
(cần YYYY-MM-DD)`; lần 2 in `[schedule:simulate] lỗi: Tham số không hỗ trợ "--ngay" …`. Không in chuỗi kết nối.

## MT-44-10: tin 06:15 gộp vào mốc 06:00, còn 6 job

**Bước:** `pnpm --filter @kinetiq/worker schedule:preview -- --date 2026-12-11`, rồi
`pnpm --filter @kinetiq/worker schedule:simulate -- --date 2026-12-11` hai lần.

**Kết quả mong đợi:** preview `Tổng: 3 người, 20 job (schedule-test-0615: 6, schedule-test-0630: 7,
schedule-test-0700: 7)`; `schedule-test-0615` không có dòng `morning`. Simulate: `schedule-test-0615: 6 job
(đúng kế hoạch 6/6), trước tin sáng: không có`, kết luận ĐẠT; lần hai `gửi mới 0 job`.

## Dọn dẹp

- `kill -TERM <PID>` mọi worker đã chạy; `ps -p <PID>` rỗng.
- Nếu database chỉ dùng để thử: `delete from pgboss.schedule where name = 'sync-schedule';` (worker sẽ
  đăng ký lại khi chạy).
