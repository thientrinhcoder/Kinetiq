# Manual test #81: chuẩn hoá các trường nguồn Garmin còn lại của mục 4.6 (BE)

AC: mọi trường có fixture; độ phủ khớp bảng spike. Luồng `be-ingest` của
[phase-01](../phase-01-charts-ingest-formulas.md); báo cáo [be-ingest-report.md](../reports/be-ingest-report.md).
Phạm vi: endpoint mới của `@kinetiq/sources` (`daily-stress`, `body-battery`, `spo2-daily`, `vo2max`,
`fitness-age`, `weight`, `menstrual-summary`, `activity-detail`), `normalizeGarmin`, migration
`0014_metric_detail_tables.sql` (cột mới của `daily_metrics`, `sleeps`, `source_hr_profiles`; bảng `day_series`,
`activity_details`, `fitness_metrics`, `body_measurements`, `cycle_days`), worker (`sync:once`,
`renormalize`, `sync:verify-idempotent`), `tools/garmin-fake` (route mới, tài khoản chỉ có Cirqa),
`seed:days`. Không có API hay UI mới.

Agent phát triển chạy thử 12/12/2026 trên nhánh `feat/e5-be-ingest`, database `kinetiq_e5_ingest`, máy chủ
giả lập cổng 4941: MT-81-01 … MT-81-12 **đạt** (kết quả ghi ở từng ca). Agent QA chạy lại trên database và
cổng của luồng QA, lưu evidence vào `evidence/81/MT-81-NN.txt` (lệnh và đầu ra). **Không gọi Garmin thật**:
mọi lệnh đồng bộ phải in `Nguồn garmin: http://127.0.0.1:<cổng giả lập>`; thấy địa chỉ khác thì dừng ngay.
Evidence không chép số đo sức khoẻ của spike: chỉ số dòng, số ô khác null, băm, tên cột, trạng thái.

## Chuẩn bị

- Gốc worktree, `pnpm install --frozen-lockfile` đã xong, Postgres Docker `kinetiq-postgres` ở cổng **5433**.
- `.env` gốc và `apps/api/.env` trỏ tới database của luồng QA (`kinetiq_e5_qa`), `apps/api/.env` có
  `KINETIQ_ENCRYPTION_KEY` dev, `.env` gốc có `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:$FAKE_PORT`.
  Không in giá trị của hai tệp này.
- Cổng giả lập QA **4961** (luồng phát triển: 4941). `lsof -i :$FAKE_PORT -sTCP:LISTEN` không in gì.
- Key thử của máy chủ giả lập (chuỗi thử, không phải key Garmin): `K1=fake-key-mt81-owner-0000000000001`,
  `K2=fake-key-mt81-other-0000000000002`, `K3=fake-key-mt81-cirqa-0000000000003` (`K3` là tài khoản chỉ có
  Cirqa). Không có mật khẩu, cookie hay key Garmin nào trong ca này.

```bash
export DB=kinetiq_e5_qa FAKE_PORT=4961 FAKE=http://127.0.0.1:4961
export K1=fake-key-mt81-owner-0000000000001 K2=fake-key-mt81-other-0000000000002 K3=fake-key-mt81-cirqa-0000000000003
mkdir -p data/db-backups
pg_dump_db() { docker exec kinetiq-postgres pg_dump -U postgres -Fc "$DB" > "data/db-backups/$DB-before-0014-$(date +%y%m%d-%H%M).dump"; }
pnpm --filter @kinetiq/db db:setup && pg_dump_db && pnpm --filter @kinetiq/db migrate && pnpm --filter @kinetiq/worker queue:migrate
psql_admin() { docker exec -i kinetiq-postgres psql -U postgres -d "$DB" -X "$@"; }
w() { pnpm --filter @kinetiq/worker "$@" 2>&1 | grep -v '^\$ \|^\.\./\|Scope\|\.env not found'; }
reqs() { curl -s "$FAKE/__fake/requests" | python3 -I -c '
import json, re, sys, collections
d = json.load(sys.stdin); c = collections.Counter()
for e in d:
    p = re.sub(r"\d{4}-\d{2}-\d{2}", "D", e["path"].split("?")[0]); p = re.sub(r"/\d{6,}", "/ID", p); c[(p, e["status"])] += 1
print("tổng", len(d))
for (p, s), n in sorted(c.items()): print(n, s, p)'; }
```

