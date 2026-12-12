# Manual test #72: `GET /api/today` và hàm tóm tắt ngày dùng chung

Luồng `be-today` trong [phase-02](../phase-02-today-api-and-ui.md); báo cáo [be-today-report.md](../reports/be-today-report.md).
Hợp đồng: `TodayResponseSchema` (`packages/contracts/src/today.ts`). Bảng quyết định (làm tròn, nguồn hoạt
động, `updatedAt`, quy tắc ngày, cách đo p95, seed) ở [plan.md](../plan.md).

Một request trả: ba điểm đã làm tròn (Hồi phục, Giấc ngủ số nguyên và dải; Strain một chữ số) kèm `flags` lý
do, `calibration`, `recommendation` (hàm thuần `recommend()`), bốn ô chỉ số kèm chênh so với trung bình 28
ngày trước (null khi dưới 14 ngày), `activities`, `updatedAt`. Kết quả được kiểm bằng `TodayResponseSchema`
ngay trong `buildTodaySummary`; lệch hợp đồng là 500, không trả dữ liệu sai.

## Chuẩn bị

- Postgres Docker `kinetiq-postgres` cổng **5433**, database `kinetiq_e4_qa` (hoặc database `kinetiq_*` riêng
  của lượt chạy). `.env` gốc và `apps/api/.env` trỏ cùng database; API cổng **4851**. Cổng và database của lượt
  dev: 4822 và `kinetiq_e4_today`.
- Thêm vào `apps/api/.env` một khoá mã hoá (`KINETIQ_ENCRYPTION_KEY=$(openssl rand -base64 32)`) và, **chỉ cho
  ca p95**, `KINETIQ_RATE_LIMIT_PER_MIN=100000`. Ca MT-72-14 chạy với biến này để trống.
- Ở gốc worktree (cần `pnpm build` của điều phối nếu `dist` cũ; `pnpm --filter @kinetiq/api dev` dựng lại các gói):

```sh
pnpm install
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate
pnpm --filter @kinetiq/worker queue:migrate
pnpm build
```

- Mật khẩu thử **không** ghi vào tệp được commit và không in. Sinh vào tệp tạm quyền 600 ngoài repo (bash):

```sh
umask 077; MT=$(mktemp -d)
cat > $MT/secrets.env <<EOF
ADMIN_EMAIL=admin.mttoday@kinetiq.local
ADMIN_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')9a
MEMBER_A_EMAIL=lan.mttoday@kinetiq.local
MEMBER_A_TMP=Kq$(openssl rand -base64 18 | tr -d '/+=')7b
MEMBER_A_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')3d
MEMBER_B_EMAIL=minhanh.mttoday@kinetiq.local
MEMBER_B_TMP=Kq$(openssl rand -base64 18 | tr -d '/+=')5c
MEMBER_B_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')1e
EOF
set -a; . $MT/secrets.env; set +a
API=http://localhost:4851
DBNAME=kinetiq_e4_qa
db() { docker exec kinetiq-postgres psql -U postgres -d $DBNAME -tA -c "$1"; }
```

- Kiểm cổng trống rồi tạo Admin, chạy API nền; ghi PID để dừng khi xong (không đổi cổng nếu bận, dừng đúng
  tiến trình cũ):

```sh
lsof -ti :4851 -sTCP:LISTEN     # phải trống
KINETIQ_SEED_ADMIN_EMAIL=$ADMIN_EMAIL KINETIQ_SEED_ADMIN_NAME="Trịnh Quản Trị" \
  KINETIQ_SEED_ADMIN_PASSWORD=$ADMIN_PW pnpm --filter @kinetiq/api seed:admin
pnpm --filter @kinetiq/api start > $MT/api.log 2>&1 &
sleep 8; API_PID=$(lsof -ti :4851 -sTCP:LISTEN)
```

- Hàm dùng chung (bash). Cookie nằm trong tệp jar ở `$MT`, không in ra màn hình:

