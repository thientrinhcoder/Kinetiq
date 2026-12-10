# Manual test #34: trạng thái cần nhập lại key khi key hết hạn

Story: #34 "[BE] Trạng thái cần nhập lại key khi key hết hạn".
AC: không thử lại vô hạn; người dùng thấy cảnh báo (API trả `status: needs_reauth`, `errorCode: KEY_EXPIRED`).

Agent phát triển chạy thử 08/12/2026 trên nhánh `feat/e2-be-connect` (database `kinetiq_e2_connect`,
API 4621, giả lập 4639): các ca MT-34-01 … MT-34-08 **đạt**. Evidence: `evidence/34/MT-34-NN[-x].json`
cho API, `.txt` cho SQL và lệnh. **Không gọi Garmin thật.**

Phần đồng bộ của worker (`sync-user`) do luồng khác làm; ở nhánh này MT-34-05 mô phỏng đúng hợp đồng
worker phải theo bằng một đoạn script dùng chính hàm của gói (`readSourceKey`, `fetchWindow`,
`markSourceNeedsReauth`). Khi worker có `sync-user`, QA chạy thêm một lần đồng bộ thật thay đoạn script
và kỳ vọng y hệt.

## Chuẩn bị

Làm như mục Chuẩn bị của [33-garmin-connect-api.md](./33-garmin-connect-api.md): biến `API_PORT`,
`FAKE_PORT`, `DB`, `API`, `FAKE`, `K1`, `K2`, `JARS`, máy chủ giả lập (Terminal A), API (Terminal B), hàm
`call`, `mode`, `sql`, và MT-33A-01 (đăng nhập `lan`, `hoa`, `admin`). Đổi thư mục evidence:

```bash
export EV=plans/261208-2208-29-e2-garmin-sync/evidence/34; mkdir -p "$EV"
LAN_ID="$(sql -c "select id from \"user\" where email = 'lan@kinetiq.local'")"
state() { sql -c "select status, coalesce(last_error_code, 'null') from source_connections where user_id = '$LAN_ID'"; }
targets() { sql -c "select count(*) from list_sync_targets() where user_id = '$LAN_ID'"; }
```

`list_sync_targets()` đọc bằng `postgres` qua `docker exec` (siêu người dùng, có quyền EXECUTE); API và
worker gọi hàm bằng `kinetiq_app`.

## Các ca

### MT-34-01 Key đang `active` thì có trong danh sách đồng bộ

```bash
mode '{"mode":"reset"}'
call MT-34-01 lan PUT /api/sources/garmin "{\"apiKey\":\"$K1\"}"
{ echo "trạng thái: $(state)"; echo "list_sync_targets có Lan: $(targets)"; } | tee "$EV/MT-34-01.txt"
```

Mong đợi: 200 `ok: true`, `connection.status: "active"`; `trạng thái: active|null`,
`list_sync_targets có Lan: 1`.

### MT-34-02 Key hết hạn khi "Kiểm tra kết nối": chuyển `needs_reauth`, GET có `KEY_EXPIRED`

```bash
curl -s -XDELETE "$FAKE/__fake/requests" >/dev/null
mode "{\"mode\":\"expire-after-token\",\"key\":\"$K1\"}"
call MT-34-02-a lan POST /api/sources/garmin/check
call MT-34-02-b lan GET /api/sources/garmin
{ echo "trạng thái: $(state)"; curl -s "$FAKE/__fake/requests" | jq -c '.[] | {path, status}'; } | tee "$EV/MT-34-02.txt"
```

Mong đợi:

- `a`: 200, `ok: false`, `errorCode: "KEY_EXPIRED"`, `message` = `"Key Garmin đã hết hạn hoặc bị thu hồi nên Kinetiq tạm dừng đồng bộ. Hãy tạo key mới trên Garmin Connect (Cài đặt → Personal API Key) rồi dán lại để đồng bộ tiếp."`,
  `connection.status: "needs_reauth"`, `connection.errorCode: "KEY_EXPIRED"`.
