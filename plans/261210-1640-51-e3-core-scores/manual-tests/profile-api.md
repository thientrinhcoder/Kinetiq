# Manual test: hồ sơ cho công thức điểm (`GET/PUT /api/me/profile`)

Phục vụ #55, #61, #63 (đầu vào tuổi, giới tính, nền nhu cầu ngủ của công thức). Luồng `be-profile` trong
[phase-01](../phase-01-spec-design-profile.md); báo cáo [reports/be-profile-report.md](../reports/be-profile-report.md).
Hợp đồng: `ProfileSchema`, `UpdateProfileRequestSchema` trong `packages/contracts/src/scores.ts`.
Migration: `packages/db/drizzle/0009_profiles_and_score_components.sql`.

## Chuẩn bị

- Postgres Docker `kinetiq-postgres` cổng **5433**, database của lần chạy QA (ví dụ `kinetiq_e3_profile`).
  `.env` gốc và `apps/api/.env` trỏ cùng database; API cổng `4721`.
- Ở gốc repo:

```sh
pnpm install
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate
pnpm build
```

- Mật khẩu thử **không** ghi vào tệp được commit và không in. Sinh vào một tệp tạm quyền 600 ngoài repo
  (`umask 077` nên thư mục và tệp chỉ chủ đọc được):

```sh
umask 077; MT=$(mktemp -d)
cat > $MT/secrets.env <<EOF
ADMIN_EMAIL=admin.mtprofile@kinetiq.local
ADMIN_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')9a
MEMBER_A_EMAIL=lan.mtprofile@kinetiq.local
MEMBER_A_TMP=Kq$(openssl rand -base64 18 | tr -d '/+=')7b
MEMBER_A_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')3d
MEMBER_B_EMAIL=minhanh.mtprofile@kinetiq.local
MEMBER_B_TMP=Kq$(openssl rand -base64 18 | tr -d '/+=')5c
MEMBER_B_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')1e
EOF
set -a; . $MT/secrets.env; set +a
API=http://localhost:4721
DBNAME=kinetiq_e3_profile
db() { docker exec kinetiq-postgres psql -U postgres -d $DBNAME -tA -c "$1"; }
Y=$(TZ=Asia/Ho_Chi_Minh date +%Y)   # năm hiện tại giờ Việt Nam, ví dụ 2026
```

- Tạo Admin rồi chạy API (terminal riêng; ghi lại PID để dừng khi xong):

```sh
KINETIQ_SEED_ADMIN_EMAIL=$ADMIN_EMAIL KINETIQ_SEED_ADMIN_NAME="Trịnh Quản Trị" \
  KINETIQ_SEED_ADMIN_PASSWORD=$ADMIN_PW pnpm --filter @kinetiq/api seed:admin
pnpm --filter @kinetiq/api start   # nghe cổng 4721
```

- Hàm dùng chung. Cookie nằm trong tệp jar ở `$MT`, không in ra màn hình:

```sh
login() { curl -s -o /dev/null -w "%{http_code}\n" -c "$3" -H "Origin: $API" -H 'Content-Type: application/json' \
  --data-binary @- $API/api/auth/sign-in/email <<<"{\"email\":\"$1\",\"password\":\"$2\"}"; }
# call <jar|-> <METHOD> <path> [body]: in dòng status rồi thân phản hồi
call() { local jar=(); [ "$1" != "-" ] && jar=(-b "$MT/$1.jar")
  curl -s -w "\nHTTP %{http_code}\n" "${jar[@]}" -X "$2" -H "Origin: $API" -H 'Content-Type: application/json' \
    ${4:+--data-binary "$4"} "$API$3"; }
uid() { db "select id from \"user\" where email = '$1'"; }
```

- Admin tạo hai thành viên bằng mật khẩu tạm (`POST /api/admin/users`, thành viên mới có
  `mustChangePassword = true`):

```sh
login "$ADMIN_EMAIL" "$ADMIN_PW" $MT/admin.jar
call admin POST /api/admin/users \
  "{\"name\":\"Trần Thị Lan\",\"email\":\"$MEMBER_A_EMAIL\",\"temporaryPassword\":\"$MEMBER_A_TMP\"}" | tail -1
call admin POST /api/admin/users \
  "{\"name\":\"Nguyễn Minh Anh\",\"email\":\"$MEMBER_B_EMAIL\",\"temporaryPassword\":\"$MEMBER_B_TMP\"}" | tail -1
login "$MEMBER_A_EMAIL" "$MEMBER_A_TMP" $MT/A.jar
login "$MEMBER_B_EMAIL" "$MEMBER_B_TMP" $MT/B.jar
A_ID=$(uid $MEMBER_A_EMAIL); B_ID=$(uid $MEMBER_B_EMAIL); ADMIN_ID=$(uid $ADMIN_EMAIL)
```

