# Manual test #66: `recompute-scores` ghi bảng `scores` có `algo_version`, chạy hai lần cho cùng kết quả

Phạm vi: hàm thuần `scoreDay` và `recomputeScores` (`packages/scoring/src/score-day.ts`,
`recompute-scores.ts`), phần đọc ghi `apps/worker/src/scores/` (`loadScoreDataset`, `saveScores`,
`recomputeUserScores`), handler `recompute-scores`, xếp job 28 ngày khi hồ sơ nhịp tim đổi
(`apps/worker/src/sync/sync-user.ts`, `changed-days.ts`), lệnh dev `scores:recompute`, `scores:show`.
Báo cáo: [reports/be-recompute-report.md](../reports/be-recompute-report.md).

AC của story: **chạy hai lần cho cùng kết quả**. Quy tắc ghi: một ngày tối đa ba dòng (`recovery`, `sleep`,
`strain`) với `algo_version = 1.1.0`; nền HRV n < 7 hoặc thiếu HRV thì không có dòng `recovery`; không
có giấc ngủ chính thì không có dòng `sleep`; ngày không có mẫu nhịp tim lẫn buổi tập thì không có dòng
`strain`. `confidence` là `provisional` khi nền 7–13 ngày, còn lại `full`.

**Không gọi Garmin thật**: lệnh đồng bộ phải in `Nguồn garmin: http://127.0.0.1:4728`; thấy địa chỉ khác
thì dừng ngay. Evidence chỉ chứa số đếm, ngày, băm, điểm tổng hợp; không chép chuỗi số đo thô.

## Chuẩn bị

Lệnh viết cho **bash**, chạy ở gốc worktree. `pnpm install` đã xong; Postgres Docker `kinetiq-postgres`
cổng **5433**; `.env` gốc, `apps/api/.env`, `apps/worker/.env` trỏ database của lần chạy;
`apps/worker/.env` có `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:$FAKE_PORT`.

```bash
export DB=kinetiq_e3_recompute FAKE_PORT=4728
export EV=plans/261210-1640-51-e3-core-scores/evidence/66-recompute
export KA=fake-key-mt66-a-000000000000001 KB=fake-key-mt66-b-000000000000002   # key thử, không phải key Garmin
mkdir -p "$EV"
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate
pnpm build >/dev/null && pnpm --filter @kinetiq/worker queue:migrate
psql_admin() { docker exec -i kinetiq-postgres psql -U postgres -d $DB -X "$@"; }
# SQL dưới RLS như worker: role kinetiq_app, ngữ cảnh người dùng $1, câu lệnh ở stdin.
as_user() { { echo "begin; set local role kinetiq_app;";
  echo "select set_config('app.user_id','$1',true), set_config('app.role','member',true) \g /dev/null";
  cat; echo "rollback;"; } | psql_admin -At | grep -vxE 'BEGIN|SET|ROLLBACK|SAVEPOINT'; }
w() { pnpm --filter @kinetiq/worker "$@" 2>&1 | grep -v '^\$ \| build\|^\.\./\|Scope\|^$\|^> '; echo "exit=${PIPESTATUS[0]}"; }
# Băm toàn bộ dòng scores của một người, trừ updated_at (id, created_at giữ nguyên khi upsert).
scores_md5() { as_user "$1" <<'SQL'
select count(*)||'|'||md5(string_agg(concat_ws('|', id, score_date, kind, algo_version, value::text, confidence,
  components::text, created_at::text), E'\n' order by score_date, kind, algo_version)) from scores;
SQL
}
# Băm nội dung (bỏ id, created_at): dùng khi dòng bị xoá rồi ghi lại nên id mới.
scores_content_md5() { as_user "$1" <<'SQL'
select count(*)||'|'||md5(string_agg(concat_ws('|', score_date, kind, algo_version, value::text, confidence,
  components::text), E'\n' order by score_date, kind, algo_version)) from scores;
SQL
}
```

Hai người thử, hồ sơ có năm sinh (HRmax từ `heart-rate-zones` của dữ liệu spike), mỗi người một key thử:

```bash
psql_admin -c "insert into \"user\"(id,name,email,email_verified) values
  ('mt66-a','Nguyễn Thị Lan','mt66-a@kinetiq.test',true),
  ('mt66-b','Trần Minh Anh','mt66-b@kinetiq.test',true) on conflict do nothing"
psql_admin -c "insert into profiles(user_id,birth_year,sex) values ('mt66-a',1988,'female'),('mt66-b',1992,'male') on conflict do nothing"
for pair in "mt66-a:$KA" "mt66-b:$KB"; do
  U=${pair%%:*} K=${pair#*:} WORKER_PKG="$PWD/apps/worker/package.json" \
  node --env-file=apps/api/.env --input-type=module -e '
import { createRequire } from "node:module";
const db = await import(createRequire(process.env.WORKER_PKG).resolve("@kinetiq/db"));
const { db: conn, pool } = db.createDatabase(process.env.KINETIQ_DATABASE_URL);
const userId = process.env.U;
await db.withUserContext(conn, { userId, role: "member" }, (tx) =>
  db.saveSourceKey(tx, { userId, source: "garmin", apiKey: process.env.K }, db.loadEncryptionKey()));
await pool.end(); console.log("đã lưu key thử cho", userId);'
done
```

Terminal riêng cho máy chủ giả lập, chạy suốt kịch bản (dữ liệu spike chỉ đọc, không chép vào repo):

```bash
GARMIN_FAKE_PORT=$FAKE_PORT \
GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="$KA,$KB" pnpm --filter @kinetiq/garmin-fake start
```

Dữ liệu giả lập có 16/10–14/11/2026. Nạp lịch sử 28 ngày (4 khúc 7 ngày) mất vài phút.

## Các ca

### MT-66-01 Nạp lịch sử 28 ngày cho A: job `recompute-scores` được xếp, chưa có dòng `scores`

```bash
w backfill:run -- --user mt66-a --end-date 2026-11-14 | tee "$EV/MT-66-01.txt"
psql_admin -At -c "select 'job recompute-scores|'||count(*)||'|'||string_agg(distinct state::text, ',')
  from pgboss.job where name='recompute-scores' and data->>'userId'='mt66-a'" | tee -a "$EV/MT-66-01.txt"
as_user mt66-a <<<"select 'scores|'||count(*) from scores;" | tee -a "$EV/MT-66-01.txt"
```

Mong đợi: tiến độ `done 28/28`, nguồn `http://127.0.0.1:4728`; 4 job `recompute-scores` trạng thái
`created` (worker chưa chạy); `scores|0`; `exit=0`.

### MT-66-02 `scores:recompute` 28 ngày: dòng theo kind và `algo_version`

```bash
w scores:recompute -- --user mt66-a --from 2026-10-18 --to 2026-11-14 | tee "$EV/MT-66-02.txt"
as_user mt66-a <<'SQL' | tee -a "$EV/MT-66-02.txt"
select kind||'|'||algo_version||'|'||count(*)||'|'||coalesce(string_agg(distinct confidence, ','), '')
  from scores group by kind, algo_version order by kind;
select 'ngày đầu có recovery|'||min(score_date) from scores where kind = 'recovery';
select 'recovery theo confidence|'||string_agg(c, ', ') from (select confidence||' '||count(*) c
  from scores where kind='recovery' group by confidence order by confidence) t;
select 'value có phần lẻ|'||count(*) filter (where value <> trunc(value))||'/'||count(*) from scores;
SQL
```

Mong đợi: bảng in `ngay_tinh_lai 28`, `dong_ghi` = tổng số dòng, `dong_xoa 0`. `sleep` và `strain` mỗi
loại tối đa 28 dòng `full`; `recovery` ít hơn vì 7 ngày đầu nền HRV còn học (n < 7) nên không có dòng,
ngày đầu có `recovery` không sớm hơn 2026-10-25; `recovery` 7–13 ngày nền là `provisional`, từ 14 là
`full`; mọi dòng `algo_version = 1.1.0`; giá trị giữ số thực (đa số có phần lẻ).

### MT-66-03 `scores:show` một ngày: JSON đã che `user_id`, components đúng dạng

