# Manual test #38: đồng bộ lại không sinh trùng dòng (BE)

Story: #38 "[BE] Đồng bộ lại không sinh trùng dòng". AC: chạy cùng cửa sổ hai lần, số dòng không đổi.
Phạm vi: `syncUser` (upsert theo khoá chống trùng của 0002), `upsertRawPayloads` (băm trùng chỉ cập nhật
`fetched_at`), lệnh `sync:verify-idempotent`.

Agent phát triển chạy thử 08/12/2026 trên nhánh `feat/e2-be-history`, database `kinetiq_e2_history`,
máy chủ giả lập cổng 4641: MT-38-01, MT-38-02, MT-38-04 **đạt**, MT-38-03 kiểm độ nhạy bằng cách khác (ghi trong ca), MT-38-05 **đạt** (đầu ra ghi ở từng ca). Agent QA chạy lại với
cổng của mình và lưu evidence vào `evidence/38/MT-38-NN.txt` (lệnh và đầu ra). **Không gọi Garmin thật**:
mọi lệnh phải in `Nguồn garmin: http://127.0.0.1:<cổng giả lập>` trước khi đồng bộ; thấy địa chỉ khác thì
dừng ngay. Evidence không chép số đo sức khoẻ: chỉ số dòng, băm, trạng thái.

## Chuẩn bị

Lệnh viết cho **bash**. Gốc worktree, `pnpm install` đã xong, Postgres Docker `kinetiq-postgres` cổng
**5433**; `.env` gốc, `apps/api/.env`, `apps/worker/.env` trỏ database của luồng QA (`kinetiq_e2_qa`);
`apps/worker/.env` có `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:$FAKE_PORT` (bỏ trống là gọi Garmin
thật: cấm). Cổng giả lập QA **4659** (luồng phát triển: 4641).

```bash
export DB=kinetiq_e2_qa FAKE_PORT=4659 EV=plans/261208-2208-29-e2-garmin-sync/evidence/38
export K1=fake-key-mt38-owner-000000000000001          # key thử của giả lập, không phải key Garmin
mkdir -p "$EV"
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate   # có 0008
pnpm --filter @kinetiq/worker queue:migrate
psql_admin() { docker exec -i kinetiq-postgres psql -U postgres -d $DB -X "$@"; }
# Đếm dưới RLS như worker: role kinetiq_app, ngữ cảnh người dùng $1
counts() { psql_admin -At <<SQL
begin; set local role kinetiq_app;
select set_config('app.user_id','$1',true), set_config('app.role','member',true) \g /dev/null
select 'raw_payloads|'||count(*) from raw_payloads union all select 'daily_metrics|'||count(*) from daily_metrics
union all select 'sleeps|'||count(*) from sleeps union all select 'hr_samples|'||count(*) from hr_samples
union all select 'activities|'||count(*) from activities union all select 'sync_runs|'||count(*) from sync_runs;
rollback;
SQL
}
w() { pnpm --filter @kinetiq/worker "$@" 2>&1 | grep -v '^\$ \| build\|^\.\./\|Scope'; echo "exit=${PIPESTATUS[0]}"; }
```

Người thử và key thử (bảng `user` không bật RLS; key lưu mã hoá bằng `saveSourceKey`):

```bash
psql_admin -c "insert into \"user\"(id,name,email,email_verified) values
  ('mt38-owner','Phạm Thu Trang','mt38-owner@kinetiq.test',true),
  ('mt38-other','Đỗ Quang Huy','mt38-other@kinetiq.test',true) on conflict do nothing"
pnpm build >/dev/null
WORKER_PKG="$PWD/apps/worker/package.json" node --env-file=apps/api/.env --input-type=module -e '
import { createRequire } from "node:module";
const db = await import(createRequire(process.env.WORKER_PKG).resolve("@kinetiq/db"));
const { db: conn, pool } = db.createDatabase(process.env.KINETIQ_DATABASE_URL);
const userId = "mt38-owner";
await db.withUserContext(conn, { userId, role: "member" }, (tx) =>
  db.saveSourceKey(tx, { userId, source: "garmin", apiKey: process.env.K1 }, db.loadEncryptionKey()));
await pool.end(); console.log("đã lưu key thử cho", userId);'
```

