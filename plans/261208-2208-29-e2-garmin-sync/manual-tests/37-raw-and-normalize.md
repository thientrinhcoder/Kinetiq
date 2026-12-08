# Manual test #37: lưu `raw_payloads` (có cột `source`) rồi chuẩn hoá vào bảng (BE)

AC: chuẩn hoá lại từ payload thô cho kết quả giống hệt. Phạm vi: `syncUser` của `apps/worker`, hàm
`normalizeGarmin` của `@kinetiq/sources`, lệnh `sync:once` và `renormalize`, cột mới
`daily_metrics.nap_seconds` (migration 0007).

Agent phát triển chạy thử 08/12/2026 trên nhánh `feat/e2-be-ingest`, database `kinetiq_e2_ingest`,
máy chủ giả lập cổng 4638: MT-37-01 … MT-37-09 **đạt** (đầu ra ghi ở từng ca). Agent QA chạy lại và lưu
evidence vào `evidence/37/MT-37-NN.txt` (lệnh và đầu ra). **Không gọi Garmin thật**: mọi lệnh phải in
`Nguồn garmin: http://127.0.0.1:<cổng giả lập>` trước khi đồng bộ; thấy địa chỉ khác thì dừng ngay.
Evidence không chép số đo sức khoẻ: chỉ số dòng, băm, tên cột, trạng thái.

## Chuẩn bị

- Gốc worktree, `pnpm install` đã xong, Postgres Docker `kinetiq-postgres` ở cổng **5433**.
- `.env` gốc và `apps/api/.env` trỏ tới database của luồng QA (`kinetiq_e2_qa`), `apps/api/.env` có
  `KINETIQ_ENCRYPTION_KEY` dev. Luồng phát triển dùng `kinetiq_e2_ingest`.
- Cổng giả lập QA **4659** (luồng phát triển: 4638). `lsof -i :$FAKE_PORT -sTCP:LISTEN` không in gì.
- Key thử của máy chủ giả lập (không phải key Garmin): `K1=fake-key-mt37-owner-000000000000001`,
  `K2=fake-key-mt37-other-000000000000002`.

```bash
export DB=kinetiq_e2_qa FAKE_PORT=4659
export K1=fake-key-mt37-owner-000000000000001 K2=fake-key-mt37-other-000000000000002
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate
printf 'GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:%s\n' $FAKE_PORT > apps/worker/.env
psql_admin() { docker exec kinetiq-postgres psql -U postgres -d $DB -X "$@"; }
# Truy vấn dưới RLS như worker: role kinetiq_app, ngữ cảnh người dùng $1
as_user() { psql_admin -Atc "begin; set local role kinetiq_app; select set_config('app.user_id','$1',true), set_config('app.role','member',true); $2; rollback;"; }
w() { pnpm --filter @kinetiq/worker "$@" > /tmp/mt37.out 2>&1; c=$?; grep -v '^\$ \|build\|^\.\./\|Scope' /tmp/mt37.out; echo "exit=$c"; }
```

Ba người dùng thử (bảng `user` không bật RLS) và key thử lưu mã hoá bằng `saveSourceKey`:

```bash
psql_admin -c "insert into \"user\"(id,name,email,email_verified) values
  ('mt37-owner','Người thử MT-37','mt37-owner@kinetiq.test',true),
  ('mt37-other','Người khác MT-37','mt37-other@kinetiq.test',true),
  ('mt37-nokey','Chưa kết nối MT-37','mt37-nokey@kinetiq.test',true) on conflict do nothing"
pnpm build >/dev/null
WORKER_PKG="$PWD/apps/worker/package.json" node --env-file=apps/api/.env --input-type=module -e '
import { createRequire } from "node:module";
const db = await import(createRequire(process.env.WORKER_PKG).resolve("@kinetiq/db"));
const key = db.loadEncryptionKey();
const { db: conn, pool } = db.createDatabase(process.env.KINETIQ_DATABASE_URL);
for (const [userId, apiKey] of [["mt37-owner", process.env.K1], ["mt37-other", process.env.K2]]) {
  await db.withUserContext(conn, { userId, role: "member" }, (tx) => db.saveSourceKey(tx, { userId, source: "garmin", apiKey }, key));
  const back = await db.withUserContext(conn, { userId, role: "member" }, (tx) => db.readSourceKey(tx, { userId, source: "garmin" }, key));
  console.log(userId, "đọc lại khớp:", back?.apiKey === apiKey, "status:", back?.status);
}
await pool.end();'
```

Mong đợi: hai dòng `… đọc lại khớp: true status: unverified` (không in key).

Terminal riêng cho máy chủ giả lập, chạy suốt kịch bản (dừng bằng Ctrl+C ở cuối):

