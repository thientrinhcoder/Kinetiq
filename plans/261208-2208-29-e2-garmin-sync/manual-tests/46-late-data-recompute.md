# Manual test #46: dữ liệu về muộn kích hoạt tính lại ngày cũ (BE)

Story: #46 "[BE] Dữ liệu về muộn kích hoạt tính lại ngày cũ". AC: payload mới của ngày đã qua làm điểm
ngày đó cập nhật. Phạm vi: `syncUser` (so chuẩn hoá trước và sau, thay dòng chuẩn hoá của khoảng, xếp
`recompute-scores` trong transaction), `changedPhysiologicalDays`, handler `recompute-scores` gọi
`recomputeScores` của `@kinetiq/scoring` (công thức điểm là việc của E3: hàm hiện ghi log có cấu trúc các
ngày nhận được và trả số ngày), chế độ `late-hr`, `drop-activity` của máy chủ giả lập.

Agent phát triển chạy toàn bộ ca ngày 08/12/2026 trên nhánh `feat/e2-be-late-data`, database
`kinetiq_e2_late`, máy chủ giả lập cổng 4646: **mọi ca đạt**, evidence ở
[`evidence/46/`](../evidence/46/) (`MT-46-NN.txt` lệnh và đầu ra, `MT-46-NN.json` request/response của
trang quản trị máy chủ giả lập). Agent QA chạy lại với database và cổng của mình. **Không gọi Garmin
thật**: mọi lệnh phải in `Nguồn garmin: http://127.0.0.1:<cổng giả lập>`; thấy địa chỉ khác thì dừng.
Evidence không chép số đo sức khoẻ: chỉ số dòng, ngày, id.

"Hôm nay" giả định là ngày cuối của cửa sổ (dữ liệu giả lập chỉ có 16/10–14/11/2026), nên cửa sổ đồng
bộ thường 3 ngày là 10–12/11 và "hôm kia" là **10/11/2026**.

## Chuẩn bị

Lệnh viết cho **bash**, ở gốc worktree; `pnpm install` đã xong; Postgres Docker `kinetiq-postgres` cổng
**5433** (không dùng 5432). `.env` gốc, `apps/worker/.env` trỏ database của luồng; `apps/worker/.env` có
`GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:$FAKE_PORT`.

```bash
export DB=kinetiq_e2_late FAKE_PORT=4646 EV=plans/261208-2208-29-e2-garmin-sync/evidence/46
export K1=fake-key-mt46-owner-000000000000001 K2=fake-key-mt46-other-000000000000002   # key thử, không phải key Garmin
mkdir -p "$EV"
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate      # 0000–0008
pnpm --filter "@kinetiq/worker^..." build && pnpm --filter @kinetiq/worker queue:migrate
psql_admin() { docker exec -i kinetiq-postgres psql -U postgres -d $DB -X "$@"; }
counts() { psql_admin -At <<SQL
begin; set local role kinetiq_app;
select set_config('app.user_id','$1',true), set_config('app.role','member',true) \g /dev/null
select 'raw_payloads|'||count(*) from raw_payloads union all select 'daily_metrics|'||count(*) from daily_metrics
union all select 'sleeps|'||count(*) from sleeps union all select 'hr_samples|'||count(*) from hr_samples
union all select 'activities|'||count(*) from activities union all select 'sync_runs|'||count(*) from sync_runs;
rollback;
SQL
}
jobs() { psql_admin -At -c "select id, state, data->>'userId', data->'dates', singleton_key
  from pgboss.job where name='recompute-scores' and data->>'userId'='$1' order by created_on"; }
w() { pnpm --filter @kinetiq/worker "$@" 2>&1 | grep -v '^\$ \| build\|^\.\./\|Scope'; echo "exit=${PIPESTATUS[0]}"; }
fake_mode() { curl -s -XPOST localhost:$FAKE_PORT/__fake/mode -H 'Content-Type: application/json' -d "{\"mode\":\"$1\"}"; echo; }
```

Hai người thử `mt46-owner` (Nguyễn Minh Châu), `mt46-other` (Trần Gia Bảo) và key thử lưu mã hoá: làm như
phần chuẩn bị của [MT-38](./38-idempotent-resync.md) với id và key ở trên.

Máy chủ giả lập (terminal riêng, ghi PID để dừng khi xong):