Terminal riêng cho máy chủ giả lập, chạy suốt kịch bản:

```bash
GARMIN_FAKE_PORT=$FAKE_PORT \
GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="$K1" pnpm --filter @kinetiq/garmin-fake start
```

Dữ liệu giả lập chỉ có 16/10–14/11/2026. Kéo 3 ngày mất khoảng 25 giây (giãn cách ≥ 2 giây mỗi lời gọi),
lệnh `sync:verify-idempotent` chạy hai lần nên khoảng 50 giây.

## Các ca

### MT-38-01 Cùng cửa sổ hai lần: số dòng sáu bảng không đổi, `sync_runs` thêm đúng một dòng mỗi lần

```bash
w sync:verify-idempotent -- --user mt38-owner --from 2026-11-10 --to 2026-11-12 | tee "$EV/MT-38-01.txt"
```

Mong đợi (kết quả của agent phát triển, người chưa có dữ liệu):

```text
Nguồn garmin: http://127.0.0.1:4659
Đồng bộ mt38-owner từ 2026-11-10 tới 2026-11-12 hai lần…
Lần 1: sync_runs <uuid> succeeded
Lần 2: sync_runs <uuid> succeeded
│ (index)       │ trước │ sau lần 1 │ sau lần 2 │ chênh (2 − 1) │ kết quả │
│ raw_payloads  │ 0     │ 11        │ 11        │ 0             │ 'đạt'   │
│ daily_metrics │ 0     │ 3         │ 3         │ 0             │ 'đạt'   │
│ sleeps        │ 0     │ 3         │ 3         │ 0             │ 'đạt'   │
│ hr_samples    │ 0     │ 2012      │ 2012      │ 0             │ 'đạt'   │
│ activities    │ 0     │ 4         │ 4         │ 0             │ 'đạt'   │
│ sync_runs     │ 0     │ 1         │ 2         │ 1             │ 'đạt'   │
raw_payloads trong cửa sổ: 11 dòng; 11 dòng băm trùng chỉ đổi fetched_at, 0 dòng băm khác (nguồn trả nội dung mới)
ĐẠT: đồng bộ lại cùng cửa sổ không sinh dòng trùng; sync_runs thêm đúng một dòng mỗi lần.
exit=0
```

### MT-38-02 Bản thô băm trùng: chỉ `fetched_at` đổi (SQL độc lập với lệnh)

```bash
snap() { psql_admin -At -c "select endpoint, window_start, id, payload_hash, updated_at, fetched_at
  from raw_payloads where user_id='mt38-owner' and window_start between '2026-11-10' and '2026-11-12'
  order by endpoint, window_start"; }
snap > /tmp/mt38-a.txt
w sync:once -- --user mt38-owner --from 2026-11-10 --to 2026-11-12 | tail -2
snap > /tmp/mt38-b.txt
paste -d'\n' /tmp/mt38-a.txt /tmp/mt38-b.txt | awk -F'|' 'NR%2{a=$0; split($0,x,"|"); next}
  {split($0,y,"|"); print x[1]"|"x[2]" id="(x[3]==y[3]?"giữ":"ĐỔI")" hash="(x[4]==y[4]?"giữ":"ĐỔI")" updated_at="(x[5]==y[5]?"giữ":"ĐỔI")" fetched_at="(y[6]>x[6]?"mới hơn":"KHÔNG ĐỔI")}' \
  | tee "$EV/MT-38-02.txt"
```

Mong đợi: 11 dòng, mỗi dòng `id=giữ hash=giữ updated_at=giữ fetched_at=mới hơn`; `exit=0`.

### MT-38-03 Độ nhạy của lệnh: số dòng đổi thì mã thoát 1

