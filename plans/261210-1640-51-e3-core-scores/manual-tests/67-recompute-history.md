# Manual test #67: tính lại điểm toàn bộ lịch sử theo lô, chạy tiếp được khi hỏng giữa chừng

Phạm vi: hàng đợi `recompute-history` (`apps/worker/src/queues.ts`), handler
`handlers/history-recompute.ts`, logic ở `apps/worker/src/scores/history-*.ts`, lượt quét lúc worker khởi
động (`main.ts`), lệnh dev `scores:recompute-all`, biến dev `KINETIQ_DEV_ALGO_VERSION`. Báo cáo:
[reports/be-history-report.md](../reports/be-history-report.md).

Cách hoạt động cần kiểm: job `{ userId, algoVersion, cursorDate, toDate }` tính một lô 14 ngày qua
`recomputeUserScores`, rồi xếp lô kế (`cursorDate` + 14 ngày) với id cố định từ
`<user>:<phiên bản>:<ngày đầu lô>:<toDate>`. Lô lỗi thì pg-boss thử lại đúng lô đó; upsert theo khoá tự nhiên
`(user, ngày, kind, algo_version)` nên chạy lại không sinh dòng trùng. Dòng của phiên bản khác không bị đọc,
sửa hay xoá. Lúc khởi động worker xếp lượt tính cho người có ngày dữ liệu mà chưa có dòng `scores` nào ở
phiên bản hiện hành.

**Không gọi Garmin thật**: máy chủ giả lập cổng 4778, lệnh đồng bộ phải in
`Nguồn garmin: http://127.0.0.1:4778`. Evidence chỉ chứa số đếm, ngày, băm; mã người dùng đã che.

## Chuẩn bị

Lệnh viết cho **zsh** (macOS), chạy ở gốc worktree. `pnpm install` đã xong; Postgres Docker
`kinetiq-postgres` cổng **5433**; `.env` gốc, `apps/api/.env`, `apps/worker/.env` trỏ database
`kinetiq_e3_history`; `apps/worker/.env` có `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4778`.

```bash
export DB=kinetiq_e3_history FAKE_PORT=4778
export EV=plans/261210-1640-51-e3-core-scores/evidence/67-history
export KA=fake-key-mt67-a-000000000000001 KB=fake-key-mt67-b-000000000000002   # key thử, không phải key Garmin
mkdir -p "$EV"
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate
pnpm --filter @kinetiq/worker queue:migrate          # tạo cả hàng đợi recompute-history
psql_admin() { docker exec -i kinetiq-postgres psql -U postgres -d $DB -X "$@"; }
# SQL dưới RLS như worker: role kinetiq_app, ngữ cảnh người dùng $1, câu lệnh ở stdin.
as_user() { { echo "begin; set local role kinetiq_app;";
  echo "select set_config('app.user_id','$1',true), set_config('app.role','member',true) \g /dev/null";
  cat; echo "rollback;"; } | psql_admin -At | grep -vxE 'BEGIN|SET|ROLLBACK|SAVEPOINT'; }
w() { pnpm --filter @kinetiq/worker "$@" 2>&1 | grep -v '^\$ \| build\|^\.\./\|Scope\|^$\|^> '; echo "exit=${pipestatus[1]}"; }
# Băm toàn bộ dòng scores của một người, trừ updated_at (id, created_at giữ nguyên khi upsert).
scores_md5() { as_user "$1" <<'SQL'
select count(*)||'|'||md5(string_agg(concat_ws('|', id, score_date, kind, algo_version, value::text, confidence,
  components::text, created_at::text), E'\n' order by score_date, kind, algo_version)) from scores;
SQL
}
# Số dòng và băm nội dung (bỏ id, created_at) theo phiên bản.
scores_ver() { as_user "$1" <<'SQL'
select algo_version||'|'||count(*)||'|'||md5(string_agg(concat_ws('|', score_date, kind, value::text, confidence,
  components::text), E'\n' order by score_date, kind)) from scores group by algo_version order by algo_version;
SQL
}
rows_by_version() { for u in a b; do as_user mt67-$u <<'SQL' | sed "s/^/$u|/"
select algo_version||'|'||kind||'|'||count(*) from scores group by algo_version, kind order by algo_version, kind;
select algo_version||'|tổng|'||count(*)||'|cặp (ngày,kind) khác nhau '||count(distinct (score_date,kind)) from scores group by algo_version order by algo_version;
SQL
done; }
mask() { sed -E 's/mt67-[ab]/<đã che>/g'; }
```

