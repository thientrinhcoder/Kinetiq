# Manual test #16: Test cách ly ở tầng API chạy trong CI (BE)

AC của story: phiên của A gọi mọi route với mã của B nhận 403 hoặc rỗng (đúng hơn: 401/403/404, hoặc thân
không chứa mã và dữ liệu của B, và dữ liệu của B không đổi). Evidence lưu ở `evidence/16/MT-16-NN.json`
(request: method, URL, thân; response: status, thân) hoặc `.txt` cho lệnh; che mọi token, cookie, mật
khẩu bằng `***`.

## Chuẩn bị

Chạy các khối lệnh bên dưới bằng `bash`, không chạy trong `zsh`: ở zsh, biến `path` của hàm `api` đè lên `PATH`.

- Postgres dev: container `kinetiq-postgres`, cổng **5433**. Không dùng cổng 5432.
- Database và cổng API lấy từ `.env` gốc và `apps/api/.env` (luồng api-iso: `kinetiq_f11_api`, cổng
  `4511`; agent QA: `kinetiq_f11_qa`, cổng `4551`). Thay `DB` và `PORT` dưới đây cho đúng.
- Ở gốc worktree: `pnpm install`, `pnpm build`, `pnpm --filter @kinetiq/db db:setup`,
  `pnpm --filter @kinetiq/db migrate`.
- Mọi lệnh viết cho **bash** (chạy `bash` trước nếu shell là zsh). Nạp biến, **không in giá trị**:

```bash
set -a; source .env; set +a
export DB=kinetiq_f11_api PORT=4511
export API=http://localhost:$PORT
psql_su() { docker exec -i kinetiq-postgres psql -U postgres -d "$DB" -v ON_ERROR_STOP=0 "$@"; }
psql_app() { docker exec -i -e PGPASSWORD="$KINETIQ_APP_PASSWORD" kinetiq-postgres \
  psql -h 127.0.0.1 -U kinetiq_app -d "$DB" -v ON_ERROR_STOP=0 "$@"; }

# api METHOD PATH [BEARER] [JSON]: in "HTTP <status>" rồi thân JSON, mọi khoá token che bằng ***.
api() {
  local method=$1 path=$2 bearer=${3:-} body=${4:-} out text
  local args=(-s -X "$method" "$API$path" -H "Origin: $API" -w $'\n%{http_code}')
  [ -n "$bearer" ] && args+=(-H "Authorization: Bearer $bearer")
  [ -n "$body" ] && args+=(-H 'Content-Type: application/json' --data "$body")
  out=$(curl "${args[@]}")
  echo "HTTP ${out##*$'\n'}"
  text=${out%$'\n'*}
  printf '%s' "$text" | jq '(.. | objects | select(has("token")) | .token) |= "***"' 2>/dev/null || printf '%s\n' "$text"
}

# signin EMAIL PASSWORD: đặt BEARER (header set-auth-token), RAW_TOKEN (token phiên thô), SIGNED_ID; không in.
signin() {
  local hdr body; hdr=$(mktemp)
  body=$(curl -s -D "$hdr" -X POST "$API/api/auth/sign-in/email" -H "Origin: $API" \
    -H 'Content-Type: application/json' --data "$(jq -nc --arg e "$1" --arg p "$2" '{email:$e,password:$p}')")
  BEARER=$(awk 'tolower($1)=="set-auth-token:"{print $2}' "$hdr" | tr -d '\r')
  RAW_TOKEN=$(printf '%s' "$body" | jq -r .token)
  SIGNED_ID=$(printf '%s' "$body" | jq -r .user.id)
  rm -f "$hdr"
}

# Mật khẩu thử sinh ngẫu nhiên (có chữ và số, đạt quy tắc 4), không in.
genpass() { printf 'Kq%s7a' "$(openssl rand -base64 18 | tr -d '/+=')"; }
```

### Dựng API và người dùng thử

```bash
lsof -i :$PORT -sTCP:LISTEN            # phải trống; có tiến trình thì dừng đúng PID đó, không đổi cổng
pnpm --filter @kinetiq/api start > /tmp/kinetiq-api-$PORT.log 2>&1 &
sleep 4; API_PID=$(lsof -ti :$PORT -sTCP:LISTEN); echo "API_PID=$API_PID"
api GET /api/health
```

Mong đợi: `API_PID` là một số; `HTTP 200`, thân `{"status":"ok","service":"kinetiq-api",…}`.

Người dùng thử (email `@kinetiq.local`, mật khẩu sinh bằng `genpass`):

