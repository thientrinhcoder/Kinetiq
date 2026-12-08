# Manual test #33: `HealthSource` và adapter Garmin Personal, có "Kiểm tra kết nối" (BE, phần gói)

AC: đổi sang adapter dự phòng hoặc thêm nguồn mới không sửa code gọi; key hỏng trả lỗi tiếng Việt.
Phạm vi: gói `@kinetiq/sources` và máy chủ giả lập `@kinetiq/garmin-fake`. Phần API
(`/api/sources/garmin`) do luồng `be-connect` làm và có kịch bản riêng.

Agent phát triển chạy thử 08/12/2026 trên nhánh `feat/e2-be-source`, máy chủ giả lập cổng 4639: mọi ca
dưới đây **đạt**. Agent QA chạy lại và lưu evidence vào `evidence/33/MT-33-NN.txt` (lệnh và đầu ra).
**Không gọi Garmin thật** trong kịch bản này.

## Chuẩn bị

- Chạy ở gốc worktree, `pnpm install` đã xong. QA dùng cổng giả lập **4659** (luồng phát triển: 4639);
  kiểm tra cổng trống: `lsof -i :$FAKE_PORT -sTCP:LISTEN` không in gì.
- Dữ liệu spike ở `data/spike/owner` của repo chính (dữ liệu cá nhân: chỉ đọc, không chép, không đưa
  nội dung vào evidence; evidence chỉ chứa đầu ra rút gọn của lệnh thử).
- Key thử (không phải key Garmin): `K1=fake-key-owner-0000000000000001`,
  `K2=fake-key-second-000000000000002`.

Terminal A (máy chủ giả lập, để chạy suốt kịch bản):

```bash
export FAKE_PORT=4659
GARMIN_FAKE_PORT=$FAKE_PORT \
GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="fake-key-owner-0000000000000001,fake-key-second-000000000000002" \
pnpm --filter @kinetiq/garmin-fake start 2>&1 | tee /tmp/kinetiq-mt33-fake.log
```

Mong đợi: dòng `Máy chủ giả lập Garmin chạy ở http://127.0.0.1:4659 · 2 key hợp lệ`.

Terminal B (gốc worktree):

```bash
export FAKE_PORT=4659 K1=fake-key-owner-0000000000000001 K2=fake-key-second-000000000000002
export GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:$FAKE_PORT
check() { pnpm --silent --filter @kinetiq/sources check:garmin "$@"; echo "exit=$?"; }
mode()  { curl -s -XPOST localhost:$FAKE_PORT/__fake/mode -d "$1"; echo; }
mode '{"mode":"reset"}'; curl -s -XDELETE localhost:$FAKE_PORT/__fake/requests; echo
```

`check:garmin` build lại `@kinetiq/contracts` và `@kinetiq/sources` mỗi lần (vài giây); các dòng
`$ tsc …` và `.env not found …` của bước build không thuộc kết quả mong đợi. Mỗi lời gọi
Garmin cách nhau ≥ 2 giây nên một lần kéo 1 ngày mất khoảng 10 giây.

## Các ca

### MT-33-01 Key đúng: kiểm tra kết nối OK và kéo được 1 ngày

```bash
GARMIN_PERSONAL_API_KEY=$K1 check --date 2026-11-14
```

Mong đợi:

```text
Nguồn: garmin · máy chủ: 127.0.0.1:4659 · ngày: 2026-11-14
Kiểm tra kết nối: OK
Kéo dữ liệu: 5 payload trong 10.0 giây
  • daily-summaries [2026-11-14 → 2026-11-14] … byte
  • sleep-daily [2026-11-14 → 2026-11-14] … byte
  • hrv-daily [2026-11-14 → 2026-11-14] … byte
  • heart-rate-daily [2026-11-14 → 2026-11-14] … byte
  • activities-search [2026-11-14 → 2026-11-14] … byte · 2 phần tử
exit=0
```

Thời gian kéo khoảng 10 giây (5 lời gọi sau lời gọi đổi token, mỗi lời gọi cách nhau ≥ 2 giây).
Ngày `2026-11-13` cho 4 payload (không có hoạt động). Ngày ngoài 16/10–14/11/2026 in
`Kéo dữ liệu: 0 payload` kèm gợi ý chọn ngày trong khoảng spike, `exit=0`.

### MT-33-02 Giãn cách ≥ 2 giây và chỉ đổi token một lần

Ngay sau MT-33-01:

```bash
curl -s localhost:$FAKE_PORT/__fake/requests | node -e '
  const l = JSON.parse(require("fs").readFileSync(0, "utf8"));
  l.forEach((e, i) => console.log(e.method, e.path.split("?")[0], e.status, e.keyId,
    i ? (Date.parse(e.at) - Date.parse(l[i - 1].at)) + "ms" : ""));'
```