- `b`: 200, `status: "needs_reauth"`, `errorCode: "KEY_EXPIRED"` (giao diện dựa vào đây để cảnh báo).
- `trạng thái: needs_reauth|KEY_EXPIRED`; giả lập nhận **đúng một** lời gọi
  `/personalapitoken-service/…/token` status 401, không có lời gọi lặp lại.

### MT-34-03 Kiểm tra lại vẫn hết hạn: giữ `needs_reauth`, mỗi lần bấm đúng một lời gọi

```bash
curl -s -XDELETE "$FAKE/__fake/requests" >/dev/null
call MT-34-03 lan POST /api/sources/garmin/check
{ echo "trạng thái: $(state)"; echo "số lời gọi tới giả lập: $(curl -s "$FAKE/__fake/requests" | jq length)"; } | tee "$EV/MT-34-03.txt"
```

Mong đợi: `errorCode: "KEY_EXPIRED"`, `connection.status: "needs_reauth"` (không rơi về `invalid` vì key
từng chạy); `số lời gọi tới giả lập: 1`.

### MT-34-04 Người `needs_reauth` bị bỏ khỏi lịch đồng bộ

```bash
{ echo "list_sync_targets có Lan: $(targets)"
  sql -c "select prosecdef, pg_get_userbyid(proowner), proconfig from pg_proc where proname = 'list_sync_targets'"
  sql -c "select has_function_privilege('kinetiq_app', 'list_sync_targets()', 'execute')"
} | tee "$EV/MT-34-04.txt"
```

Mong đợi: `list_sync_targets có Lan: 0`; hàm vẫn `t|kinetiq_scheduler|{"search_path=public, pg_temp"}`
(SECURITY DEFINER, chủ `kinetiq_scheduler`) và `kinetiq_app` vẫn có quyền EXECUTE (`t`).

### MT-34-05 Đồng bộ gặp 401 với key từng `active`: đổi trạng thái đúng một lần, không thử lại

Đưa Lan về `active` rồi bật lại chế độ hết hạn:

```bash
mode "{\"mode\":\"reset\",\"key\":\"$K1\"}"
call MT-34-05-a lan PUT /api/sources/garmin "{\"apiKey\":\"$K1\"}"
mode "{\"mode\":\"expire-after-token\",\"key\":\"$K1\"}"
curl -s -XDELETE "$FAKE/__fake/requests" >/dev/null
```

Mô phỏng hai lượt đồng bộ của worker (đọc key, kéo ngày 14/11/2026; gặp `KEY_EXPIRED` thì gọi
`markSourceNeedsReauth`, dừng; lượt sau thấy không còn `active` thì bỏ qua):

```bash
sync_once() { (cd apps/api && GARMIN_PERSONAL_API_BASE_URL=$FAKE node --env-file=.env --input-type=module - lan@kinetiq.local <<'JS'
import { createDatabase, loadEncryptionKey, markSourceNeedsReauth, readSourceKey, user, withUserContext } from "@kinetiq/db";
import { createDefaultRegistry, isSourceError } from "@kinetiq/sources";
import { eq } from "drizzle-orm";
const conn = createDatabase(process.env.KINETIQ_DATABASE_URL);
try {
  const [u] = await conn.db.select({ id: user.id, role: user.role }).from(user).where(eq(user.email, process.argv[2]));
  const ctx = { userId: u.id, role: u.role }, ref = { userId: u.id, source: "garmin" };
  const stored = await withUserContext(conn.db, ctx, (tx) => readSourceKey(tx, ref, loadEncryptionKey()));
  if (stored?.status !== "active") { console.log(`bỏ qua: status=${stored?.status ?? "not_connected"}`); }
  else {
    try {
      const payloads = await createDefaultRegistry(process.env).get("garmin")
        .fetchWindow({ apiKey: stored.apiKey, previouslyActive: true }, { from: "2026-11-14", to: "2026-11-14" });
      console.log(`kéo được ${payloads.length} payload`);
    } catch (error) {
      if (!isSourceError(error) || error.code !== "KEY_EXPIRED") throw error;
      const first = await withUserContext(conn.db, ctx, (tx) => markSourceNeedsReauth(tx, ref));
      const again = await withUserContext(conn.db, ctx, (tx) => markSourceNeedsReauth(tx, ref));
      console.log(`lỗi ${error.code}; markSourceNeedsReauth lần 1: ${first}, gọi lại: ${again}`);
    }
  }
} finally { await conn.pool.end(); }
JS
); }
{ echo "== lượt 1"; sync_once; echo "== lượt 2"; sync_once
  echo "trạng thái: $(state)"; echo "list_sync_targets có Lan: $(targets)"
  curl -s "$FAKE/__fake/requests" | jq -c '.[] | {path, status}'
} 2>&1 | tee "$EV/MT-34-05.txt"
call MT-34-05-b lan GET /api/sources/garmin
```

