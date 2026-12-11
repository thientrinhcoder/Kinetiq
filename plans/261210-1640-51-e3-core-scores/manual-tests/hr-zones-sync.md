# Manual test: đồng bộ HRmax và vùng nhịp tim từ `heart-rate-zones`

Phạm vi: endpoint tĩnh `heart-rate-zones` (`/biometric-service/heartRateZones/v2`) trong nhóm đồng bộ
(`packages/sources/src/garmin/endpoints.ts`), bản thô vào `raw_payloads`, chuẩn hoá
`normalizeGarminHrProfile`, bảng `source_hr_profiles` (migration `0010_source_hr_profiles.sql`, RLS),
upsert `replaceHrProfile` và hàm đọc `readHrProfile` (`apps/worker/src/sync/normalized-store.ts`). Quyết
định: HRmax và vùng nhịp tim cho Strain lấy từ endpoint này (Spec §3, §6.1; chủ dự án, 11/12/2026). Báo cáo:
[reports/be-hrzones-report.md](../reports/be-hrzones-report.md).

**Không gọi Garmin thật**: mọi lần đồng bộ phải in `Nguồn garmin: http://127.0.0.1:<cổng giả lập>`; thấy
địa chỉ khác thì dừng ngay. Evidence không chép số đo sức khoẻ (HRmax, mốc vùng): chỉ số dòng, id, trạng
thái và kết quả so sánh `khớp`/`lệch`.

## Chuẩn bị

Lệnh viết cho **bash**, chạy ở gốc worktree. `pnpm install` đã xong; Postgres Docker `kinetiq-postgres`
cổng **5433**; `.env` gốc, `apps/api/.env`, `apps/worker/.env` trỏ database của lần chạy;
`apps/worker/.env` có `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:$FAKE_PORT`.

```bash
export DB=kinetiq_e3_hrzones FAKE_PORT=4729
export EV=plans/261210-1640-51-e3-core-scores/evidence/hr-zones
export KA=fake-key-hrz-a-0000000000000001 KB=fake-key-hrz-b-0000000000000002   # key thử, không phải key Garmin
mkdir -p "$EV"
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate   # có 0010
pnpm build >/dev/null && pnpm --filter @kinetiq/worker queue:migrate
psql_admin() { docker exec -i kinetiq-postgres psql -U postgres -d $DB -X "$@"; }
# Chạy SQL dưới RLS như worker: role kinetiq_app, ngữ cảnh người dùng $1, câu lệnh ở stdin.
as_user() { { echo "begin; set local role kinetiq_app;";
  echo "select set_config('app.user_id','$1',true), set_config('app.role','member',true) \g /dev/null";
  cat; echo "rollback;"; } | psql_admin -At | grep -vxE 'BEGIN|SET|ROLLBACK|SAVEPOINT'; }
w() { pnpm --filter @kinetiq/worker "$@" 2>&1 | grep -v '^\$ \| build\|^\.\./\|Scope\|^$'; echo "exit=${PIPESTATUS[0]}"; }
```

Hai người thử, mỗi người một key thử (bảng `user` không bật RLS; key lưu mã hoá bằng `saveSourceKey`):

```bash
psql_admin -c "insert into \"user\"(id,name,email,email_verified) values
  ('mthrz-a','Nguyễn Thị Lan','mthrz-a@kinetiq.test',true),
  ('mthrz-b','Trần Minh Anh','mthrz-b@kinetiq.test',true) on conflict do nothing"
for pair in "mthrz-a:$KA" "mthrz-b:$KB"; do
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

Dữ liệu giả lập có 16/10–14/11/2026; mỗi lần kéo 3 ngày mất khoảng 30 giây (giãn cách ≥ 2 giây mỗi lời gọi).

## Các ca

### MT-HRZ-01 Đồng bộ lần đầu: một bản thô `heart-rate-zones`, một dòng `source_hr_profiles`, gọi endpoint đúng một lần

```bash
curl -s -XDELETE localhost:$FAKE_PORT/__fake/requests >/dev/null
w sync:once -- --user mthrz-a --from 2026-11-12 --to 2026-11-14 | tee "$EV/MT-HRZ-01.txt"
curl -s localhost:$FAKE_PORT/__fake/requests | grep -o 'heartRateZones/v2' | wc -l | sed 's/^ */lời gọi heartRateZones: /' | tee -a "$EV/MT-HRZ-01.txt"
as_user mthrz-a <<'SQL' | tee -a "$EV/MT-HRZ-01.txt"
select 'raw heart-rate-zones|'||count(*)||'|window='||string_agg(window_start||'..'||window_end, ',')
  from raw_payloads where endpoint = 'heart-rate-zones';