```sh
login() { curl -s -o /dev/null -w "%{http_code}\n" -c "$3" -H "Origin: $API" -H 'Content-Type: application/json' \
  --data-binary @- $API/api/auth/sign-in/email <<<"{\"email\":\"$1\",\"password\":\"$2\"}"; }
call() { local jar=(); [ "$1" != "-" ] && jar=(-b "$MT/$1.jar")
  curl -s -w "\nHTTP %{http_code}\n" "${jar[@]}" -X "$2" -H "Origin: $API" -H 'Content-Type: application/json' \
    ${4:+--data-binary "$4"} "$API$3"; }
uid() { db "select id from \"user\" where email = '$1'"; }
# tóm tắt một TodayResponse
brief() { jq -c '{date, scores: [.scores.recovery.value, .scores.recovery.zone, .scores.sleep.value, .scores.strain.value],
  cal: .calibration, status: .recommendation.status, driver: .recommendation.driver, activities: (.activities | length),
  tiles: [.metrics[] | [.key, .value, .deltaFromBaseline]]}'; }
```

- Admin tạo hai thành viên, đổi mật khẩu tạm, đăng nhập lại:

```sh
login "$ADMIN_EMAIL" "$ADMIN_PW" $MT/admin.jar
call admin POST /api/admin/users "{\"name\":\"Trần Thị Lan\",\"email\":\"$MEMBER_A_EMAIL\",\"temporaryPassword\":\"$MEMBER_A_TMP\"}" | tail -1
call admin POST /api/admin/users "{\"name\":\"Nguyễn Minh Anh\",\"email\":\"$MEMBER_B_EMAIL\",\"temporaryPassword\":\"$MEMBER_B_TMP\"}" | tail -1
login "$MEMBER_A_EMAIL" "$MEMBER_A_TMP" $MT/A.jar; login "$MEMBER_B_EMAIL" "$MEMBER_B_TMP" $MT/B.jar
call A POST /api/me/password "{\"currentPassword\":\"$MEMBER_A_TMP\",\"newPassword\":\"$MEMBER_A_PW\"}" | tail -1
call B POST /api/me/password "{\"currentPassword\":\"$MEMBER_B_TMP\",\"newPassword\":\"$MEMBER_B_PW\"}" | tail -1
login "$MEMBER_A_EMAIL" "$MEMBER_A_PW" $MT/A.jar; login "$MEMBER_B_EMAIL" "$MEMBER_B_PW" $MT/B.jar
A_ID=$(uid $MEMBER_A_EMAIL); B_ID=$(uid $MEMBER_B_EMAIL)
```

Mong đợi: `login` in `200`; hai lệnh tạo `HTTP 201`; hai lệnh đổi mật khẩu `HTTP 204`.

- **Dữ liệu thử** (chỉ cho database dev/QA; từ chối khi `NODE_ENV=production` hoặc tên database không bắt đầu
  bằng `kinetiq_`). Người A 90 ngày, người B 30 ngày với hạt giống khác; `--end` cố định để số kỳ vọng
  không đổi theo ngày chạy (ngày trước `--end` luôn giống nhau; chỉ ngày `--end` phụ thuộc giờ chạy vì mẫu nhịp
  tim sau thời điểm hiện tại bị bỏ, nên mọi số kỳ vọng bên dưới lấy ở ngày **trước** `--end`):

```sh
pnpm --filter @kinetiq/db seed:days -- --email "$MEMBER_A_EMAIL" --days 90 --seed 7  --end 2026-12-11
pnpm --filter @kinetiq/db seed:days -- --email "$MEMBER_B_EMAIL" --days 30 --seed 11 --end 2026-12-11
```

  Lệnh in `Đã ghi 90 daily_metrics, 90 sleeps, … hr_samples` rồi bảng `scores:recompute` (90 ngày, khoảng 263
  dòng). Chạy lại cùng tham số ghi đè đúng các dòng cũ.