```bash
GARMIN_FAKE_PORT=$FAKE_PORT \
GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="$K1,$K2" node tools/garmin-fake/src/main.ts
```

Chế độ dữ liệu mới của máy chủ giả lập (README `tools/garmin-fake`): `late-hr=YYYY-MM-DD` đổi nhịp tim
nửa sau ngày (khoảng 12:00–24:00) của đúng ngày đó; `drop-activity=YYYY-MM-DD` bỏ mọi buổi tập của ngày
đó. Đặt chế độ mới thay chế độ cũ; `reset` về bản spike.

Mỗi lần kéo 3 ngày mất khoảng 25 giây (giãn cách ≥ 2 giây mỗi lời gọi).

## Các ca

### MT-46-01 Đồng bộ lần đầu: có job recompute cho các ngày

```bash
counts mt46-owner; jobs mt46-owner
w sync:once -- --user mt46-owner --from 2026-11-10 --to 2026-11-12
counts mt46-owner; jobs mt46-owner
```

Mong đợi: trước 0 dòng, 0 job. Lệnh in `raw_payloads_changed 11`, `Ngày đổi (4): 2026-11-09, 2026-11-10,
2026-11-11, 2026-11-12` (09/11 vì mẫu nhịp tim sáng 10/11 trước giờ dậy và giờ dậy 10/11 thuộc ngày sinh
lý 09/11) và `Job recompute-scores: <id>`. Đúng 1 job `created`, `dates` như trên, `singleton_key =
mt46-owner:<run>`, id bằng `jobIdFromKey('recompute-scores', 'mt46-owner:<run>')`.
Kết quả: **đạt** (raw 11, daily_metrics 3, sleeps 3, hr_samples 2012, activities 4; id khớp).

### MT-46-02 Đồng bộ lại không đổi: không job mới

```bash
w sync:once -- --user mt46-owner --from 2026-11-10 --to 2026-11-12
counts mt46-owner; jobs mt46-owner
psql_admin -At -c "select count(*) filter (where updated_at = fetched_at), count(*) from raw_payloads where user_id='mt46-owner'"
```

