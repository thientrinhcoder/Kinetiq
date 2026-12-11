# Manual test #69: API điểm một ngày (`GET /api/scores/:date`) và màn giải thích lấy từ API

Luồng `be-scores-api` trong [phase-04](../phase-04-recompute-and-api.md); báo cáo
[reports/be-scores-api-report.md](../reports/be-scores-api-report.md). Hợp đồng: `ScoreDaySchema` và dạng lưu
`StoredRecoveryComponentsSchema`, `StoredSleepComponentsSchema`, `StoredStrainComponentsSchema`,
`scoreDayFromRows` trong `packages/contracts/src/scores.ts`. Kịch bản giao diện (`?mau=`) ở
[69-score-explain.md](./69-score-explain.md).

Quy tắc đọc điểm (bảng quyết định của [plan.md](../plan.md)): có dòng phiên bản `ALGO_VERSION` (`1.1.0`) thì đọc
phiên bản đó, không thì phiên bản mới nhất đã có (so semver); `algoVersion` trong phản hồi là phiên bản đã đọc.
Ngày chưa có dòng nào: `calibration.stage = "learning"`, ba điểm `null`, `daysCollected` là số ngày có dòng
`sleeps` hoặc `daily_metrics` trong 28 ngày trước ngày đó (không tính chính ngày đó), tối đa 14.

## Chuẩn bị

- Postgres Docker `kinetiq-postgres` cổng **5433**, database `kinetiq_e3_scoresapi`. `.env` gốc,
  `apps/api/.env` trỏ cùng database; API cổng **4722**, web cổng **4735**. `apps/web/.env.local` có
  `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api` và `KINETIQ_API_URL=http://localhost:4722` (đặt trước `pnpm build`
  vì Next ghi giá trị vào bản build).
- Ở gốc worktree:

```sh
pnpm install
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate
pnpm build
```

- Mật khẩu thử **không** ghi vào tệp được commit và không in. Sinh vào tệp tạm quyền 600 ngoài repo:

```sh
umask 077; MT=$(mktemp -d)
cat > $MT/secrets.env <<EOF
ADMIN_EMAIL=admin.mtscores@kinetiq.local
ADMIN_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')9a
MEMBER_A_EMAIL=lan.mtscores@kinetiq.local
MEMBER_A_TMP=Kq$(openssl rand -base64 18 | tr -d '/+=')7b
MEMBER_A_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')3d
MEMBER_B_EMAIL=minhanh.mtscores@kinetiq.local
MEMBER_B_TMP=Kq$(openssl rand -base64 18 | tr -d '/+=')5c
MEMBER_B_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')1e
EOF
set -a; . $MT/secrets.env; set +a
API=http://localhost:4722
DBNAME=kinetiq_e3_scoresapi
db() { docker exec kinetiq-postgres psql -U postgres -d $DBNAME -tA -c "$1"; }
```

- Kiểm cổng trống, tạo Admin, chạy API và web nền; ghi PID để dừng khi xong (không đổi cổng nếu bận, dừng
  đúng tiến trình cũ):

```sh
lsof -ti :4722 -sTCP:LISTEN; lsof -ti :4735 -sTCP:LISTEN     # phải trống
KINETIQ_SEED_ADMIN_EMAIL=$ADMIN_EMAIL KINETIQ_SEED_ADMIN_NAME="Trịnh Quản Trị" \
  KINETIQ_SEED_ADMIN_PASSWORD=$ADMIN_PW pnpm --filter @kinetiq/api seed:admin
pnpm --filter @kinetiq/api start > $MT/api.log 2>&1 &
pnpm --filter @kinetiq/web start -p 4735 > $MT/web.log 2>&1 &
sleep 5; API_PID=$(lsof -ti :4722 -sTCP:LISTEN); WEB_PID=$(lsof -ti :4735 -sTCP:LISTEN)
```

