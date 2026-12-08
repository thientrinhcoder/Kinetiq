# Manual test #33 (API): kết nối Garmin qua `/api/sources/garmin`

Story: #33 "[BE] HealthSource + adapter Garmin Personal, có Kiểm tra kết nối", phần API.
AC: đổi adapter hoặc thêm nguồn không sửa code gọi; key hỏng trả lỗi tiếng Việt.
Phần gói `@kinetiq/sources` và máy chủ giả lập có kịch bản riêng ở [33-health-source.md](./33-health-source.md).

Agent phát triển chạy thử 08/12/2026 trên nhánh `feat/e2-be-connect` (database `kinetiq_e2_connect`,
API 4621, giả lập 4639): các ca MT-33A-01 … MT-33A-17 **đạt**. Agent QA chạy lại với cổng của mình và
lưu evidence vào `evidence/33/MT-33A-NN[-x].json` (API) hoặc `.txt` (SQL, log, lệnh).
**Không gọi Garmin thật**: API luôn chạy với `GARMIN_PERSONAL_API_BASE_URL` trỏ máy chủ giả lập.

## Chuẩn bị

- Gốc worktree, `pnpm install` và `pnpm build` đã chạy một lần. Lệnh viết cho **bash** (dùng
  `PIPESTATUS`); trên macOS mở `bash` trước khi chép lệnh.
- Postgres Docker `kinetiq-postgres` cổng **5433**; `.env` gốc và `apps/api/.env` trỏ database của
  luồng; `apps/api/.env` có `KINETIQ_ENCRYPTION_KEY`, `KINETIQ_AUTH_SECRET`.
- DB: `pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate` (có migration 0006).
- Biến dùng trong cả kịch bản (QA: API 4651, giả lập 4659, `kinetiq_e2_qa`; luồng phát triển: 4621,
  4639, `kinetiq_e2_connect`). Kiểm cổng trống trước: `lsof -i :$API_PORT -i :$FAKE_PORT -sTCP:LISTEN`.

```bash
export API_PORT=4651 FAKE_PORT=4659 DB=kinetiq_e2_qa
export API=http://localhost:$API_PORT FAKE=http://127.0.0.1:$FAKE_PORT
export K1=fake-key-owner-0000000000000001 K2=fake-key-second-000000000000002   # key thử của giả lập, không phải key Garmin
export EV=plans/261208-2208-29-e2-garmin-sync/evidence/33 JARS="$(mktemp -d)"
mkdir -p "$EV"; : > "$JARS/guest.jar"
```

Mật khẩu thử sinh ngẫu nhiên, chỉ nằm trong biến shell, không bao giờ `echo`:

```bash
export ADMIN_PW="Kq$(openssl rand -hex 12)9a" MEMBER_PW="Kq$(openssl rand -hex 12)7b"
KINETIQ_SEED_ADMIN_EMAIL=admin@kinetiq.local KINETIQ_SEED_ADMIN_NAME="Nguyễn Minh Anh" \
KINETIQ_SEED_ADMIN_PASSWORD="$ADMIN_PW" pnpm --filter @kinetiq/api seed:admin | tail -1
```

Terminal A, máy chủ giả lập (chạy suốt kịch bản):

```bash
GARMIN_FAKE_PORT=$FAKE_PORT \
GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="$K1,$K2" \
pnpm --filter @kinetiq/garmin-fake start 2>&1 | tee "$JARS/fake.log"
```

Terminal B, API (log giữ lại cho MT-32-06):

```bash
GARMIN_PERSONAL_API_BASE_URL=$FAKE KINETIQ_API_PORT=$API_PORT KINETIQ_AUTH_URL=$API \
pnpm --filter @kinetiq/api start 2>&1 | tee "$JARS/api.log"
```

Mong đợi: log có `Mapped {/api/sources/garmin, GET}`, `PUT`, `DELETE`, `{/api/sources/garmin/check, POST}`
và `Nest application successfully started`.

Terminal C (gốc worktree, cùng các biến trên), hàm gọi API ghi evidence JSON: cookie đọc từ tệp jar,
header cookie và `apiKey` trong thân gửi được che `***`:

```bash
call() { # call <tên-tệp> <người: lan|hoa|admin|guest> <METHOD> <đường-dẫn> [thân-JSON]
  local id=$1 who=$2 method=$3 route=$4 body=${5:-} out code
  out="$(mktemp)"
  code=$(curl -s -o "$out" -w '%{http_code}' -X "$method" -b "$JARS/$who.jar" \
    -H 'content-type: application/json' ${body:+--data-raw "$body"} "$API$route")
  jq -n --arg m "$method" --arg u "$API$route" --arg who "$who" --argjson s "$code" \
    --arg body "$body" --rawfile res "$out" '{
      method: $m, url: $u, caller: $who,
      headers: { cookie: (if $who == "guest" then null else "kinetiq.session_token=***" end), "content-type": "application/json" },
      body: (if $body == "" then null else ($body | try (fromjson | if type == "object" and has("apiKey") then .apiKey = "***" else . end) catch "<không phải JSON>") end),
      status: $s,
      response: (if $res == "" then null else ($res | try fromjson catch $res) end)
    }' | tee "$EV/$id.json"
  rm -f "$out"
}
mode() { curl -s -XPOST "$FAKE/__fake/mode" -d "$1"; echo; }
# sql -c "…" chạy một câu (không đọc stdin); sql <<'SQL' … đọc nhiều câu từ stdin.
sql()  { if [ $# -gt 0 ]; then docker exec kinetiq-postgres psql -U postgres -d "$DB" -At "$@"
         else docker exec -i kinetiq-postgres psql -U postgres -d "$DB" -At; fi; }
```

## Các ca

### MT-33A-01 Đăng nhập lấy cookie (Admin tạo hai thành viên)

```bash
signin() { curl -s -o /dev/null -w "$2 %{http_code}\n" -c "$JARS/$1.jar" -H "Origin: $API" \
  -H 'content-type: application/json' --data-raw "{\"email\":\"$2\",\"password\":\"$3\"}" "$API/api/auth/sign-in/email"; }
signin admin admin@kinetiq.local "$ADMIN_PW"
for u in "lan@kinetiq.local|Trần Thị Lan" "hoa@kinetiq.local|Lê Văn Hoà"; do
  curl -s -o /dev/null -w "tạo ${u%%|*} %{http_code}\n" -b "$JARS/admin.jar" -H "Origin: $API" \
    -H 'content-type: application/json' \
    --data-raw "{\"email\":\"${u%%|*}\",\"name\":\"${u##*|}\",\"password\":\"$MEMBER_PW\",\"role\":\"member\"}" \
    "$API/api/auth/admin/create-user"
done
signin lan lan@kinetiq.local "$MEMBER_PW"; signin hoa hoa@kinetiq.local "$MEMBER_PW"
call MT-33A-01 lan GET /api/me
```

Mong đợi: `admin@kinetiq.local 200`, `tạo … 200` hai lần, `lan@… 200`, `hoa@… 200`; `GET /api/me` 200
với `email: lan@kinetiq.local`, `mustChangePassword: false`. Cookie chỉ nằm trong `$JARS`, không vào
evidence.

### MT-33A-02 Chưa kết nối: GET trả `not_connected`

```bash
call MT-33A-02 lan GET /api/sources/garmin
```

Mong đợi: 200, `{"source":"garmin","status":"not_connected","lastCheckedAt":null,"lastSyncedAt":null,"errorCode":null,"historyBackfill":null}`.

### MT-33A-03 Chưa kết nối: "Kiểm tra kết nối" trả 404 tiếng Việt

```bash
call MT-33A-03 lan POST /api/sources/garmin/check
```