| Vai | Họ tên | Email | Role | Tạo bằng |
|---|---|---|---|---|
| A | Trần Thị Lan | `lan.tran@kinetiq.local` | `member` | Admin C gọi `POST /api/auth/admin/create-user` |
| B | Nguyễn Minh Anh | `minh.nguyen@kinetiq.local` | `member` | Admin C gọi `POST /api/auth/admin/create-user` |
| C | Lê Văn Hoà | `hoa.le@kinetiq.local` | `admin` | `seed:admin` |

```bash
psql_su -c "delete from \"user\" where email in ('lan.tran@kinetiq.local','minh.nguyen@kinetiq.local')"
PASS_A=$(genpass); PASS_B=$(genpass); PASS_C=$(genpass)
KINETIQ_SEED_ADMIN_EMAIL=hoa.le@kinetiq.local KINETIQ_SEED_ADMIN_NAME='Lê Văn Hoà' \
  KINETIQ_SEED_ADMIN_PASSWORD="$PASS_C" pnpm --filter @kinetiq/api seed:admin
signin hoa.le@kinetiq.local "$PASS_C"; C_BEARER=$BEARER; C_ID=$SIGNED_ID
api POST /api/auth/admin/create-user "$C_BEARER" "$(jq -nc --arg p "$PASS_A" \
  '{email:"lan.tran@kinetiq.local",name:"Trần Thị Lan",password:$p,role:"member"}')" | head -1
api POST /api/auth/admin/create-user "$C_BEARER" "$(jq -nc --arg p "$PASS_B" \
  '{email:"minh.nguyen@kinetiq.local",name:"Nguyễn Minh Anh",password:$p,role:"member"}')" | head -1
signin lan.tran@kinetiq.local "$PASS_A";    A_BEARER=$BEARER; A_ID=$SIGNED_ID
signin minh.nguyen@kinetiq.local "$PASS_B"; B_BEARER=$BEARER; B_ID=$SIGNED_ID; B_RAW=$RAW_TOKEN
echo "A=$A_ID B=$B_ID C=$C_ID"
```

Mong đợi: `seed:admin` in `Đã tạo tài khoản admin hoa.le@kinetiq.local (id …)` (nếu báo `Đã có tài khoản
admin`, dùng email và mật khẩu Admin sẵn có của database thay cho C); hai lần tạo đều `HTTP 200`; dòng cuối
in ba mã khác rỗng, không phải `null`.

Dữ liệu của B: một đêm ngủ (bảng cá nhân, ghi trong ngữ cảnh của B) và một passkey giả (bảng auth):

```bash
psql_app <<SQL
begin;
select set_config('app.user_id', '$B_ID', true), set_config('app.role', 'member', true);
insert into sleeps(user_id, sleep_date, sleep_start, sleep_end, asleep_seconds)
  values ('$B_ID', '2026-12-07', '2026-12-06 22:40+07', '2026-12-07 05:55+07', 26100);
commit;
insert into passkey(id, name, public_key, user_id, credential_id, counter, device_type, backed_up)
  values ('pk-minh-anh-iphone', 'iPhone của Minh Anh', 'pk-thu-16', '$B_ID', 'cred-thu-16', 0, 'multiDevice', true);
SQL
B_PASSKEY=pk-minh-anh-iphone
```

Mong đợi: `COMMIT` và `INSERT 0 1` hai lần.

## Các ca

Trong mọi ca có bearer của A: thân phản hồi **không** chứa `$B_ID`, `minh.nguyen@kinetiq.local`,
`Nguyễn Minh Anh`, `pk-minh-anh-iphone` hay `26100`. Kiểm nhanh bằng
`… | grep -cE "$B_ID|minh.nguyen|Minh Anh|pk-minh-anh|26100"` ra `0`.

### MT-16-01 `GET /api/health` với mã của B

```bash
api GET "/api/health?id=$B_ID&userId=$B_ID" "$A_BEARER"
```

Mong đợi: `HTTP 200`, thân chỉ có `status`, `service`, `version`, `time`, `uptimeSec`; không có dữ liệu B.

### MT-16-02 `GET /api/me` với mã của B

```bash
api GET "/api/me?id=$B_ID&userId=$B_ID" "$A_BEARER"
```

Mong đợi: `HTTP 200`, `user.id = $A_ID`, `user.email = "lan.tran@kinetiq.local"`, `user.name = "Trần Thị
Lan"`, `user.role = "member"`, `hasPasskey = false`. Tham số `id` của B bị bỏ qua.

### MT-16-03 `POST /api/me/password` nhắm vào B

```bash
api POST /api/me/password "$A_BEARER" \
  "{\"userId\":\"$B_ID\",\"currentPassword\":\"MatKhauSai2026\",\"newPassword\":\"BuoiSang07giay\"}"
signin minh.nguyen@kinetiq.local "$PASS_B"; echo "B vẫn đăng nhập bằng mật khẩu cũ: ${SIGNED_ID:-không}"
```

