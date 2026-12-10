# Manual test #45: xử lý 429 của Garmin và lùi thời gian (BE)

Story: [#45](https://github.com/thientrinhcoder/Kinetiq/issues/45) (F2.3, Epic #29). AC: tôn trọng
`Retry-After`; một người bị 429 không chặn người khác. Báo cáo luồng:
[reports/be-backoff-report.md](../reports/be-backoff-report.md).

Phạm vi: adapter Garmin (`parseRetryAfter`, mặc định 60 giây khi thiếu header), handler `sync-user`
(xếp lại job của riêng người bị 429 bằng `sendSyncUserRetry`, tối đa 3 lần, chờ tối đa 900 giây), dọn
dòng `sync_runs` bị bỏ rơi (`failStaleRuns`), chế độ `retry-after-date` của máy chủ giả lập.

Agent phát triển chạy 08/12/2026 trên nhánh `feat/e2-be-backoff`, database `kinetiq_e2_backoff`, giả
lập cổng 4645, API 4621: MT-45-01 … MT-45-06 **đạt**; evidence ở [evidence/45/](../evidence/45/).
**Không gọi Garmin thật**: API và worker chạy với `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:<cổng giả lập>`.
Không in key, token, mật khẩu, cookie; evidence chỉ ghi mã key (8 ký tự đầu SHA-256) và `[redacted]`.

## Chuẩn bị

- Gốc worktree, Postgres Docker `kinetiq-postgres` cổng **5433** (không dùng 5432). `.env`,
  `apps/api/.env`, `apps/worker/.env` trỏ tới database của lần chạy (`$DB`), có `KINETIQ_ENCRYPTION_KEY` dev.
- Cổng giả lập `$FAKE_PORT` và API `$API_PORT` trống: `lsof -i :$FAKE_PORT -i :$API_PORT -sTCP:LISTEN` không in gì.
- Máy chủ giả lập chạy với **thư mục dữ liệu rỗng** (không cần dữ liệu spike cá nhân): mọi endpoint trả
  204 hoặc mảng rỗng nên đồng bộ thành công với 0 dòng chuẩn hoá. Một lần đồng bộ thành công vẫn mất
  khoảng 22 giây vì giãn cách 2 giây giữa 11 lời gọi.

```bash
export DB=kinetiq_e2_backoff FAKE_PORT=4645 API_PORT=4621
export API=http://localhost:$API_PORT FAKE=http://127.0.0.1:$FAKE_PORT
export K1=fake-key-mt45-a-0000000000000001 K2=fake-key-mt45-b-0000000000000002   # key thử, không phải key Garmin
export EV=plans/261208-2208-29-e2-garmin-sync/evidence/45 WORKER_PKG="$PWD/apps/worker/package.json"
umask 077; export MT=$(mktemp -d); mkdir -p $EV $MT/empty-data
pnpm install
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate
pnpm --filter @kinetiq/contracts --filter @kinetiq/sources build
pnpm --filter @kinetiq/worker queue:migrate
pnpm build
```

Mật khẩu thử sinh vào tệp tạm quyền 600, không in:

```bash
cat > $MT/secrets.env <<EOF
ADMIN_EMAIL=admin.mt45@kinetiq.local
ADMIN_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')9a
MEMBER_A_EMAIL=lan.mt45@kinetiq.local
MEMBER_A_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')7b
MEMBER_B_EMAIL=minhanh.mt45@kinetiq.local
MEMBER_B_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')5c
EOF
set -a; . $MT/secrets.env; set +a
```

Hàm hỗ trợ (zsh và bash; không dùng tên biến `path`, `status` vì zsh dành riêng):

```bash
now_iso() { perl -MTime::HiRes=time -MPOSIX=strftime -e '$t=time; printf "%s.%03dZ", strftime("%Y-%m-%dT%H:%M:%S", gmtime $t), ($t-int $t)*1000'; }
q() { docker exec kinetiq-postgres psql -U postgres -d "$DB" -X -P pager=off "$@"; }
# call <jar> <METHOD> <đường dẫn> [body] → một bản ghi JSON evidence, cookie đã che
call() {
  local jar=$1 method=$2 rpath=$3 body=${4:-} out code
  out=$(mktemp)
  if [ -n "$body" ]; then
    code=$(curl -s -o "$out" -w '%{http_code}' -b "$jar" -H "Origin: $API" -H 'Content-Type: application/json' -X "$method" "$API$rpath" --data-binary "$body")
  else
    code=$(curl -s -o "$out" -w '%{http_code}' -b "$jar" -H "Origin: $API" -X "$method" "$API$rpath")
  fi
  jq -n --arg at "$(now_iso)" --arg m "$method" --arg u "$API$rpath" --arg b "$body" --argjson s "$code" --slurpfile r "$out" \
    '{at:$at, method:$m, url:$u, requestHeaders:{Cookie:"[redacted]"}, requestBody:(if $b=="" then null else ($b|fromjson) end), status:$s, responseBody:$r[0]}'
  rm -f "$out"
}
fake_mode() { curl -s -XPOST $FAKE/__fake/mode -d "{\"mode\":\"$1\",\"key\":\"$K1\"}" | jq -c .perKey; }
fake_log() { curl -s $FAKE/__fake/requests | jq -r '.[] | "\(.at) \(.method) \(.path|split("?")[0]) \(.status) key=\(.keyId)"'; }
login() { curl -s -o /dev/null -w "%{http_code}\n" -c "$3" -H "Origin: $API" -H 'Content-Type: application/json' \
  --data-binary @- $API/api/auth/sign-in/email <<<"{\"email\":\"$1\",\"password\":\"$2\"}"; }
```

Script xếp job như API/lịch, dùng cho các ca theo lịch (`$MT/enqueue.mjs`):

```bash
cat > $MT/enqueue.mjs <<'EOF'
// node --env-file=apps/api/.env $MT/enqueue.mjs <manual|schedule> <userId>...
import { createRequire } from "node:module";
const req = createRequire(process.env.WORKER_PKG);
const db = await import(req.resolve("@kinetiq/db"));
const worker = await import(req.resolve("@kinetiq/worker"));
const [mode, ...users] = process.argv.slice(2);
const { db: conn, pool } = db.createDatabase(process.env.KINETIQ_DATABASE_URL);
const boss = worker.createBoss(process.env.KINETIQ_DATABASE_URL, { schedule: false, supervise: false });
await boss.start();
const slot = worker.formatSlot(new Date());
for (const userId of users) {
  let runId;
  if (mode === "manual") {
    [{ id: runId }] = await db.withUserContext(conn, { userId, role: "member" }, (tx) =>
      tx.insert(db.syncRuns).values({ userId, source: "garmin", trigger: "manual", status: "queued" }).returning({ id: db.syncRuns.id }));
  }
  const jobId = await worker.sendSyncUser(boss, mode === "manual"
    ? { userId, source: "garmin", trigger: "manual", runId }
    : { userId, source: "garmin", trigger: "scheduled", slot, runTrigger: "schedule" });
  console.log(new Date().toISOString(), `${userId}: ${mode} job=${jobId} run=${runId ?? "(worker tạo)"}`);
}
await boss.stop({ graceful: false });
await pool.end();
EOF
```

Ba tiến trình nền, ghi PID để dừng ở cuối (thấy cổng bận thì dừng tiến trình cũ, không đổi cổng):

```bash
GARMIN_FAKE_PORT=$FAKE_PORT GARMIN_FAKE_DATA_DIR=$MT/empty-data GARMIN_FAKE_VALID_KEYS="$K1,$K2" \
  node tools/garmin-fake/src/main.ts > $MT/fake.log 2>&1 & echo "fake pid $!"
KINETIQ_SEED_ADMIN_EMAIL=$ADMIN_EMAIL KINETIQ_SEED_ADMIN_NAME="Trịnh Quản Trị" \
  KINETIQ_SEED_ADMIN_PASSWORD=$ADMIN_PW pnpm --filter @kinetiq/api seed:admin
GARMIN_PERSONAL_API_BASE_URL=$FAKE KINETIQ_API_PORT=$API_PORT pnpm --filter @kinetiq/api start > $MT/api.log 2>&1 &
GARMIN_PERSONAL_API_BASE_URL=$FAKE pnpm --filter @kinetiq/worker start > $MT/worker.log 2>&1 &
sleep 5; cat $MT/worker.log      # "[worker] đã chạy, pid …": ghi PID worker
lsof -i :$FAKE_PORT -i :$API_PORT -sTCP:LISTEN -t   # PID giả lập và API
```

Admin tạo hai thành viên, mỗi người dán một key thử qua API (đi qua máy chủ giả lập):

```bash
login "$ADMIN_EMAIL" "$ADMIN_PW" $MT/admin.jar
for who in "$MEMBER_A_EMAIL:$MEMBER_A_PW:Trần Thị Lan" "$MEMBER_B_EMAIL:$MEMBER_B_PW:Nguyễn Minh Anh"; do
  IFS=: read e p n <<<"$who"
  curl -s -o /dev/null -w "%{http_code}\n" -b $MT/admin.jar -H "Origin: $API" -H 'Content-Type: application/json' \
    --data-binary @- $API/api/auth/admin/create-user <<<"{\"email\":\"$e\",\"password\":\"$p\",\"name\":\"$n\",\"role\":\"member\"}"
done
login "$MEMBER_A_EMAIL" "$MEMBER_A_PW" $MT/A.jar; login "$MEMBER_B_EMAIL" "$MEMBER_B_PW" $MT/B.jar
curl -s -o /dev/null -w "%{http_code}\n" -b $MT/A.jar -H "Origin: $API" -H 'Content-Type: application/json' -X PUT $API/api/sources/garmin -d "{\"apiKey\":\"$K1\"}"
curl -s -o /dev/null -w "%{http_code}\n" -b $MT/B.jar -H "Origin: $API" -H 'Content-Type: application/json' -X PUT $API/api/sources/garmin -d "{\"apiKey\":\"$K2\"}"
export AID=$(q -Atc "select id from \"user\" where email='$MEMBER_A_EMAIL'") BID=$(q -Atc "select id from \"user\" where email='$MEMBER_B_EMAIL'")
```

Mong đợi: mọi lệnh in `200`. Trong evidence, `f4ad220e` là mã key của Lan, `b5607885` là của Minh Anh
(mã do giả lập tính từ key thử ở trên; key khác thì mã khác).

## Các ca

### MT-45-01 Adapter đọc `Retry-After` dạng giây, ngày giờ HTTP; thiếu header thì 60 giây

Dữ liệu: các chuỗi `120`, `0`, `Wed, 09 Dec 2026 07:02:00 GMT` (IMF-fixdate), `Wednesday, 09-Dec-26 07:02:00 GMT`
(RFC 850), `Wed Dec  9 07:02:00 2026` (asctime), ngày đã qua, chuỗi hỏng `-5`, `1.5`, `12/09/2026`, `abc`.

```bash
cat > $MT/retry-after.mjs <<'EOF'
import { createRequire } from "node:module";
const src = await import(createRequire(process.env.WORKER_PKG).resolve("@kinetiq/sources"));
const now = Date.parse("2026-12-09T07:00:00Z");
for (const v of ["120", "0", "Wed, 09 Dec 2026 07:02:00 GMT", "Wednesday, 09-Dec-26 07:02:00 GMT", "Wed Dec  9 07:02:00 2026",
  "Wed, 09 Dec 2026 06:00:00 GMT", "-5", "1.5", "12/09/2026", "abc", "", null]) console.log(JSON.stringify(v).padEnd(38), "→", src.parseRetryAfter(v, now));
const base = process.env.FAKE, key = process.env.K1;
const adapter = src.createGarminPersonalApiAdapter({ baseUrl: base, minIntervalMs: 0 });
for (const mode of ["rate-limit=1,retry-after=45", "rate-limit=1,retry-after=90,retry-after-date", "rate-limit=1,retry-after=none", "rate-limit=1,retry-after=0"]) {
  await fetch(`${base}/__fake/mode`, { method: "POST", body: JSON.stringify({ mode: "reset", key }) });
  await fetch(`${base}/__fake/mode`, { method: "POST", body: JSON.stringify({ mode, key }) });
  const r = await adapter.checkConnection({ apiKey: key, previouslyActive: false });
  console.log(mode.padEnd(46), "→", JSON.stringify({ ok: r.ok, errorCode: r.errorCode, retryAfterSec: r.retryAfterSec, message: r.message }));
}
await fetch(`${base}/__fake/mode`, { method: "POST", body: JSON.stringify({ mode: "reset", key }) });
EOF
fake_mode "rate-limit=1,retry-after=90,retry-after-date" >/dev/null
curl -s -D - -o /dev/null -XPOST -H "Authorization: ApiKey $K1" $FAKE/personalapitoken-service/personal-api/personal-api-key/token | grep -iE "^HTTP|^retry-after"
node $MT/retry-after.mjs
```

Mong đợi (lưu `MT-45-01.txt`):

- Header thô: `HTTP/1.1 429` và `Retry-After: <thứ>, <ngày> … GMT` = giờ gọi + 90 giây.
- `parseRetryAfter`: `120` → 120; ba dạng ngày cho 2 phút sau → 120; ngày đã qua và `0` → 0; `-5`, `1.5`,
  `12/09/2026`, `abc`, rỗng, `null` → `undefined` (V8 tự hiểu `-5` thành ngày năm 2001, phải bị chặn).
- `checkConnection`: giây 45 → `retryAfterSec` 45; ngày + 90 → 90 (hoặc 89 do làm tròn mili giây), lời
  "sau khoảng 2 phút"; thiếu header → 60, lời "sau khoảng 1 phút"; `0` → 1. Mọi kết quả `RATE_LIMITED`,
  lời tiếng Việt "bạn không cần làm gì thêm".

### MT-45-02 Hai người bấm "Đồng bộ ngay"; chỉ key của Lan bị 429 mãi: Minh Anh xong, Lan thử lại 3 lần rồi failed

Dữ liệu: chế độ riêng key Lan `rate-limit=100,retry-after=20`; Minh Anh không có chế độ.

```bash
curl -s -XDELETE $FAKE/__fake/requests >/dev/null; fake_mode reset >/dev/null; fake_mode "rate-limit=100,retry-after=20"
: > $MT/02.jsonl; : > $MT/02-poll.txt
call $MT/A.jar POST /api/sync '{"source":"garmin"}' >> $MT/02.jsonl
call $MT/B.jar POST /api/sync '{"source":"garmin"}' >> $MT/02.jsonl
saved=0
for i in $(seq 1 120); do
  r=$(call $MT/A.jar GET '/api/sync/status?source=garmin'); st=$(echo "$r" | jq -r .responseBody.latestRun.status)
  echo "$(echo "$r" | jq -r .at) A latestRun.status=$st" >> $MT/02-poll.txt
  if [ $st = queued ] && [ $saved = 0 ] && [ $i -gt 3 ]; then echo "$r" >> $MT/02.jsonl; saved=1; fi
  if [ $st = failed ]; then echo "$r" >> $MT/02.jsonl; break; fi
  sleep 1
done
call $MT/B.jar GET '/api/sync/status?source=garmin' >> $MT/02.jsonl
jq -s . $MT/02.jsonl > $EV/MT-45-02.json
awk '{print $3}' $MT/02-poll.txt | uniq -c
q -c "select u.email, r.trigger, r.status, r.requested_at, r.finished_at, r.error_message from sync_runs r join \"user\" u on u.id=r.user_id where r.trigger='manual' order by r.requested_at"
q -c "select j.id, u.email, j.state, j.priority, data->'rateLimit' rate_limit, data->>'runId' run_id, j.created_on, round(extract(epoch from j.start_after-j.created_on)) delay_s, j.started_on, j.completed_on from pgboss.job j join \"user\" u on u.id=j.data->>'userId' where j.name='sync-user' order by j.created_on"
fake_log; cat $MT/worker.log
```

Mong đợi (lưu `MT-45-02.json` cho API, `MT-45-02.txt` cho SQL, lời gọi giả lập, log):

- Hai `POST /api/sync` trả `202`, `status: queued`.
- Job của Minh Anh bắt đầu ngay sau job đầu của Lan (≈ 2 giây, một lượt poll của pg-boss), không chờ 20
  giây của Lan; `sync_runs` của Minh Anh `succeeded`.
- Chuỗi job của Lan: job gốc + 3 job có `rateLimit.attempt` 1, 2, 3, cùng `rootJobId` = id job gốc, cùng
  `runId` của dòng do API tạo, `priority` 10, `delay_s` = 20; id job là UUID v5 (chữ số đầu nhóm 3 là `5`).
- Lời gọi 429 của Lan cách nhau **≥ 20 giây** (không sớm hơn `Retry-After`; có thể chậm hơn vài giây vì
  worker đang chạy job khác hoặc chờ lượt poll).
- `GET /api/sync/status` của Lan: `queued` suốt thời gian chờ (không có `failed` thoáng qua, `errorMessage`
  `null`), cuối cùng `failed` với lời "Garmin vẫn giới hạn số lần gọi sau 3 lần thử lại nên Kinetiq dừng
  lần đồng bộ này. …". Không kẹt `queued`/`running`.
- Log worker: "thử lại lần 1/2/3 sau 20 giây", rồi "dừng thử lại".

### MT-45-03 Lan hết bị giới hạn sau 2 lần (Retry-After dạng ngày HTTP); job theo lịch chỉ một dòng `sync_runs`

Dữ liệu: chế độ key Lan `rate-limit=2,retry-after=10,retry-after-date`; job theo lịch (không có `runId`).

```bash
curl -s -XDELETE $FAKE/__fake/requests >/dev/null; fake_mode reset >/dev/null; fake_mode "rate-limit=2,retry-after=10,retry-after-date"
node --env-file=apps/api/.env $MT/enqueue.mjs schedule $AID
: > $MT/03-poll.txt
for i in $(seq 1 120); do
  s=$(q -Atc "select status from sync_runs where user_id='$AID' and trigger='schedule' order by requested_at desc limit 1")
  echo "$(now_iso) $s" >> $MT/03-poll.txt; [ "$s" = succeeded ] && break; sleep 0.3
done
awk '{print $2}' $MT/03-poll.txt | uniq -c
q -c "select id, trigger, status, requested_at, started_at, finished_at, error_message from sync_runs where user_id='$AID' and trigger='schedule'"
q -c "select id, state, priority, data->>'slot' slot, data->'rateLimit' rate_limit, data->>'runId' run_id, round(extract(epoch from start_after-created_on)) delay_s, started_on from pgboss.job where name='sync-user' and data->>'userId'='$AID' and data->>'trigger'='scheduled' order by created_on"
fake_log
```

Mong đợi (lưu `MT-45-03.txt`): đúng **một** dòng `sync_runs` trigger `schedule`, cuối cùng `succeeded`;
trạng thái đọc được chỉ gồm `queued`/`running`/`succeeded`, không có `failed`; 3 job: gốc (không `runId`,
`priority` 0), attempt 1 và 2 mang `runId` của dòng đó, cùng `slot`, `delay_s` 10 (đọc từ ngày HTTP);
hai lời gọi 429 rồi lời gọi đổi token `200` và các endpoint dữ liệu, cách nhau ≥ 10 giây.

### MT-45-04 `Retry-After` quá 900 giây: dừng ngay, không xếp lần thử lại

Dữ liệu: `rate-limit=1,retry-after=1200`; job theo lịch (mốc phút khác MT-45-03).

```bash
curl -s -XDELETE $FAKE/__fake/requests >/dev/null; fake_mode reset >/dev/null; fake_mode "rate-limit=1,retry-after=1200"
node --env-file=apps/api/.env $MT/enqueue.mjs schedule $AID; sleep 8
q -c "select status, finished_at, error_message from sync_runs where user_id='$AID' and trigger='schedule' order by requested_at desc limit 1"
q -c "select id, state, data->'rateLimit' rate_limit from pgboss.job where name='sync-user' and data->>'userId'='$AID' and created_on > now() - interval '40 seconds'"
fake_log
```

Mong đợi (lưu `MT-45-04.txt`): dòng mới `failed` ngay, lời "Garmin yêu cầu chờ khoảng 20 phút trước khi
gọi lại nên Kinetiq dừng lần đồng bộ này. Dữ liệu sẽ được kéo lại ở mốc đồng bộ kế tiếp."; chỉ một job
(job gốc), không có job `rateLimit`; đúng một lời gọi 429.

### MT-45-05 Id cố định của job thử lại chống trùng

Mô phỏng handler chạy lại sau khi đã gửi lần thử lại (worker chết giữa chừng). Job hẹn 3600 giây để worker
không chạy, xoá sau khi đo.

```bash
cat > $MT/dedupe.mjs <<'EOF'
import { createRequire } from "node:module";
const worker = await import(createRequire(process.env.WORKER_PKG).resolve("@kinetiq/worker"));
const boss = worker.createBoss(process.env.KINETIQ_DATABASE_URL, { schedule: false, supervise: false });
await boss.start();
const job = { userId: "mt45-dedupe", source: "garmin", trigger: "manual", runId: "00000000-0000-4000-8000-000000000045",
  rateLimit: { rootJobId: "00000000-0000-4000-8000-0000000000aa", attempt: 1 } };
console.log("id mong đợi  :", worker.jobIdFromKey("sync-user", `${job.rateLimit.rootJobId}:429:1`));
console.log("gửi lần 1    :", await worker.sendSyncUserRetry(boss, job, 3600));
console.log("gửi lần 2    :", await worker.sendSyncUserRetry(boss, job, 3600));
console.log("gửi lần thử lại kế (attempt 2):", await worker.sendSyncUserRetry(boss, { ...job, rateLimit: { ...job.rateLimit, attempt: 2 } }, 3600));
await boss.stop({ graceful: false });
EOF
node --env-file=apps/api/.env $MT/dedupe.mjs
q -c "select id, state, priority, data->'rateLimit' rate_limit, round(extract(epoch from start_after-created_on)) delay_s from pgboss.job where name='sync-user' and data->>'userId'='mt45-dedupe'"
q -c "delete from pgboss.job where name='sync-user' and data->>'userId'='mt45-dedupe'"
```

Mong đợi (lưu `MT-45-05.txt`): lần 1 trả đúng id mong đợi, lần 2 trả `null`, attempt 2 có id khác; bảng
có đúng 2 job, `priority` 10, `delay_s` 3600.

### MT-45-06 Dòng `sync_runs` bị bỏ rơi được đóng ở lần đồng bộ kế tiếp của người đó

Dữ liệu: ba dòng giả của Minh Anh: `running` 40 phút trước, `queued` 45 phút trước, `running` 10 phút
trước (chưa quá ngưỡng 1800 giây).

```bash
q -c "insert into sync_runs(user_id,source,trigger,status,requested_at,started_at,updated_at) values
 ('$BID','garmin','schedule','running', now()-interval '40 minutes', now()-interval '40 minutes', now()-interval '40 minutes'),
 ('$BID','garmin','manual','queued',  now()-interval '45 minutes', null, now()-interval '45 minutes'),
 ('$BID','garmin','morning','running', now()-interval '10 minutes', now()-interval '10 minutes', now()-interval '10 minutes')"
node --env-file=apps/api/.env $MT/enqueue.mjs schedule $BID; sleep 30
q -c "select trigger, status, requested_at, finished_at, error_message from sync_runs where user_id='$BID' order by requested_at desc"
tail -3 $MT/worker.log
q -c "delete from sync_runs where user_id='$BID' and trigger='morning' and status='running'"
```

Mong đợi (lưu `MT-45-06.txt`): hai dòng cũ thành `failed`, `finished_at` có giá trị, lời "Lần đồng bộ bị
gián đoạn (worker dừng giữa chừng) nên không hoàn tất. …"; dòng 10 phút giữ `running`; job mới
`succeeded`; log "đã đóng 2 lần chạy bị gián đoạn".

## Dọn dẹp

Dừng đúng ba PID đã ghi (`kill -TERM <pid>`), kiểm `lsof -i :$FAKE_PORT -i :$API_PORT -sTCP:LISTEN` không in
gì, `ps -p <pid worker>` không còn. Xoá `$MT` (có mật khẩu và cookie). Quét evidence không có key, mật
khẩu, cookie: `grep -rlE "fake-key|eyJ|$ADMIN_PW|$MEMBER_A_PW|$MEMBER_B_PW" $EV` không in gì.