Mong đợi: `login` in `200`; hai lệnh tạo in `HTTP 201`.

- Evidence lưu ở `plans/261210-1640-51-e3-core-scores/evidence/profile/MT-PROFILE-NN.json` (API: method,
  URL, header đã che, body gửi, status, body nhận) hoặc `.txt` (SQL); che email và mã người dùng, không chép
  cookie hay mật khẩu.

## MT-PROFILE-01: đang dùng mật khẩu tạm thì 403, đổi mật khẩu xong mới dùng được

**Bước**

```sh
call A GET /api/me/profile
call A POST /api/me/password "{\"currentPassword\":\"$MEMBER_A_TMP\",\"newPassword\":\"$MEMBER_A_PW\"}" | tail -1
call B POST /api/me/password "{\"currentPassword\":\"$MEMBER_B_TMP\",\"newPassword\":\"$MEMBER_B_PW\"}" | tail -1
```

**Mong đợi**

- Lệnh đầu: `HTTP 403`, thân `{"error":{"code":"PASSWORD_CHANGE_REQUIRED","message":…}}`.
- Hai lệnh đổi mật khẩu: `HTTP 204`. Phiên hiện tại của A, B vẫn dùng được cho các ca sau.

## MT-PROFILE-02: chưa lưu hồ sơ thì trả mặc định, không tạo dòng

**Bước**

```sh
call A GET /api/me/profile
db "select count(*) from profiles where user_id = '$A_ID'"
```

**Mong đợi:** `{"birthYear":null,"sex":"unspecified","sleepNeedBaseMin":null}` và `HTTP 200`; đếm ra `0`.
Thân không có `userId`, `createdAt`, `updatedAt`.

## MT-PROFILE-03: PUT lần đầu tạo hồ sơ, trường không gửi nhận mặc định

**Bước**

```sh
call A PUT /api/me/profile '{"birthYear":1990}'
db "select birth_year, sex, sleep_need_base_min from profiles where user_id = '$A_ID'"
```

**Mong đợi:** `{"birthYear":1990,"sex":"unspecified","sleepNeedBaseMin":null}`, `HTTP 200`; SQL in
`1990|unspecified|` (một dòng).

## MT-PROFILE-04: PUT chỉ đổi trường có trong thân; null là xoá giá trị

**Bước**

```sh
call A PUT /api/me/profile '{"sex":"female","sleepNeedBaseMin":510}'
call A PUT /api/me/profile '{"birthYear":null}'
call A GET /api/me/profile
db "select birth_year, sex, sleep_need_base_min, updated_at > created_at from profiles where user_id = '$A_ID'"
```

**Mong đợi**

- Lệnh 1: `{"birthYear":1990,"sex":"female","sleepNeedBaseMin":510}` (năm sinh giữ nguyên).
- Lệnh 2 và 3: `{"birthYear":null,"sex":"female","sleepNeedBaseMin":510}`.
- SQL: `|female|510|t` (vẫn một dòng, `updated_at` mới hơn `created_at`).

## MT-PROFILE-05: giá trị biên được nhận

**Bước**

```sh
call A PUT /api/me/profile '{"birthYear":1900,"sleepNeedBaseMin":390}' | tail -2
call A PUT /api/me/profile "{\"birthYear\":$Y,\"sleepNeedBaseMin\":570}" | tail -2
call A PUT /api/me/profile '{"sex":"male"}' | tail -2
call A PUT /api/me/profile '{"sex":"unspecified"}' | tail -2
```

**Mong đợi:** cả bốn `HTTP 200`, thân phản ánh đúng giá trị vừa gửi (năm `$Y`, ví dụ 2026).

## MT-PROFILE-06: giá trị sai thì 400 VALIDATION_FAILED tiếng Việt, không đổi dòng

**Bước**