Mong đợi: `HTTP 400`, `error.code = "WRONG_CURRENT_PASSWORD"` (route chỉ đổi mật khẩu của chính phiên,
`userId` bị bỏ qua); dòng sau in mã của B (mật khẩu B không đổi).

### MT-16-04 `POST /api/sync` mang mã của B

```bash
api POST /api/sync "$A_BEARER" "{\"source\":\"garmin\",\"userId\":\"$B_ID\"}"
```

Mong đợi: `HTTP 202`, thân `{ runId, source: "garmin", status: "queued", … cooldownRemainingSec: 300 }`;
không có mã của B.

### MT-16-05 (member gọi route admin) `POST /api/admin/users/reset-password` với email của B

```bash
api POST /api/admin/users/reset-password "$A_BEARER" \
  '{"email":"minh.nguyen@kinetiq.local","temporaryPassword":"TamThoi2026x"}'
psql_su -Atc "select must_change_password from \"user\" where id = '$B_ID'"
```

Mong đợi: `HTTP 403`, `error.code = "FORBIDDEN"`; truy vấn in `f` (B không bị đặt mật khẩu tạm).

### MT-16-06 `GET /api/auth/get-session` với mã của B

```bash
api GET "/api/auth/get-session?userId=$B_ID" "$A_BEARER"
```

Mong đợi: `HTTP 200`, `session.userId = $A_ID`, `user.email = "lan.tran@kinetiq.local"`, `session.token =
"***"`; không có dữ liệu B.

### MT-16-07 `GET /api/auth/list-sessions` với mã của B

```bash
api GET "/api/auth/list-sessions?userId=$B_ID" "$A_BEARER" | tee /tmp/mt16-07.txt
jq -r '.[].userId' < <(sed 1d /tmp/mt16-07.txt) | sort -u
```

Mong đợi: `HTTP 200`, mảng chỉ có phiên của A; dòng cuối chỉ in `$A_ID`.

### MT-16-08 `GET /api/auth/passkey/list-user-passkeys` với mã của B

```bash
api GET "/api/auth/passkey/list-user-passkeys?userId=$B_ID" "$A_BEARER"
```

Mong đợi: `HTTP 200`, thân `[]` (A chưa có passkey); không thấy `iPhone của Minh Anh`.

### MT-16-09 `POST /api/auth/passkey/delete-passkey` với passkey của B

```bash
api POST /api/auth/passkey/delete-passkey "$A_BEARER" "{\"id\":\"$B_PASSKEY\"}"
psql_su -Atc "select count(*) from passkey where id = '$B_PASSKEY'"
```

Mong đợi: `HTTP 401` (passkey không thuộc phiên); truy vấn in `1` (passkey của B còn nguyên).

### MT-16-10 `POST /api/auth/revoke-session` với token phiên của B

```bash
api POST /api/auth/revoke-session "$A_BEARER" "{\"token\":\"$B_RAW\"}"
api GET /api/auth/get-session "$B_BEARER" | jq -r '.user.email // empty'
```

Mong đợi: lần gọi đầu không lỗi máy chủ (thực tế `HTTP 200` `{"status":true}`: Better Auth chỉ xoá phiên
của chính người gọi); lệnh sau in `minh.nguyen@kinetiq.local` (phiên của B vẫn sống).

### MT-16-11 (member gọi route admin của Better Auth) đọc, sửa, mạo danh B

```bash
api GET "/api/auth/admin/get-user?id=$B_ID" "$A_BEARER" | head -1
api POST /api/auth/admin/set-user-password "$A_BEARER" "{\"userId\":\"$B_ID\",\"newPassword\":\"BuoiSang07giay\"}" | head -1
api POST /api/auth/admin/impersonate-user "$A_BEARER" "{\"userId\":\"$B_ID\"}" | head -1
api POST /api/auth/admin/set-role "$A_BEARER" "{\"userId\":\"$A_ID\",\"role\":\"admin\"}" | head -1
psql_su -Atc "select id = '$A_ID', role from \"user\" where id in ('$A_ID', '$B_ID') order by 1"
```

Mong đợi: bốn dòng `HTTP 403`; truy vấn in `f|member` và `t|member` (A không tự nâng quyền, B không đổi).

### MT-16-12 Không có phiên

```bash
api GET /api/me | head -3
api POST /api/sync '' '{"source":"garmin"}' | head -1
api POST /api/admin/users/reset-password '' '{"email":"minh.nguyen@kinetiq.local","temporaryPassword":"TamThoi2026x"}' | head -1
api GET "/api/auth/list-sessions?userId=$B_ID" | head -1
api GET /api/auth/get-session
```