select 'source_hr_profiles|'||count(*) from source_hr_profiles;
select 'window = hôm nay giờ VN|'||bool_and(window_start = (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  from raw_payloads where endpoint = 'heart-rate-zones';
SQL
```

Mong đợi: `Nguồn garmin: http://127.0.0.1:4729`, `sync_runs <uuid>: succeeded`, bảng đếm có
`source_hr_profiles │ 1`; `lời gọi heartRateZones: 1` (một lần cho cả cửa sổ 3 ngày, không theo ngày);
`raw heart-rate-zones|1|window=<hôm nay>..<hôm nay>`; `source_hr_profiles|1`; `window = hôm nay giờ VN|true`;
`exit=0`.

### MT-HRZ-02 Cột khớp bộ `DEFAULT` của bản thô (quy tắc chọn bộ)

So từng cột với phần tử `sport = 'DEFAULT'` của payload ngay trong SQL, chỉ in kết quả so sánh:

```bash
as_user mthrz-a <<'SQL' | tee "$EV/MT-HRZ-02.txt"
with d as (
  select r.id, e from raw_payloads r, jsonb_array_elements(r.payload) e
  where r.endpoint = 'heart-rate-zones' and e->>'sport' = 'DEFAULT')
select 'số bộ vùng trong payload|'||(select jsonb_array_length(payload) from raw_payloads where endpoint='heart-rate-zones')
union all
select 'các môn|'||(select string_agg(e->>'sport', ',' order by e->>'sport') from raw_payloads r, jsonb_array_elements(r.payload) e where r.endpoint='heart-rate-zones')
union all
select 'cột khớp bộ DEFAULT|'||(
  p.hr_max_used_bpm = (d.e->>'maxHeartRateUsed')::int and p.hr_rest_used_bpm = (d.e->>'restingHeartRateUsed')::int
  and p.lthr_bpm = (d.e->>'lactateThresholdHeartRateUsed')::int
  and p.zone1_floor_bpm = (d.e->>'zone1Floor')::int and p.zone2_floor_bpm = (d.e->>'zone2Floor')::int
  and p.zone3_floor_bpm = (d.e->>'zone3Floor')::int and p.zone4_floor_bpm = (d.e->>'zone4Floor')::int
  and p.zone5_floor_bpm = (d.e->>'zone5Floor')::int)::text
  ||'|raw_payload_id khớp='||(p.raw_payload_id = d.id)::text
from source_hr_profiles p, d;
SQL
```

Mong đợi: `số bộ vùng trong payload|2`, `các môn|DEFAULT,RUNNING`,
`cột khớp bộ DEFAULT|true|raw_payload_id khớp=true`.

### MT-HRZ-03 Chạy lại cùng ngày: không sinh dòng trùng

```bash
snap() { as_user mthrz-a <<'SQL'
select 'raw|'||count(*)||'|'||min(id::text)||'|'||min(payload_hash)||'|'||min(updated_at::text) from raw_payloads where endpoint='heart-rate-zones';
select 'raw tất cả|'||count(*) from raw_payloads;
select 'profile|'||count(*)||'|'||min(created_at::text) from source_hr_profiles;
SQL
}
snap > /tmp/mthrz-a1.txt
w sync:once -- --user mthrz-a --from 2026-11-12 --to 2026-11-14 | grep -E 'Nguồn|succeeded|source_hr_profiles|exit='
snap > /tmp/mthrz-a2.txt
diff /tmp/mthrz-a1.txt /tmp/mthrz-a2.txt && echo "ĐẠT: không đổi số dòng, id, băm, updated_at bản thô, created_at hồ sơ" | tee "$EV/MT-HRZ-03.txt"
as_user mthrz-a <<'SQL' | tee -a "$EV/MT-HRZ-03.txt"
select 'profile updated_at > created_at|'||(updated_at > created_at) from source_hr_profiles;
SQL
```

Mong đợi: lần chạy lại `succeeded`, `source_hr_profiles │ 1`; `diff` rỗng và in `ĐẠT: …`;
`profile updated_at > created_at|true` (upsert ghi đè, không thêm dòng).

### MT-HRZ-04 `readHrProfile` trả đúng hình dạng `ProfileInput`

```bash
WORKER_PKG="$PWD/apps/worker/package.json" node --env-file=apps/api/.env --input-type=module -e '
import { createRequire } from "node:module";
const req = createRequire(process.env.WORKER_PKG);
const { createDatabase } = await import(req.resolve("@kinetiq/db"));
const { readHrProfile } = await import(new URL("./apps/worker/dist/index.js", `file://${process.cwd()}/`).href);
const { db, pool } = createDatabase(process.env.KINETIQ_DATABASE_URL);
const show = (label, p) => console.log(label, JSON.stringify({
  keys: Object.keys(p).sort(), hrMaxBpm: typeof p.hrMaxBpm,
  floors: p.hrZoneFloorsBpm === null ? null : { length: p.hrZoneFloorsBpm.length,
    tăngDần: p.hrZoneFloorsBpm.every((v, i, a) => i === 0 || v > a[i - 1]) } }));
show("mthrz-a:", await readHrProfile(db, "mthrz-a", "garmin"));
show("chưa đồng bộ (mthrz-b):", await readHrProfile(db, "mthrz-b", "garmin"));
try { await readHrProfile(db, "", "garmin"); } catch (e) { console.log("userId rỗng:", e.message); }
await pool.end();' | tee "$EV/MT-HRZ-04.txt"
```

Mong đợi:
`mthrz-a: {"keys":["hrMaxBpm","hrZoneFloorsBpm"],"hrMaxBpm":"number","floors":{"length":5,"tăngDần":true}}`;
`chưa đồng bộ (mthrz-b): {"keys":["hrMaxBpm","hrZoneFloorsBpm"],"hrMaxBpm":"object","floors":null}`
(cả hai null); `userId rỗng: withUserContext: thiếu userId`.

### MT-HRZ-05 Người A không đọc, không ghi được dòng của B

```bash
w sync:once -- --user mthrz-b --from 2026-11-12 --to 2026-11-14 | grep -E 'Nguồn|succeeded|source_hr_profiles|exit='
{ echo "A đọc source_hr_profiles của B|$(as_user mthrz-a <<<"select count(*) from source_hr_profiles where user_id='mthrz-b';")"
  echo "A đọc raw heart-rate-zones của B|$(as_user mthrz-a <<<"select count(*) from raw_payloads where user_id='mthrz-b' and endpoint='heart-rate-zones';")"
  echo "B đọc dòng của chính B (đối chứng)|$(as_user mthrz-b <<<"select count(*) from source_hr_profiles where user_id='mthrz-b';")"
  echo "A sửa HRmax của B: $(as_user mthrz-a <<<"update source_hr_profiles set hr_max_used_bpm = 201 where user_id='mthrz-b';")"
  echo "A chèn dòng mang user_id B: $(as_user mthrz-a 2>&1 <<<"insert into source_hr_profiles(user_id, source) values ('mthrz-b','garmin');" | grep -o 'row-level security' | head -1)"
} | tee "$EV/MT-HRZ-05.txt"
```

Mong đợi: đồng bộ B `succeeded`, `source_hr_profiles │ 1`; `A đọc source_hr_profiles của B|0`,
`A đọc raw heart-rate-zones của B|0`, `B đọc dòng của chính B (đối chứng)|1`, `A sửa HRmax của B: UPDATE 0`,
`A chèn dòng mang user_id B: row-level security` (lỗi 42501 của policy `source_hr_profiles_insert`).

### MT-HRZ-06 RLS phủ bảng mới; CHECK chặn số sai

```bash
pnpm --filter @kinetiq/db rls:check 2>&1 | grep -E 'source_hr_profiles|RLS phủ' | tee "$EV/MT-HRZ-06.txt"
as_user mthrz-a 2>&1 <<'SQL' | grep -o 'source_hr_profiles_[a-z_]*_check' | tee -a "$EV/MT-HRZ-06.txt"
savepoint s1; update source_hr_profiles set hr_max_used_bpm = 99; rollback to s1;
savepoint s2; update source_hr_profiles set zone3_floor_bpm = zone2_floor_bpm; rollback to s2;
SQL
```

Mong đợi: `ĐẠT   source_hr_profiles`, `RLS phủ đủ 12 bảng cá nhân …`; hai dòng
`source_hr_profiles_hr_max_check` và `source_hr_profiles_zone_order_check`.

## Dọn dẹp

```bash
psql_admin -c "delete from \"user\" where id in ('mthrz-a','mthrz-b')"   # cascade mọi bảng cá nhân
```

Dừng máy chủ giả lập (Ctrl+C ở terminal của nó).

## Kết quả lần chạy của agent phát triển

Chạy ngày 11/12/2026 trên nhánh `feat/e3-be-hrzones`, database `kinetiq_e3_hrzones`, máy chủ giả lập cổng
4729. Kết quả ghi trong [reports/be-hrzones-report.md](../reports/be-hrzones-report.md#manual-test).