Chèn tay một dòng `hr_samples` giữa hai lần chạy là không làm được trong một lệnh, nên ca này kiểm độ
nhạy bằng cách đếm độc lập: chạy lại MT-38-01 rồi so với `counts`:

```bash
counts mt38-owner > /tmp/mt38-c1.txt
w sync:verify-idempotent -- --user mt38-owner --from 2026-11-10 --to 2026-11-12 | tail -3
counts mt38-owner > /tmp/mt38-c2.txt
diff /tmp/mt38-c1.txt /tmp/mt38-c2.txt | tee "$EV/MT-38-03.txt"
```

Mong đợi: lệnh in `ĐẠT`, `exit=0`; `diff` chỉ khác dòng `sync_runs` (tăng 2), năm bảng còn lại giống
hệt. Agent phát triển đã kiểm thêm độ nhạy bằng cách tạm bỏ điều kiện băm trùng trong
`upsertRawPayloads` (để `updated_at` luôn đổi): lệnh in `KHÁC <endpoint>|<ngày>: băm trùng mà updated_at
đổi` cho 11 dòng, `KHÔNG ĐẠT: raw_payloads (id, băm, fetched_at)`, mã thoát 1; đã hoàn nguyên mã.

### MT-38-04 Cửa sổ chồng lấn không nhân đôi dòng chuẩn hoá

```bash
w sync:once -- --user mt38-owner --from 2026-11-09 --to 2026-11-13 | tail -8
counts mt38-owner | tee "$EV/MT-38-04.txt"
psql_admin -At -c "select 'trùng ts', count(*) from (select ts from hr_samples where user_id='mt38-owner'
  group by ts having count(*) > 1) t union all select 'trùng ngày', count(*) from (select metric_date from daily_metrics
  where user_id='mt38-owner' group by metric_date having count(*) > 1) d" | tee -a "$EV/MT-38-04.txt"
```

Mong đợi: `daily_metrics`, `sleeps`, `hr_samples` tăng đúng phần của ngày mới (09/11 và 13/11),
không có `ts` trùng hay ngày trùng (`trùng ts|0`, `trùng ngày|0`). `raw_payloads` tăng 8: payload theo
ngày (`sleep-daily`, `hrv-daily`, `heart-rate-daily`) thêm 2 ngày × 3 = 6; `daily-summaries` và
`activities-search` là một payload cho cả cửa sổ với khoá `(endpoint, window_start)`, nên cửa sổ bắt
đầu ngày khác là dòng thô khác (+2, đúng thiết kế #37: chuẩn hoá lấy payload `fetched_at` mới nhất).
Payload theo ngày của 10–12/11 không thêm dòng.

Kết quả agent phát triển (sau MT-38-01, MT-38-02): raw 11 → 19, daily_metrics 3 → 5, sleeps 3 → 4,
hr_samples 2012 → 3342, activities 4 → 4, sync_runs +1; `trùng ts|0`, `trùng ngày|0`.

### MT-38-05 Lỗi: khoảng ngày sai và người chưa kết nối

```bash
w sync:verify-idempotent -- --user mt38-owner --from 2026-11-12 --to 2026-11-10 | tee "$EV/MT-38-05.txt"
w sync:verify-idempotent -- --user mt38-other --from 2026-11-10 --to 2026-11-12 | tee -a "$EV/MT-38-05.txt"
```

Mong đợi: lần 1 `Ngày bắt đầu phải không sau ngày kết thúc.`, `exit=1`, không tạo `sync_runs`; lần 2
`Lần 1: sync_runs <uuid> failed`, `Lỗi: Chưa kết nối Garmin. Hãy dán key Garmin ở mục Tôi → Garmin rồi
thử lại.`, `exit=1`. Đầu ra không chứa key hay mật khẩu database:
`grep -c "$K1" "$EV"/MT-38-0*.txt` in 0 ở mọi tệp.

## Dọn dẹp

Dừng máy chủ giả lập (Ctrl+C); `lsof -i :$FAKE_PORT -sTCP:LISTEN` không in gì.
