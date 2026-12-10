# Manual test #32: mã hoá key API bằng AES-256-GCM

Story: #32 "[BE] Mã hoá key bằng AES-256-GCM, khoá từ KINETIQ_ENCRYPTION_KEY".
AC: cột không chứa bản rõ; log không in key.

## Chuẩn bị chung

- Làm ở gốc worktree của luồng (ví dụ `.worktrees/be-crypto`); `pnpm install` đã chạy.
- Postgres Docker `kinetiq-postgres` chạy ở cổng **5433**. `.env` gốc và `apps/api/.env` trỏ tới
  database của luồng (ở be-crypto là `kinetiq_e2_crypto`); `apps/api/.env` có `KINETIQ_ENCRYPTION_KEY`.
- DB đã chuẩn bị: `pnpm --filter @kinetiq/db db:setup` rồi `pnpm --filter @kinetiq/db migrate`.
- Đặt tên database vào biến shell để chép lệnh: `DB=kinetiq_e2_crypto`.
- **Không bao giờ** `cat`, `echo` hay dán giá trị `KINETIQ_ENCRYPTION_KEY` vào evidence. Key giả dùng
  dưới đây sinh ngẫu nhiên, không phải key Garmin thật, và cũng không cần in ra.
- Evidence lưu ở `plans/261208-2208-29-e2-garmin-sync/evidence/32/MT-32-NN.txt`.

## MT-32-01: `secrets:check` đạt mọi bước

Bước:

```bash
mkdir -p plans/261208-2208-29-e2-garmin-sync/evidence/32
pnpm --filter @kinetiq/db secrets:check 2>&1 | tee plans/261208-2208-29-e2-garmin-sync/evidence/32/MT-32-01.txt
echo "exit=${PIPESTATUS[0]}"
```

Kết quả mong đợi:

- Mã thoát `0`; dòng cuối `secrets:check ĐẠT 13/13 bước; khoá ứng dụng và bản rõ không được in`.
- Có đủ các dòng `ĐẠT` sau (không dòng `TRƯỢT` nào):
  - lưu key giả cho A: `status=unverified, last_checked_at=null`;
  - `length(encrypted_key)` = độ dài bản rõ + 16, `length(key_iv)=12`;
  - `encrypted_key, key_iv` không chứa bản rõ (UTF-8, base64, hex): `số lần khớp=0`;
  - quét mọi cột text/varchar/json/jsonb của schema public: `số dòng khớp=0`, số cột > 0;
  - đối chứng độ nhạy: phép tìm thấy được chuỗi chắc chắn có mặt (khớp > 0);
  - `readSourceKey` của A giải mã đúng (`khớp=true`);
  - giải mã với AAD đổi nguồn, AAD của B, khoá khác: đều hỏng;
  - B không thấy dòng của A (RLS): `0`;
  - bản mã của A chép sang dòng của B: `readSourceKey` của B hỏng;
  - lưu lại cùng nguồn: `số dòng=1, IV đổi=true`;
  - dọn dữ liệu tạm: `user còn lại=0, source_connections còn lại=0`.

## MT-32-02: đọc cột bằng SQL không thấy bản rõ

Bước (giữ dữ liệu tạm bằng `--keep`, key giả nằm trong biến shell `FAKE_KEY`, không in):

```bash
FAKE_KEY="fake-garmin-key-$(openssl rand -hex 16)"
KINETIQ_SECRETS_CHECK_FAKE_KEY="$FAKE_KEY" pnpm --filter @kinetiq/db secrets:check -- --keep \
  | tail -2
docker exec -i kinetiq-postgres psql -U postgres -d "$DB" -v plain="$FAKE_KEY" <<'SQL' \
  | tee plans/261208-2208-29-e2-garmin-sync/evidence/32/MT-32-02.txt
select user_id, source, status,
       length(encrypted_key) as len_key, length(key_iv) as len_iv,
       position(convert_to(:'plain', 'UTF8') in encrypted_key) as pos_plain_in_key,
       position(convert_to(encode(convert_to(:'plain', 'UTF8'), 'base64'), 'UTF8') in encrypted_key) as pos_b64_in_key,
       strpos(sc::text, :'plain') as pos_plain_in_row,
       left(encode(encrypted_key, 'hex'), 16) as key_hex_prefix
from source_connections sc
where user_id like 'secrets-check-%'
order by user_id;
SQL
```

