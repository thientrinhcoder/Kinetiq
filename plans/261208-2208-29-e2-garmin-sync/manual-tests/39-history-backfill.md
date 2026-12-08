# Manual test #39: nạp lịch sử lần đầu, tiếp tục được khi bị ngắt (BE)

Story: #39 "[BE] Nạp lịch sử lần đầu, tiếp tục được khi bị ngắt". AC: ngắt giữa chừng rồi chạy lại
không trùng dòng. Phạm vi: bảng `history_backfills` (migration 0008, RLS), `runHistoryBackfill`, hàng đợi
và handler `history-backfill`, lệnh `backfill:run`, `PUT`/`GET /api/sources/garmin` (`historyBackfill`).

Agent phát triển chạy thử 08/12/2026 trên nhánh `feat/e2-be-history`, database `kinetiq_e2_history`,
API 4625, máy chủ giả lập 4641: MT-39-01 … MT-39-11 **đạt** (kết quả ghi ở từng ca). Agent QA chạy lại
với cổng của mình, lưu evidence vào `evidence/39/MT-39-NN.txt` (lệnh, SQL, log) và `MT-39-NN.json`
(API: method, URL, header đã che, body đã che `apiKey`, status, body nhận). **Không gọi Garmin thật**:
lệnh worker phải in `Nguồn garmin: http://127.0.0.1:<cổng giả lập>`; API và worker chạy với
`GARMIN_PERSONAL_API_BASE_URL` trỏ giả lập. Evidence không chép số đo sức khoẻ: chỉ số dòng, trạng thái.

## Chuẩn bị

Lệnh viết cho **bash** (zsh tách tham số khác). Gốc worktree, `pnpm install` đã xong, Postgres Docker
`kinetiq-postgres` cổng **5433**. `.env` gốc, `apps/api/.env`, `apps/worker/.env` trỏ database QA
(`kinetiq_e2_qa`); `apps/api/.env` và `apps/worker/.env` có `KINETIQ_ENCRYPTION_KEY` (cùng giá trị) và
`GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:$FAKE_PORT`. Cổng QA: API **4651**, giả lập **4659**.

```bash
export DB=kinetiq_e2_qa API_PORT=4651 FAKE_PORT=4659 EV=plans/261208-2208-29-e2-garmin-sync/evidence/39
export API=http://localhost:$API_PORT FAKE=http://127.0.0.1:$FAKE_PORT JARS="$(mktemp -d)"
# Key thử của giả lập (không phải key Garmin): K1 người nạp liền, K2 người bị ngắt, K3 thành viên qua API
export K1=fake-key-mt39-ref-0000000000000001 K2=fake-key-mt39-cut-0000000000000002 K3=fake-key-mt39-api-0000000000000003
mkdir -p "$EV"
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate      # có 0008
pnpm --filter @kinetiq/worker queue:migrate                                   # tạo hàng đợi history-backfill
pnpm build >/dev/null
sql() { docker exec -i kinetiq-postgres psql -U postgres -d $DB -X -At "$@"; }
# Số dòng sáu bảng và tiến độ dưới RLS của chính người $1 (role kinetiq_app)
counts() { sql <<SQL
begin; set local role kinetiq_app;
select set_config('app.user_id','$1',true), set_config('app.role','member',true) \g /dev/null
select 'raw_payloads|'||count(*) from raw_payloads union all select 'daily_metrics|'||count(*) from daily_metrics
union all select 'sleeps|'||count(*) from sleeps union all select 'hr_samples|'||count(*) from hr_samples
union all select 'activities|'||count(*) from activities union all select 'sync_runs|'||count(*) from sync_runs
union all select 'sync_runs backfill succeeded|'||count(*) from sync_runs where trigger='backfill' and status='succeeded'
union all select 'sync_runs backfill failed|'||count(*) from sync_runs where trigger='backfill' and status='failed';
select 'history_backfills|'||status||'|'||days_loaded||'/'||days_total||'|'||window_from||'…'||window_to
  ||'|next='||coalesce(next_chunk_from::text,'-')||'|attempts='||attempts from history_backfills;
rollback;
SQL
}
w() { pnpm --filter @kinetiq/worker "$@" 2>&1 | grep -v '^\$ \| build\|^\.\./\|Scope\|apps/worker:$\|Exit status'; echo "exit=${PIPESTATUS[0]}"; }
mode() { curl -s -XPOST "$FAKE/__fake/mode" -d "$1"; echo; }
```

Hai người thử cho lệnh `backfill:run` (bảng `user` không bật RLS; key lưu mã hoá bằng `saveSourceKey`):