- Evidence lưu ở `plans/261211-2118-70-e4-today/evidence/72/MT-72-NN.json` (method, URL, header đã che, status,
  body nhận) và `.txt` cho lệnh, SQL, số đo; không chép email, mã người dùng, cookie hay mật khẩu.

## MT-72-01: ngày thường, đủ ba điểm, khuyến nghị, bốn ô, hoạt động, `updatedAt`

**Dữ liệu:** người A, ngày `2026-11-20` (đủ nền, có 1 buổi tập).

**Bước**

```sh
call A GET "/api/today?date=2026-11-20" > $MT/01.txt; tail -1 $MT/01.txt
head -1 $MT/01.txt | brief
head -1 $MT/01.txt | jq -c '{tz: .timezone, algo: .algoVersion, updatedAt, rec: .recommendation | {headline, target: .targetStrain, kinds: [.items[].kind]}}'
```

**Mong đợi**

- `HTTP 200`; `scores`: Hồi phục `20` dải `red`, Giấc ngủ `83`, Strain `11.4`; `cal` `full` 14/14.
- `driver` `recovery_red`, `status` `ready`, `targetStrain` `{"min":null,"max":7.8}` (dải đỏ, trần Spec §10.2).
- Bốn ô theo thứ tự `hrv_night` 48,5 (chênh −7,9), `resting_hr` 56 (+2,3), `sleep_duration` 425 (−11),
  `steps` 12568 (+1782).
- 1 hoạt động; `timezone` `Asia/Ho_Chi_Minh`, `algoVersion` `1.1.0`; `updatedAt` là ISO có offset.
- Số điểm là số nguyên (Hồi phục, Giấc ngủ) và một chữ số thập phân (Strain); `zone` khớp số đã làm tròn.

## MT-72-02: ngày đang học (dưới 7 ngày dữ liệu)

**Dữ liệu:** người A, ngày `2026-09-17` (ngày thứ 5 của chuỗi, 4 ngày dữ liệu trước đó).

**Bước:** `call A GET "/api/today?date=2026-09-17" | head -1 | brief`; xem thêm `.recommendation`.

**Mong đợi:** Hồi phục `null` (zone `null`), Giấc ngủ `97`, Strain `5.4`; `cal` `{"stage":"learning","daysCollected":4}`;
`status` `insufficient_data`, `driver` `none`, headline `Chưa đủ dữ liệu để gợi ý`; bốn ô có `value` nhưng
mọi `deltaFromBaseline` là `null`.

## MT-72-03: ngày tạm tính (7–13 ngày)

**Dữ liệu:** người A, ngày `2026-09-21` (8 ngày dữ liệu trước đó).

**Bước:** `call A GET "/api/today?date=2026-09-21" | head -1 | brief`.

**Mong đợi:** `cal` `{"stage":"provisional","daysCollected":8,"daysRequired":14}`; Hồi phục `83` dải `green`, Giấc ngủ
`100`, Strain `11.4`; `status` `ready`, `driver` `recovery_green`; mọi `deltaFromBaseline` `null` (dưới 14 ngày).
Ngày `2026-09-30` (đã có 14+ ngày): chênh có giá trị (HRV −3,3; nhịp nghỉ +0,7; ngủ −59; bước −470).

## MT-72-04: ngày có cảnh báo HRV thấp 3 ngày liên tiếp

**Bước**

```sh
db "update daily_metrics set hrv_night_avg_ms = case metric_date when '2026-12-08' then 38 when '2026-12-09' then 36 when '2026-12-10' then 34 end
    where user_id = '$A_ID' and metric_date between '2026-12-08' and '2026-12-10'"
pnpm --filter @kinetiq/worker scores:recompute -- --user $A_ID --from 2026-12-08 --to 2026-12-10
call A GET "/api/today?date=2026-12-10" | head -1 | jq -c '{scores, driver: .recommendation.driver, headline: .recommendation.headline,
  alerts: .recommendation.facts.alerts, target: .recommendation.targetStrain, items: [.recommendation.items[] | .kind + ": " + .text]}'
```