Mong đợi: 404 theo khuôn lỗi chung `{ "error": { "code": "NOT_FOUND", "message": "Bạn chưa kết nối Garmin." } }`
(hợp đồng chốt với phiên điều phối, FE #35 dựa vào); giả lập không nhận lời gọi nào.

### MT-33A-04 Key quá ngắn, quá dài, thiếu: 400 tiếng Việt, không lưu gì

```bash
call MT-33A-04-a lan PUT /api/sources/garmin '{"apiKey":"abc123"}'
call MT-33A-04-b lan PUT /api/sources/garmin "{\"apiKey\":\"$(printf 'k%.0s' $(seq 1 513))\"}"
call MT-33A-04-c lan PUT /api/sources/garmin '{"apiKey":12345}'
call MT-33A-04-d lan PUT /api/sources/garmin '{}'
sql -c "select count(*) from source_connections" | tee "$EV/MT-33A-04.txt"
```

Mong đợi:

- `a`: 400 `VALIDATION_FAILED`, `details[0] = {"path":"apiKey","message":"Key quá ngắn, hãy chép lại toàn bộ key từ Garmin Connect."}`.
- `b`: 400, `message` của details là `"Key quá dài, hãy chép lại đúng key từ Garmin Connect."`.
- `c`, `d`: 400 `VALIDATION_FAILED`, `details[0].path = "apiKey"`.
- Phản hồi không lặp lại giá trị đã gửi; SQL trả `0`.

### MT-33A-05 Key sai: 200 với `ok: false`, `INVALID_KEY`, lời tiếng Việt

```bash
call MT-33A-05 lan PUT /api/sources/garmin '{"apiKey":"fake-key-wrong-00000000000000099"}'
```

Mong đợi: 200, `ok: false`, `errorCode: "INVALID_KEY"`, `message` bắt đầu bằng `"Garmin không chấp nhận key này. Hãy mở Garmin Connect trên web (Cài đặt → Personal API Key)…"`,
`retryAfterSec: null`, `connection.status: "invalid"`, `connection.errorCode: "INVALID_KEY"`,
`connection.lastCheckedAt` bằng `checkedAt`.

### MT-33A-06 Key hợp lệ của giả lập (có khoảng trắng hai đầu): kết nối `active`

```bash
call MT-33A-06 lan PUT /api/sources/garmin "{\"apiKey\":\"  $K1  \"}"
```

Mong đợi: 200, `ok: true`, `errorCode: null`, `message: null`, `retryAfterSec: null`,
`connection.status: "active"`, `connection.errorCode: null`. Key được cắt khoảng trắng trước khi lưu
(giả lập nhận `$K1`).

### MT-33A-07 GET không bao giờ chứa key

```bash
call MT-33A-07 lan GET /api/sources/garmin
{ echo "K1 trong phản hồi: $(grep -cF -- "$K1" "$EV/MT-33A-07.json")"
  sql -c "select status, last_error_code, length(encrypted_key), length(key_iv), position(convert_to('$K1','UTF8') in encrypted_key) from source_connections sc join \"user\" u on u.id = sc.user_id where u.email = 'lan@kinetiq.local'"
} | tee "$EV/MT-33A-07.txt"
```

Mong đợi: 200, `status: "active"`, chỉ có 6 trường `source, status, lastCheckedAt, lastSyncedAt,
errorCode, historyBackfill`; `K1 trong phản hồi: 0`; SQL `active||47|12|0` (31 ký tự + 16 byte tag,
IV 12 byte, bản rõ không có trong cột).

### MT-33A-08 "Kiểm tra kết nối" khi đã kết nối

```bash
call MT-33A-08 lan POST /api/sources/garmin/check
```

Mong đợi: 200, `ok: true`, `checkedAt` mới hơn `lastCheckedAt` ở MT-33A-07 và bằng
`connection.lastCheckedAt`; `connection.status: "active"`.

### MT-33A-09 Giả lập 429: `RATE_LIMITED` kèm `retryAfterSec`

```bash
mode "{\"mode\":\"rate-limit=1,retry-after=120\",\"key\":\"$K1\"}"
call MT-33A-09-a lan POST /api/sources/garmin/check
mode "{\"mode\":\"rate-limit=1,retry-after=none\",\"key\":\"$K1\"}"
call MT-33A-09-b lan POST /api/sources/garmin/check
mode "{\"mode\":\"reset\",\"key\":\"$K1\"}"
```

Mong đợi:

- `a`: 200, `ok: false`, `errorCode: "RATE_LIMITED"`, `retryAfterSec: 120`, `message` = `"Garmin đang giới hạn số lần gọi. Kinetiq sẽ thử lại sau khoảng 2 phút; bạn không cần làm gì thêm."`,
  `connection.status` vẫn `"active"`, `connection.errorCode: "RATE_LIMITED"`.
- `b`: như trên nhưng `retryAfterSec: null`, lời `"… thử lại sau ít phút; …"`.

### MT-33A-10 Giả lập 5xx và đứt kết nối: `UPSTREAM_UNAVAILABLE`

```bash
mode "{\"mode\":\"server-error-after=0\",\"key\":\"$K1\"}"
call MT-33A-10-a lan POST /api/sources/garmin/check
mode "{\"mode\":\"fail-after=0\",\"key\":\"$K1\"}"
call MT-33A-10-b lan POST /api/sources/garmin/check
mode "{\"mode\":\"reset\",\"key\":\"$K1\"}"
call MT-33A-10-c lan POST /api/sources/garmin/check
```

Mong đợi: `a`, `b`: 200, `ok: false`, `errorCode: "UPSTREAM_UNAVAILABLE"`, `retryAfterSec: null`,
`message` bắt đầu bằng `"Không kết nối được tới Garmin (máy chủ Garmin lỗi hoặc mạng gián đoạn)…"`,
`connection.status` vẫn `"active"` (lỗi tạm thời không đổi trạng thái). `c`: `ok: true`,
`connection.errorCode: null`.

### MT-33A-11 Người khác không đọc, không kiểm, không xoá được kết nối của Lan

```bash
call MT-33A-11-a hoa GET "/api/sources/garmin?userId=$(sql -c "select id from \"user\" where email='lan@kinetiq.local'")"
call MT-33A-11-b hoa POST /api/sources/garmin/check
call MT-33A-11-c hoa DELETE /api/sources/garmin '{"userId":"lan"}'
call MT-33A-11-d admin GET /api/sources/garmin
call MT-33A-11-e lan GET /api/sources/garmin
```

Mong đợi: `a` 200 `status: "not_connected"` (query bị bỏ qua); `b` 404 `NOT_FOUND`; `c` 204; `d`
(Admin, RLS cho đọc mọi dòng) 200 `not_connected`; `e` vẫn `status: "active"`, `lastCheckedAt` như
MT-33A-10-c.

Kiểm tự động toàn bộ route (người A gọi với mã của B, dữ liệu B có kết nối `needs_reauth`):

```bash
KINETIQ_ISOLATION_PORT=$((API_PORT + 5)) GARMIN_PERSONAL_API_BASE_URL=$FAKE \
pnpm --filter @kinetiq/api isolation:check -- --out "$EV/MT-33A-11-isolation" 2>&1 \
  | grep -E 'sources|source_connections|lượt kiểm' | tee "$EV/MT-33A-11.txt"
```

Mong đợi: 8 dòng `/api/sources/garmin…` đều `ĐẠT` (A: GET 200 không chứa dữ liệu B, PUT 400, check
404, DELETE 204 mà dấu băm bảng của B không đổi; khách: 401), dòng `source_connections` tầng DB `ĐẠT`,
dòng tổng kết `0 trượt, 0 chưa phân loại`.

### MT-33A-12 Ngắt kết nối: chỉ xoá key, giữ dữ liệu đã đồng bộ

Hợp đồng chốt với phiên điều phối (FE #35 làm theo): `DELETE` trả 204 không thân, chỉ xoá dòng
`source_connections` (key) và vì thế dừng đồng bộ; **không** xoá `raw_payloads`, bảng chuẩn hoá,
`sync_runs`; chưa kết nối cũng 204.

Chèn trước một lần đồng bộ cũ và một payload thô của Lan (giả dữ liệu đã đồng bộ, siêu người dùng
`postgres` ghi thẳng), rồi đếm trước và sau:

```bash
LAN_ID="$(sql -c "select id from \"user\" where email = 'lan@kinetiq.local'")"
sql -c "insert into sync_runs (user_id, trigger, status, requested_at, started_at, finished_at) values ('$LAN_ID', 'manual', 'succeeded', '2026-12-08 06:15+07', '2026-12-08 06:15+07', '2026-12-08 06:16+07')" >/dev/null
sql -c "insert into raw_payloads (user_id, endpoint, window_start, window_end, payload, payload_hash) values ('$LAN_ID', 'sleep-daily', '2026-11-14', '2026-11-14', '{\"mt\":\"33A-12\"}', 'mt-33a-12')" >/dev/null
counts() { sql -c "select (select count(*) from source_connections where user_id = '$LAN_ID') || ' kết nối, ' || (select count(*) from sync_runs where user_id = '$LAN_ID') || ' sync_runs, ' || (select count(*) from raw_payloads where user_id = '$LAN_ID') || ' raw_payloads, ' || (select count(*) from daily_metrics where user_id = '$LAN_ID') || ' daily_metrics'"; }
echo "trước: $(counts)" | tee "$EV/MT-33A-12.txt"
call MT-33A-12-a lan DELETE /api/sources/garmin
call MT-33A-12-b lan GET /api/sources/garmin
call MT-33A-12-c lan DELETE /api/sources/garmin
{ echo "sau: $(counts)"; echo "list_sync_targets có Lan: $(sql -c "select count(*) from list_sync_targets() where user_id = '$LAN_ID'")"; } | tee -a "$EV/MT-33A-12.txt"
```

Mong đợi: `trước: 1 kết nối, 1 sync_runs, 1 raw_payloads, 0 daily_metrics`; `a` 204, thân rỗng
(`response: null`); `b` `status: "not_connected"`, `lastSyncedAt: null` (đi theo kết nối); `c` 204 (gọi
lặp lại an toàn); `sau: 0 kết nối, 1 sync_runs, 1 raw_payloads, 0 daily_metrics`; `list_sync_targets có Lan: 0`.
Kết nối lại (MT-33A-14-a) thì `GET` hiện lại `lastSyncedAt` = `2026-12-07T23:16:00.000Z` từ `sync_runs` cũ.

### MT-33A-13 Khách không có phiên: 401 trên cả bốn route

```bash
call MT-33A-13-a guest GET /api/sources/garmin
call MT-33A-13-b guest PUT /api/sources/garmin "{\"apiKey\":\"$K1\"}"
call MT-33A-13-c guest POST /api/sources/garmin/check
call MT-33A-13-d guest DELETE /api/sources/garmin
```

Mong đợi: bốn lượt 401 `UNAUTHENTICATED`; giả lập không nhận lời gọi nào
(`curl -s $FAKE/__fake/requests` không thêm dòng).

### MT-33A-14 Key đã lưu không giải mã được: lời nhắc dán lại

```bash
call MT-33A-14-a lan PUT /api/sources/garmin "{\"apiKey\":\"$K1\"}"
sql -c "update source_connections set encrypted_key = decode(md5(random()::text) || md5(random()::text), 'hex') where user_id = (select id from \"user\" where email='lan@kinetiq.local')"
call MT-33A-14-b lan POST /api/sources/garmin/check
```

Mong đợi: `b` 200, `ok: false`, `errorCode: "INVALID_KEY"`, `message: "Không đọc được key Garmin đã lưu. Hãy tạo key mới trong Garmin Connect rồi dán lại."`,
`connection.status: "invalid"`; giả lập không nhận lời gọi đổi token cho lượt này. Dán lại `$K1`
(MT-33A-06) để về `active`.

### MT-33A-15 Đổi adapter, thêm nguồn không sửa code gọi

```bash
{ echo "== import adapter cụ thể trong apps/api/src (mong đợi trống)"
  grep -rn "personal-api-adapter\|GarminPersonalApiAdapter\|createGarminPersonalApiAdapter" apps/api/src || true
  echo "== chỗ lấy adapter"
  grep -rn "createDefaultRegistry\|\.get(source)" apps/api/src --include=*.ts | grep -v test
} | tee "$EV/MT-33A-15.txt"
```

Sau đó dừng API (Terminal B, Ctrl-C), chạy giả lập thứ hai ở cổng `$((FAKE_PORT + 1))` chỉ nhận `$K2`,
khởi động lại API với `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:$((FAKE_PORT + 1))` (không build
lại), đăng nhập lại Lan rồi `call MT-33A-15-a lan PUT /api/sources/garmin "{\"apiKey\":\"$K2\"}"`.

Mong đợi: không có import adapter cụ thể; `sources.module.ts` và lệnh dev chỉ gọi
`createDefaultRegistry(process.env)`, `source-connection.service.ts` chỉ `.get(source)` trên registry; `MT-33A-15-a` `ok: true` từ giả lập thứ hai mà không sửa dòng code
nào (`git status` không đổi). Thêm nguồn thứ hai và adapter dự phòng ở tầng gói đã chứng minh ở
MT-33-07, MT-33-08. Dừng giả lập thứ hai, khởi động lại API như Chuẩn bị.

### MT-33A-16 Thiếu `KINETIQ_ENCRYPTION_KEY` thì API dừng khi khởi động

```bash
KINETIQ_ENCRYPTION_KEY= KINETIQ_API_PORT=$((API_PORT + 6)) pnpm --filter @kinetiq/api start 2>&1 \
  | grep -v '^\s*at ' | tee "$EV/MT-33A-16.txt"; echo "exit=${PIPESTATUS[0]}" | tee -a "$EV/MT-33A-16.txt"
lsof -i :$((API_PORT + 6)) -sTCP:LISTEN
```

Mong đợi: dòng `ERROR [ExceptionHandler] Error: API không khởi động được: Thiếu KINETIQ_ENCRYPTION_KEY (tạo bằng \`openssl rand -base64 32\`). Đặt biến này trong apps/api/.env, cùng giá trị với worker.`,
`exit=1`, không tiến trình nào nghe cổng. Biến rỗng của shell được ưu tiên hơn `apps/api/.env`.

### MT-33A-17 Lệnh dev `sources:connect-from-env` (chỉ với giả lập)

```bash
cfe() { pnpm --silent --filter @kinetiq/api sources:connect-from-env -- "$@" 2>&1 \
  | grep -v -e '^\$ ' -e 'build' -e '^Scope' -e '^\.\./' -e ERR_PNPM -e 'Exit status' -e '^/'; }
E="$EV/MT-33A-17.txt"; : > "$E"
{ echo "== key hợp lệ"; GARMIN_PERSONAL_API_BASE_URL=$FAKE GARMIN_PERSONAL_API_KEY_OWNER=$K2 cfe --email hoa@kinetiq.local
  echo "== key sai"; GARMIN_PERSONAL_API_BASE_URL=$FAKE GARMIN_PERSONAL_API_KEY_OWNER=fake-key-wrong-00000000000000099 cfe --email hoa@kinetiq.local
  echo "== key qua tham số"; GARMIN_PERSONAL_API_KEY_OWNER=$K2 cfe --email hoa@kinetiq.local --api-key=khong-nhan
  echo "== key quá ngắn"; GARMIN_PERSONAL_API_KEY_OWNER=abc123 cfe --email hoa@kinetiq.local
  echo "== thiếu biến"; GARMIN_PERSONAL_API_KEY_OWNER= cfe --email hoa@kinetiq.local
  echo "== email lạ"; GARMIN_PERSONAL_API_BASE_URL=$FAKE GARMIN_PERSONAL_API_KEY_OWNER=$K2 cfe --email khong-co@kinetiq.local
} >> "$E"
echo "K2 trong output: $(grep -cF -- "$K2" "$E"); key sai trong output: $(grep -cF -- fake-key-wrong "$E")" >> "$E"
cat "$E"
```

Mong đợi (mỗi nhóm):

- key hợp lệ: `Đang lưu key mã hoá cho hoa@kinetiq.local và kiểm tra với http://127.0.0.1:<FAKE_PORT>…`
  rồi `email=hoa@kinetiq.local ok=true errorCode=null status=active`.
- key sai: `ok=false errorCode=INVALID_KEY status=invalid` và lời `Garmin không chấp nhận key này…`.
- key qua tham số: `Không nhận key qua tham số dòng lệnh; đặt key trong biến GARMIN_PERSONAL_API_KEY_OWNER.` kèm cách dùng.
- key quá ngắn: `GARMIN_PERSONAL_API_KEY_OWNER không hợp lệ: Key quá ngắn, …`.
- thiếu biến: `Thiếu biến GARMIN_PERSONAL_API_KEY_OWNER`.
- email lạ: `Không có người dùng khong-co@kinetiq.local`.
- Dòng cuối: `K2 trong output: 0; key sai trong output: 0`.

Mã thoát (chạy riêng từng lệnh nếu cần): 0 khi `ok=true`, 1 khi key bị từ chối hoặc email lạ, 2 khi sai
tham số hoặc thiếu biến. Lưu ý: khi lệnh lỗi, chính `pnpm` in lại dòng lệnh gồm mọi tham số; đó là lý do
lệnh không nhận key qua tham số. Với key thật của chủ dự án, QA chạy đúng lệnh "key hợp lệ" nhưng bỏ
`GARMIN_PERSONAL_API_BASE_URL` và đặt `GARMIN_PERSONAL_API_KEY_OWNER` từ trình quản lý mật khẩu, trên
database `kinetiq_e2_real`.

## Dọn dẹp

Dừng API (Terminal B) và giả lập (Terminal A) bằng Ctrl-C, kiểm `lsof -i :$API_PORT -i :$FAKE_PORT -sTCP:LISTEN`
không in gì. Giữ `$JARS/api.log` cho MT-32-06 rồi xoá: `rm -rf "$JARS"; unset ADMIN_PW MEMBER_PW`.
Quét evidence: `grep -rlE "$K1|$K2|session_token=[^*]" "$EV"` không in tệp nào.