Ba người thử: A và B có dữ liệu, C có kết nối nhưng chưa có ngày dữ liệu nào. Kết nối do API đặt `active`
sau khi kiểm key; ở đây đặt tay vì không chạy API.

```bash
psql_admin -c "insert into \"user\"(id,name,email,email_verified) values
  ('mt67-a','Nguyễn Thị Lan','mt67-a@kinetiq.test',true),
  ('mt67-b','Trần Minh Anh','mt67-b@kinetiq.test',true) on conflict do nothing"
psql_admin -c "insert into profiles(user_id,birth_year,sex) values ('mt67-a',1988,'female'),('mt67-b',1992,'male') on conflict do nothing"
for pair in "mt67-a:$KA" "mt67-b:$KB"; do
  U=${pair%%:*} K=${pair#*:} WORKER_PKG="$PWD/apps/worker/package.json" \
  node --env-file=apps/api/.env --input-type=module -e '
import { createRequire } from "node:module";
const db = await import(createRequire(process.env.WORKER_PKG).resolve("@kinetiq/db"));
const { db: conn, pool } = db.createDatabase(process.env.KINETIQ_DATABASE_URL);
const userId = process.env.U;
await db.withUserContext(conn, { userId, role: "member" }, (tx) =>
  db.saveSourceKey(tx, { userId, source: "garmin", apiKey: process.env.K }, db.loadEncryptionKey()));
await pool.end(); console.log("đã lưu key thử cho", userId);'
done
psql_admin -c "update source_connections set status='active' where user_id in ('mt67-a','mt67-b')"
```

Terminal riêng cho máy chủ giả lập, chạy suốt kịch bản (dữ liệu spike chỉ đọc):

```bash
GARMIN_FAKE_PORT=$FAKE_PORT \
GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="$KA,$KB" pnpm --filter @kinetiq/garmin-fake start
```

Nạp 30 ngày dữ liệu (16/10–14/11/2026) cho A và B, mỗi người mất vài phút, rồi xoá job
`recompute-scores` mà lần đồng bộ xếp (nếu không, worker sẽ tạo điểm `1.1.0` trước khi ca MT-67-01 bắt đầu):

```bash
for u in a b; do w sync:once -- --user mt67-$u --from 2026-10-16 --to 2026-11-14 | grep -E 'Nguồn|succeeded'; done
psql_admin -c "delete from pgboss.job where name='recompute-scores'"
as_user mt67-a <<<"select count(*) from scores;"      # 0
```

30 ngày chia 14 ngày một lô cho 3 lô mỗi người: 16/10–29/10, 30/10–12/11, 13/11–14/11.

Worker chạy nền, ghi log ra tệp. Mã tiến trình lấy từ dòng log khởi động `[worker] đã chạy, pid N`; chỉ
dừng đúng tiến trình đó:

```bash
start_worker() { : > "$1"; (env "${@:2}" pnpm --filter @kinetiq/worker start > "$1" 2>&1 &); sleep 6
  sed -nE 's/.*đã chạy, pid ([0-9]+).*/\1/p' "$1" | head -1; }
```

## Các ca

### MT-67-01 Chạy trọn lịch sử: lô theo lô, đủ dòng theo phiên bản

A xếp bằng lệnh tay, B do lượt quét lúc worker khởi động xếp (B có ngày dữ liệu, chưa có điểm `1.1.0`).