Mong đợi: 6 dòng; dòng đầu `POST …/personal-api-key/token 200`, năm dòng `GET` mã `200`; khoảng cách
giữa hai dòng liên tiếp đều ≥ 2000 ms; chỉ một lời gọi token (lần kéo dùng lại token đã cache).

### MT-33-03 Key sai trả `INVALID_KEY` tiếng Việt

```bash
GARMIN_PERSONAL_API_KEY=wrong-key-xxxxxxxxxxxxxxxxxxxx check --date 2026-11-14
```

Mong đợi:

```text
Kiểm tra kết nối: LỖI INVALID_KEY
  Garmin không chấp nhận key này. Hãy mở Garmin Connect trên web (Cài đặt → Personal API Key), chép lại toàn bộ key rồi dán lại; nếu không còn thấy key, hãy tạo key mới.
exit=1
```

### MT-33-04 Key hết hạn: `KEY_EXPIRED` khi key từng chạy, `INVALID_KEY` khi chưa

```bash
mode "{\"mode\":\"expire-after-token\",\"key\":\"$K1\"}"
GARMIN_PERSONAL_API_KEY=$K1 check --date 2026-11-14 --previously-active
GARMIN_PERSONAL_API_KEY=$K1 check --date 2026-11-14 --previously-active --skip-check
GARMIN_PERSONAL_API_KEY=$K1 check --date 2026-11-14
GARMIN_PERSONAL_API_KEY=$K2 check --date 2026-11-14
mode '{"mode":"reset"}'
```

Mong đợi:

1. `Kiểm tra kết nối: LỖI KEY_EXPIRED` + `Key Garmin đã hết hạn hoặc bị thu hồi nên Kinetiq tạm dừng
   đồng bộ. Hãy tạo key mới trên Garmin Connect (Cài đặt → Personal API Key) rồi dán lại để đồng bộ
   tiếp.`, `exit=1`.
2. Đường worker (không kiểm tra trước): `Kéo dữ liệu: LỖI KEY_EXPIRED` cùng lời trên, `exit=1`.
3. Không có `--previously-active`: `LỖI INVALID_KEY`, `exit=1`.
4. Key K2 vẫn `Kiểm tra kết nối: OK`, 5 payload, `exit=0` (chế độ chỉ áp cho K1).

### MT-33-05 Giới hạn tần suất 429 trả `RATE_LIMITED` kèm `retryAfterSec`

```bash
mode "{\"mode\":\"rate-limit=1,retry-after=120\",\"key\":\"$K1\"}"
GARMIN_PERSONAL_API_KEY=$K1 check --date 2026-11-14
mode "{\"mode\":\"rate-limit=1,retry-after=none\",\"key\":\"$K1\"}"
GARMIN_PERSONAL_API_KEY=$K1 check --date 2026-11-14
GARMIN_PERSONAL_API_KEY=$K1 check --date 2026-11-14
mode '{"mode":"reset"}'
```

Mong đợi:

1. `Kiểm tra kết nối: LỖI RATE_LIMITED · retryAfterSec=120` + `Garmin đang giới hạn số lần gọi.
   Kinetiq sẽ thử lại sau khoảng 2 phút; bạn không cần làm gì thêm.`, `exit=1`.
2. Không có `Retry-After`: `LỖI RATE_LIMITED` không có `retryAfterSec`, lời `… thử lại sau ít phút; …`.
3. Hết 1 lời gọi bị giới hạn: chạy lại bình thường, `exit=0`.

### MT-33-06 Garmin lỗi 5xx và đứt kết nối trả `UPSTREAM_UNAVAILABLE`

```bash
mode "{\"mode\":\"server-error-after=0\",\"key\":\"$K1\"}"
GARMIN_PERSONAL_API_KEY=$K1 check --date 2026-11-14
mode "{\"mode\":\"fail-after=2\",\"key\":\"$K1\"}"
GARMIN_PERSONAL_API_KEY=$K1 check --date 2026-11-14
mode "{\"mode\":\"server-error-after=3\"}"
GARMIN_PERSONAL_API_KEY=$K2 check --date 2026-11-14
mode '{"mode":"reset"}'
```

Mong đợi:

1. 503 ngay: `Kiểm tra kết nối: LỖI UPSTREAM_UNAVAILABLE` + `Không kết nối được tới Garmin (máy chủ
   Garmin lỗi hoặc mạng gián đoạn). Hãy thử lại sau vài phút; nếu vẫn lỗi, kiểm tra Garmin Connect có
   đang hoạt động không.`, `exit=1`.
2. Đứt kết nối sau 2 lời gọi: `Kiểm tra kết nối: OK` rồi `Kéo dữ liệu: LỖI UPSTREAM_UNAVAILABLE` cùng
   lời trên, `exit=1`. Log terminal A có dòng `→ dropped`.
3. Chế độ chung (không kèm key) áp cho K2: OK ở kiểm tra, lỗi `UPSTREAM_UNAVAILABLE` khi kéo.