- Hàm dùng chung. Cookie nằm trong tệp jar ở `$MT`, không in ra màn hình:

```sh
login() { curl -s -o /dev/null -w "%{http_code}\n" -c "$3" -H "Origin: $API" -H 'Content-Type: application/json' \
  --data-binary @- $API/api/auth/sign-in/email <<<"{\"email\":\"$1\",\"password\":\"$2\"}"; }
# call <jar|-> <METHOD> <path> [body]: in thân phản hồi rồi dòng status
call() { local jar=(); [ "$1" != "-" ] && jar=(-b "$MT/$1.jar")
  curl -s -w "\nHTTP %{http_code}\n" "${jar[@]}" -X "$2" -H "Origin: $API" -H 'Content-Type: application/json' \
    ${4:+--data-binary "$4"} "$API$3"; }
uid() { db "select id from \"user\" where email = '$1'"; }
# score <user_id> <ngày> <kind> <value> <algo_version> <confidence> <components JSON>
score() { db "insert into scores (user_id, score_date, kind, value, algo_version, confidence, components)
  values ('$1', '$2', '$3', $4, '$5', '$6', \$j\$$7\$j\$::jsonb)"; }
# tóm tắt một ScoreDay: phiên bản, hiệu chỉnh, ba điểm
brief() { jq -c '{algoVersion, calibration, recovery: .recovery.value, sleep: .sleep.value, strain: .strain.value}'; }
```

- Dạng `scores.components` (đúng `scoreRowsReadyFixture` của `@kinetiq/contracts/fixtures`, ngày
  01/12/2026 theo test vector Spec §13). Mỗi dòng chỉ chứa phần riêng của loại điểm, **không** có `value` và
  `confidence` (đã có cột riêng):

```sh
REC='{"band":"green","cap":null,"components":[{"key":"hrv","value":61,"unit":"ms","baseline":58,"z":0.504,"weight":0.5,"contribution":0.252},{"key":"resting_hr","value":53,"unit":"bpm","baseline":54,"z":0.5,"weight":0.25,"contribution":0.125},{"key":"sleep","value":92,"unit":"pct","baseline":null,"z":0.467,"weight":0.15,"contribution":0.07},{"key":"respiration","value":14.5,"unit":"brpm","baseline":14.6,"z":0,"weight":0.1,"contribution":0}],"flags":[]}'
SLP='{"band":"optimal","need":{"totalMin":500.3,"baseMin":450,"strainBonusMin":16.8,"debtMin":33.5,"napDeductionMin":0},"secondary":{"efficiencyPct":91.5,"consistency":84,"restorativePct":41.2,"debtMin":33.5},"bedtime":"21:25","components":[{"key":"asleep","value":432,"unit":"min","baseline":null,"z":null,"weight":null,"contribution":null},{"key":"need","value":500.3,"unit":"min","baseline":null,"z":null,"weight":null,"contribution":null}],"flags":[]}'
STR='{"trimp":111.77,"activities":[{"activityId":"act-run-1","type":"running","name":"Chạy bộ buổi sáng","startAt":"2026-12-01T06:30:00+07:00","durationMin":45,"trimp":87.8,"strain":9.79,"muscularLoadKg":0}],"target":{"min":11.6,"max":14.6,"cap":null},"load":{"acute":98.4,"chronic":120,"acwr":0.82,"diffPct":-18,"band":"optimal"},"components":[{"key":"trimp","value":111.77,"unit":"trimp","baseline":null,"z":null,"weight":null,"contribution":null}],"flags":[]}'
```

- Admin tạo hai thành viên bằng mật khẩu tạm:

```sh
login "$ADMIN_EMAIL" "$ADMIN_PW" $MT/admin.jar
call admin POST /api/admin/users \
  "{\"name\":\"Trần Thị Lan\",\"email\":\"$MEMBER_A_EMAIL\",\"temporaryPassword\":\"$MEMBER_A_TMP\"}" | tail -1
call admin POST /api/admin/users \
  "{\"name\":\"Nguyễn Minh Anh\",\"email\":\"$MEMBER_B_EMAIL\",\"temporaryPassword\":\"$MEMBER_B_TMP\"}" | tail -1
login "$MEMBER_A_EMAIL" "$MEMBER_A_TMP" $MT/A.jar
login "$MEMBER_B_EMAIL" "$MEMBER_B_TMP" $MT/B.jar
A_ID=$(uid $MEMBER_A_EMAIL); B_ID=$(uid $MEMBER_B_EMAIL)
```

Mong đợi: `login` in `200`; hai lệnh tạo in `HTTP 201`.

- Evidence lưu ở `plans/261210-1640-51-e3-core-scores/evidence/69-api/MT-69API-NN.txt` (lệnh, status, thân
  nhận) và ảnh `MT-69API-NN-402-<loai>.png`; không chép email, mã người dùng, cookie hay mật khẩu.

## MT-69API-01: đang dùng mật khẩu tạm thì 403

**Bước**

```sh
call A GET /api/scores/2026-12-01
call A POST /api/me/password "{\"currentPassword\":\"$MEMBER_A_TMP\",\"newPassword\":\"$MEMBER_A_PW\"}" | tail -1
call B POST /api/me/password "{\"currentPassword\":\"$MEMBER_B_TMP\",\"newPassword\":\"$MEMBER_B_PW\"}" | tail -1
call A GET /api/scores/2026-12-01 | tail -1
```

**Mong đợi:** lệnh đầu `HTTP 403`, mã `PASSWORD_CHANGE_REQUIRED`; hai lệnh đổi mật khẩu `HTTP 204`; lệnh cuối
`HTTP 200` (A chưa có điểm).

## MT-69API-02: ngày có điểm trả điểm và thành phần đã lưu

**Bước**

```sh
score $A_ID 2026-12-01 recovery 75.7 1.1.0 full "$REC"
score $A_ID 2026-12-01 sleep 86.4 1.1.0 full "$SLP"
score $A_ID 2026-12-01 strain 11.05 1.1.0 full "$STR"
call A GET /api/scores/2026-12-01 > $MT/02.txt; tail -1 $MT/02.txt
head -1 $MT/02.txt | brief
head -1 $MT/02.txt | jq -c '.recovery | {band, cap, flags, components: [.components[] | {key, value, baseline, weight, contribution}]}'
head -1 $MT/02.txt | jq -c '{bedtime: .sleep.bedtime, need: .sleep.need.totalMin, activity: .strain.activities[0].name, target: .strain.target, load: .strain.load.band}'
```

**Mong đợi**

- `HTTP 200`; `{"algoVersion":"1.1.0","calibration":{"stage":"full","daysCollected":14,"daysRequired":14},"recovery":75.7,"sleep":86.4,"strain":11.05}`.
- Hồi phục: `band` `green`, `cap` null, `flags` `[]`, bốn thành phần `hrv` 61/58 trọng số 0.5 đóng góp 0.252,
  `resting_hr` 53/54, `sleep` 92, `respiration` 14.5/14.6.
- `bedtime` `21:25`, nhu cầu 500.3, buổi `Chạy bộ buổi sáng`, Strain mục tiêu 11.6–14.6, tải `optimal`.
- Thân không có `userId`, `id`, `createdAt`.

## MT-69API-03: ngày chưa có điểm trả learning, đếm ngày có dữ liệu trong 28 ngày trước

**Bước**