```bash
GARMIN_FAKE_PORT=4659 \
GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="$K1,$K2" pnpm --filter @kinetiq/garmin-fake start 2>&1 | tee /tmp/kinetiq-mt37-fake.log
```

Dữ liệu spike chỉ có 16/10–14/11/2026: mọi ca dùng ngày trong khoảng này. `sync:once` và
`renormalize` build lại các gói phụ thuộc mỗi lần (vài giây); kéo 3 ngày mất khoảng 25 giây vì giãn
cách ≥ 2 giây giữa hai lời gọi Garmin.

## Các ca

### MT-37-01 `sync:once` với máy chủ giả lập ghi bản thô và bốn bảng

```bash
w sync:once -- --user mt37-owner --from 2026-11-10 --to 2026-11-12
```

Mong đợi (kết quả của agent phát triển):

```text
Nguồn garmin: http://127.0.0.1:4659
Đồng bộ mt37-owner từ 2026-11-10 tới 2026-11-12…
sync_runs <uuid>: succeeded
│ raw_payloads  │ 11     │
│ daily_metrics │ 3      │
│ sleeps        │ 3      │
│ hr_samples    │ 2012   │
│ activities    │ 4      │
exit=0
```

### MT-37-02 `raw_payloads` theo endpoint, `source = 'garmin'`, băm SHA-256

```bash
psql_admin -c "select endpoint, source, count(*), min(window_start), max(window_end),
  count(distinct payload_hash) as so_bam, bool_and(payload_hash ~ '^[0-9a-f]{64}$') as sha256
  from raw_payloads where user_id='mt37-owner' group by 1,2 order by 1"
psql_admin -c "select trigger, status, finished_at >= started_at as dung_thu_tu, error_message
  from sync_runs where user_id='mt37-owner'"
psql_admin -Atc "select (select count(*) from daily_metrics where raw_payload_id is null) +
  (select count(*) from sleeps where raw_payload_id is null) +
  (select count(*) from hr_samples where raw_payload_id is null) +
  (select count(*) from activities where raw_payload_id is null) as thieu_raw_payload_id"
```

Mong đợi: 5 dòng, mọi `source = garmin`, `sha256 = t`:

| endpoint | count | min | max |
|---|---|---|---|
| `activities-search` | 1 | 2026-11-10 | 2026-11-12 |
| `daily-summaries` | 1 | 2026-11-10 | 2026-11-12 |
| `heart-rate-daily` | 3 | 2026-11-10 | 2026-11-12 |
| `hrv-daily` | 3 | 2026-11-10 | 2026-11-12 |
| `sleep-daily` | 3 | 2026-11-10 | 2026-11-12 |

`sync_runs`: một dòng `manual | succeeded | t |` (error_message trống). `thieu_raw_payload_id = 0`.

### MT-37-03 Đồng bộ lại cùng khoảng không tạo dòng trùng

```bash
w sync:once -- --user mt37-owner --from 2026-11-10 --to 2026-11-12
psql_admin -Atc "select (select count(*) from raw_payloads where user_id='mt37-owner'),
  (select count(*) from hr_samples where user_id='mt37-owner'),
  (select count(*) from sync_runs where user_id='mt37-owner')"
```

Mong đợi: lệnh in lại cùng số dòng như MT-37-01, `exit=0`; truy vấn in `11|2012|2` (bản thô và mẫu nhịp
tim không tăng, `sync_runs` thêm một lần chạy).

### MT-37-04 `renormalize --compare` cho kết quả giống hệt, mã thoát 0

```bash
w renormalize -- --user mt37-owner --from 2026-11-10 --to 2026-11-12 --compare
```

Mong đợi: bảng có cột `đã xoá`, `đã ghi` (3, 3, 2012, 4), `băm trước` bằng `băm sau`, cột `giống`
là `có` ở cả bốn bảng; dòng `Giống hệt: chuẩn hoá lại cho cùng nội dung ở cả bốn bảng.`; `exit=0`.
Ghi lại bốn băm đầy đủ để dùng ở MT-37-05.

### MT-37-05 Sửa tay dòng chuẩn hoá rồi chuẩn hoá lại thì về đúng

```bash
psql_admin -c "update daily_metrics set steps = 1 where user_id='mt37-owner' and metric_date='2026-11-11'"
psql_admin -c "delete from hr_samples where user_id='mt37-owner'
  and ts = (select min(ts) from hr_samples where user_id='mt37-owner' and ts >= '2026-11-10T17:00Z')"
w renormalize -- --user mt37-owner --from 2026-11-10 --to 2026-11-12 --compare
w renormalize -- --user mt37-owner --from 2026-11-10 --to 2026-11-12 --compare
```

Mong đợi:

- Lần 1: `daily_metrics` và `hr_samples` có `giống = KHÁC`, `hr_samples` `đã xoá 2011`, `đã ghi 2012`;
  dòng `KHÁC ở: daily_metrics, hr_samples`; `exit=1`. Băm **sau** của bốn bảng bằng bốn băm đã ghi ở
  MT-37-04 (dữ liệu đã về đúng như bản thô).
- Lần 2: cả bốn bảng `có`, `exit=0`.

### MT-37-06 Người khác không thấy dòng nào của người đồng bộ

```bash
for t in raw_payloads daily_metrics sleeps hr_samples activities sync_runs; do
  echo "$t: $(as_user mt37-other "select count(*) from $t" | tail -1)"; done
w renormalize -- --user mt37-other --from 2026-11-10 --to 2026-11-12
psql_admin -Atc "select user_id, count(*) from hr_samples group by 1"
```

Mong đợi: sáu dòng `…: 0`; `renormalize` của `mt37-other` in `đã xoá 0`, `đã ghi 0` ở cả bốn bảng,
`exit=0`; dòng của `mt37-owner` không đổi (chỉ có `mt37-owner|…`, số mẫu như trước).

### MT-37-07 Ngày không có giấc ngủ chính lưu ngủ trưa vào `daily_metrics.nap_seconds`

```bash
w sync:once -- --user mt37-owner --from 2026-10-17 --to 2026-10-19
psql_admin -c "select metric_date, nap_seconds is not null as co_ngu_trua from daily_metrics
  where user_id='mt37-owner' and metric_date between '2026-10-17' and '2026-10-19' order by 1"
psql_admin -c "select sleep_date, nap_seconds is not null as co_ngu_trua from sleeps
  where user_id='mt37-owner' and sleep_date between '2026-10-17' and '2026-10-19' order by 1"
w renormalize -- --user mt37-owner --from 2026-10-17 --to 2026-10-19 --compare
```

Mong đợi: lệnh đồng bộ in `daily_metrics 3`, `sleeps 2`. `daily_metrics`: 17/10 `f`, 18/10 `t`, 19/10
`f`. `sleeps`: chỉ 17/10 và 19/10 (cả hai `t`), không có dòng 18/10 (đêm không đeo). Ngủ trưa không
được lưu hai nơi. `renormalize --compare` cho `exit=0`.

### MT-37-08 Lỗi có lời tiếng Việt trong `sync_runs.error_message`

```bash
w sync:once -- --user mt37-nokey --from 2026-11-10 --to 2026-11-12
curl -s -XPOST localhost:$FAKE_PORT/__fake/mode -d '{"mode":"rate-limit=1,retry-after=120"}'; echo
w sync:once -- --user mt37-other --from 2026-11-10 --to 2026-11-12
curl -s -XPOST localhost:$FAKE_PORT/__fake/mode -d '{"mode":"reset"}'; echo
psql_admin -c "select user_id, status, finished_at is not null as da_dong, error_message
  from sync_runs where status = 'failed' order by user_id"
w sync:once -- --user mt37-owner --from 2026-11-12 --to 2026-11-10
```

Mong đợi:

- `mt37-nokey`: `failed`, `Lỗi: Chưa kết nối Garmin. Hãy dán key Garmin ở mục Tôi → Garmin rồi thử lại.`, `exit=1`.
- `mt37-other` khi giả lập trả 429: `failed`, `Lỗi: Garmin đang giới hạn số lần gọi. Kinetiq sẽ thử lại
  sau khoảng 2 phút; …(RATE_LIMITED)`, `exit=1`; không có dòng `raw_payloads` nào của `mt37-other`.
- Truy vấn: hai dòng `failed`, `da_dong = t`, `error_message` là hai câu trên.
- Khoảng ngược: `Ngày bắt đầu phải không sau ngày kết thúc.`, `exit=1`, không tạo `sync_runs` mới.

### MT-37-09 Không lộ key, `payload_hash` khớp nội dung đã lưu

```bash
grep -c -e "$K1" -e "$K2" /tmp/kinetiq-mt37-fake.log /tmp/mt37.out
psql_admin -Atc "select count(*) from raw_payloads where payload::text like '%fake-key-%'
  or payload_hash like '%fake-key-%'"
psql_admin -Atc "select count(*) from sync_runs where error_message like '%fake-key-%'"
```

Mong đợi: mọi số đếm là `0`. Agent phát triển còn đối chiếu `payload_hash` với băm tính lại từ cột
`payload` đã lưu (JSON sắp khoá, SHA-256): 22/22 dòng khớp.

## Dọn dẹp

Ctrl+C máy chủ giả lập; `lsof -i :$FAKE_PORT -sTCP:LISTEN` không in gì. Xoá `apps/worker/.env` nếu không
dùng tiếp. Dữ liệu thử nằm trong database của luồng, không cần xoá.