Người dùng thử (bảng `user` không bật RLS) và key thử lưu mã hoá bằng `saveSourceKey`:

```bash
psql_admin -c "insert into \"user\"(id,name,email,email_verified) values
  ('mt81-owner','Người thử MT-81','mt81-owner@kinetiq.test',true),
  ('mt81-other','Người khác MT-81','mt81-other@kinetiq.test',true),
  ('mt81-cirqa','Chỉ Cirqa MT-81','mt81-cirqa@kinetiq.test',true),
  ('mt81-seed','Dữ liệu thử MT-81','mt81-seed@kinetiq.test',true) on conflict do nothing"
pnpm build >/dev/null
WORKER_PKG="$PWD/apps/worker/package.json" node --env-file=.env --env-file=apps/api/.env --input-type=module -e '
import { createRequire } from "node:module";
const db = await import(createRequire(process.env.WORKER_PKG).resolve("@kinetiq/db"));
const key = db.loadEncryptionKey();
const { db: conn, pool } = db.createDatabase(process.env.KINETIQ_DATABASE_URL);
for (const [userId, apiKey] of [["mt81-owner", process.env.K1], ["mt81-other", process.env.K2], ["mt81-cirqa", process.env.K3]]) {
  await db.withUserContext(conn, { userId, role: "member" }, (tx) => db.saveSourceKey(tx, { userId, source: "garmin", apiKey }, key));
  const back = await db.withUserContext(conn, { userId, role: "member" }, (tx) => db.readSourceKey(tx, { userId, source: "garmin" }, key));
  console.log(userId, "đọc lại khớp:", back?.apiKey === apiKey, "status:", back?.status);
}
await pool.end();'
```

Mong đợi: ba dòng `… đọc lại khớp: true status: unverified` (không in key).

Terminal riêng cho máy chủ giả lập, chạy suốt kịch bản (dừng bằng Ctrl+C ở cuối, MT-81-12):

```bash
GARMIN_FAKE_PORT=$FAKE_PORT \
GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="$K1,$K2,$K3" GARMIN_FAKE_CIRQA_KEYS="$K3" \
pnpm --filter @kinetiq/garmin-fake start
```

Mong đợi: `Máy chủ giả lập Garmin chạy ở http://127.0.0.1:4961 · 3 key hợp lệ, 1 key Cirqa`.

Tệp SQL đối chiếu từng trường: lưu khối dưới vào tệp tạm ngoài repo (`MT=$(mktemp -d)`, `$MT/cov.sql`).
Mỗi cột là số ô **khác null** của trường đó; số đo không in ra.