```bash
{ w scores:recompute-all -- --user mt67-a; w scores:recompute-all -- --user mt67-a
  psql_admin -At -c "select state||'|'||(data->>'cursorDate')||'..'||(data->>'toDate') from pgboss.job where name='recompute-history'"
  as_user mt67-a <<<"select 'A scores|'||count(*) from scores;"; } | mask | tee "$EV/MT-67-01-start.txt"
WP=$(start_worker $SCR/worker1.log)        # SCR: thư mục tạm của bạn
# đợi tới khi 6 job completed
psql_admin -At -c "select data->>'userId'||'|'||state||'|'||(data->>'cursorDate')||'|retry '||retry_count
  from pgboss.job where name='recompute-history' order by 1, data->>'cursorDate'" | mask | tee "$EV/MT-67-01.txt"
rows_by_version | tee -a "$EV/MT-67-01.txt"
```

Mong đợi: lệnh tay in `bắt đầu 2026-10-16…2026-11-14, 3 lô`, lần hai in `đã được xếp trước đó, không xếp
lại`; trước worker có đúng một job `created` và `scores` 0 dòng. Log worker `tính lại lịch sử v1.1.0: bắt đầu
1/2 người` (A đã có job, B được xếp mới). Mỗi người 3 job `completed` `retry 0` (cursor 16/10, 30/10, 13/11,
cùng `toDate` 14/11); log lô: 14 ngày ghi 29 dòng, 14 ngày ghi 36 dòng, 2 ngày ghi 6 dòng, lô cuối không xếp lô
kế. Mỗi người 71 dòng `1.1.0`: recovery 17, sleep 24, strain 30; số cặp (ngày, kind) khác nhau bằng số dòng.

### MT-67-02 Đổi `ALGO_VERSION` bằng biến dev: dòng phiên bản cũ giữ nguyên

Biến dev `KINETIQ_DEV_ALGO_VERSION` chỉ đổi nhãn `algo_version` của lượt tính lại; công thức vẫn là bản hiện
hành, nên nội dung các phiên bản phải bằng nhau.

```bash
kill -TERM $WP
for u in a b; do scores_ver mt67-$u | sed "s/^/$u|trước|/"; done
# từ chối khi sai
NODE_ENV=production KINETIQ_DEV_ALGO_VERSION=1.1.1 pnpm --filter @kinetiq/worker start; echo "exit=$?"
KINETIQ_DEV_ALGO_VERSION=1.1 w scores:recompute-all
# chạy phiên bản 1.1.1; lấy mẫu số dòng của A mỗi 0,4 giây
WP=$(start_worker $SCR/worker2.log KINETIQ_DEV_ALGO_VERSION=1.1.1)
for i in $(seq 1 60); do
  as_user mt67-a <<<"select coalesce(sum((algo_version='1.1.0')::int),0)||' | '||coalesce(sum((algo_version='1.1.1')::int),0) from scores;"
  sleep 0.4; done
for u in a b; do scores_ver mt67-$u | sed "s/^/$u|sau|/"; done
```

Mong đợi: `NODE_ENV=production` với biến dev thì worker không khởi động (`chỉ dùng khi phát triển`, exit 1);
`1.1` sai dạng báo `phải có dạng X.Y.Z`, exit 1. Worker 1.1.1 báo `bắt đầu 2/2 người`. Mẫu số dòng cho thấy
`1.1.0` luôn 71 trong khi `1.1.1` tăng 0 → 29 → 65 → 71. Sau cùng mỗi người có 71 dòng `1.1.0` và 71 dòng
`1.1.1`, băm nội dung của `1.1.0` trước và sau bằng nhau, và băm `1.1.1` bằng băm `1.1.0` (cùng công thức,
cùng dữ liệu).

### MT-67-03 Giết worker giữa lô, khởi động lại: không trùng dòng, chạy xong