**Mong đợi:** Hồi phục `21` dải `red`; `alerts[0]` `{"code":"hrv_low_streak","series":[38,36,34],"unit":"ms","baseline":53.5}`;
`driver` `hrv_low_streak`, headline `HRV thấp 3 ngày: ưu tiên giãn cơ`; `targetStrain` `{"min":null,"max":8}` (trần 8 khi có cảnh báo); có dòng
`recovery: HRV đêm 38 → 36 → 34 ms: giãn cơ 15 phút, không tập cường độ cao`; không có câu "nên đi khám". Khôi phục
dữ liệu bằng cách chạy lại lệnh `seed:days` của người A.

## MT-72-05: ngày không có hoạt động

**Dữ liệu:** người A, ngày `2026-12-10` (chạy sau khi khôi phục dữ liệu ở MT-72-04; ngày này không có buổi tập).

**Bước:** `call A GET "/api/today?date=2026-12-10" | head -1 | jq -c '{activities, strain: .scores.strain, status: .recommendation.status}'`.

**Mong đợi:** `activities` là `[]`; Strain `0`; `status` `ready` (Hồi phục `87` dải `green`, `driver` `recovery_green`,
`targetStrain` `{"min":13.9,"max":16.9}`). Kiểm SQL: `db "select count(*) from activities where user_id='$A_ID'
and start_at >= '2026-12-09T17:00:00Z' and start_at < '2026-12-10T17:00:00Z'"` trả `0`.

## MT-72-06: hoạt động ngày chưa có điểm Strain lấy từ bảng `activities`

**Bước**

```sh
db "delete from scores where user_id='$A_ID' and score_date='2026-11-20' and kind='strain'"
call A GET "/api/today?date=2026-11-20" | head -1 | jq -c '{strain: .scores.strain, activities}'
pnpm --filter @kinetiq/worker scores:recompute -- --user $A_ID --from 2026-11-20 --to 2026-11-20
```

**Mong đợi:** `strain.value` `null`; `activities` có 1 buổi `Chạy bộ buổi chiều` (52 phút, `startAt` `2026-11-20T10:42:00.000Z`) với `strain` `null`; giờ bắt đầu thuộc ngày
20/11/2026 giờ Việt Nam. Sau khi tính lại: `strain.value` `11.4` và buổi tập có `strain` `11.4`. Hoạt động sắp theo `startAt` tăng dần.

## MT-72-07: ngày tương lai trả 400 tiếng Việt

**Bước:** `call A GET "/api/today?date=2026-12-12"` (ngày mai khi chạy 11/12/2026; dùng ngày mai thật của lượt chạy).

**Mong đợi:** `HTTP 400`, `{"error":{"code":"VALIDATION_FAILED","message":"Dữ liệu gửi lên không hợp lệ.","details":[{"path":"date","message":"Không xem được ngày trong tương lai."}]}}`.
Ngày đúng hôm nay giờ Việt Nam thì 200 (kể cả khi còn là hôm qua theo UTC).

## MT-72-08: ngày sai dạng trả 400

**Bước:** `call A GET "/api/today?date=abc"`, `?date=2026-02-30`, `?date=11/12/2026`, `?date=` (rỗng).

**Mong đợi:** mỗi lệnh `HTTP 400`, `details[0]` `{"path":"date","message":"Ngày phải có dạng YYYY-MM-DD và là ngày có thật, ví dụ 2026-12-01."}`.
`?date=` rỗng là sai dạng, không rơi về hôm nay.

## MT-72-09: chưa đăng nhập trả 401

**Bước:** `call - GET /api/today` (không cookie).

**Mong đợi:** `HTTP 401`, `error.code` `UNAUTHENTICATED`. Đang dùng mật khẩu tạm thì `HTTP 403` `PASSWORD_CHANGE_REQUIRED`
(đã thấy ở lệnh `call A GET /api/today` trước khi đổi mật khẩu, nếu chạy thêm).