```sql
select 'daily_metrics' t, count(*) n,
 count(steps_goal) steps_goal, count(distance_m) distance_m, count(floors_up) floors_up, count(floors_down) floors_down,
 count(kcal_active) kcal_active, count(kcal_resting) kcal_resting, count(kcal_total) kcal_total, count(intensity_minutes_goal) im_goal,
 count(water_ml) water_ml, count(water_goal_ml) water_goal, count(stress_avg) stress_avg, count(stress_max) stress_max,
 count(stress_rest_seconds) s_rest, count(stress_low_seconds) s_low, count(stress_medium_seconds) s_med, count(stress_high_seconds) s_high,
 count(stress_activity_seconds) s_act, count(stress_uncategorized_seconds) s_unc, count(stress_qualifier) s_q,
 count(body_battery_charged) bb_ch, count(body_battery_drained) bb_dr, count(body_battery_events) bb_ev,
 count(resp_avg_brpm) resp, count(resting_hr_7d_bpm) rhr7, count(abnormal_hr_threshold_bpm) abn,
 count(hrv_night_5min_high_ms) hrv5, count(hrv_weekly_avg_ms) hrvw, count(hrv_baseline_balanced_low_ms) hrvb, count(hrv_status) hrvs,
 count(spo2_avg_pct) spo2, count(spo2_min_pct) spo2min, count(spo2_latest_pct) spo2l, count(spo2_sleep_avg_pct) spo2s, count(spo2_avg_7d_pct) spo27,
 count(sleep_need_actual_min) need, count(sleep_need_next_min) need_next, count(bedtime_window_start_min) bed,
 count(circadian_window_midpoint_min) circ, count(circadian_last_midpoint_min) circ_last, count(circadian_status) circ_s
from daily_metrics where user_id = :'u';
select 'sleeps' t, count(*) n, count(unmeasurable_seconds) unm, count(avg_hr_bpm) hr, count(min_respiration_brpm) rmin,
 count(max_respiration_brpm) rmax, count(min_spo2_pct) smin, count(max_spo2_pct) smax, count(spo2_avg_hr_bpm) shr,
 count(avg_stress) st, count(deep_pct) dp, count(light_pct) lp, count(rem_pct) rp
from sleeps where user_id = :'u';
select 'day_series' t, kind, count(*) days, min(jsonb_array_length(points)) min_pts, max(jsonb_array_length(points)) max_pts
from day_series where user_id = :'u' group by kind order by kind;
select 'activity_details' t, count(*) n, count(*) filter (where detail_fetched) fetched, count(moving_seconds) moving,
 count(speed_avg_mps) speed, count(gap_mps) gap, count(hr_min_bpm) hrmin, count(power_avg_w) pwr, count(power_zone_3_seconds) pz3,
 count(cadence_avg_spm) cad, count(ground_contact_ms) gct, count(stride_length_cm) stride, count(elevation_gain_m) elev,
 count(te_aerobic) te, count(te_label) tel, count(vendor_load) load, count(kcal) kcal, count(intensity_minutes_vigorous) imv,
 count(body_battery_delta) bbd, count(water_loss_ml) water, count(stamina_end_pct) stam, count(impact_load) impact,
 count(temp_avg_c) temp, count(recovery_hr_bpm) rec, count(rpe) rpe, count(total_sets) sets,
 count(*) filter (where jsonb_array_length(splits) > 0) splits, count(*) filter (where jsonb_array_length(best_splits) > 0) best,
 count(*) filter (where jsonb_array_length(strength_sets) > 0) strength
from activity_details where user_id = :'u';
select 'fitness_metrics' t, count(*) n, count(vo2max) vo2, count(vo2max_cycling) vo2c, count(fitness_age) fa,
 count(chronological_age) ca, count(fitness_age_bmi) bmi, count(fitness_age_rhr_bpm) rhr, count(vigorous_days_avg) vd,
 count(vigorous_minutes_avg) vm from fitness_metrics where user_id = :'u';
select 'body_measurements' t, count(*) n, count(weight_kg) w, count(bmi) bmi, count(body_fat_pct) fat, count(bone_mass_kg) bone,
 count(muscle_mass_kg) muscle, count(visceral_fat) visc, count(measured_at) at,
 bool_and(weight_kg between 30 and 250) weight_in_kg from body_measurements where user_id = :'u';
select 'cycle_days' t, phase, count(*) n, min(day_in_cycle) dmin, max(day_in_cycle) dmax
from cycle_days where user_id = :'u' group by phase order by min(day_in_cycle);
select 'source_hr_profiles' t, training_method is not null has_method from source_hr_profiles where user_id = :'u';
```

```bash
cov() { psql_admin -x -v u="$1" < "$MT/cov.sql"; }
```

## Các ca