```bash
sql -c "insert into \"user\"(id,name,email,email_verified) values
  ('mt39-ref','Vũ Thị Hạnh','mt39-ref@kinetiq.test',true),
  ('mt39-cut','Bùi Đức Long','mt39-cut@kinetiq.test',true) on conflict do nothing"
WORKER_PKG="$PWD/apps/worker/package.json" node --env-file=apps/api/.env --input-type=module -e '
import { createRequire } from "node:module";
const db = await import(createRequire(process.env.WORKER_PKG).resolve("@kinetiq/db"));
const { db: conn, pool } = db.createDatabase(process.env.KINETIQ_DATABASE_URL);
for (const [userId, apiKey] of [["mt39-ref", process.env.K1], ["mt39-cut", process.env.K2]]) {
  await db.withUserContext(conn, { userId, role: "member" }, (tx) =>
    db.saveSourceKey(tx, { userId, source: "garmin", apiKey }, db.loadEncryptionKey()));
}
await pool.end(); console.log("đã lưu key thử");'
```

Terminal A, máy chủ giả lập (chạy suốt kịch bản):

```bash
GARMIN_FAKE_PORT=$FAKE_PORT GARMIN_FAKE_VALID_KEYS="$K1,$K2,$K3" \
GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
pnpm --filter @kinetiq/garmin-fake start
```

Dữ liệu giả lập chỉ có 16/10–14/11/2026, nên lệnh dùng `--end-date 2026-11-14` (cửa sổ 18/10–14/11). Một
khúc 7 ngày là 23 lời gọi (≈ 46 giây vì giãn cách ≥ 2 giây); 28 ngày ≈ 3 phút 10 giây.

## Các ca

### MT-39-01 Nạp đủ 28 ngày một mạch (người đối chứng)

```bash
w backfill:run -- --user mt39-ref --end-date 2026-11-14 | tee "$EV/MT-39-01.txt"
counts mt39-ref | tee -a "$EV/MT-39-01.txt"
```

Mong đợi (agent phát triển, khoảng 3 phút):

```text
Nguồn garmin: http://127.0.0.1:4659
Cửa sổ 2026-10-18…2026-11-14, đã nạp 0/28 ngày; kéo khúc 2026-10-18…2026-10-24
  xong khúc 2026-10-18…2026-10-24: 7/28 ngày; sync_runs <uuid>; raw 23, daily_metrics 7, sleeps 6, hr_samples 4239, activities 3
Cửa sổ 2026-10-18…2026-11-14, đã nạp 7/28 ngày; kéo khúc 2026-10-25…2026-10-31
  xong khúc 2026-10-25…2026-10-31: 14/28 ngày; …
  xong khúc 2026-11-01…2026-11-07: 21/28 ngày; …
  xong khúc 2026-11-08…2026-11-14: 28/28 ngày; …
Xong: 28/28 ngày (2026-10-18…2026-11-14), lần này 4 khúc, tổng 1 lần chạy.
exit=0
raw_payloads|92  daily_metrics|28  sleeps|22  hr_samples|17276  activities|17  sync_runs|4
sync_runs backfill succeeded|4  sync_runs backfill failed|0
history_backfills|done|28/28|2026-10-18…2026-11-14|next=-|attempts=1
```

### MT-39-02 Chạy lại khi đã xong: không gọi nguồn

```bash
curl -s -XDELETE $FAKE/__fake/requests >/dev/null
w backfill:run -- --user mt39-ref --end-date 2026-11-14 | tee "$EV/MT-39-02.txt"
curl -s $FAKE/__fake/requests | jq length | tee -a "$EV/MT-39-02.txt"
```

Mong đợi: `Đã nạp đủ 28/28 ngày (2026-10-18…2026-11-14) từ trước, không kéo gì.`, `exit=0`, giả lập
nhận `0` lời gọi, `counts mt39-ref` không đổi (`sync_runs|4`).

### MT-39-03 Ngắt ở khúc 2 bằng `fail-after` của máy chủ giả lập

Khúc 1 dùng 24 lời gọi (1 đổi token + 23 dữ liệu); `fail-after=34` cho key K2 làm khúc 2 đứt ở lời gọi
thứ 11 của khúc.

```bash
curl -s -XDELETE $FAKE/__fake/requests >/dev/null
mode "{\"mode\":\"fail-after=34\",\"key\":\"$K2\"}"
w backfill:run -- --user mt39-cut --end-date 2026-11-14 | tee "$EV/MT-39-03.txt"
counts mt39-cut | tee -a "$EV/MT-39-03.txt"
```

Mong đợi:

```text
  xong khúc 2026-10-18…2026-10-24: 7/28 ngày; …
Cửa sổ 2026-10-18…2026-11-14, đã nạp 7/28 ngày; kéo khúc 2026-10-25…2026-10-31
Dừng ở khúc 2026-10-25…2026-10-31 (sync_runs <uuid>); đã lưu 7/28 ngày, khúc tiếp theo 2026-10-25.
Lỗi: Không kết nối được tới Garmin (máy chủ Garmin lỗi hoặc mạng gián đoạn). Hãy thử lại sau vài phút; … (UPSTREAM_UNAVAILABLE)
exit=1
raw_payloads|23  daily_metrics|7  sleeps|6  hr_samples|4239  activities|3  sync_runs|2
sync_runs backfill succeeded|1  sync_runs backfill failed|1
history_backfills|failed|7/28|2026-10-18…2026-11-14|next=2026-10-25|attempts=1
```

Khúc 2 không để lại dòng nào (payload đã kéo của khúc lỗi bị bỏ, transaction không mở).

### MT-39-04 Chạy lại: tiếp từ khúc 2, giữ cửa sổ cũ, không kéo lại khúc 1

`--end-date` khác (20/11) để chứng minh cửa sổ đã lưu không đổi.

```bash
mode '{"mode":"reset"}'; curl -s -XDELETE $FAKE/__fake/requests >/dev/null
w backfill:run -- --user mt39-cut --end-date 2026-11-20 | tee "$EV/MT-39-04.txt"
curl -s $FAKE/__fake/requests | jq -r '.[].path' | grep -cE '2026-10-(1[89]|2[0-4])' | tee -a "$EV/MT-39-04.txt"
```

Mong đợi: dòng đầu `Cửa sổ 2026-10-18…2026-11-14, đã nạp 7/28 ngày; kéo khúc 2026-10-25…2026-10-31`,
ba khúc 14/28, 21/28, 28/28, `Xong: 28/28 ngày (2026-10-18…2026-11-14), lần này 3 khúc, tổng 2 lần chạy.`,
`exit=0`; số lời gọi tới ngày của khúc 1 (18–24/10) là `0`.

### MT-39-05 Bị ngắt rồi chạy lại cho đúng số dòng của lần nạp không bị ngắt (AC)

```bash
diff <(counts mt39-ref | grep -v 'sync_runs\|attempts') <(counts mt39-cut | grep -v 'sync_runs\|attempts') \
  && echo "GIỐNG: số dòng năm bảng dữ liệu bằng lần nạp không bị ngắt" | tee "$EV/MT-39-05.txt"
counts mt39-cut | grep sync_runs | tee -a "$EV/MT-39-05.txt"
sql -c "select 'trùng ts', count(*) from (select ts from hr_samples where user_id='mt39-cut' group by ts having count(*)>1) t
  union all select 'trùng khoá thô', count(*) from (select endpoint, window_start from raw_payloads where user_id='mt39-cut'
  group by 1,2 having count(*)>1) r" | tee -a "$EV/MT-39-05.txt"
```

Mong đợi (agent phát triển): `GIỐNG …` (cả hai: raw 92, daily_metrics 28, sleeps 22, hr_samples 17276,
activities 17, `done 28/28`); `mt39-cut` có `sync_runs|5`, `backfill succeeded|4`, `backfill failed|1`
(đúng một khúc lỗi); `trùng ts|0`, `trùng khoá thô|0`.

### MT-39-06 Kết nối thành công lần đầu qua API xếp job id cố định; GET trả tiến độ 7/28, 14/28…

Terminal B (API) và C (worker), cùng các biến trên:

```bash
KINETIQ_API_PORT=$API_PORT KINETIQ_AUTH_URL=$API pnpm --filter @kinetiq/api start 2>&1 | tee "$JARS/api.log"
pnpm --filter @kinetiq/worker start 2>&1 | tee "$JARS/worker.log"   # in "[worker] đã chạy, pid <PID>, …"
```

Đăng nhập (Admin tạo hai thành viên) và hàm `call` ghi evidence JSON như
[33-garmin-connect-api.md](./33-garmin-connect-api.md) (mục Chuẩn bị và MT-33A-01: `signin`, `call`,
`lan@kinetiq.local`, `hoa@kinetiq.local`). Rồi:

```bash
call MT-39-06-a lan GET /api/sources/garmin
call MT-39-06-b lan PUT /api/sources/garmin "{\"apiKey\":\"$K3\"}"
LAN=$(sql -c "select id from \"user\" where email='lan@kinetiq.local'")
sql -c "select id, state, retry_count from pgboss.job where name='history-backfill'" | tee "$EV/MT-39-06.txt"
node -e "const {createHash}=require('crypto');const b=createHash('sha1').update('kinetiq:history-backfill:'+process.argv[1]+':garmin:backfill').digest().subarray(0,16);b[6]=(b[6]&15)|80;b[8]=(b[8]&63)|128;const h=b.toString('hex');console.log('id kỳ vọng',h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20))" "$LAN" | tee -a "$EV/MT-39-06.txt"
for i in $(seq 1 60); do echo "$(date +%T) $(curl -s -b $JARS/lan.jar $API/api/sources/garmin | jq -c .historyBackfill)"; sleep 5; done | tee -a "$EV/MT-39-06.txt"
```

Mong đợi: GET trước `historyBackfill: null`; PUT 200 `ok: true`,
`connection.historyBackfill: {"status":"pending","daysLoaded":0,"daysTotal":28}`; đúng **một** job
`history-backfill` có id bằng `id kỳ vọng`; vòng hỏi thấy `running` 0/28 → 7/28 → 14/28 → 21/28 →
`done` 28/28 (Ctrl+C khi thấy `done`). Cửa sổ là 28 ngày tới hôm nay (giờ Việt Nam), nên phần sau
14/11/2026 không có dữ liệu giả lập: khúc vẫn `succeeded` với 0 dòng.

### MT-39-07 Giết worker (SIGKILL) giữa khúc 2: job tự chạy lại, tiếp từ khúc 2

Làm lại MT-39-06 với tài khoản mới (hoặc DB mới); khi vòng hỏi thấy `"daysLoaded":7`, đợi vài giây rồi:

```bash
kill -9 <PID worker>                       # PID in ở dòng "[worker] đã chạy, pid …"
pnpm --filter @kinetiq/worker start 2>&1 | tee "$JARS/worker-2.log"   # chạy lại ngay
sql -c "select state, retry_count from pgboss.job where name='history-backfill'"
```

Mong đợi: tiến độ đứng ở 7/28 khoảng 3 phút (heartbeat 30 giây: pg-boss phát hiện mất heartbeat sau
khoảng 1 phút, chuyển job sang `retry` với `retry_count = 0`, rồi chờ `retryDelay` 60 giây có lùi luỹ thừa),
job sang `active` với `retry_count = 1`, rồi 14/28 → 21/28 → `done` 28/28; log worker mới in
`[history-backfill] <id>: xong 28/28 ngày, lần này 3 khúc`. Số dòng của `lan` (`counts <id của lan>`)
bằng một lần nạp cùng cửa sổ không bị ngắt (chạy `backfill:run` cho một người đối chứng với
`--end-date` là hôm nay). `sync_runs` của khúc bị giết được đóng `failed` với lời "Khúc nạp lịch sử bị
ngắt giữa chừng (tiến trình đồng bộ dừng đột ngột). Kinetiq đã chạy lại khúc này." khi lần chạy lại bắt đầu;
khúc 2 chạy lại là một `sync_runs` mới.

Kết quả agent phát triển (08/12/2026): PUT 23:07:09, 0/28 → 7/28 lúc 23:08:02, `kill -9` worker lúc
23:08:11, worker mới chạy ngay; job `retry` lúc 23:09:19, `active retry=1` lúc 23:11:11, 14/28 lúc 23:11:57,
21/28 lúc 23:12:43, `done` 28/28 lúc 23:13:29, job `completed`. Số dòng `lan` (cửa sổ 11/11–08/12) bằng
người đối chứng: raw 17, daily_metrics 4, sleeps 4, hr_samples 2553, activities 3. (Lần đo này chạy bản
worker trước khi thêm bước đóng `sync_runs` bị bỏ dở, nên dòng của khúc bị giết còn `running`; bước
đóng được kiểm ở MT-39-11.)

### MT-39-08 Kết nối lại không sinh job thứ hai

```bash
call MT-39-08-a lan PUT /api/sources/garmin "{\"apiKey\":\"$K3\"}"     # khi đang chạy hoặc đã done
sql -c "select count(*), string_agg(state::text, ',') from pgboss.job where name='history-backfill'" | tee "$EV/MT-39-08.txt"
```

Mong đợi: 200 `ok: true`; vẫn **1** job; nếu tiến độ đã `done` thì `historyBackfill` là
`{"status":"done","daysLoaded":28,"daysTotal":28}` và không có job mới. Job cũ đã `failed` hết lượt thử
(ví dụ đặt `mode '{"mode":"expire-after-token","key":"'$K3'"}'` trong lúc nạp, đợi hết 5 lần thử) thì
PUT với key hợp lệ đưa đúng job đó về `retry` (`retry_count` tiếp tục tăng), không tạo job mới.