```bash
kill -TERM $WP
WP=$(start_worker $SCR/worker4.log KINETIQ_DEV_ALGO_VERSION=1.1.3)
# vòng lặp: thấy job lô 2 (cursor 30/10) active thì kill -9 đúng pid của worker
until [ "$(psql_admin -At -c "select count(*) from pgboss.job where name='recompute-history' and state='active'
  and data->>'algoVersion'='1.1.3' and data->>'cursorDate'<>'2026-10-16'")" -gt 0 ]; do sleep 0.03; done; kill -9 $WP
psql_admin -At -c "select data->>'userId'||'|'||state||'|'||(data->>'cursorDate')||'|retry '||retry_count
  from pgboss.job where name='recompute-history' and data->>'algoVersion'='1.1.3' order by 1, data->>'cursorDate'" | mask
for u in a b; do as_user mt67-$u <<<"select count(*) from scores where algo_version='1.1.3';"; done
WP=$(start_worker $SCR/worker5.log KINETIQ_DEV_ALGO_VERSION=1.1.3)
# đợi tới khi 6 job completed (khoảng 2 phút: heartbeat 30 giây rồi pg-boss thử lại job treo)
```

Mong đợi: sau khi giết, mỗi người có job lô 1 `completed`, job lô 2 `active` (treo), 29 dòng `1.1.3`. Worker
khởi động lại báo `bắt đầu 0/2 người` (hai người đã có dòng ở phiên bản này nên quét bỏ qua; việc tiếp tục
là của pg-boss). Sau khoảng hai phút job lô 2 thành `completed` với `retry 1`, lô 3 chạy tiếp; mỗi người
71 dòng `1.1.3`, 0 khoá tự nhiên trùng, băm nội dung bằng `1.1.0`.

### MT-67-04 Chạy lại: bảng không đổi (băm)

```bash
export KINETIQ_DEV_ALGO_VERSION=1.1.3
A1=$(scores_md5 mt67-a); B1=$(scores_md5 mt67-b)
psql_admin -c "delete from pgboss.job where name='recompute-history' and data->>'userId'='mt67-a' and data->>'algoVersion'='1.1.3'"
w scores:recompute-all -- --user mt67-a --force | mask
# đợi 3 job của A completed
A2=$(scores_md5 mt67-a); B2=$(scores_md5 mt67-b)
w scores:recompute -- --user mt67-a --from 2026-10-16 --to 2026-11-14       # một lần cả 30 ngày, phiên bản 1.1.0
A3=$(scores_md5 mt67-a)
```

Mong đợi: `A1 = A2 = A3` (số dòng và băm gồm `id`, `created_at`, mọi phiên bản; bỏ `updated_at`), `B1 = B2`.
Số dòng `1.1.3` của A có `updated_at` sau lúc xếp job mới là 71/71, của B 0/71: lượt chạy lại có ghi, nên
băm bằng nhau là do upsert. Ba lô 14 ngày cho cùng bảng như một lần tính 30 ngày (`ngay_tinh_lai 30`,
`dong_ghi 71`, `dong_xoa 0`).

### MT-67-05 `scores:recompute-all`

```bash
KINETIQ_DEV_ALGO_VERSION=1.1.3 w scores:recompute-all             # người đã có điểm, người chưa có ngày dữ liệu
w scores:recompute-all                                            # phiên bản 1.1.0
w scores:recompute-all -- --user nobody
KINETIQ_DEV_ALGO_VERSION=1.1.4 w scores:recompute-all -- --user mt67-a   # worker đang chạy 1.1.3
```

Người thử C: có kết nối `active`, chưa có ngày dữ liệu (tạo như A, không đồng bộ).

Mong đợi: hai lệnh đầu in `người 1/3: bỏ qua (đã có điểm ở …, dùng --force để tính lại)`, `người 2/3` như
vậy, `người 3/3: bỏ qua (chưa có ngày dữ liệu)`, exit 0. `--user nobody` báo `Người dùng này không có kết nối
nguồn đang hoạt động`, exit 1. Lệnh cuối `bắt đầu 2026-10-16…2026-11-14, 3 lô`; worker 1.1.3 ghi
`job … của phiên bản 1.1.4, worker đang tính 1.1.3: bỏ qua`, job `completed`, A có 0 dòng `1.1.4` (worker
không ghi nhãn sai khi phiên bản của job khác phiên bản của nó). Xoá job `1.1.4` còn lại sau ca.