| Mã | Bước | Dữ liệu | Kết quả mong đợi |
|---|---|---|---|
| MT-81-01 | `curl -s -XDELETE $FAKE/__fake/requests; w sync:once -- --user mt81-owner --from 2026-10-16 --to 2026-11-14; reqs` | 30 ngày spike của tài khoản chính (Fenix + Cirqa) | `succeeded`; bảng số dòng: `raw_payloads 152`, `daily_metrics 30`, `sleeps 24`, `activities 18`, `day_series 83`, `activity_details 18`, `fitness_metrics 5`, `body_measurements 10`, `cycle_days 30`; có `Job recompute-scores`. `reqs` in tổng **153** lời gọi: `stats/stress/daily` 5 lần (7+7+7+7+2 ngày), `spo2acclimation` 30, `activity/ID` 18, `maxmet`, `fitnessage`, `weight/range`, `bodyBattery` mỗi cái 1, `menstrualcycle/summary` 2 (lùi theo ngày đầu chu kỳ), mọi mã 200 |
| MT-81-02 | `cov mt81-owner`, đọc bản ghi `daily_metrics` và `sleeps` | Như trên | Khớp độ phủ của bảng spike ([danh mục](../../../docs/garmin-connect-data-catalog.md) mục 3–6): `steps_goal`, `distance_m`, `floors_*`, `kcal_*`, `im_goal`, `stress_avg`, `stress_max`, `s_rest`, `s_q`, `bb_ch`, `bb_dr`, `resp`, `rhr7`, `hrvw`, `hrvb`, `hrvs`, `spo27`, `need`, `bed`, `circ`, `circ_s` đều **30**; `water_ml`, `water_goal` **14**; `hrv5` **24**; `spo2`, `spo2min`, `spo2l` **28**; `spo2s` **20**; `circ_last` **24**; `abn` **1**. `sleeps`: `n` 24, `unm`, `hr`, `rmin`, `rmax`, `st`, `dp`, `lp`, `rp` 24; `smin`, `smax`, `shr` **20**. Không cột nào là 0 thay cho vắng: `psql_admin -Atc "select count(*) from daily_metrics where user_id='mt81-owner' and (spo2_avg_pct = 0 or hrv_night_5min_high_ms = 0 or stress_max = 0)"` trả `0`; 16 ngày spike không có khối nước thì `water_ml` null, 14 ngày spike trả `consumedInMl: 0` thì lưu `0` (giá trị của nguồn: có mục tiêu nhưng chưa ghi lần uống nào), `psql_admin -Atc "select count(*) filter (where water_ml is null), count(*) filter (where water_ml = 0) from daily_metrics where user_id='mt81-owner'"` trả `16\|14` |
| MT-81-03 | `cov mt81-owner`, đọc `day_series` | Như trên | `body_battery` 30 ngày, 4–6 điểm/ngày; `hrv` 24 ngày, 61–108 điểm; `spo2` 28 ngày, 1–8 điểm; `hr_abnormal` 1 ngày. `psql_admin -Atc "select count(*) from day_series where user_id='mt81-owner' and exists (select 1 from jsonb_array_elements(points) p where jsonb_array_length(p) <> 2 or (p->>0)::int not between -1440 and 2880)"` trả `0` |
| MT-81-04 | `cov mt81-owner`, đọc `activity_details` | 18 buổi: chạy, chạy địa hình, sức mạnh, đấm bốc, cardio, bấm giờ | `n` 18, `fetched` 18, `moving`, `hrmin`, `te`, `tel`, `load`, `kcal`, `water` 18; `speed` 12; `pwr`, `pz3`, `cad`, `gct`, `stride`, `stam`, `impact`, `splits`, `best` **6** (buổi chạy có công suất); `elev` 9; `strength`, `sets` **2** (hai buổi sức mạnh có `summarizedExerciseSets`); `temp` 3; `rec` 2; `rpe` 1. Khối lượng tạ đã ở kg: `psql_admin -Atc "select max((s->>'maxWeightKg')::real) < 500 from activity_details, jsonb_array_elements(strength_sets) s where user_id='mt81-owner'"` trả `t` |
| MT-81-05 | `cov mt81-owner`, đọc `fitness_metrics`, `body_measurements`, `cycle_days`, `source_hr_profiles` | VO2 max 4 lần cập nhật, tuổi thể lực ngày 14/11; cân nặng và chu kỳ tổng hợp của giả lập | `fitness_metrics`: `n` 5, `vo2` **4**, `vo2c` 0, `fa`, `ca`, `bmi`, `rhr`, `vd`, `vm` 1. `body_measurements`: `n` 10 (mỗi ba ngày), `w`, `bmi`, `fat`, `bone`, `muscle`, `at` 10, `visc` **0** (cân không đo, null không phải 0), `weight_in_kg` `t`. `cycle_days`: 30 dòng, `menstrual` ngày 1–5, `follicular` 6–11, `ovulation` 12–17, `luteal` 18–28. `has_method` `t` |
| MT-81-06 | Không có toạ độ: lưu khối "Toạ độ" dưới vào `$MT/coords.sql`, chạy `psql_admin -At < $MT/coords.sql` | Bản thô `activities-search` (1) và `activity-detail:<id>` (18); spike gốc có đủ khoá toạ độ | Dòng `bản thô có khoá vị trí\|0`; dòng `bản thô chi tiết\|18`; không in dòng `cột vị trí` nào |
| MT-81-07 | `curl -s -XDELETE $FAKE/__fake/requests; w renormalize -- --user mt81-owner --from 2026-10-16 --to 2026-11-14 --compare; reqs` | Dữ liệu của MT-81-01 | Bảng chín dòng, cột `giống` đều `có`; dòng cuối `Giống hệt: chuẩn hoá lại cho cùng nội dung ở cả 9 bảng.`; `reqs` in `tổng 0` (không gọi nguồn) |
| MT-81-08 | Lấp lịch sử: giả lập trạng thái trước 0014 rồi chuẩn hoá lại. `psql_admin -c "begin; delete from day_series where user_id='mt81-owner'; delete from activity_details where user_id='mt81-owner'; delete from fitness_metrics where user_id='mt81-owner'; delete from body_measurements where user_id='mt81-owner'; delete from cycle_days where user_id='mt81-owner'; update daily_metrics set steps_goal=null, distance_m=null, floors_up=null, kcal_total=null, stress_max=null, stress_rest_seconds=null, body_battery_charged=null, body_battery_events=null, spo2_avg_pct=null, sleep_need_actual_min=null where user_id='mt81-owner'; commit"`; rồi `w renormalize -- --user mt81-owner --from 2026-10-16 --to 2026-11-14 --compare` | Bản thô giữ nguyên | Lệnh thoát 1 (có `KHÁC` vì trước khi lấp là rỗng): `day_series` đã xoá 0, đã ghi 83; `activity_details` 0 → 18; `fitness_metrics` 0 → 5; `body_measurements` 0 → 10; `cycle_days` 0 → 30. **Băm sau** của chín bảng trùng từng ký tự với băm ở MT-81-07. Chạy lại lệnh lần nữa: `Giống hệt …` |
| MT-81-09 | `curl -s -XDELETE $FAKE/__fake/requests; w sync:verify-idempotent -- --user mt81-owner --from 2026-11-10 --to 2026-11-14; reqs` | 5 ngày đã đồng bộ ở MT-81-01 | Dòng cuối `ĐẠT: đồng bộ lại cùng cửa sổ không sinh dòng trùng; …`; mười bảng dữ liệu `chênh (2 − 1)` 0, `sync_runs` +1 mỗi lần; `raw_payloads trong cửa sổ: 35 dòng; 35 dòng băm trùng chỉ đổi fetched_at, 0 dòng băm khác`. Bản thô lần 1 không kéo lại (18 `activity-detail:<id>`, cửa sổ `daily-stress` 13–14/11 của MT-81-01) giữ nguyên cả `fetched_at`. `reqs`: tổng **59** (1 token + 2 × 29), không có lời gọi `activity/ID` nào |
| MT-81-10 | `curl -s -XDELETE $FAKE/__fake/requests; w sync:once -- --user mt81-cirqa --from 2026-11-08 --to 2026-11-14; reqs; cov mt81-cirqa` | Tài khoản chỉ có Cirqa (`K3`) | `succeeded`; `reqs`: `menstrualcycle/summary` mã **204**, mọi lời gọi khác 200, `activity/ID` 6 (chỉ buổi không đo công suất). `fitness_metrics`: 1 dòng ngày 14/11, `vo2` **0**; `activity_details`: `n` 6, `pwr` 0; `body_measurements`, `cycle_days`: không có dòng; `psql_admin -Atc "select count(*) from raw_payloads where user_id='mt81-cirqa' and endpoint='menstrual-summary'"` trả `0` (204 không lưu bản thô, không lỗi) |
| MT-81-11 | RLS: lưu khối "RLS" dưới vào `$MT/rls.sql`, chạy `psql_admin -At < $MT/rls.sql`; rồi `pnpm --filter @kinetiq/db rls:check` | B = `mt81-other`, A = `mt81-owner` | `B đọc của A\|0\|0\|0\|0\|0\|0`; `UPDATE 0`; `DELETE 0`; insert của B vào `cycle_days` cho A báo `new row violates row-level security policy for table "cycle_days"`; `A đọc của A\|83\|18\|5\|10\|30`. `rls:check` in `ĐẠT` cho `day_series`, `activity_details`, `fitness_metrics`, `body_measurements`, `cycle_days` và dòng `RLS phủ đủ 17 bảng cá nhân` |
| MT-81-12 | `pnpm --filter @kinetiq/db seed:days -- --email mt81-seed@kinetiq.test --days 90 --seed 7 --end 2026-12-11 --no-recompute` hai lần; `cov mt81-seed`; dừng máy chủ giả lập (Ctrl+C), `lsof -i :$FAKE_PORT -sTCP:LISTEN` | Dữ liệu thử 90 ngày cho đợt đo hiệu năng | Mỗi lần in `Đã ghi 90 daily_metrics, 90 sleeps, 55 activities, 64800 hr_samples, 270 day_series, 55 activity_details, 47 fitness_metrics, 30 body_measurements, 90 cycle_days (2026-09-13 → 2026-12-11) …`; lần hai không tạo dòng trùng (`day_series` vẫn 270). `cov`: `stress_max`, `bb_ev` 90; `day_series` ba loại mỗi loại 90 ngày; `strength` 10, `pwr` 14 (đạp xe). Sau Ctrl+C, `lsof` không in gì |