```bash
w scores:show -- --user mt66-a --date 2026-11-14 > /tmp/mt66-show.txt
grep -c '"user_id": "<đã che>"' /tmp/mt66-show.txt | sed 's/^/dòng che user_id: /' | tee "$EV/MT-66-03.txt"
grep -c 'mt66-a' /tmp/mt66-show.txt | sed 's/^/xuất hiện mã người dùng: /' | tee -a "$EV/MT-66-03.txt"
sed -n '/^{/,$p' /tmp/mt66-show.txt | node --input-type=module -e '
import { StoredRecoveryComponentsSchema as R, StoredSleepComponentsSchema as S, StoredStrainComponentsSchema as T }
  from "./packages/contracts/dist/index.js";
let s = ""; for await (const c of process.stdin) s += c;
const { rows } = JSON.parse(s.slice(0, s.lastIndexOf("}") + 1));
const schema = { recovery: R, sleep: S, strain: T };
for (const r of rows) console.log(`${r.kind}|${r.algo_version}|${r.confidence}|giá trị làm tròn ${r.kind === "strain" ? Math.round(r.value * 10) / 10 : Math.round(r.value)}|dạng hợp đồng ${schema[r.kind].strict().safeParse(r.components).success}|cờ ${r.components.flags.join(",") || "-"}`);' \
  | tee -a "$EV/MT-66-03.txt"
```

Mong đợi: `dòng che user_id: 3`, `xuất hiện mã người dùng: 0`; ba dòng `recovery`, `sleep`, `strain`
với `1.1.0`, `full`, `dạng hợp đồng true`.

### MT-66-04 Chạy lại lần hai: băm bảng `scores` giống hệt (AC)

```bash
scores_md5 mt66-a > /tmp/mt66-md5-1.txt
w scores:recompute -- --user mt66-a --from 2026-10-18 --to 2026-11-14 | grep -E 'ngay_tinh_lai|dong_ghi|dong_xoa|exit='
scores_md5 mt66-a > /tmp/mt66-md5-2.txt
{ echo "lần 1|$(cat /tmp/mt66-md5-1.txt)"; echo "lần 2|$(cat /tmp/mt66-md5-2.txt)";
  diff -q /tmp/mt66-md5-1.txt /tmp/mt66-md5-2.txt >/dev/null && echo "ĐẠT: hai lần cho cùng bảng scores" || echo "LỆCH"; } \
  | tee "$EV/MT-66-04.txt"
```

Mong đợi: lần chạy lại `dong_ghi` bằng lần đầu, `dong_xoa 0`; hai dòng `<số dòng>|<md5>` giống nhau;
`ĐẠT: hai lần cho cùng bảng scores`.

### MT-66-05 Tính lại một ngày cho cùng kết quả với tính lại cả khoảng

```bash
w scores:recompute -- --user mt66-a --from 2026-11-10 --to 2026-11-10 | grep -E 'ngay_tinh_lai|dong_ghi|exit='
scores_md5 mt66-a > /tmp/mt66-md5-3.txt
diff -q /tmp/mt66-md5-1.txt /tmp/mt66-md5-3.txt >/dev/null && echo "ĐẠT: tính riêng 10/11 không đổi bảng" | tee "$EV/MT-66-05.txt"
```

Mong đợi: `ngay_tinh_lai 1`, `dong_ghi 3`; băm không đổi (điểm một ngày chỉ phụ thuộc dữ liệu
`[D − 31, D + 1]`, không phụ thuộc khoảng được tính lại).

### MT-66-06 Ngày mất HRV: dòng `recovery` cùng `algo_version` bị xoá, phiên bản khác giữ nguyên

```bash
scores_content_md5 mt66-a > /tmp/mt66-c-1.txt
psql_admin -c "insert into scores(user_id,score_date,kind,value,algo_version,confidence,components)
  select user_id,score_date,kind,value,'1.0.9',confidence,components from scores
  where user_id='mt66-a' and score_date='2026-11-12' and kind='recovery'" >/dev/null
psql_admin -c "update daily_metrics set hrv_night_avg_ms = null where user_id='mt66-a' and metric_date='2026-11-12'" >/dev/null
w scores:recompute -- --user mt66-a --from 2026-11-12 --to 2026-11-12 | grep -E 'dong_ghi|dong_xoa|exit=' | tee "$EV/MT-66-06.txt"
as_user mt66-a <<<"select '12/11|'||string_agg(kind||' '||algo_version, ', ' order by kind, algo_version) from scores where score_date='2026-11-12';" \
  | tee -a "$EV/MT-66-06.txt"
# Trả lại dữ liệu gốc bằng chuẩn hoá lại từ bản thô, tính lại, xoá dòng phiên bản giả.
w renormalize -- --user mt66-a --from 2026-11-12 --to 2026-11-12 | grep -E 'exit='
w scores:recompute -- --user mt66-a --from 2026-11-12 --to 2026-11-12 | grep -E 'dong_ghi|exit='
psql_admin -c "delete from scores where user_id='mt66-a' and algo_version='1.0.9'" >/dev/null
scores_content_md5 mt66-a > /tmp/mt66-c-2.txt
diff -q /tmp/mt66-c-1.txt /tmp/mt66-c-2.txt >/dev/null && echo "ĐẠT: dữ liệu gốc trở lại cho cùng nội dung bảng" | tee -a "$EV/MT-66-06.txt"
```