### MT-39-09 Người khác không thấy tiến độ nạp lịch sử

```bash
call MT-39-09-a hoa GET /api/sources/garmin
sql <<SQL | tee "$EV/MT-39-09.txt"
begin; set local role kinetiq_app;
select set_config('app.user_id',(select id from "user" where email='hoa@kinetiq.local'),true), set_config('app.role','member',true) \g /dev/null
select 'hoa thấy history_backfills', count(*) from history_backfills;
update history_backfills set days_loaded = 0 where user_id = '$LAN';
rollback;
SQL
counts mt39-ref | grep history_backfills; counts mt39-cut | grep history_backfills
```

Mong đợi: `hoa` GET 200 `status: not_connected`, `historyBackfill: null`; SQL `hoa thấy history_backfills|0`,
`UPDATE 0` (RLS chặn ghi dòng người khác); mỗi người chỉ thấy đúng một dòng của mình.

### MT-39-10 RLS và migration 0008

```bash
KINETIQ_DATABASE_URL=$(grep ^KINETIQ_DATABASE_URL apps/worker/.env | cut -d= -f2-) \
  pnpm --filter @kinetiq/db rls:check 2>&1 | tail -11 | tee "$EV/MT-39-10.txt"
sql -c "select relrowsecurity, relforcerowsecurity from pg_class where relname='history_backfills'" | tee -a "$EV/MT-39-10.txt"
sql -c "select policyname, cmd from pg_policies where tablename='history_backfills' order by 1" | tee -a "$EV/MT-39-10.txt"
sql -c "insert into sync_runs(user_id, trigger) values ('mt39-ref','khac')" 2>&1 | tail -1 | tee -a "$EV/MT-39-10.txt"
```

Mong đợi: `ĐẠT history_backfills` cùng chín bảng kia, `RLS phủ đủ 10 bảng cá nhân`; `t|t`; bốn policy
`history_backfills_delete|DELETE`, `_insert|INSERT`, `_select|SELECT`, `_update|UPDATE`; trigger lạ bị
`sync_runs_trigger_check` từ chối (CHECK nhận `schedule, manual, morning, backfill`).

### MT-39-11 Giết lệnh `backfill:run` (SIGKILL) giữa khúc 2 rồi chạy lại

```bash
sql -c "insert into \"user\"(id,name,email,email_verified) values ('mt39-kill','Ngô Thanh Bình','mt39-kill@kinetiq.test',true) on conflict do nothing"
# lưu key K2 cho mt39-kill như phần Chuẩn bị, rồi:
w backfill:run -- --user mt39-kill --end-date 2026-11-14 &
# khi thấy "kéo khúc 2026-10-25…2026-10-31", đợi ~10 giây rồi giết đúng tiến trình node của mt39-kill:
kill -9 $(pgrep -f "backfill-run.js -- --user mt39-kill")
counts mt39-kill | tee "$EV/MT-39-11.txt"
w backfill:run -- --user mt39-kill --end-date 2026-11-14 | tee -a "$EV/MT-39-11.txt"
counts mt39-kill | tee -a "$EV/MT-39-11.txt"
sql -c "select status, coalesce(error_message,'-') from sync_runs where user_id='mt39-kill' order by started_at" | tee -a "$EV/MT-39-11.txt"
```

Mong đợi (agent phát triển): sau khi giết `history_backfills|running|7/28|…|next=2026-10-25`, dữ liệu chỉ
của khúc 1 (raw 23, hr_samples 4239), `sync_runs` khúc 2 `running`. Chạy lại: bắt đầu `đã nạp 7/28 ngày;
kéo khúc 2026-10-25…2026-10-31`, `lần này 3 khúc, tổng 2 lần chạy`, `exit=0`; số dòng bằng MT-39-01
(raw 92, daily_metrics 28, sleeps 22, hr_samples 17276, activities 17); `sync_runs` theo thứ tự:
`succeeded`, `failed|Khúc nạp lịch sử bị ngắt giữa chừng (tiến trình đồng bộ dừng đột ngột). Kinetiq đã
chạy lại khúc này.`, rồi ba `succeeded`.

## Dọn dẹp

Dừng API, worker, máy chủ giả lập (Ctrl+C hoặc `kill <PID>`); `lsof -i :$API_PORT -i :$FAKE_PORT -sTCP:LISTEN`
không in gì. Kiểm bí mật: `grep -c "$K1\|$K2\|$K3" "$JARS"/*.log "$EV"/*` in 0 ở mọi tệp.
