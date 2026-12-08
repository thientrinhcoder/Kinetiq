# Manual test #27: API tạo tài khoản, chỉ Admin gọi được (BE)

Story [#27](https://github.com/thientrinhcoder/Kinetiq/issues/27), nhánh `feat/f1.3-be-admin`. Hợp đồng ở
[plan.md](../plan.md) (mục "Hợp đồng API"); quy tắc ở `docs/auth-account-rules.md` (quy tắc 1, 3, mã
`EMAIL_TAKEN`).

Trạng thái lần chạy: xem mục [Kết quả tự chạy](#kết-quả-tự-chạy) cuối tệp.

## Chuẩn bị

- Postgres dev: container `kinetiq-postgres`, cổng **5433**, database `kinetiq_f13_be_admin`. Không dùng
  cổng 5432 hay container khác.
- Tạo database và migrate bằng script sẵn có (`.env` ở gốc worktree theo `.env.example`, đổi tên database
  trong `KINETIQ_DATABASE_OWNER_URL` thành `kinetiq_f13_be_admin`):

  ```bash
  pnpm --filter @kinetiq/db db:setup
  pnpm --filter @kinetiq/db migrate   # đọc KINETIQ_DATABASE_OWNER_URL từ .env ở gốc
  ```

- `apps/api/.env` theo `apps/api/.env.example`: `KINETIQ_API_PORT=4311`,
  `KINETIQ_AUTH_URL=http://localhost:4311`, `KINETIQ_DATABASE_URL=…/kinetiq_f13_be_admin`,
  `KINETIQ_AUTH_SECRET` sinh ngẫu nhiên (`openssl rand -base64 32`), `KINETIQ_SEED_ADMIN_PASSWORD` để trống.
- Kiểm cổng trước: `lsof -nP -iTCP:4311 -sTCP:LISTEN` phải trống. Rồi `pnpm build` và
  `pnpm --filter @kinetiq/api start` (chạy nền, ghi lại PID). Xong thì dừng đúng tiến trình đó.
- Bí mật chỉ để trong biến môi trường của shell, không ghi giá trị thật vào tài liệu hay evidence:

```bash
export B=http://localhost:4311
export ADMIN_PW='<mật khẩu Admin, ≥10 ký tự, có chữ và số>'
export LAN_TEMP_PW='<mật khẩu tạm Admin đặt cho Lan>'
export KHOI_TEMP_PW='<mật khẩu tạm Admin đặt cho Khôi>'
export LAN_NEW_PW='<mật khẩu mới Lan tự đặt>'
# Đăng nhập và lấy bearer từ header set-auth-token.
tok() { curl -s -D - -o /dev/null -X POST $B/api/auth/sign-in/email -H 'content-type: application/json' \
  -d "{\"email\":\"$1\",\"password\":\"$2\"}" | awk 'tolower($1)=="set-auth-token:"{print $2}' | tr -d '\r'; }
psql_dev() { docker exec kinetiq-postgres psql -U postgres -d kinetiq_f13_be_admin -tAc "$1"; }
# Gọi API, in thân và mã HTTP.
api() { curl -s -w ' [%{http_code}]\n' "$@"; }
```

Dữ liệu mẫu: Admin Nguyễn Minh Anh `admin@kinetiq.local`; thành viên Trần Thị Lan `lan.tran@kinetiq.local`,
Nguyễn Minh Khôi `khoi.nguyen@kinetiq.local`.

## Các ca

### MT-27-01 Seed Admin, danh sách ban đầu chỉ có Admin

```bash
KINETIQ_SEED_ADMIN_EMAIL=admin@kinetiq.local KINETIQ_SEED_ADMIN_NAME="Nguyễn Minh Anh" \
KINETIQ_SEED_ADMIN_PASSWORD="$ADMIN_PW" pnpm --filter @kinetiq/api seed:admin
export ADMIN=$(tok admin@kinetiq.local "$ADMIN_PW")
api $B/api/admin/users -H "Authorization: Bearer $ADMIN"
```

Dữ liệu: database mới, chưa có tài khoản.
Mong đợi: seed in `Đã tạo tài khoản admin admin@kinetiq.local (id …).` (lời gọi phía server
`auth.api.createUser` vẫn chạy dù đường HTTP của plugin đã tắt). `GET` trả
`200 {"users":[{"id":"…","email":"admin@kinetiq.local","name":"Nguyễn Minh Anh","role":"admin","mustChangePassword":false,"createdAt":"2026-12-07T…Z"}]}`.

### MT-27-02 Admin tạo thành viên Trần Thị Lan

```bash
api -X POST $B/api/admin/users -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d "{\"name\":\"Trần Thị Lan\",\"email\":\"lan.tran@kinetiq.local\",\"temporaryPassword\":\"$LAN_TEMP_PW\"}"
```

Mong đợi: `201 {"user":{"id":"…","email":"lan.tran@kinetiq.local","name":"Trần Thị Lan","role":"member","mustChangePassword":true,"createdAt":"…"}}`.

### MT-27-03 Chuẩn hoá họ tên và email

```bash
api -X POST $B/api/admin/users -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d "{\"name\":\"  Nguyễn Minh Khôi  \",\"email\":\" Khoi.Nguyen@Kinetiq.Local \",\"temporaryPassword\":\"$KHOI_TEMP_PW\"}"
```

Mong đợi: `201`, `"name":"Nguyễn Minh Khôi"`, `"email":"khoi.nguyen@kinetiq.local"`, `"role":"member"`,
`"mustChangePassword":true`.

### MT-27-04 Danh sách: Admin trước, rồi theo thời điểm tạo

```bash
api $B/api/admin/users -H "Authorization: Bearer $ADMIN"
```

Mong đợi: `200`, `users` theo thứ tự Nguyễn Minh Anh (`admin`), Trần Thị Lan, Nguyễn Minh Khôi; hai thành
viên có `mustChangePassword: true`; `createdAt` tăng dần.

### MT-27-05 Cờ và mật khẩu trong database

```bash
psql_dev "select email, role, must_change_password from \"user\" order by created_at"
psql_dev "select u.email, a.provider_id, a.password like '%:%' as hashed from account a join \"user\" u on u.id = a.user_id"
```

Mong đợi: hai thành viên `member|t`, Admin `admin|f`; mỗi tài khoản có một dòng `credential` với mật khẩu
đã băm (`hashed = t`, không phải mật khẩu thô).

### MT-27-06 Email trùng khác hoa thường

```bash
api -X POST $B/api/admin/users -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d "{\"name\":\"Lan Trần\",\"email\":\"LAN.TRAN@Kinetiq.local\",\"temporaryPassword\":\"$LAN_TEMP_PW\"}"
psql_dev "select count(*) from \"user\""
```

Mong đợi: `409 {"error":{"code":"EMAIL_TAKEN","message":"Email này đã có tài khoản trong gia đình."}}`;
số tài khoản vẫn là 3.

### MT-27-07 Mật khẩu tạm yếu

```bash
for pw in matkhau12 abcdefghij 0123456789; do
  api -X POST $B/api/admin/users -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
    -d "{\"name\":\"Phạm Văn Hùng\",\"email\":\"hung.pham@kinetiq.local\",\"temporaryPassword\":\"$pw\"}"
done
```

Mong đợi: cả ba
`400 {"error":{"code":"WEAK_PASSWORD","message":"Mật khẩu cần ít nhất 10 ký tự, gồm cả chữ và số."}}`;
không tạo `hung.pham@kinetiq.local`.

### MT-27-08 Gửi kèm `role` hoặc trường lạ

```bash
api -X POST $B/api/admin/users -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d "{\"name\":\"Phạm Văn Hùng\",\"email\":\"hung.pham@kinetiq.local\",\"temporaryPassword\":\"$KHOI_TEMP_PW\",\"role\":\"admin\"}"
api -X POST $B/api/admin/users -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d "{\"name\":\"Phạm Văn Hùng\",\"email\":\"hung.pham@kinetiq.local\",\"temporaryPassword\":\"$KHOI_TEMP_PW\",\"mustChangePassword\":false}"
```

Mong đợi: cả hai `400 {"error":{"code":"VALIDATION_FAILED","message":"Dữ liệu gửi lên không hợp lệ.","details":[{"path":"","message":"Không nhận trường: role."}]}}`
(lần 2 nêu `mustChangePassword`); không tạo tài khoản.

### MT-27-09 Thân không hợp lệ

```bash
api -X POST $B/api/admin/users -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d "{\"name\":\"   \",\"email\":\"lan.tran@\",\"temporaryPassword\":\"$KHOI_TEMP_PW\"}"
api -X POST $B/api/admin/users -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d "{\"name\":\"$(printf 'a%.0s' $(seq 81))\",\"email\":\"hung.pham@kinetiq.local\",\"temporaryPassword\":\"$KHOI_TEMP_PW\"}"
```

Mong đợi: lần 1 `400 VALIDATION_FAILED`, `details` gồm `{"path":"name","message":"Nhập họ tên."}` và
`{"path":"email","message":"Email không hợp lệ."}`. Lần 2 `400 VALIDATION_FAILED` với
`{"path":"name","message":"Họ tên dài tối đa 80 ký tự."}`. Không tạo tài khoản.

### MT-27-10 Chưa đăng nhập

```bash
api $B/api/admin/users
api -X POST $B/api/admin/users -H 'content-type: application/json' \
  -d "{\"name\":\"Phạm Văn Hùng\",\"email\":\"hung.pham@kinetiq.local\",\"temporaryPassword\":\"$KHOI_TEMP_PW\"}"
```

Mong đợi: cả hai `401 {"error":{"code":"UNAUTHENTICATED","message":"Phiên đăng nhập đã hết. Vui lòng đăng nhập lại."}}`.

### MT-27-11 Người mới đăng nhập phải đổi mật khẩu

```bash
export LAN=$(tok lan.tran@kinetiq.local "$LAN_TEMP_PW")
api $B/api/me -H "Authorization: Bearer $LAN"
api $B/api/admin/users -H "Authorization: Bearer $LAN"
```

Mong đợi: đăng nhập bằng mật khẩu tạm được (có `set-auth-token`); `GET /api/me` trả `200`
`{"user":{…,"role":"member","mustChangePassword":true,…}}` (theo `MeResponseSchema`); `GET /api/admin/users` trả
`403 {"error":{"code":"PASSWORD_CHANGE_REQUIRED",…}}`.

### MT-27-12 `member` gọi API Admin nhận 403

```bash
api -X POST $B/api/me/password -H "Authorization: Bearer $LAN" -H 'content-type: application/json' \
  -d "{\"currentPassword\":\"$LAN_TEMP_PW\",\"newPassword\":\"$LAN_NEW_PW\"}"
api $B/api/admin/users -H "Authorization: Bearer $LAN"
api -X POST $B/api/admin/users -H "Authorization: Bearer $LAN" -H 'content-type: application/json' \
  -d "{\"name\":\"Phạm Văn Hùng\",\"email\":\"hung.pham@kinetiq.local\",\"temporaryPassword\":\"$KHOI_TEMP_PW\"}"
psql_dev "select count(*) from \"user\" where email='hung.pham@kinetiq.local'"
```

Mong đợi: đổi mật khẩu `204`; `GET` và `POST` đều
`403 {"error":{"code":"FORBIDDEN","message":"Bạn không có quyền thực hiện thao tác này."}}`; đếm `0`.

### MT-27-13 Không có đăng ký công khai

```bash
api -X POST $B/api/auth/sign-up/email -H 'content-type: application/json' \
  -d '{"email":"hung.pham@kinetiq.local","name":"Phạm Văn Hùng","password":"HungPham2026"}'
```

Mong đợi: `400 {"message":"Email and password sign up is not enabled","code":"EMAIL_PASSWORD_SIGN_UP_DISABLED"}`;
không tạo tài khoản.

### MT-27-14 Đường plugin admin bị khép

```bash
# Tạo Admin thứ hai, hoặc thành viên bỏ mustChangePassword, qua plugin (Admin gọi, có bearer).
api -X POST $B/api/auth/admin/create-user -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d '{"email":"admin2@kinetiq.local","name":"Admin Hai","password":"AdminHai2026","role":"admin"}'
api -X POST $B/api/auth/admin/create-user -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d '{"email":"hung.pham@kinetiq.local","name":"Phạm Văn Hùng","password":"HungPham2026","data":{"mustChangePassword":false}}'
# Nâng quyền, mạo danh, đặt mật khẩu bỏ qua quy tắc 8.
LAN_ID=$(psql_dev "select id from \"user\" where email='lan.tran@kinetiq.local'")
api -X POST $B/api/auth/admin/set-role -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d "{\"userId\":\"$LAN_ID\",\"role\":\"admin\"}"
api -X POST $B/api/auth/admin/impersonate-user -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d "{\"userId\":\"$LAN_ID\"}"
api -X POST $B/api/auth/admin/set-user-password -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d "{\"userId\":\"$LAN_ID\",\"newPassword\":\"LanMoi2026xx\"}"
psql_dev "select email, role from \"user\" order by created_at"
```

Mong đợi: cả năm lời gọi trả `404` (Better Auth đã tắt đường); database vẫn đúng 3 tài khoản, chỉ
`admin@kinetiq.local` là `admin`, Lan vẫn `member`.

### MT-27-15 Admin vẫn đặt lại mật khẩu tạm được (hồi quy F1.2)

```bash
api -X POST $B/api/admin/users/reset-password -H "Authorization: Bearer $ADMIN" -H 'content-type: application/json' \
  -d "{\"email\":\"khoi.nguyen@kinetiq.local\",\"temporaryPassword\":\"$KHOI_TEMP_PW\"}"
```

Mong đợi: `204` (đường của Kinetiq, không phải đường plugin đã tắt).

## Dọn dẹp

```bash
kill <PID của pnpm --filter @kinetiq/api start>   # rồi kiểm lại: lsof -nP -iTCP:4311 -sTCP:LISTEN trống
```

## Kết quả tự chạy

| Ca | Kết quả |
|---|---|
| MT-27-01 … MT-27-15 | Chưa chạy trên Postgres (xem ghi chú) |

Ghi chú 07/12/2026: lượt tự chạy của luồng `be-admin` chưa dựng được database `kinetiq_f13_be_admin` vì
phiên không được phép đọc mật khẩu role Postgres dev (`kinetiq_owner`, `kinetiq_app`) từ `.env` của
worktree khác; `db:setup` cần đúng các mật khẩu này (đổi mật khẩu role sẽ làm hỏng các luồng khác).
Hành vi của Better Auth mà kịch bản dựa vào đã kiểm riêng bằng adapter bộ nhớ: `auth.api.createUser`
phía server chạy khi `/admin/create-user` nằm trong `disabledPaths`; HTTP `POST /api/auth/admin/create-user`
trả `404`; `data.mustChangePassword = true` được lưu ngay khi tạo; không truyền `role` thì nhận `member`;
email trùng khác hoa thường bị `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`; `/sign-up/email` trả `400`.
Agent QA (phase 3) chạy lại toàn bộ kịch bản và lưu evidence ở `evidence/27/`.