Mong đợi: lần tính khi thiếu HRV `dong_ghi 2`, `dong_xoa 1`; ngày 12/11 còn `recovery 1.0.9, sleep 1.1.0,
strain 1.1.0` (dòng `recovery 1.1.0` bị xoá, dòng phiên bản khác giữ nguyên); sau khi chuẩn hoá lại và
tính lại, băm nội dung bằng trước ca (dòng `recovery` 12/11 có `id` mới nên so băm nội dung, không so
`scores_md5`).

### MT-66-07 Worker thật xử lý job `recompute-scores`

```bash
pnpm --filter @kinetiq/worker start > /tmp/mt66-worker.log 2>&1 &   # ghi PID: echo $!
# đợi mọi job của mt66-a completed
psql_admin -At -c "select state||'|'||count(*) from pgboss.job where name='recompute-scores'
  and data->>'userId'='mt66-a' group by state" | tee "$EV/MT-66-07.txt"
grep -E 'recompute-scores: job .* xong|"event":"scores.recompute"' /tmp/mt66-worker.log \
  | sed -E 's/"userId":"[^"]*"/"userId":"<đã che>"/' | tee -a "$EV/MT-66-07.txt"
scores_content_md5 mt66-a > /tmp/mt66-c-3.txt
diff -q /tmp/mt66-c-2.txt /tmp/mt66-c-3.txt >/dev/null && echo "ĐẠT: worker ghi cùng nội dung bảng như lệnh dev" | tee -a "$EV/MT-66-07.txt"
```

Mong đợi: 4 job `completed`; mỗi job một dòng log JSON `scores.recompute` (chỉ `userId`, `dates`, số đếm,
`algoVersion`, không có số đo) và một dòng `[worker] recompute-scores: job <id> xong N ngày, ghi M dòng,
xoá 0 dòng`; băm nội dung bằng sau MT-66-06 (job tính lại cùng ngày cho cùng dòng). Giữ worker chạy cho MT-66-08.

### MT-66-08 Hồ sơ nhịp tim đổi khi đồng bộ: job gồm 28 ngày gần nhất

Giả lập hồ sơ cũ khác bằng cách sửa HRmax đang lưu; lần đồng bộ sau ghi lại HRmax của Garmin nên hồ sơ
"đổi":

```bash
psql_admin -c "update source_hr_profiles set hr_max_used_bpm = hr_max_used_bpm - 3 where user_id='mt66-a'" >/dev/null
w sync:once -- --user mt66-a --from 2026-11-12 --to 2026-11-14 | grep -E 'Nguồn|succeeded|Ngày đổi|Không có ngày|Hồ sơ nhịp tim|Job recompute|exit=' \
  | tee "$EV/MT-66-08.txt"
psql_admin -At -c "select 'job mới|'||jsonb_array_length(data->'dates')||'|'||(data->'dates'->>0)||'..'||(data->'dates'->>-1)||'|'||state
  from pgboss.job where name='recompute-scores' and data->>'userId'='mt66-a' order by created_on desc limit 1" | tee -a "$EV/MT-66-08.txt"
w sync:once -- --user mt66-a --from 2026-11-12 --to 2026-11-14 | grep -E 'Hồ sơ nhịp tim|Không có ngày|Job recompute|exit=' | tee -a "$EV/MT-66-08.txt"
# đợi worker xử lý xong
psql_admin -At -c "select 'job recompute-scores của A|'||state||'|'||count(*) from pgboss.job
  where name='recompute-scores' and data->>'userId'='mt66-a' group by state" | tee -a "$EV/MT-66-08.txt"
```