Khối "Toạ độ" (`$MT/coords.sql`):

```sql
select 'bản thô có khoá vị trí', count(*) from raw_payloads where user_id = 'mt81-owner'
  and payload::text ~ '"(startLatitude|startLongitude|endLatitude|endLongitude|latitude|longitude|locationName|geoPolylineDTO|polyline)"';
select 'bản thô chi tiết', count(*) from raw_payloads where user_id = 'mt81-owner' and endpoint like 'activity-detail:%';
select 'cột vị trí', table_name, column_name from information_schema.columns where table_schema = 'public'
  and column_name ~* '(^|_)(lat|lon|latitude|longitude|location|polyline|gps|coord)(_|$)';
```

Khối "RLS" (`$MT/rls.sql`):

```sql
\set ON_ERROR_STOP 0
begin;
set local role kinetiq_app;
select set_config('app.user_id', 'mt81-other', true) is not null, set_config('app.role', 'member', true) is not null;
select 'B đọc của A', (select count(*) from day_series where user_id='mt81-owner'), (select count(*) from activity_details where user_id='mt81-owner'),
  (select count(*) from fitness_metrics where user_id='mt81-owner'), (select count(*) from body_measurements where user_id='mt81-owner'),
  (select count(*) from cycle_days where user_id='mt81-owner'), (select count(*) from daily_metrics where user_id='mt81-owner');
update body_measurements set weight_kg = 1 where user_id='mt81-owner';
delete from day_series where user_id='mt81-owner';
savepoint s1;
insert into cycle_days(user_id, cycle_date, day_in_cycle, cycle_start) values ('mt81-owner','2026-11-20',1,'2026-11-20');
rollback to s1;
rollback;
begin;
set local role kinetiq_app;
select set_config('app.user_id', 'mt81-owner', true) is not null, set_config('app.role', 'member', true) is not null;
select 'A đọc của A', (select count(*) from day_series), (select count(*) from activity_details), (select count(*) from fitness_metrics),
  (select count(*) from body_measurements), (select count(*) from cycle_days);
rollback;
```

## Dọn dẹp

```bash
psql_admin -c "delete from \"user\" where id like 'mt81-%'"   # cascade mọi bảng cá nhân
rm -rf "$MT"
```

Bản sao lưu `data/db-backups/*.dump` nằm trong thư mục đã gitignore; xoá khi không cần khôi phục nữa.