Dọn sau khi kiểm (bắt buộc):

```bash
docker exec kinetiq-postgres psql -U postgres -d "$DB" \
  -c "delete from \"user\" where id like 'secrets-check-%'"
unset FAKE_KEY
```

Kết quả mong đợi:

- Lệnh `secrets:check -- --keep` in dòng `--keep: giữ dữ liệu tạm…` và `ĐẠT 12/12 bước` (bỏ bước dọn).
- SQL trả 2 dòng (`secrets-check-a-…`, `secrets-check-b-…`), `status = unverified`,
  `len_key` = độ dài key giả + 16 (key giả 48 ký tự thì `64`), `len_iv = 12`.
- `pos_plain_in_key = 0`, `pos_b64_in_key = 0`, `pos_plain_in_row = 0` ở cả hai dòng.
- `key_hex_prefix` là chuỗi hex ngẫu nhiên, không bắt đầu bằng hex của `fake-` (`66616b652d`).
- Lệnh dọn in `DELETE 2`.

## MT-32-03: khoá sai độ dài hoặc sai định dạng thì báo lỗi, không in giá trị

Bước:

```bash
E=plans/261208-2208-29-e2-garmin-sync/evidence/32/MT-32-03.txt; : > "$E"
for case in short long notb64 empty; do
  case $case in
    short)  K="$(openssl rand -base64 16)" ;;
    long)   K="$(openssl rand -base64 48)" ;;
    notb64) K="khoá-bí-mật-không-phải-base64!" ;;
    empty)  K=" " ;;
  esac
  echo "== $case" >> "$E"
  KINETIQ_ENCRYPTION_KEY="$K" pnpm --filter @kinetiq/db -s secrets:check >> "$E" 2>&1
  echo "exit=$?" >> "$E"
  echo "giá trị xuất hiện trong output: $(grep -cF -- "$K" "$E")" >> "$E"
done
cat "$E"
```

Biến môi trường của shell được ưu tiên hơn `apps/api/.env`, nên khoá sai thay khoá dev trong lần chạy.

Kết quả mong đợi:

- `short`: `secrets:check lỗi: KINETIQ_ENCRYPTION_KEY phải là 32 byte sau khi giải base64, đang có 16 byte (tạo bằng \`openssl rand -base64 32\`)`, `exit=1`.
- `long`: như trên với `đang có 48 byte`, `exit=1`.
- `notb64`: `KINETIQ_ENCRYPTION_KEY không phải chuỗi base64 hợp lệ …`, `exit=1`.
- `empty`: `Thiếu KINETIQ_ENCRYPTION_KEY (tạo bằng \`openssl rand -base64 32\`)`, `exit=1`.
- Mọi dòng `giá trị xuất hiện trong output` là `0` (ca `empty` bỏ qua vì chuỗi là dấu cách).
- Không tạo người dùng tạm nào: `select count(*) from "user" where id like 'secrets-check-%'` trả `0`.

## MT-32-04: log của `secrets:check`, API và worker không chứa khoá hay key

Bước:

```bash
E=plans/261208-2208-29-e2-garmin-sync/evidence/32/MT-32-04.txt
FAKE_KEY="fake-garmin-key-$(openssl rand -hex 16)"
LOG="$(mktemp)"
KINETIQ_SECRETS_CHECK_FAKE_KEY="$FAKE_KEY" pnpm --filter @kinetiq/db secrets:check > "$LOG" 2>&1
RC=$?
APP_KEY="$(grep '^KINETIQ_ENCRYPTION_KEY=' apps/api/.env | cut -d= -f2-)"
{
  echo "secrets:check exit: $RC"
  echo "khoá ứng dụng trong log secrets:check: $(grep -cF -- "$APP_KEY" "$LOG")"
  echo "key giả trong log secrets:check: $(grep -cF -- "$FAKE_KEY" "$LOG")"
  tail -1 "$LOG"
} | tee "$E"
```