```sh
# Trong cửa sổ 07/11–04/12 của ngày 05/12: 20/11 (chỉ số ngày), 21/11 (cả chỉ số lẫn giấc ngủ), 04/12 (giấc ngủ).
# Ngoài cửa sổ: 06/11 (29 ngày trước) và chính 05/12.
for d in 2026-11-06 2026-11-20 2026-11-21 2026-12-05; do db "insert into daily_metrics (user_id, metric_date, steps) values ('$A_ID', '$d', 8432)"; done
for d in 2026-11-21 2026-12-04; do db "insert into sleeps (user_id, sleep_date, sleep_start, sleep_end, asleep_seconds) values ('$A_ID', '$d', '${d}T22:40:00+07', '${d}T22:40:00+07'::timestamptz + interval '7 hours 15 minutes', 26100)"; done
call A GET /api/scores/2026-12-05 > $MT/03.txt; tail -1 $MT/03.txt
head -1 $MT/03.txt | brief
head -1 $MT/03.txt | jq -c '{rc: .recovery.components, sb: .sleep.bedtime, act: .strain.activities, target: .strain.target}'
call A GET /api/scores/2026-11-01 | head -1 | jq -c .calibration
```

**Mong đợi**

- `HTTP 200`; `{"algoVersion":"1.1.0","calibration":{"stage":"learning","daysCollected":3,"daysRequired":14},"recovery":null,"sleep":null,"strain":null}`.
- Không thành phần, `bedtime` null, không buổi tập, không Strain mục tiêu.
- Ngày 01/11 (không có dữ liệu trước đó): `{"stage":"learning","daysCollected":0,"daysRequired":14}`.

## MT-69API-04: ngày sai dạng thì 400 tiếng Việt

**Bước**

```sh
for d in 2026-13-01 2026-02-30 01-12-2026 20261201 2026-12-1 hom-nay; do call A GET /api/scores/$d | tr '\n' ' '; echo; done
```

**Mong đợi:** mọi lệnh `HTTP 400`, thân
`{"error":{"code":"VALIDATION_FAILED","message":"Dữ liệu gửi lên không hợp lệ.","details":[{"path":"date","message":"Ngày phải có dạng YYYY-MM-DD và là ngày có thật, ví dụ 2026-12-01."}]}}`.

## MT-69API-05: có hai phiên bản thì đọc đúng phiên bản

**Bước**

```sh
# 01/12: thêm bản 1.0.0 với điểm khác, phải vẫn đọc 1.1.0.
score $A_ID 2026-12-01 recovery 70.2 1.0.0 full "$REC"
call A GET /api/scores/2026-12-01 | head -1 | brief
# 02/12: chỉ có 1.0.0 và 1.0.2 (chưa tính lại bằng 1.1.0): đọc 1.0.2, mới nhất theo semver.
score $A_ID 2026-12-02 recovery 61.4 1.0.0 full "$REC"
score $A_ID 2026-12-02 recovery 64.8 1.0.2 full "$REC"
score $A_ID 2026-12-02 sleep 80.1 1.0.0 full "$SLP"
call A GET /api/scores/2026-12-02 | head -1 | brief
# 03/12: chỉ có 1.0.0.
score $A_ID 2026-12-03 strain 9.79 1.0.0 provisional "$STR"
call A GET /api/scores/2026-12-03 | head -1 | brief
```

**Mong đợi**

- 01/12: `algoVersion` `1.1.0`, Hồi phục `75.7` (không phải 70.2).
- 02/12: `algoVersion` `1.0.2`, Hồi phục `64.8`, Giấc ngủ `null` (dòng giấc ngủ chỉ có ở 1.0.0, không trộn
  phiên bản).
- 03/12: `algoVersion` `1.0.0`, chỉ Strain `9.79`; không có dòng Hồi phục nên giai đoạn theo số ngày có dữ liệu
  trong 28 ngày trước 03/12 (cửa sổ 05/11–02/12: 06/11, 20/11, 21/11 → 3 ngày):
  `{"stage":"learning","daysCollected":3,…}`.

## MT-69API-06: người A không đọc được điểm của B

**Bước**