Mong đợi:

- `a`: `ok: true`, `active`.
- Lượt 1: `lỗi KEY_EXPIRED; markSourceNeedsReauth lần 1: true, gọi lại: false`.
- Lượt 2: `bỏ qua: status=needs_reauth` (không gọi Garmin).
- `trạng thái: needs_reauth|KEY_EXPIRED`, `list_sync_targets có Lan: 0`.
- Giả lập nhận **đúng một** lời gọi, là đổi token, status 401 (adapter không thử lại lời gọi đổi token;
  không có lời gọi endpoint dữ liệu).
- `b`: `status: "needs_reauth"`, `errorCode: "KEY_EXPIRED"`.
- Output không có key hay token: `grep -cF "$K1" "$EV/MT-34-05.txt"` là `0`.

### MT-34-06 Dán key mới: về `active`, có lại trong lịch đồng bộ

```bash
mode "{\"mode\":\"reset\",\"key\":\"$K1\"}"
call MT-34-06 lan PUT /api/sources/garmin "{\"apiKey\":\"$K1\"}"
{ echo "trạng thái: $(state)"; echo "list_sync_targets có Lan: $(targets)"; } | tee "$EV/MT-34-06.txt"
```

Mong đợi: 200, `ok: true`, `connection.status: "active"`, `connection.errorCode: null`;
`trạng thái: active|null`; `list_sync_targets có Lan: 1`.

### MT-34-07 Dán key sai khi đang `needs_reauth`: `INVALID_KEY`, không phải `KEY_EXPIRED`

```bash
mode "{\"mode\":\"expire-after-token\",\"key\":\"$K1\"}"
call MT-34-07-a lan POST /api/sources/garmin/check
call MT-34-07-b lan PUT /api/sources/garmin '{"apiKey":"fake-key-wrong-00000000000000099"}'
mode "{\"mode\":\"reset\",\"key\":\"$K1\"}"
```

Mong đợi: `a` đưa Lan về `needs_reauth`/`KEY_EXPIRED`; `b` 200, `ok: false`, `errorCode: "INVALID_KEY"`,
`connection.status: "invalid"` (key mới chưa từng chạy nên là key sai, không phải hết hạn).

### MT-34-08 Ràng buộc CHECK của migration 0006

```bash
sql <<'SQL' 2>&1 | tee "$EV/MT-34-08.txt"
\set ON_ERROR_STOP off
\set VERBOSITY terse
select pg_get_constraintdef(oid) from pg_constraint where conname in ('source_connections_status_check', 'source_connections_last_error_code_check') order by conname;
begin; update source_connections set status = 'expired'; rollback;
begin; update source_connections set last_error_code = 'invalid_key'; rollback;
begin; update source_connections set status = 'needs_reauth', last_error_code = 'KEY_EXPIRED'; rollback;
begin; update source_connections set last_error_code = null; rollback;
SQL
```

Mong đợi: hai định nghĩa CHECK liệt kê `'unverified', 'active', 'invalid', 'needs_reauth'` và
`'INVALID_KEY', 'KEY_EXPIRED', 'RATE_LIMITED', 'UPSTREAM_UNAVAILABLE'`; hai lệnh đầu lỗi
`violates check constraint "source_connections_status_check"` /
`"source_connections_last_error_code_check"`; hai lệnh sau `UPDATE <n>`; mọi thay đổi bị `rollback`. `VERBOSITY terse` bỏ dòng `DETAIL` (dòng đó in cả bản mã của `encrypted_key`).

## Dọn dẹp

Như [33-garmin-connect-api.md](./33-garmin-connect-api.md#dọn-dẹp).