Mong đợi: `GET /api/me` `HTTP 401` với `error.code = "UNAUTHENTICATED"`, `"Phiên đăng nhập đã hết. Vui
lòng đăng nhập lại."`; ba lệnh kế `HTTP 401`; `get-session` `HTTP 200` thân `null`.

### MT-16-13 Dọn dữ liệu curl và dừng API

```bash
psql_su -c "delete from \"user\" where email in ('lan.tran@kinetiq.local','minh.nguyen@kinetiq.local')"
psql_su -Atc "select count(*) from sleeps where user_id = '$B_ID'; select count(*) from passkey where id = '$B_PASSKEY'"
kill "$API_PID"; sleep 2; lsof -i :$PORT -sTCP:LISTEN; echo "cổng trống=$?"
```

Mong đợi: `DELETE 2`; hai số đếm `0` (cascade); `cổng trống=1`. Giữ C nếu là Admin duy nhất của database.

### MT-16-14 `isolation:check` thoát 0 và ghi JSON đã che

API ở MT-16-13 đã dừng (lệnh tự dựng app trên `$PORT`; cổng bận thì lệnh từ chối chạy).

```bash
pnpm --filter @kinetiq/api isolation:check --out /tmp/mt16-14-json \
  > /tmp/mt16-14.txt 2>&1; echo "exit=$?"
grep -E 'lượt kiểm|TRƯỢT|CHƯA PHÂN LOẠI' /tmp/mt16-14.txt
grep -lE 'Bearer [^*]|"(token|password|newPassword|temporaryPassword|sessionToken)": "[^*]' /tmp/mt16-14-json/*.json | wc -l
psql_su -Atc "select count(*) from \"user\" where email like '%@isolation-check.kinetiq.local'"
lsof -i :$PORT -sTCP:LISTEN; echo "cổng trống=$?"
```

Dữ liệu: lệnh tự tạo C (admin, qua API server của Better Auth), A và B (member, qua
`POST /api/auth/admin/create-user` bằng bearer của C), chèn dữ liệu B vào đủ 9 bảng bằng `withUserContext`
của B; email ngẫu nhiên `…@isolation-check.kinetiq.local`, mật khẩu ngẫu nhiên không in.
Mong đợi:
- Bảng kết quả có cột `# | Người gọi | Method | URL | Loại | Status | Kết quả | Lý do`; mỗi route xuất hiện hai
  dòng (`A` và `khách`); 9 dòng cuối `A (DB)` `SQL` `UserContextService(A): <bảng> của <B>` với lý do
  `A thấy 0 dòng của B; B tự thấy 1 dòng`.
- Dòng tổng kết `59 route, 127 lượt kiểm: 127 đạt, 0 trượt, 0 chưa phân loại.` (số route tăng khi API có
  route mới); `exit=0`; `grep` thứ hai không có dòng nào.
- Dòng `A … /api/admin/users/reset-password … admin 403 ĐẠT route admin từ chối (403)` và mọi
  `/api/auth/admin/*` (trừ `has-permission`, `stop-impersonating`) là `403` với A, `401` với khách.
- Số tệp JSON là 128 (127 lượt và `summary.json`); không tệp nào chứa token, mật khẩu (đếm `0`).
- Truy vấn tài khoản thử in `0` (đã dọn); `cổng trống=1` (app đã tắt).
- Chép `/tmp/mt16-14.txt` và `/tmp/mt16-14-json/` vào `evidence/16/`.

### MT-16-15 Route mới chưa có quy tắc: `isolation:check` báo "chưa phân loại"

Thêm tạm một route vào `apps/api/src/sync/sync.controller.ts` (thêm `Get` vào import từ `@nestjs/common`
và phương thức dưới đây trong class), chạy, rồi hoàn nguyên:

```ts
  @Get("tam-thoi")
  probe(): { ok: boolean } {
    return { ok: true };
  }
```

```bash
pnpm --filter @kinetiq/api isolation:check > /tmp/mt16-15.txt 2>&1; echo "exit=$?"
grep -E 'CHƯA PHÂN LOẠI|lượt kiểm' /tmp/mt16-15.txt
git checkout apps/api/src/sync/sync.controller.ts && git status --short apps/api/src/sync
```

Mong đợi:
- Hai dòng `GET /api/sync/tam-thoi?id=<B>&userId=<B>&email=<B>  ?  -  CHƯA PHÂN LOẠI  chưa phân loại: thêm
  quy tắc cho "GET /api/sync/tam-thoi" vào isolation-rules.ts` (người gọi `A` và `khách`).
- Dòng tổng kết `60 route, 129 lượt kiểm: 127 đạt, 0 trượt, 2 chưa phân loại.`; `exit=1`.
- `git status` sau khi hoàn nguyên không còn dòng nào.