```sh
score $B_ID 2026-12-01 recovery 33.3 1.1.0 full '{"band":"red","cap":null,"components":[],"flags":[]}'
score $B_ID 2026-12-07 strain 10.42 1.1.0 full '{"trimp":96.4,"activities":[{"activityId":"act-b","type":"running","name":"Chạy bộ Hồ Tây của Minh Anh","startAt":"2026-12-07T05:30:00+07:00","durationMin":45.5,"trimp":96.4,"strain":10.42,"muscularLoadKg":0}],"target":null,"load":null,"components":[],"flags":[]}'
call B GET /api/scores/2026-12-07 | head -1 | jq -c '{strain: .strain.value, act: .strain.activities[0].name}'
call A GET "/api/scores/2026-12-01?userId=$B_ID&id=$B_ID" | head -1 | brief
call A GET /api/scores/2026-12-07 > $MT/06.txt; head -1 $MT/06.txt | brief
grep -c "Minh Anh\|10.42\|33.3" $MT/06.txt
# isolation:check tự chạy app ở cổng riêng; 4722 đang có API của kịch bản nên dùng 4723 (kiểm trống trước).
KINETIQ_ISOLATION_PORT=4723 pnpm --filter @kinetiq/api isolation:check | grep "/api/scores"
```

**Mong đợi**

- B đọc được điểm của mình: `{"strain":10.42,"act":"Chạy bộ Hồ Tây của Minh Anh"}`.
- A gọi 01/12 kèm mã B trong query vẫn nhận điểm của A (Hồi phục `75.7`, không phải `33.3`).
- A gọi 07/12 (chỉ B có điểm): learning của A (`daysCollected` 4: 20/11, 21/11, 04/12, 05/12), ba điểm null;
  `grep -c` ra `0`.
- `isolation:check`: dòng `A … GET /api/scores/2026-12-07 … 200 ĐẠT không chứa mã hay dữ liệu của B` và dòng
  khách `401 ĐẠT`.

## MT-69API-07: Admin chỉ nhận điểm của chính mình, không có phiên thì 401

**Bước**

```sh
call admin GET /api/scores/2026-12-01 | head -1 | brief
call - GET /api/scores/2026-12-01
```

**Mong đợi:** Admin nhận learning, ba điểm null dù RLS cho Admin đọc dòng của A, B. Không phiên: `HTTP 401`,
`{"error":{"code":"UNAUTHENTICATED","message":"Phiên đăng nhập đã hết. Vui lòng đăng nhập lại."}}`.

## MT-69API-08: `components` sai dạng thì 500, không trả điểm sai

**Bước**

```sh
score $A_ID 2026-12-04 recovery 50 1.1.0 full '{}'
call A GET /api/scores/2026-12-04
db "delete from scores where user_id = '$A_ID' and score_date = '2026-12-04'"
```

**Mong đợi:** `HTTP 500`, `{"error":{"code":"INTERNAL",…}}` với thông điệp chung, không lộ chi tiết schema.

## MT-69API-09: màn giải thích lấy điểm từ API thật

Trình duyệt cần cookie phiên của A. Cách không phải gõ hay in mật khẩu, cookie: một máy chủ nhỏ ở
`localhost:4736` đọc tệp jar của curl và trả `Set-Cookie` (cookie gắn theo host `localhost`, không theo cổng,
nên trình duyệt gửi kèm khi mở `localhost:4735`). Cũng có thể đăng nhập ở `/dang-nhap` bằng `$MEMBER_A_EMAIL`
và `$MEMBER_A_PW`.