## MT-72-10: người A không đọc được dữ liệu người B

**Bước**

```sh
call B GET "/api/today?date=2026-12-10" | head -1 | brief
call B GET "/api/today?date=2026-10-20" | head -1 | brief      # trước chuỗi của B (B bắt đầu 12/11), A có dữ liệu ngày này
call A GET "/api/today?date=2026-10-20" | head -1 | brief
call admin GET "/api/today?date=2026-12-10" | head -1 | brief  # Admin không có dữ liệu riêng
```

**Mong đợi:** B ngày `2026-10-20`: ba điểm `null`, `cal` `learning` 0/14, bốn ô `null`, `activities` `[]`, dù A có điểm ngày này;
A ngày `2026-10-20`: Hồi phục `49` dải `yellow`, Giấc ngủ `96`. Admin chỉ nhận dữ liệu của chính Admin (ba điểm `null`) dù RLS cho Admin đọc mọi dòng.
Route không nhận `userId` từ query (`?userId=<B_ID>` bị bỏ qua, vẫn trả dữ liệu của người gọi).

## MT-72-11: phản hồi khớp `TodayResponseSchema`

**Bước**

```sh
head -1 $MT/01.txt > $MT/01.json
cat > apps/api/.parse-tmp.mjs <<'EOF'
import { readFileSync } from "node:fs";
import { TodayResponseSchema } from "@kinetiq/contracts";
const r = TodayResponseSchema.safeParse(JSON.parse(readFileSync(process.argv[2], "utf8")));
console.log(r.success ? "PARSE OK" : JSON.stringify(r.error.issues));
EOF
(cd apps/api && node .parse-tmp.mjs $MT/01.json); rm apps/api/.parse-tmp.mjs
```

**Mong đợi:** `PARSE OK` cho phản hồi của MT-72-01, 02, 03, 04, 05, 06. Mỗi điểm có `flags` (mảng, có thể rỗng);
`activities` sắp theo `startAt`.

## MT-72-12: khuyến nghị xác định

**Bước:** gọi hai lần cùng ngày rồi so sánh, và so sánh `recommend:demo` nếu cần.

```sh
call A GET "/api/today?date=2026-11-20" | head -1 | jq -S .recommendation > $MT/12a.json
call A GET "/api/today?date=2026-11-20" | head -1 | jq -S .recommendation > $MT/12b.json
cmp $MT/12a.json $MT/12b.json && echo identical
```

**Mong đợi:** `identical`. Chạy lại `seed:days` cùng tham số rồi gọi lại: khuyến nghị các ngày trước `--end` vẫn y hệt.

## MT-72-13: cân nặng và môn tập nhiều nhất vào khuyến nghị

**Bước**

```sh
call A GET "/api/today?date=2026-11-20" | head -1 | jq -c '.recommendation.facts | {waterMl, topSport28d, skipped: [.skipped[].rule]}'
call A PUT /api/me/profile '{"weightKg":68}' | tail -1
call A GET "/api/today?date=2026-11-20" | head -1 | jq -c '.recommendation | {water: .facts.waterMl, nutrition: [.items[] | select(.kind=="nutrition") | .text]}'
```

**Mong đợi:** trước khi nhập: `waterMl` `null` và `skipped` có `water`. Sau khi nhập 68 kg: `waterMl` bằng
`30 × 68 + 600 × (giờ vận động của ngày)` (làm tròn) và dòng dinh dưỡng có `Uống khoảng … ml nước`. `topSport28d`
là môn nhiều buổi nhất trong 28 ngày kết thúc ở ngày xem (hòa thì môn tổng thời lượng dài hơn).

## MT-72-14: giới hạn tần suất và biến `KINETIQ_RATE_LIMIT_PER_MIN`

**Chuẩn bị:** dừng API, bỏ `KINETIQ_RATE_LIMIT_PER_MIN` khỏi `apps/api/.env`, chạy lại.