```sh
BEFORE=$(db "select birth_year, sex, sleep_need_base_min, updated_at from profiles where user_id = '$A_ID'")
call A PUT /api/me/profile '{"birthYear":1899}'
call A PUT /api/me/profile "{\"birthYear\":$((Y + 1))}"
call A PUT /api/me/profile '{"birthYear":"1990"}'
call A PUT /api/me/profile '{"birthYear":1990.5}'
call A PUT /api/me/profile '{"sex":"nam"}'
call A PUT /api/me/profile '{"sleepNeedBaseMin":389}'
call A PUT /api/me/profile '{"sleepNeedBaseMin":571}'
call A PUT /api/me/profile '{}'
call A PUT /api/me/profile '{"tenLa":1}'
call A PUT /api/me/profile '[]'
call A PUT /api/me/profile '{"sex":"nam","sleepNeedBaseMin":600}'
AFTER=$(db "select birth_year, sex, sleep_need_base_min, updated_at from profiles where user_id = '$A_ID'")
[ "$BEFORE" = "$AFTER" ] && echo "không đổi" || echo "ĐÃ ĐỔI"
```

**Mong đợi:** mọi lệnh `HTTP 400`, thân
`{"error":{"code":"VALIDATION_FAILED","message":"Dữ liệu gửi lên không hợp lệ.","details":[…]}}` với:

| Thân | `details` |
|---|---|
| năm 1899, năm `$Y + 1`, `"1990"`, `1990.5` | `[{"path":"birthYear","message":"Năm sinh phải là số nguyên từ 1900 đến năm hiện tại, hoặc null để xoá."}]` |
| `"sex":"nam"` | `[{"path":"sex","message":"Giới tính chỉ nhận male, female hoặc unspecified."}]` |
| 389, 571 | `[{"path":"sleepNeedBaseMin","message":"Nhu cầu ngủ nền phải là số phút nguyên từ 390 đến 570 (6 giờ 30 đến 9 giờ 30), hoặc null để dùng mặc định."}]` |
| `{}`, `{"tenLa":1}` | `[{"path":"","message":"Cần gửi ít nhất một trường: birthYear, sex hoặc sleepNeedBaseMin."}]` |
| `[]` | `[{"path":"","message":"Thân yêu cầu phải là một đối tượng JSON."}]` |
| hai trường sai | hai mục, `sex` rồi `sleepNeedBaseMin` |

Dòng cuối in `không đổi`.

## MT-PROFILE-07: không có phiên thì 401

**Bước:** `call - GET /api/me/profile` và `call - PUT /api/me/profile '{"birthYear":1990}'`.

**Mong đợi:** cả hai `HTTP 401`, `{"error":{"code":"UNAUTHENTICATED","message":"Phiên đăng nhập đã hết. Vui lòng đăng nhập lại."}}`.

## MT-PROFILE-08: người A không đọc được hồ sơ người B

**Bước**

```sh
call B PUT /api/me/profile '{"birthYear":1987,"sex":"male","sleepNeedBaseMin":495}' | tail -2
call A GET "/api/me/profile?userId=$B_ID&id=$B_ID"
call A GET "/api/me/profile/$B_ID" | tail -1
```

**Mong đợi**

- B lưu được: `{"birthYear":1987,"sex":"male","sleepNeedBaseMin":495}`, `HTTP 200`.
- A gọi kèm query mang mã B vẫn nhận hồ sơ của chính A (giá trị cuối MT-PROFILE-05:
  `{"birthYear":<$Y>,"sex":"unspecified","sleepNeedBaseMin":570}`), không có `1987` hay `495`.
- Đường dẫn có mã B: `HTTP 404` (không có route nhận mã người dùng).

## MT-PROFILE-09: người A không ghi được hồ sơ người B

**Bước**

```sh
BEFORE_B=$(db "select birth_year, sex, sleep_need_base_min, updated_at from profiles where user_id = '$B_ID'")
call A PUT /api/me/profile "{\"userId\":\"$B_ID\",\"user_id\":\"$B_ID\",\"sleepNeedBaseMin\":400}"
call A PUT /api/me/profile "{\"userId\":\"$B_ID\"}"
AFTER_B=$(db "select birth_year, sex, sleep_need_base_min, updated_at from profiles where user_id = '$B_ID'")
[ "$BEFORE_B" = "$AFTER_B" ] && echo "B không đổi" || echo "B ĐÃ ĐỔI"
db "select count(*) from profiles where user_id = '$A_ID' and sleep_need_base_min = 400"
```

**Mong đợi**

- Lệnh 1: `HTTP 200`, `userId` bị bỏ, chỉ hồ sơ của **A** đổi (`sleepNeedBaseMin` 400).
- Lệnh 2: `HTTP 400` "Cần gửi ít nhất một trường…" (chỉ có trường lạ).
- `B không đổi`; đếm hồ sơ A có nền ngủ 400 ra `1`.