Mong đợi: lần 1 in `Không có ngày nào có dữ liệu đổi.`, `Hồ sơ nhịp tim đổi: tính lại thêm 28 ngày gần nhất (N ngày trong job)` và `Job
recompute-scores: <id>`; job mới có 28 ngày kết thúc ở hôm nay giờ Việt Nam (cộng ngày dữ liệu đổi, nếu
có), worker xử lý tới `completed`. Lần 2 (hồ sơ không đổi) không in dòng hồ sơ và in `Không có ngày nào
đổi: không xếp recompute-scores.`; 5 job của A đều `completed`. Dừng worker bằng `kill <PID>` (SIGTERM).

### MT-66-09 Người A không thấy, không sửa được điểm của B (tầng DB)

```bash
w sync:once -- --user mt66-b --from 2026-11-12 --to 2026-11-14 | grep -E 'Nguồn|succeeded|exit='
w scores:recompute -- --user mt66-b --from 2026-11-12 --to 2026-11-14 | grep -E 'dong_ghi|exit='
{ echo "A đọc scores của B|$(as_user mt66-a <<<"select count(*) from scores where user_id='mt66-b';")"
  echo "B đọc scores của chính B (đối chứng)|$(as_user mt66-b <<<"select count(*) from scores where user_id='mt66-b';")"
  echo "A sửa điểm của B: $(as_user mt66-a <<<"update scores set value = 99 where user_id='mt66-b';")"
  echo "A xoá điểm của B: $(as_user mt66-a <<<"delete from scores where user_id='mt66-b';")"
  echo "A chèn dòng mang user_id B: $(as_user mt66-a 2>&1 <<<"insert into scores(user_id,score_date,kind,value,algo_version,confidence) values ('mt66-b','2026-11-14','sleep',50,'1.1.0','full');" | grep -o 'row-level security' | head -1)"
  echo "scores:show của A ngày 13/11 số dòng|$(w scores:show -- --user mt66-a --date 2026-11-13 | grep -c '"kind"')"
} | tee "$EV/MT-66-09.txt"
```

Mong đợi: `A đọc scores của B|0`, `B đọc … |<số dòng > 0>`, `A sửa điểm của B: UPDATE 0`, `A xoá điểm của
B: DELETE 0`, `A chèn dòng mang user_id B: row-level security`; `scores:show` của A ngày 13/11 chỉ có các
dòng của A (≤ 3).

## Dọn dẹp

```bash
psql_admin -c "delete from \"user\" where id in ('mt66-a','mt66-b')"   # cascade mọi bảng cá nhân
psql_admin -c "delete from pgboss.job where data->>'userId' in ('mt66-a','mt66-b')"
```

Dừng worker và máy chủ giả lập theo PID; `lsof -i :$FAKE_PORT` trống.

## Kết quả lần chạy của agent phát triển

Chạy 11/12/2026 trên `kinetiq_e3_recompute`, máy chủ giả lập cổng 4728, dữ liệu spike. Evidence:
[evidence/66-recompute/](../evidence/66-recompute/). Tóm tắt trong
[reports/be-recompute-report.md](../reports/be-recompute-report.md#manual-test).

| Ca | Kết quả | Ghi chú |
|----|---------|---------|
| MT-66-01 | đạt | 28/28 ngày, 4 khúc, 4 job `created`, `scores` 0 dòng |
| MT-66-02 | đạt | 28 ngày, 65 dòng: recovery 15 (provisional 7, full 8, ngày đầu 26/10), sleep 22, strain 28; 56/65 có phần lẻ |
| MT-66-03 | đạt | 14/11: ba dòng `1.1.0` `full`, đúng dạng `Stored*ComponentsSchema`; `user_id` đã che |
| MT-66-04 | đạt | hai lần cùng `65|a7bd9491…`, lần hai `dong_xoa 0` |
| MT-66-05 | đạt | tính riêng 10/11 (3 dòng) không đổi băm |
| MT-66-06 | đạt | thiếu HRV: ghi 2, xoá 1; dòng `1.0.9` giữ; trả dữ liệu gốc thì nội dung trở lại |
| MT-66-07 | đạt | 4 job `completed`, mỗi job một dòng log; nội dung bảng không đổi |
| MT-66-08 | đạt | job 28 ngày 14/11–11/12; lần hai không xếp job; 5 job `completed` |
| MT-66-09 | đạt | A đọc 0/6 dòng B, UPDATE 0, DELETE 0, INSERT bị RLS chặn |