### MT-33-07 Thêm nguồn thứ hai không sửa code gọi

Tạo module nguồn giả **ngoài repo**:

```bash
mkdir -p /tmp/kinetiq-mt33
cat > /tmp/kinetiq-mt33/demo-source.mjs <<'EOF'
export default {
  source: "demo",
  async checkConnection(c) { return c.apiKey ? { ok: true } : { ok: false, errorCode: "INVALID_KEY", message: "Key demo trống." }; },
  async fetchWindow(_c, { from, to }) { return [{ endpoint: "demo-daily", windowStart: from, windowEnd: to, payload: [{ date: from, steps: 8123 }] }]; },
};
EOF
git status --short packages/sources
GARMIN_PERSONAL_API_KEY=$K1 check --source demo --extra-adapter /tmp/kinetiq-mt33/demo-source.mjs --date 2026-11-14
GARMIN_PERSONAL_API_KEY=$K1 check --source khong-co --date 2026-11-14
```

Mong đợi: `git status` không in gì (không sửa mã nguồn). Lần chạy thứ nhất in
`Đã đăng ký adapter thêm cho nguồn "demo".`, `Nguồn: demo …`, `Kiểm tra kết nối: OK`,
`• demo-daily [2026-11-14 → 2026-11-14] 36 byte · 1 phần tử`, `exit=0`. Lần thứ hai ném
`UnknownSourceError: Chưa hỗ trợ nguồn dữ liệu "khong-co".`, `exit=1`. Đoạn "code gọi" trong
`packages/sources/src/scripts/check-garmin.ts` chỉ dùng `registry.get(source)`, `checkConnection`,
`fetchWindow`.

### MT-33-08 Đổi sang adapter dự phòng không sửa code gọi

```bash
cat > /tmp/kinetiq-mt33/fallback-garmin.mjs <<'EOF'
export default {
  source: "garmin",
  async checkConnection() { return { ok: true }; },
  async fetchWindow(_c, { from, to }) { return [{ endpoint: "fallback-daily", windowStart: from, windowEnd: to, payload: { from, to, via: "fallback" } }]; },
};
EOF
GARMIN_PERSONAL_API_KEY=$K1 check --extra-adapter /tmp/kinetiq-mt33/fallback-garmin.mjs --date 2026-11-14
```

Mong đợi: `Đã đăng ký adapter thêm cho nguồn "garmin".`, `Nguồn: garmin …`, một payload
`• fallback-daily [2026-11-14 → 2026-11-14] 56 byte`, `exit=0`; terminal A không có lời gọi mới
(adapter Personal API đã được thay).

### MT-33-09 Lệnh thử không gọi máy chủ ngoài khi thiếu `--real`

```bash
GARMIN_PERSONAL_API_BASE_URL=https://example.invalid GARMIN_PERSONAL_API_KEY=$K1 check
GARMIN_PERSONAL_API_KEY= check
```

Mong đợi: `Base URL trỏ tới example.invalid, không phải máy chủ cục bộ. Thêm --real nếu thật sự muốn
gọi.`, `exit=2`; rồi `Thiếu GARMIN_PERSONAL_API_KEY …`, `exit=2`.

### MT-33-10 Không lộ key hay token

Sau khi chạy MT-33-01 đến MT-33-09, lưu đầu ra terminal B vào `/tmp/kinetiq-mt33-check.log` (hoặc chạy
lại các lệnh với `… 2>&1 | tee -a /tmp/kinetiq-mt33-check.log`), rồi:

```bash
grep -c -E "fake-key-|wrong-key-|eyJ" /tmp/kinetiq-mt33-fake.log /tmp/kinetiq-mt33-check.log
curl -s localhost:$FAKE_PORT/__fake/requests | grep -c -E "fake-key-|eyJ"
curl -s localhost:$FAKE_PORT/__fake/mode | grep -c -E "fake-key-|eyJ"
grep -rn -E "console\.|logger" packages/sources/src --include='*.ts' | grep -v -E "\.test\.ts|scripts/check-garmin\.ts"
grep -n -E "apiKey|token" packages/sources/src/scripts/check-garmin.ts | grep -i "console"
```

Mong đợi: ba lệnh đầu in `0` cho mọi tệp (log chỉ có mã key 8 ký tự như `[key 236ce6f2]`; `eyJ` là
đầu của token JWT); hai lệnh `grep` cuối không in gì (lõi adapter không ghi log; lệnh thử không in key
hay token). Lệnh chụp màn hình hay evidence nào có key/token thì che trước khi lưu.

## Dọn dẹp

Dừng máy chủ giả lập (Ctrl+C ở terminal A, hoặc `lsof -ti :$FAKE_PORT -sTCP:LISTEN | xargs kill`),
xoá `/tmp/kinetiq-mt33*`. Kiểm tra `lsof -i :$FAKE_PORT -sTCP:LISTEN` không in gì.