**Bước:** `for i in $(seq 1 65); do call A GET /api/today | tail -1; done | sort | uniq -c`.

**Mong đợi:** 60 dòng `HTTP 200` rồi `HTTP 429` (`RATE_LIMITED`) cho các request còn lại trong cùng phút. Đặt
`KINETIQ_RATE_LIMIT_PER_MIN=100000`, chạy lại API: 65 request đều `HTTP 200`. Giá trị sai (`0`, `abc`, `30.5`) làm API
không khởi động, báo lỗi tiếng Việt nêu tên biến.

## MT-72-15: p95 dưới 300 ms với 90 ngày dữ liệu

**Chuẩn bị:** API chạy với `KINETIQ_RATE_LIMIT_PER_MIN=100000`; người A có 90 ngày. Tệp cookie quyền 600 ngoài repo
(chỉ `name=value`, không in):

```sh
(umask 077; awk -F'\t' 'NF>=7 {print $6"="$7}' $MT/A.jar | head -1 > $MT/A.cookie)
```

**Bước**

```sh
node tools/perf/today-p95.mjs --url "$API/api/today?date=2026-12-10" --cookie-file $MT/A.cookie \
  --requests 500 --concurrency 10 --warmup 50 | tee $MT/p95.txt
node tools/perf/today-p95.mjs --url "$API/api/today" --cookie-file $MT/A.cookie --requests 500 --concurrency 10 --warmup 50
```

Lưu kết quả vào `evidence/72/p95.txt` (kèm cấu hình máy: `sysctl -n machdep.cpu.brand_string`, phiên bản Node).
EXPLAIN các truy vấn tóm tắt (role `kinetiq_app`, `app.user_id` đặt) bằng
[dev-explain-queries.sql](../evidence/72/dev-explain-queries.sql) sau khi thay `<user_id>` bằng `$A_ID`, lưu `.txt`.

**Mong đợi:** `p95` dưới **300 ms**, `Không phải 2xx: 0`. Lượt dev (database `kinetiq_e4_today`, máy dev) cho p50 13,0 ms,
p95 15–17 ms, p99 dưới 22 ms; xem [dev-p95.txt](../evidence/72/dev-p95.txt). Nếu p95 vượt 300 ms thì xem EXPLAIN: chỉ
thêm migration chỉ mục khi kế hoạch là quét tuần tự trên bảng lớn (ở dữ liệu dev các truy vấn đều dưới 0,1 ms; Seq Scan
chỉ vì bảng chỉ có vài chục trang).

## MT-72-16: seed từ chối môi trường không an toàn và là xác định

**Bước**

```sh
KINETIQ_DATABASE_URL=postgres://u:p@localhost:5433/kinetiq node packages/db/src/scripts/seed-days.ts --email x@y.z --days 3 --seed 1
NODE_ENV=production pnpm --filter @kinetiq/db seed:days -- --email "$MEMBER_A_EMAIL" --days 3 --seed 1
pnpm --filter @kinetiq/db seed:days -- --email nobody@kinetiq.local --days 3 --seed 1 --no-recompute
db "select count(*), min(metric_date), max(metric_date) from daily_metrics where user_id='$A_ID'"
```

**Mong đợi:** lệnh 1: `Từ chối chạy seed:days trên database "kinetiq": …`; lệnh 2: `Từ chối chạy seed:days khi
NODE_ENV=production.`; lệnh 3: `Không có người dùng với email "nobody@kinetiq.local" …`; cả ba không ghi gì. Truy vấn cuối:
90 dòng, từ `2026-09-13` tới `2026-12-11`. Chạy lại seed người A cùng tham số không làm đổi số dòng (upsert).

## Dọn dẹp

```sh
kill $API_PID                                   # dừng đúng API đã chạy ở cổng 4851
lsof -ti :4851 -sTCP:LISTEN                     # phải trống
rm -rf $MT                                      # xoá mật khẩu, cookie tạm
```