### MT-67-06 RLS: job của người này không ghi dòng của người kia

```bash
export KINETIQ_DEV_ALGO_VERSION=1.1.3
A1=$(scores_md5 mt67-a); B1=$(scores_md5 mt67-b)
psql_admin -c "delete from pgboss.job where name='recompute-history' and data->>'userId'='mt67-b' and data->>'algoVersion'='1.1.3'"
w scores:recompute-all -- --user mt67-b --force | mask
# đợi 3 job của B completed
A2=$(scores_md5 mt67-a)
as_user mt67-a <<<"select count(*) from scores where user_id='mt67-b';"
as_user mt67-a <<<"update scores set value = 99 where user_id='mt67-b';"
as_user mt67-a <<<"delete from scores where user_id='mt67-b';"
as_user mt67-a <<<"insert into scores(user_id,score_date,kind,value,algo_version,confidence) values ('mt67-b','2026-11-14','sleep',50,'1.1.3','full');"
psql_admin -At -c "select user_id, count(*) from scores group by user_id order by 1"
```

Mong đợi: `A1 = A2` và số dòng của A ghi lại sau lúc xếp job của B là 0/284 trong khi B là 71/71 (dòng
`1.1.3`); A đọc 0 dòng của B, `UPDATE 0`, `DELETE 0`, INSERT mang `user_id` của B bị `row-level security`
chặn; mỗi người 284 dòng (4 phiên bản x 71), C không có dòng nào.

## Dọn dẹp

Dừng worker (SIGTERM theo mã tiến trình trong log khởi động) và máy chủ giả lập (Ctrl-C ở terminal của nó);
`lsof -i :4778` trống. Giữ database `kinetiq_e3_history`. Khi không cần nữa:

```bash
psql_admin -c "delete from \"user\" where id in ('mt67-a','mt67-b','mt67-c')"   # cascade mọi bảng cá nhân
psql_admin -c "delete from pgboss.job where data->>'userId' in ('mt67-a','mt67-b','mt67-c')"
```

## Kết quả lần chạy của agent phát triển

Chạy 11/12/2026 trên `kinetiq_e3_history`, máy chủ giả lập cổng 4778, dữ liệu spike, ba người thử
(`mt67-a`, `mt67-b`, `mt67-c`). Evidence: [evidence/67-history/](../evidence/67-history/). Tóm tắt trong
[reports/be-history-report.md](../reports/be-history-report.md).

| Ca | Kết quả | Ghi chú |
|----|---------|---------|
| MT-67-01 | đạt | 3 lô mỗi người (29, 36, 6 dòng), 71 dòng `1.1.0` mỗi người: recovery 17, sleep 24, strain 30; B do lượt quét khởi động xếp |
| MT-67-02 | đạt | `1.1.0` giữ 71 dòng và băm trong lúc `1.1.1` tăng 0 → 29 → 65 → 71; băm hai phiên bản bằng nhau; production và sai dạng bị từ chối |
| MT-67-03 | đạt | giết khi lô 2 chạy (29 dòng đã ghi), khởi động lại: lô 2 `retry 1` xong sau 124 giây, 71 dòng, 0 trùng, băm bằng `1.1.0` |
| MT-67-04 | đạt | ba lô chạy lại cho bảng giống hệt (284 dòng, cùng băm), bằng cả một lần `scores:recompute` 30 ngày |
| MT-67-05 | đạt | bỏ qua đúng người, `--user` lạ exit 1; job phiên bản khác bị worker bỏ qua, 0 dòng `1.1.4` |
| MT-67-06 | đạt | A không đổi khi job của B chạy; A đọc 0 dòng B, UPDATE 0, DELETE 0, INSERT bị RLS chặn |