## MT-PROFILE-10: SQL kiểm RLS bằng role ứng dụng

Chạy bằng `kinetiq_app` (không vượt RLS) trong transaction rồi `rollback`, ngữ cảnh đặt như
`withUserContext` (`set_config(…, true)`):

```sh
rls() { docker exec -i kinetiq-postgres psql -U postgres -d $DBNAME -tA -v ON_ERROR_STOP=0 <<SQL
begin;
set local role kinetiq_app;
select set_config('app.user_id', '$1', true), set_config('app.role', '$2', true) \gset
$3
rollback;
SQL
}
# A (member) đọc, sửa, xoá, chèn hồ sơ B
rls "$A_ID" member "select count(*) from profiles where user_id = '$B_ID';
update profiles set sleep_need_base_min = 390 where user_id = '$B_ID';
delete from profiles where user_id = '$B_ID';
insert into profiles (user_id, birth_year) values ('$B_ID', 2000);"
# Admin (chủ gia đình) đọc được hồ sơ B nhưng không sửa được
rls "$ADMIN_ID" admin "select count(*) from profiles where user_id = '$B_ID';
update profiles set sleep_need_base_min = 390 where user_id = '$B_ID';"
# Không có ngữ cảnh
docker exec -i kinetiq-postgres psql -U postgres -d $DBNAME -tA <<SQL
begin; set local role kinetiq_app; select count(*) from profiles; rollback;
SQL
db "select relrowsecurity, relforcerowsecurity from pg_class where relname = 'profiles'"
db "select policyname, cmd, roles from pg_policies where tablename = 'profiles' order by cmd"
```

**Mong đợi** (psql in thêm `BEGIN`, `SET`, `ROLLBACK` quanh từng khối)

- A: `0` dòng; `UPDATE 0`; `DELETE 0`; insert báo
  `ERROR: new row violates row-level security policy for table "profiles"`.
- Admin: `1` dòng; `UPDATE 0`.
- Không ngữ cảnh: `0`.
- `t|t`; bốn policy `profiles_delete|DELETE|{public}`, `profiles_insert|INSERT|{public}`,
  `profiles_select|SELECT|{public}`, `profiles_update|UPDATE|{public}`.
- `pnpm --filter @kinetiq/db rls:check` có dòng `ĐẠT   profiles` và "RLS phủ đủ 11 bảng cá nhân".

## MT-PROFILE-11: Admin gọi API chỉ nhận và ghi hồ sơ của chính mình

**Bước**

```sh
call admin GET /api/me/profile
call admin PUT /api/me/profile '{"sleepNeedBaseMin":450}' | tail -2
db "select user_id = '$ADMIN_ID', sleep_need_base_min from profiles order by user_id = '$ADMIN_ID' desc"
```

**Mong đợi:** GET trả mặc định `{"birthYear":null,"sex":"unspecified","sleepNeedBaseMin":null}` dù RLS
cho Admin đọc mọi dòng; PUT trả `sleepNeedBaseMin` 450; SQL: `t|450` (Admin) rồi hai dòng thành viên giữ
nguyên `f|495` (B) và `f|400` (A, thứ tự giữa hai dòng `f` không cố định).

## MT-PROFILE-12: ràng buộc DB và cột `scores.components`

**Bước**

```sh
db "update profiles set sex = 'nam' where user_id = '$B_ID'"
db "update profiles set birth_year = $((Y + 1)) where user_id = '$B_ID'"
db "update profiles set sleep_need_base_min = 600 where user_id = '$B_ID'"
db "select data_type, is_nullable, column_default from information_schema.columns where table_name = 'scores' and column_name = 'components'"
```

**Mong đợi:** ba lệnh đầu báo vi phạm `profiles_sex_check`, `profiles_birth_year_check`,
`profiles_sleep_need_base_min_check`; cột `components` in `jsonb|NO|'{}'::jsonb`.

## MT-PROFILE-13: xoá người dùng thì hồ sơ đi theo

**Bước**

```sh
db "delete from \"user\" where email = '$MEMBER_B_EMAIL'"
db "select count(*) from profiles where user_id = '$B_ID'"
```

**Mong đợi:** `DELETE 1`; đếm ra `0`.

## Dọn dẹp

```sh
db "delete from \"user\" where email like '%.mtprofile@kinetiq.local'"
kill <PID của pnpm --filter @kinetiq/api start>
rm -rf "$MT"
```