Nếu có log API hoặc worker từ các luồng khác (ví dụ log `pnpm --filter @kinetiq/api dev` lưu ra tệp
khi chạy kịch bản kết nối Garmin), grep thêm cùng cách, ghi đường dẫn tệp log vào evidence:

```bash
for f in <tệp-log-api> <tệp-log-worker>; do
  echo "$f: khoá ứng dụng $(grep -cF -- "$APP_KEY" "$f"), key giả $(grep -cF -- "$FAKE_KEY" "$f")"
done | tee -a "$E"
unset APP_KEY FAKE_KEY; rm -f "$LOG"
```

Kết quả mong đợi:

- Mọi số đếm là `0`; dòng cuối log `secrets:check ĐẠT 13/13 bước…`.
- Evidence chỉ chứa số đếm và tên tệp, không chứa giá trị khoá hay key giả.

Ghi chú: ở đợt này API và worker chưa có luồng nào dùng key (route kết nối Garmin là phase 2), nên
phần log API/worker là kiểm hồi quy; log API thật của phase 2 được kiểm ở MT-32-06.

## MT-32-06: log API thật khi dán, kiểm tra, xoá key Garmin không chứa key, khoá, token hay cookie

Chạy sau [33-garmin-connect-api.md](./33-garmin-connect-api.md) (MT-33A-01 … MT-33A-17) và
[34-needs-reauth.md](./34-needs-reauth.md), trước bước dọn dẹp: log API nằm ở `$JARS/api.log` (Terminal
B đã `tee`), log giả lập ở `$JARS/fake.log`. Các biến `K1`, `K2`, `JARS` lấy từ kịch bản 33.

Bước:

```bash
E=plans/261208-2208-29-e2-garmin-sync/evidence/32/MT-32-06.txt
APP_KEY="$(grep '^KINETIQ_ENCRYPTION_KEY=' apps/api/.env | cut -d= -f2-)"
COOKIES="$(awk '$6 ~ /session_token/ {print $7}' "$JARS"/*.jar | sed 's/\..*//' | sort -u)"
{
  for f in "$JARS/api.log" "$JARS/fake.log"; do
    echo "$(basename "$f"): $(wc -l < "$f") dòng"
    echo "  key K1: $(grep -cF -- "$K1" "$f"), key K2: $(grep -cF -- "$K2" "$f"), key sai: $(grep -cF -- fake-key-wrong "$f")"
    echo "  khoá ứng dụng: $(grep -cF -- "$APP_KEY" "$f"), token Bearer/JWT: $(grep -cE 'Bearer |eyJ[A-Za-z0-9_-]{10,}' "$f")"
    echo "  cookie phiên: $(for c in $COOKIES; do grep -cF -- "$c" "$f"; done | paste -sd+ - | bc)"
  done
  echo "dòng ERROR trong log API: $(grep -c 'ERROR' "$JARS/api.log")"
} | tee "$E"
unset APP_KEY COOKIES
```

Kết quả mong đợi:

- Mọi số đếm key, khoá, token, cookie là `0` ở cả hai tệp (giả lập chỉ ghi mã key 8 ký tự SHA-256).
- `dòng ERROR trong log API: 0` (key sai, 429, 5xx, hết hạn là kết quả 200, không phải lỗi máy chủ).
- Evidence chỉ chứa số đếm và tên tệp.

Đầu ra của lệnh dev `sources:connect-from-env` được đếm riêng ở MT-33A-17 (dòng cuối phải là
`K2 trong output: 0; key sai trong output: 0`).

## MT-32-05: biến môi trường mẫu có hướng dẫn tạo khoá

Bước:

```bash
grep -n -B3 '^KINETIQ_ENCRYPTION_KEY=' apps/api/.env.example apps/worker/.env.example \
  | tee plans/261208-2208-29-e2-garmin-sync/evidence/32/MT-32-05.txt
git check-ignore -v apps/api/.env apps/worker/.env
```

Kết quả mong đợi:

- Cả hai tệp mẫu có dòng `KINETIQ_ENCRYPTION_KEY=` để trống, chú thích nhắc
  `openssl rand -base64 32` và yêu cầu API, worker dùng cùng khoá.
- `git check-ignore` báo cả `apps/api/.env` và `apps/worker/.env` bị bỏ qua (không commit được).