Mong đợi: `raw_payloads_changed 0`, `Không có ngày nào đổi: không xếp recompute-scores.`; năm bảng dữ
liệu giữ số dòng (quyết định của #38), `sync_runs` thêm 1; vẫn đúng 1 job; 0/11 bản thô đổi ở lần này.
Kết quả: **đạt**.

### MT-46-03 Máy chủ giả đổi payload của hôm kia: đúng một job với đúng ngày hôm kia

```bash
fake_mode "late-hr=2026-11-10"
w sync:once -- --user mt46-owner --from 2026-11-10 --to 2026-11-12
psql_admin -At -c "select endpoint, window_start from raw_payloads where user_id='mt46-owner' and updated_at = fetched_at"
counts mt46-owner; jobs mt46-owner
```

Mong đợi: `raw_payloads_changed 1` (chỉ `heart-rate-daily|2026-11-10`), `Ngày đổi (1): 2026-11-10`; số
dòng không đổi; thêm đúng 1 job, `dates = ["2026-11-10"]` (mẫu đổi ở buổi chiều, sau giờ dậy, nên không
chạm ngày lân cận). Kết quả: **đạt**.

### MT-46-04 Buổi tập của hôm kia bị xoá trên Garmin: dòng bị xoá, job đúng ngày

```bash
fake_mode "late-hr=2026-11-10,drop-activity=2026-11-10"     # giữ nhịp tim như MT-46-03
w sync:once -- --user mt46-owner --from 2026-11-10 --to 2026-11-12
psql_admin -At -c "select to_char(start_at at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD'), count(*) from activities where user_id='mt46-owner' group by 1 order by 1"
jobs mt46-owner | tail -1
```

Mong đợi: activities theo ngày trước `2026-11-10|3`, `2026-11-12|1`; sau chỉ `2026-11-12|1` (đồng bộ
thay đúng dòng của khoảng, không cần `renormalize`); `Ngày đổi (1): 2026-11-10`, job mới `["2026-11-10"]`.
Kết quả: **đạt**.

### MT-46-05 Garmin trả lại bản gốc: dòng trở lại, job đúng ngày

```bash
fake_mode reset
w sync:once -- --user mt46-owner --from 2026-11-10 --to 2026-11-12
```

Mong đợi: `raw_payloads_changed 2` (nhịp tim và tìm hoạt động), activities lại `2026-11-10|3`,
`2026-11-12|1`, `Ngày đổi (1): 2026-11-10`, job mới `["2026-11-10"]`. Kết quả: **đạt**.

### MT-46-06 Cửa sổ trượt sang hôm sau: ngày chung không vào job

```bash
w sync:once -- --user mt46-owner --from 2026-11-11 --to 2026-11-13
```

Mong đợi: bản thô mới của cửa sổ 11–13/11 (`raw_payloads_changed 5`: `daily-summaries`,
`activities-search` cửa sổ mới, ba endpoint theo ngày của 13/11) nhưng ngày 11/11 không đổi nội dung nên
không vào job: `Ngày đổi (2): 2026-11-12, 2026-11-13` (12/11 vì mẫu sáng 13/11 trước giờ dậy và giờ dậy
13/11 thuộc ngày sinh lý 12/11). Kết quả: **đạt**.

### MT-46-07 Buổi tập qua nửa đêm bị xoá: job gồm cả ngày lân cận

```bash
w sync:once -- --user mt46-owner --from 2026-11-04 --to 2026-11-06     # nền
fake_mode "drop-activity=2026-11-05"
w sync:once -- --user mt46-owner --from 2026-11-04 --to 2026-11-06
fake_mode reset
```

Dữ liệu: buổi tập duy nhất của cửa sổ bắt đầu tối 05/11 và kết thúc sáng 06/11; ngày 06/11 không có
giấc ngủ chính nên ranh giới là 04:00. Mong đợi: lần 2 tìm hoạt động trả `[]` (payload rỗng vẫn được lưu
để thay bản cũ), `activities` của cửa sổ còn 0, `Ngày đổi (2): 2026-11-05, 2026-11-06`, job mới
`["2026-11-05", "2026-11-06"]`. Kết quả: **đạt**.

### MT-46-08 Handler chạy và ghi log ngày nhận được

```bash
pnpm --filter @kinetiq/worker start      # terminal riêng, ghi PID; đợi mọi job recompute của mt46-owner completed
jobs mt46-owner
```

Mong đợi: log worker có một dòng JSON `{"event":"scores.recompute","userId":"mt46-owner","dates":[…],
"recomputedDays":N,"scoring":"pending"}` cho mỗi job, `dates` đúng như job, rồi `[worker]
recompute-scores: job <id> xong N ngày`; mọi job ở `completed`. Kết quả: **đạt** (7 job của MT-46-01…07
`completed`, mỗi job một dòng log với đúng `dates` của job).

### MT-46-09 Dữ liệu job sai: không nuốt lỗi

Với worker đang chạy, gửi hai job sai bằng `boss.send('recompute-scores', …)` (`dates: ["2026-11-1"]` và
`dates: []`). Mong đợi: log `[worker] recompute-scores: job <id> lỗi: Ngày "2026-11-1" của job tính lại
điểm phải có dạng YYYY-MM-DD` và `… cần ít nhất một ngày`; hai job ở `retry` (rồi `failed` sau 3 lần thử)
với `output` chứa lời lỗi. Gửi job tay phải kèm `singletonKey` riêng: hàng đợi có policy `short`, mọi job
không có khoá dùng chung khoá rỗng nên job thứ hai bị bỏ khi job đầu còn chờ. Kết quả: **đạt** (cả hai
`failed`, `retry_count` 3, lời lỗi tiếng Việt ở log và `output`).

### MT-46-10 Nạp lịch sử qua worker (trigger backfill)

Với worker đang chạy, `enqueueHistoryBackfill(boss, { userId: "mt46-other", source: "garmin", endDate:
"2026-11-14" })`. Mong đợi: tiến độ `done 28/28`, 4 dòng `sync_runs` trigger `backfill`, 4 job
`recompute-scores` (một job mỗi khúc, id theo run của khúc), mỗi job gồm các ngày của khúc (và ngày sinh
lý liền trước khúc khi mẫu sáng ngày đầu khúc trước giờ dậy), mọi job `completed` với dòng log
`scores.recompute`. Dừng worker bằng SIGTERM theo PID. Kết quả: **đạt** (cửa sổ 18/10–14/11, 4 khúc
`succeeded`, 4 job: 18–24/10, 24–31/10, 01–07/11, 07–14/11, đều `completed`).

## Dọn

Dừng worker và máy chủ giả lập theo PID; `lsof -i :$FAKE_PORT` trống.