```sh
cat > $MT/cookie-handoff.mjs <<'JS'
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
const [jar, port] = process.argv.slice(2);
const cookies = readFileSync(jar, "utf8").split("\n")
  .map((line) => line.replace(/^#HttpOnly_/, "").split("\t"))
  .filter((cols) => cols.length >= 7 && !cols[0].startsWith("#"))
  .map((cols) => `${cols[5]}=${cols[6].trim()}; Path=/; Max-Age=3600; HttpOnly; SameSite=Lax`);
createServer((_req, res) => {
  res.writeHead(200, { "Set-Cookie": cookies, "Content-Type": "text/plain; charset=utf-8" });
  res.end(`Đã đặt ${cookies.length} cookie cho localhost.\n`);
}).listen(Number(port), "127.0.0.1");
JS
node $MT/cookie-handoff.mjs $MT/A.jar 4736 & HANDOFF_PID=$!
# Chrome headless shell của Playwright (không có bề rộng cửa sổ tối thiểu 500 như Chrome thường).
HS=~/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell
EV=plans/261210-1640-51-e3-core-scores/evidence/69-api
"$HS" --user-data-dir=$MT/chrome --disable-gpu --dump-dom http://localhost:4736/ > /dev/null
shot() { "$HS" --user-data-dir=$MT/chrome --disable-gpu --hide-scrollbars --force-prefers-reduced-motion \
  --force-device-scale-factor=1 --window-size=402,874 --virtual-time-budget=10000 --screenshot="$EV/$1" "$2"; }
shot MT-69API-09-402-hoi-phuc.png            http://localhost:4735/diem/2026-12-01/hoi-phuc
shot MT-69API-09-402-hoi-phuc-dang-hoc.png   http://localhost:4735/diem/2026-12-05/hoi-phuc
shot MT-69API-09-402-hoi-phuc-1.0.2.png      http://localhost:4735/diem/2026-12-02/hoi-phuc
shot MT-69API-09-402-hoi-phuc-mau-thap.png   "http://localhost:4735/diem/2026-12-02/hoi-phuc?mau=thap"
kill $API_PID; shot MT-69API-09-402-hoi-phuc-api-tat.png http://localhost:4735/diem/2026-12-01/hoi-phuc
"$HS" --user-data-dir=$MT/chrome --disable-gpu --virtual-time-budget=10000 --dump-dom \
  http://localhost:4735/diem/2026-12-01/hoi-phuc | grep -o "Chưa tải được điểm\|Không kết nối được máy chủ[^<]*" | sort -u
# chạy lại API như phần Chuẩn bị; kill $HANDOFF_PID khi xong
```

Kiểm thêm trong trình duyệt khung 402×874 ở `/diem/2026-12-01/hoi-phuc`:
`document.documentElement.scrollWidth === innerWidth`.

**Mong đợi**

1. `01/12`: vòng `76`, dải `Hồi phục tốt`; "Vì sao" có `HRV đêm qua 61 ms, cao hơn nền 3 ms`, `Trọng số 50%`,
   `đóng góp +0,25`; cuối màn `algo_version 1.1.0`; không cuộn ngang (`scrollWidth` 402).
2. `05/12`: chip `Đang học cơ thể bạn (3/14 ngày)`, không liệt kê thành phần.
3. `02/12`: vòng `65` (64,8 của dòng 1.0.2), dải `Hồi phục vừa`, cuối màn `algo_version 1.0.2`: dữ liệu đến từ
   API, không phải fixture.
4. `02/12?mau=thap`: vòng `15`, dải `Cần nghỉ ngơi` (mẫu cố định, không gọi API).
5. API tắt: server render h1 `Hồi phục` và khung `Chưa tải được điểm` kèm `Không kết nối được máy chủ. Kiểm tra
   mạng rồi thử lại.`; lớp chặn tuyến phía trình duyệt cũng không kiểm được phiên nên phủ màn `Chưa kiểm tra
   được phiên đăng nhập` với nút `Thử lại`, giống mọi màn cần đăng nhập. Trang không sập.

## Dọn dẹp

```sh
db "delete from \"user\" where email like '%.mtscores@kinetiq.local'"   # cascade cả scores, sleeps, daily_metrics
kill $API_PID $WEB_PID $HANDOFF_PID
rm -rf "$MT"
```
