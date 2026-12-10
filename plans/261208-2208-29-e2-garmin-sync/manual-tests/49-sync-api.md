# Manual test #49: POST /api/sync, giãn cách 5 phút, trạng thái sync_runs

Story: [#49](https://github.com/thientrinhcoder/Kinetiq/issues/49). AC: bấm lần hai trong 5 phút nhận
429 kèm số giây chờ. Báo cáo luồng: [reports/be-sync-api-report.md](../reports/be-sync-api-report.md).

## Chuẩn bị

- Postgres Docker `kinetiq-postgres` cổng **5433**, database của lần chạy QA (ví dụ `kinetiq_e2_syncapi`).
  `.env` gốc, `apps/api/.env`, `apps/worker/.env` trỏ cùng database; API cổng `4622`.
- Ở gốc repo:

```sh
pnpm install
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate
pnpm --filter @kinetiq/worker queue:migrate
pnpm build
```

- Mật khẩu thử **không** ghi vào tệp được commit và không in. Sinh vào một tệp tạm quyền 600 ngoài repo:

```sh
umask 077; MT=$(mktemp -d)
cat > $MT/secrets.env <<EOF
ADMIN_EMAIL=admin.mt49@kinetiq.local
ADMIN_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')9a
MEMBER_A_EMAIL=lan.mt49@kinetiq.local
MEMBER_A_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')7b
MEMBER_B_EMAIL=minhanh.mt49@kinetiq.local
MEMBER_B_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')5c
EOF
set -a; . $MT/secrets.env; set +a
API=http://localhost:4622
db() { docker exec kinetiq-postgres psql -U postgres -d kinetiq_e2_syncapi -tA -c "$1"; }
```

- Tạo Admin, chạy API và worker (hai terminal; ghi lại PID để dừng):

```sh
KINETIQ_SEED_ADMIN_EMAIL=$ADMIN_EMAIL KINETIQ_SEED_ADMIN_NAME="Trịnh Quản Trị" \
  KINETIQ_SEED_ADMIN_PASSWORD=$ADMIN_PW pnpm --filter @kinetiq/api seed:admin
pnpm --filter @kinetiq/api start      # terminal 1, nghe cổng 4622
pnpm --filter @kinetiq/worker start   # terminal 2, in "[worker] đã chạy, pid …"
```

- Đăng nhập lấy cookie vào tệp jar (cookie không in ra màn hình), Admin tạo hai thành viên:

```sh
login() { curl -s -o /dev/null -w "%{http_code}\n" -c "$3" -H "Origin: $API" -H 'Content-Type: application/json' \
  --data-binary @- $API/api/auth/sign-in/email <<<"{\"email\":\"$1\",\"password\":\"$2\"}"; }
login "$ADMIN_EMAIL" "$ADMIN_PW" $MT/admin.jar
curl -s -o /dev/null -w "%{http_code}\n" -b $MT/admin.jar -H "Origin: $API" -H 'Content-Type: application/json' \
  --data-binary @- $API/api/auth/admin/create-user \
  <<<"{\"email\":\"$MEMBER_A_EMAIL\",\"password\":\"$MEMBER_A_PW\",\"name\":\"Trần Thị Lan\",\"role\":\"member\"}"
curl -s -o /dev/null -w "%{http_code}\n" -b $MT/admin.jar -H "Origin: $API" -H 'Content-Type: application/json' \
  --data-binary @- $API/api/auth/admin/create-user \
  <<<"{\"email\":\"$MEMBER_B_EMAIL\",\"password\":\"$MEMBER_B_PW\",\"name\":\"Nguyễn Minh Anh\",\"role\":\"member\"}"
login "$MEMBER_A_EMAIL" "$MEMBER_A_PW" $MT/A.jar
login "$MEMBER_B_EMAIL" "$MEMBER_B_PW" $MT/B.jar
```

Mong đợi: mọi lệnh in `200`.

- Hàm gửi "Đồng bộ ngay" dùng ở các ca dưới:

```sh
post() { curl -s -i -b $MT/$1.jar -H "Origin: $API" -H 'Content-Type: application/json' \
  -d '{"source":"garmin"}' $API/api/sync | grep -E -i '^HTTP|^retry-after|^\{'; }
```

- Evidence lưu ở `plans/261208-2208-29-e2-garmin-sync/evidence/49/MT-49-NN.txt`; che email, không chép
  cookie.

## MT-49-01: chưa kết nối Garmin thì 409, không tạo lần chạy

**Bước:** `post A` (A chưa có dòng `source_connections`), rồi
`db "select count(*) from sync_runs r join \"user\" u on u.id = r.user_id where u.email = '$MEMBER_A_EMAIL'"`.

**Mong đợi:** `HTTP/1.1 409 Conflict`, thân
`{"error":{"code":"SOURCE_NOT_CONNECTED","message":"Bạn chưa kết nối Garmin. Vào Tôi › Garmin để dán key rồi đồng bộ.","details":[{"path":"source",…}]}}`;
đếm ra `0`.

## MT-49-02: nối Garmin cho A và B (dữ liệu thử)

Nhánh này chưa có `PUT /api/sources/garmin` (luồng `be-connect`), nên chèn kết nối bằng superuser
(bỏ qua RLS; key là byte ngẫu nhiên, không phải key thật, worker hiện chưa gọi Garmin):

```sh
db "insert into source_connections (user_id, source, status, encrypted_key, key_iv)
    select id, 'garmin', 'active', decode(md5(random()::text) || md5(random()::text), 'hex'),
           decode(substr(md5(random()::text), 1, 24), 'hex')
    from \"user\" where email in ('$MEMBER_A_EMAIL', '$MEMBER_B_EMAIL') returning status"
```

**Mong đợi:** hai dòng `active`, `INSERT 0 2`. Sau khi gộp `be-connect`, thay bằng `PUT /api/sources/garmin`.

## MT-49-03: bấm lần một nhận 202 queued, worker chạy tới succeeded

**Bước**

```sh
R=$(post A); echo "$R"
RUN=$(echo "$R" | grep '^{' | sed -E 's/.*"runId":"([^"]+)".*/\1/')
for i in $(seq 1 60); do S=$(curl -s -b $MT/A.jar $API/api/sync/status)
  echo "$S" | grep -E -q '"status":"(succeeded|failed)"' && break; sleep 1; done; echo "sau ${i}s: $S"
curl -s -b $MT/A.jar $API/api/sync/$RUN
db "select priority, state, data->>'trigger', data->>'runId' = '$RUN' from pgboss.job where name = 'sync-user' order by created_on desc limit 1"
```

**Mong đợi**

- `HTTP/1.1 202 Accepted`, thân khớp `SyncRun`: `status` `queued`, `finishedAt` null,
  `cooldownRemainingSec` 300, `nextAllowedAt` = `requestedAt` + 5 phút.
- Trong dưới 60 giây (thực tế ~1 giây) `GET /api/sync/status` có `latestRun.status` = `succeeded`,
  `lastSucceededAt` = `latestRun.finishedAt`, `cooldownRemainingSec` < 300.
- `GET /api/sync/$RUN` trả cùng lần chạy, `succeeded`.
- Job: `10|completed|manual|t` (priority thủ công, mang `runId`).
- Lưu ý: handler hiện chỉ chuyển `queued → running → succeeded`, chưa gọi Garmin (xem báo cáo, mục
  "Điểm nối với syncUser").

## MT-49-04: bấm lần hai trong 5 phút nhận 429 kèm số giây chờ (AC)

**Bước:** ngay sau MT-49-03, `post A`; rồi đếm lần thủ công của A như MT-49-01.

**Mong đợi**

- `HTTP/1.1 429 Too Many Requests`, header `Retry-After: <n>` với `n` trong 1..300.
- Thân khớp `SyncCooldownError`:
  `{"error":{"code":"RATE_LIMITED","message":"Bạn vừa đồng bộ. Thử lại sau 04:59.","retryAfterSec":<n>,"nextAllowedAt":"<requestedAt lần 1 + 5 phút>"}}`;
  `retryAfterSec` bằng `Retry-After`, `mm:ss` trong lời khớp `n`.
- Số lần thủ công của A vẫn là 1 (429 không ghi dòng, không gửi job).

## MT-49-05: hai (năm) POST đồng thời chỉ tạo một lần chạy

**Bước** (B chưa bấm lần nào):

```sh
for i in 1 2 3 4 5; do curl -s -o /dev/null -w "%{http_code}\n" -b $MT/B.jar -H "Origin: $API" \
  -H 'Content-Type: application/json' -d '{"source":"garmin"}' $API/api/sync & done; wait
db "select count(*) from sync_runs r join \"user\" u on u.id = r.user_id where u.email = '$MEMBER_B_EMAIL' and r.trigger = 'manual'"
db "select count(*) from pgboss.job where name = 'sync-user' and data->>'userId' = (select id from \"user\" where email = '$MEMBER_B_EMAIL')"
```

**Mong đợi:** đúng một `202`, bốn `429`; hai lệnh đếm đều ra `1`.

## MT-49-06: quá 5 phút thì được bấm lại (giả lập bằng SQL)

Không chờ 5 phút thật: lùi `requested_at` các lần thủ công của A 301 giây bằng superuser. Chỉ làm trên
database QA; lệnh này sửa dữ liệu thử.

```sh
db "update sync_runs set requested_at = requested_at - interval '301 seconds'
    where user_id = (select id from \"user\" where email = '$MEMBER_A_EMAIL') and trigger = 'manual'"
curl -s -b $MT/A.jar $API/api/sync/status
post A
```

**Mong đợi:** trước khi bấm, `cooldownRemainingSec` = 0; `post A` trả `202 Accepted`, lần chạy mới
`queued`, `cooldownRemainingSec` 300; worker đưa lần mới tới `succeeded` như MT-49-03.

## MT-49-07: GET run của người khác là 404

**Bước**

```sh
RUNB=$(db "select r.id from sync_runs r join \"user\" u on u.id = r.user_id where u.email = '$MEMBER_B_EMAIL' order by requested_at desc limit 1")
curl -s -w " [%{http_code}]\n" -b $MT/A.jar $API/api/sync/$RUNB
curl -s -w " [%{http_code}]\n" -b $MT/admin.jar $API/api/sync/$RUNB
curl -s -w " [%{http_code}]\n" -b $MT/B.jar $API/api/sync/$RUNB
curl -s -w " [%{http_code}]\n" -b $MT/A.jar $API/api/sync/00000000-0000-4000-8000-000000000000
curl -s -w " [%{http_code}]\n" -b $MT/A.jar $API/api/sync/abc
curl -s -w " [%{http_code}]\n" $API/api/sync/status
```

**Mong đợi:** A và Admin nhận `{"error":{"code":"NOT_FOUND","message":"Không tìm thấy lần đồng bộ này."}} [404]`
(Admin cũng 404: route chỉ trả lần chạy của chính người gọi dù RLS cho Admin đọc mọi dòng); B nhận
`[200]` với chính run đó; UUID lạ và `abc` đều 404 (không 500); không phiên thì `401 UNAUTHENTICATED`.

## MT-49-08: key Garmin không còn dùng được thì 409

**Bước**

```sh
db "update source_connections set status = 'invalid' where user_id = (select id from \"user\" where email = '$MEMBER_B_EMAIL')"
post B
db "update source_connections set status = 'active' where user_id = (select id from \"user\" where email = '$MEMBER_B_EMAIL')"
```

**Mong đợi:** `409 Conflict`, `"message":"Key Garmin không còn dùng được. Vào Tôi › Garmin để nhập lại key rồi đồng bộ."`,
`details[0].path` = `source`. (Kiểm kết nối đứng trước kiểm giãn cách nên B đang trong 5 phút vẫn nhận 409.)

## MT-49-09: body sai trả 400

**Bước:** `curl -s -w " [%{http_code}]\n" -b $MT/A.jar -H "Origin: $API" -H 'Content-Type: application/json' -d '{"source":123}' $API/api/sync`

**Mong đợi:** `VALIDATION_FAILED`, `details[0].path` = `source`, `[400]`.

## MT-49-10: isolation:check gồm route mới

**Bước:** khi API ở MT trên còn chạy cổng 4622, chạy ở cổng khác:
`KINETIQ_ISOLATION_PORT=4623 pnpm --filter @kinetiq/api isolation:check`.

**Mong đợi:** có các dòng `POST /api/sync` (A: 409, khách: 401), `GET /api/sync/<run B>` (A: 404,
khách: 401), `GET /api/sync/status` (A: 200 không chứa dữ liệu B, khách: 401), dòng tầng DB
`sync_runs của <B>` đạt; tổng kết `0 trượt, 0 chưa phân loại`, mã thoát 0.

## Dọn dẹp

- Dừng API và worker bằng PID (`kill -TERM <pid>`; worker in `nhận SIGTERM, đang tắt êm`), kiểm
  `lsof -nP -iTCP:4622 -sTCP:LISTEN` rỗng.
- Xoá tài khoản thử (cascade cả `sync_runs`, `source_connections`):
  `db "delete from \"user\" where email like '%.mt49@kinetiq.local'"`; xoá thư mục `$MT`.
