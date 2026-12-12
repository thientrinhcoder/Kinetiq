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
| MT-81-01 | `curl -s -XDELETE $FAKE/__fake/requests; w sync:once -- --user mt81-owner --from 2026-10-16 --to 2026-11-14; reqs` | 30 ngày spike của tài khoản chính (Fenix + Cirqa) | `succeeded`; bảng số dòng: `raw_payloads 153`, `activity_details_skipped 0`, `daily_metrics 30`, `sleeps 24`, `activities 18`, `day_series 93`, `activity_details 18`, `fitness_metrics 5`, `body_measurements 10`, `cycle_days 30`; có `Job recompute-scores`. `reqs` in tổng **154** lời gọi (từ khi có `sleep-summaries`: `dailySleepSummariesByDate` 1 lần): `stats/stress/daily` 5 lần (7+7+7+7+2 ngày), `spo2acclimation` 30, `activity/ID` 18, `maxmet`, `fitnessage`, `weight/range`, `bodyBattery` mỗi cái 1, `menstrualcycle/summary` 2 (lùi theo ngày đầu chu kỳ), mọi mã 200 |
| MT-81-02 | `cov mt81-owner`, đọc bản ghi `daily_metrics` và `sleeps` | Như trên | Khớp độ phủ của bảng spike ([danh mục](../../../docs/garmin-connect-data-catalog.md) mục 3–6): `steps_goal`, `distance_m`, `floors_*`, `kcal_*`, `im_goal`, `stress_avg`, `stress_max`, `s_rest`, `s_q`, `bb_ch`, `bb_dr`, `resp`, `rhr7`, `hrvw`, `hrvb`, `hrvs`, `spo27`, `need`, `bed`, `circ`, `circ_s` đều **30**; `water_ml`, `water_goal` **14**; `hrv5` **24**; `spo2`, `spo2min`, `spo2l` **28**; `spo2s` **20**; `circ_last` **24**; `abn` **1**. `sleeps`: `n` 24, `unm`, `hr`, `rmin`, `rmax`, `st`, `dp`, `lp`, `rp` 24; `smin`, `smax`, `shr` **20**. Không cột nào là 0 thay cho vắng: `psql_admin -Atc "select count(*) from daily_metrics where user_id='mt81-owner' and (spo2_avg_pct = 0 or hrv_night_5min_high_ms = 0 or stress_max = 0)"` trả `0`; 16 ngày spike không có khối nước thì `water_ml` null, 14 ngày spike trả `consumedInMl: 0` thì lưu `0` (giá trị của nguồn: có mục tiêu nhưng chưa ghi lần uống nào), `psql_admin -Atc "select count(*) filter (where water_ml is null), count(*) filter (where water_ml = 0) from daily_metrics where user_id='mt81-owner'"` trả `16\|14` |
| MT-81-03 | `cov mt81-owner`, đọc `day_series` | Như trên | `body_battery` 30 ngày, 4–6 điểm/ngày; `hrv` 24 ngày, 61–108 điểm; `spo2` 28 ngày, 1–8 điểm; `hr_abnormal` 1 ngày; `nap` **10** ngày, 1–2 giấc/ngày (11 giấc, xem MT-81-13). `psql_admin -Atc "select count(*) from day_series where user_id='mt81-owner' and exists (select 1 from jsonb_array_elements(points) p where jsonb_array_length(p) <> 2 or (p->>0)::int not between -1440 and 2880)"` trả `0` |
| MT-81-04 | `cov mt81-owner`, đọc `activity_details` | 18 buổi: chạy, chạy địa hình, sức mạnh, đấm bốc, cardio, bấm giờ | `n` 18, `fetched` 18, `moving`, `hrmin`, `te`, `tel`, `load`, `kcal`, `water` 18; `speed` 12; `pwr`, `pz3`, `cad`, `gct`, `stride`, `stam`, `impact`, `splits`, `best` **6** (buổi chạy có công suất); `elev` 9; `strength`, `sets` **2** (hai buổi sức mạnh có `summarizedExerciseSets`); `temp` 3; `rec` 2; `rpe` 1. Khối lượng tạ đã ở kg: `psql_admin -Atc "select max((s->>'maxWeightKg')::real) < 500 from activity_details, jsonb_array_elements(strength_sets) s where user_id='mt81-owner'"` trả `t` |
| MT-81-05 | `cov mt81-owner`, đọc `fitness_metrics`, `body_measurements`, `cycle_days`, `source_hr_profiles` | VO2 max 4 lần cập nhật, tuổi thể lực ngày 14/11; cân nặng và chu kỳ tổng hợp của giả lập | `fitness_metrics`: `n` 5, `vo2` **4**, `vo2c` 0, `fa`, `ca`, `bmi`, `rhr`, `vd`, `vm` 1. `body_measurements`: `n` 10 (mỗi ba ngày), `w`, `bmi`, `fat`, `bone`, `muscle`, `at` 10, `visc` **0** (cân không đo, null không phải 0), `weight_in_kg` `t`. `cycle_days`: 30 dòng, `menstrual` ngày 1–5, `follicular` 6–11, `ovulation` 12–17, `luteal` 18–28. `has_method` `t` |
| MT-81-06 | Không có toạ độ: lưu khối "Toạ độ" dưới vào `$MT/coords.sql`, chạy `psql_admin -At < $MT/coords.sql` | Bản thô `activities-search` (1) và `activity-detail:<id>` (18); spike gốc có đủ khoá toạ độ | Dòng `bản thô có khoá vị trí\|0`; dòng `bản thô chi tiết\|18`; không in dòng `cột vị trí` nào |
| MT-81-07 | `curl -s -XDELETE $FAKE/__fake/requests; w renormalize -- --user mt81-owner --from 2026-10-16 --to 2026-11-14 --compare; reqs` | Dữ liệu của MT-81-01 | Bảng chín dòng, cột `giống` đều `có`; dòng cuối `Giống hệt: chuẩn hoá lại cho cùng nội dung ở cả 9 bảng.`; `reqs` in `tổng 0` (không gọi nguồn) |
| MT-81-08 | Lấp lịch sử: giả lập trạng thái trước 0014 rồi chuẩn hoá lại. `psql_admin -c "begin; delete from day_series where user_id='mt81-owner'; delete from activity_details where user_id='mt81-owner'; delete from fitness_metrics where user_id='mt81-owner'; delete from body_measurements where user_id='mt81-owner'; delete from cycle_days where user_id='mt81-owner'; update daily_metrics set steps_goal=null, distance_m=null, floors_up=null, kcal_total=null, stress_max=null, stress_rest_seconds=null, body_battery_charged=null, body_battery_events=null, spo2_avg_pct=null, sleep_need_actual_min=null where user_id='mt81-owner'; commit"`; rồi `w renormalize -- --user mt81-owner --from 2026-10-16 --to 2026-11-14 --compare` | Bản thô giữ nguyên | Lệnh thoát 1 (có `KHÁC` vì trước khi lấp là rỗng): `day_series` đã xoá 0, đã ghi 93; `activity_details` 0 → 18; `fitness_metrics` 0 → 5; `body_measurements` 0 → 10; `cycle_days` 0 → 30. **Băm sau** của chín bảng trùng từng ký tự với băm ở MT-81-07. Chạy lại lệnh lần nữa: `Giống hệt …` |
| MT-81-09 | `curl -s -XDELETE $FAKE/__fake/requests; w sync:verify-idempotent -- --user mt81-owner --from 2026-11-10 --to 2026-11-14; reqs` | 5 ngày đã đồng bộ ở MT-81-01 | Dòng cuối `ĐẠT: đồng bộ lại cùng cửa sổ không sinh dòng trùng; …`; mười bảng dữ liệu `chênh (2 − 1)` 0, `sync_runs` +1 mỗi lần; `raw_payloads trong cửa sổ: 36 dòng; 36 dòng băm trùng chỉ đổi fetched_at, 0 dòng băm khác` (35 cũ + `sleep-summaries` 10/11). Bản thô lần 1 không kéo lại (chi tiết buổi tập cũ hơn 3 ngày gần nhất, cửa sổ `daily-stress` 13–14/11 của MT-81-01) giữ nguyên cả `fetched_at`. `reqs`: tổng **61** (1 token + 2 × 30, có `dailySleepSummariesByDate` 2), không có lời gọi `activity/ID` nào vì 10–14/11 ngoài 3 ngày gần nhất của hôm nay |
| MT-81-10 | `curl -s -XDELETE $FAKE/__fake/requests; w sync:once -- --user mt81-cirqa --from 2026-11-08 --to 2026-11-14; reqs; cov mt81-cirqa` | Tài khoản chỉ có Cirqa (`K3`) | `succeeded`; `reqs`: `menstrualcycle/summary` mã **204**, mọi lời gọi khác 200, `activity/ID` 6 (chỉ buổi không đo công suất). `fitness_metrics`: 1 dòng ngày 14/11, `vo2` **0**; `activity_details`: `n` 6, `pwr` 0; `body_measurements`, `cycle_days`: không có dòng; `psql_admin -Atc "select count(*) from raw_payloads where user_id='mt81-cirqa' and endpoint='menstrual-summary'"` trả `0` (204 không lưu bản thô, không lỗi) |
| MT-81-11 | RLS: lưu khối "RLS" dưới vào `$MT/rls.sql`, chạy `psql_admin -At < $MT/rls.sql`; rồi `pnpm --filter @kinetiq/db rls:check` | B = `mt81-other`, A = `mt81-owner` | `B đọc của A\|0\|0\|0\|0\|0\|0`; `UPDATE 0`; `DELETE 0`; insert của B vào `cycle_days` cho A báo `new row violates row-level security policy for table "cycle_days"`; `A đọc của A\|93\|18\|5\|10\|30`. `rls:check` in `ĐẠT` cho `day_series`, `activity_details`, `fitness_metrics`, `body_measurements`, `cycle_days` và dòng `RLS phủ đủ 18 bảng cá nhân` (thêm `derived_days` từ 0015) |
| MT-81-12 | `pnpm --filter @kinetiq/db seed:days -- --email mt81-seed@kinetiq.test --days 90 --seed 7 --end 2026-12-11 --no-recompute` hai lần; `cov mt81-seed`; dừng máy chủ giả lập (Ctrl+C), `lsof -i :$FAKE_PORT -sTCP:LISTEN` | Dữ liệu thử 90 ngày cho đợt đo hiệu năng | Mỗi lần in `Đã ghi 90 daily_metrics, 90 sleeps, 55 activities, 64800 hr_samples, 270 day_series, 55 activity_details, 47 fitness_metrics, 30 body_measurements, 90 cycle_days (2026-09-13 → 2026-12-11) …`; lần hai không tạo dòng trùng (`day_series` vẫn 270). `cov`: `stress_max`, `bb_ev` 90; `day_series` ba loại mỗi loại 90 ngày; `strength` 10, `pwr` 14 (đạp xe). Sau Ctrl+C, `lsof` không in gì |

### Sửa phát hiện review đợt 1 (luồng `be-ingest-fix`)

Báo cáo: [be-ingest-fix-report.md](../reports/be-ingest-fix-report.md). Agent phát triển chạy 12/12/2026 trên
`kinetiq_e5_ingestfix`, giả lập cổng 4944, sau khi rebase lên `feat/e5-metrics` (có `0015_derived_days`):
MT-81-13 … MT-81-21 **đạt**; MT-81-22 và MT-81-23 chạy lại 12/12/2026 ở luồng `be-fix-w3` (**đạt**). Chạy các ca này **trước** bước dừng máy chủ giả lập của MT-81-12 và sau MT-81-01.
Hai tệp trợ giúp đặt trong `$MT` (ngoài repo): `sync-at.mjs` (khối "Đồng bộ với mốc giờ giả định") và
`legacy.sql` (khối "Bản thô cũ có toạ độ") ở cuối tệp. Không có mật khẩu, cookie hay key Garmin nào.

| Mã | Bước | Dữ liệu | Kết quả mong đợi |
|---|---|---|---|
| MT-81-13 | Ngủ trưa: `psql_admin -Atc "select kind, count(*), sum(jsonb_array_length(points)) from day_series where user_id='mt81-owner' and kind='nap' group by kind"`; `psql_admin -Atc "select count(*) from day_series where user_id='mt81-owner' and kind='nap' and exists (select 1 from jsonb_array_elements(points) p where jsonb_array_length(p)<>2 or (p->>1)::int <= (p->>0)::int or (p->>0)::int not between -1440 and 2880)"`; so tổng phút với `nap_seconds`: `psql_admin -Atc "select count(*) filter (where m = n) , count(*) from (select (select sum((p->>1)::int-(p->>0)::int) from jsonb_array_elements(a.points) p) m, round(coalesce(d.nap_seconds, s.nap_seconds)/60.0) n from day_series a left join daily_metrics d on d.user_id=a.user_id and d.metric_date=a.metric_date left join sleeps s on s.user_id=a.user_id and s.sleep_date=a.metric_date where a.user_id='mt81-owner' and a.kind='nap') x"` | Dữ liệu MT-81-01: spike có 11 giấc trưa trong 10 ngày (28–153 phút); 2 ngày chỉ ngủ trưa (18/10, 06/11) không có `calendarDate` ở ngoài | `nap\|10\|11`; câu kiểm dạng trả `0`; so phút trả `10\|10` (tổng phút từng ngày khớp `napTimeSeconds`). Ngày 23/10 có `[[850, 881]]` (14:10–14:41 giờ Việt Nam) |
| MT-81-14 | Migration chạy trên database mới và trên database đã có 0015: `pnpm --filter @kinetiq/db migrate` trên database vừa `db:setup`; rồi `psql_admin -Atc "select count(*) from drizzle.__drizzle_migrations"` và `psql_admin -Atc "select pg_get_constraintdef(oid) from pg_constraint where conname='day_series_kind_check'"` | 0000 … 0016 | `17`; CHECK có `'nap'::text`. Trên database đã dừng ở 0015 (QA dùng bản sao): `migrate` lần nữa áp đúng 0016, đếm từ `16` lên `17`; `rls:check` in `RLS phủ đủ 18 bảng cá nhân` |
| MT-81-15 | Số lời gọi mỗi lần đồng bộ trước/sau: đọc `reqs` của MT-81-01 và MT-81-09 | 30 ngày lần đầu; 5 ngày đồng bộ lại | Lần đầu 30 ngày: **154** lời gọi (trước luồng này 153: thêm 1 `dailySleepSummariesByDate`). 5 ngày ngoài 3 ngày gần nhất: **30** lời gọi mỗi lần (trước 29: thêm 1 `dailySleepSummariesByDate`, 0 `activity/ID`) |
| MT-81-16 | Kéo lại chi tiết buổi gần đây: `curl -s -XDELETE $FAKE/__fake/requests; node --env-file=.env --env-file=apps/api/.env $MT/sync-at.mjs mt81-owner 2026-11-12 2026-11-14 2026-11-14T12:00:00+07:00; reqs`; rồi cùng lệnh với mốc `2026-12-12T12:00:00+07:00` | 3 buổi tập 12/11 (1) và 14/11 (2) đã có chi tiết từ MT-81-01 | Mốc 14/11: dòng đầu `… refreshFrom 2026-11-12`, `succeeded`, `reqs` có `3 200 /activity-service/activity/ID` (kéo lại dù đã có), tổng **26**. Mốc 12/12 (`refreshFrom 2026-12-10`): không có dòng `activity/ID`, tổng **23**. Khoảng kéo lại là `ACTIVITY_DETAIL_REFRESH_DAYS = 3` ngày giờ Việt Nam gồm hôm nay |
| MT-81-17 | Chi tiết một buổi lỗi 500, buổi đã có bản thô: `psql_admin -Atc "select fetched_at, payload_hash from raw_payloads where user_id='mt81-owner' and endpoint='activity-detail:25071166680'"`; `curl -s -XPOST $FAKE/__fake/mode -d '{"mode":"detail-error=25071166680"}'`; chạy `sync-at.mjs` mốc 14/11 như MT-81-16; `reqs`; đọc lại bản thô và `activity_details` của buổi đó | Buổi 25071166680 (14/11) | Log có `[worker] sync-user: run <id> bỏ qua chi tiết buổi tập 25071166680 (UPSTREAM_UNAVAILABLE), sẽ kéo lại ở lần đồng bộ sau` (không có payload, key, token); kết quả `succeeded` với `"activityDetailsSkipped":1`; `reqs`: `1 500 /activity-service/activity/ID`, `2 200 …/activity/ID`. `sync_runs` mới nhất `succeeded`, `error_message` rỗng. Bản thô chi tiết giữ nguyên `fetched_at` và băm; `activity_details` của buổi vẫn `detail_fetched = t` |
| MT-81-18 | Buổi chưa có chi tiết gặp 500, rồi Garmin hết lỗi: `psql_admin -c "begin; delete from activity_details where user_id='mt81-owner' and source_activity_id='25071166680'; delete from raw_payloads where user_id='mt81-owner' and endpoint='activity-detail:25071166680'; commit"`; `sync-at.mjs` mốc 12/12 (chế độ `detail-error` vẫn bật); `psql_admin -Atc "select detail_fetched from activity_details where user_id='mt81-owner' and source_activity_id='25071166680'"`; `curl -s -XPOST $FAKE/__fake/mode -d '{"mode":"reset"}'`; chạy lại `sync-at.mjs` mốc 12/12 và đọc lại | Như trên | Lần 1: `succeeded`, `activityDetailsSkipped` 1, `reqs` có `1 500 …/activity/ID`, `detail_fetched` `f` (buổi vẫn có dòng, số lấy từ `activities-search`). Lần 2: `succeeded`, `activityDetailsSkipped` 0, `1 200 …/activity/ID`, `detail_fetched` `t` |
| MT-81-19 | Dọn toạ độ bản thô cũ: `psql_admin -At < $MT/legacy.sql`; `psql_admin -At < $MT/coords.sql`; `docker exec kinetiq-postgres pg_dump -U postgres -Fc "$DB" > data/db-backups/$DB-before-scrub-$(date +%y%m%d-%H%M).dump`; `w raw-payloads:scrub -- --dry-run`; `psql_admin -At < $MT/coords.sql`; `w raw-payloads:scrub` hai lần; `psql_admin -At < $MT/coords.sql` | 2 bản thô buổi tập kiểu cũ của `mt81-other` (`activities-search` có `startLatitude`, `locationName` `Quan 2`; `activity-detail:99000000001` có `geoPolylineDTO`, `metadataDTO.activityImages`) và 1 bản thô `sleep-daily` có khoá `latitude` | Trước: `bản thô buổi tập còn khoá vị trí\|mt81-other\|2`. `--dry-run`: `Tổng: 2 người, … 2 dòng sẽ đổi.`, sau đó vẫn còn dòng `…\|mt81-other\|2`. Lần 1: `người …: 2 bản thô buổi tập, 2 dòng đã đổi`, `Tổng: 2 người, 22 bản thô buổi tập, 2 dòng đã đổi.` (con số 22 phụ thuộc số bản thô của `mt81-owner`). Lần 2: `0 dòng đã đổi`. Sau: không còn dòng `bản thô buổi tập còn khoá vị trí`; `bản thô khác giữ nguyên\|sleep-daily\|t\|legacy-non-activity` (endpoint khác không bị sửa); `tên buổi tập giữ nguyên\|Quan 2 Running\|t` (tên giữ nguyên văn, băm 64 ký tự hex). Đầu ra lệnh không có payload, địa danh hay mã người dùng |
| MT-81-20 | Dọn không đổi chuẩn hoá: `curl -s -XDELETE $FAKE/__fake/requests; w renormalize -- --user mt81-owner --from 2026-10-16 --to 2026-11-14 --compare; reqs`; `node $MT/scrub-normalize-same.mjs $MT/legacy.sql` (khối "So chuẩn hoá") | Sau MT-81-19 | `Giống hệt: chuẩn hoá lại cho cùng nội dung ở cả 9 bảng.`, `reqs` `tổng 0`; `payload: 2; activities trước/sau: 1/1; chuẩn hoá giống hệt: true` |
| MT-81-21 | Căng thẳng, Năng lượng dùng giấc trưa (MT-224-08, MT-231S-07 trên dữ liệu spike): `w scores:recompute -- --user mt81-owner --from 2026-10-16 --to 2026-11-14`; `w derived:recompute -- --user mt81-owner --from 2026-10-16`; đọc `series`, `summary->'gaps'`, `summary->'durations'` ngày 23/10 phút 840–890; rồi xoá dòng `nap` ngày 23/10, `w derived:recompute -- --user mt81-owner --from 2026-10-23`, đọc lại; cuối cùng `w renormalize … --compare` để khôi phục và `derived:recompute` lại | Giấc trưa 23/10 `[[850, 881]]` | Có `nap`: Căng thẳng bước 850 … 880 là `null`, `gaps` có `{"kind": "sleep", "startMin": 850, "endMin": 882}`; Năng lượng đi lên trong giấc (850 → 880: 32,30 → 34,07). Không có dòng `nap`: bước 850 … 880 có giá trị (17,3 … 4,4), không có khoảng `sleep` 850; `durations.rest` tăng 1.920 giây (32 phút); Năng lượng 850 → 880 chỉ 32,59 → 33,34. Sau khôi phục, `md5(series)` hai loại trùng lần đầu |
| MT-81-22 | Ngưỡng lỗi chi tiết buổi tập, lỗi nguồn: lưu khối "Ngưỡng chi tiết" dưới vào `$MT/detail-threshold.mjs`; `cd apps/worker && node $MT/detail-threshold.mjs 500 1004,1003,1002` | `fetch` giả: 5 buổi (1004 … 1000) cùng ngày; chi tiết 1004, 1003, 1002 trả 500, các endpoint khác 200. Không gọi mạng | Không ném lỗi. Log `[garmin] chi tiết buổi tập: 3 lỗi liên tiếp, ngừng kéo chi tiết 2 buổi còn lại của lần này` (không có payload). Dòng `OK payloads 7 \| chi tiết 0 \| bỏ qua ["1004","1003","1002","1001","1000"] \| lời gọi chi tiết 3 \| tổng lời gọi 26`: 7 payload của các endpoint khác được giữ, chỉ gọi chi tiết 3 lần, 5 buổi đếm vào bỏ qua. Trong `sync:once` thật đây là `succeeded` với `activityDetailsSkipped 5` (trước đây ném `UPSTREAM_UNAVAILABLE`, mất toàn bộ payload) |
| MT-81-23 | Lỗi riêng vĩnh viễn của buổi không chạm ngưỡng: `node $MT/detail-threshold.mjs 403 1003,1002,1001`; `node $MT/detail-threshold.mjs 400 1004`; `node $MT/detail-threshold.mjs 500 1004,1003,1000` | Như MT-81-22: ba buổi liền nhau 403 (riêng tư); một buổi 400; hai buổi 500 rồi một buổi 200 rồi một buổi 500 | `403`: `OK payloads 9 \| chi tiết 2 \| bỏ qua ["1003","1002","1001"] \| lời gọi chi tiết 5`, không có dòng cảnh báo ngưỡng (4xx không tính vào lỗi liên tiếp, các buổi sau vẫn được kéo). `400`: `chi tiết 4 \| bỏ qua ["1004"]`. `500` xen kẽ: `chi tiết 2 \| bỏ qua ["1004","1003","1000"] \| lời gọi chi tiết 5`, bộ đếm về 0 sau buổi 200 nên không chạm ngưỡng |

Khối "Ngưỡng chi tiết" (`$MT/detail-threshold.mjs`, chạy ở `apps/worker` sau `pnpm build`; `fetch` giả, không gọi mạng):

```js
// Dùng: cd apps/worker && node $MT/detail-threshold.mjs <mã HTTP lỗi> <mã buổi lỗi, cách nhau dấu phẩy>
import { createRequire } from "node:module";
const sources = await import(createRequire(`${process.cwd()}/package.json`).resolve("@kinetiq/sources"));
const [status, ids] = [Number(process.argv[2]), new Set((process.argv[3] ?? "").split(","))];
let calls = 0;
let detailCalls = 0;
const json = (body) => new Response(JSON.stringify(body), { status: 200 });
const fetch = async (url) => {
  calls++;
  const { pathname } = new URL(url);
  if (pathname.includes("token")) return new Response("tok", { status: 200 });
  if (pathname.includes("activities/search")) {
    return json([1004, 1003, 1002, 1001, 1000].map((id) => ({ activityId: id, startTimeGMT: "2026-12-10 01:00:00", startTimeLocal: "2026-12-10 08:00:00" })));
  }
  const m = pathname.match(/activity-service\/activity\/(\d+)/);
  if (m) {
    detailCalls++;
    return ids.has(m[1]) ? new Response("", { status }) : json({ activityId: Number(m[1]) });
  }
  return json([]);
};
const adapter = new sources.GarminPersonalApiAdapter({ baseUrl: "http://fake.local", minIntervalMs: 0, fetch, sleep: async () => {} });
const skipped = [];
try {
  const out = await adapter.fetchWindow({ apiKey: "k", previouslyActive: true }, { from: "2026-12-10", to: "2026-12-12" }, { onActivityDetailSkipped: (i) => skipped.push(i.activityId) });
  const details = out.filter((p) => p.endpoint.startsWith("activity-detail:")).length;
  console.log(`OK payloads ${out.length} | chi tiết ${details} | bỏ qua ${JSON.stringify(skipped)} | lời gọi chi tiết ${detailCalls} | tổng lời gọi ${calls}`);
} catch (e) {
  console.log(`THROWN ${e.code} | bỏ qua ${JSON.stringify(skipped)} | lời gọi chi tiết ${detailCalls} | tổng ${calls}`);
}
```

Khối "Đồng bộ với mốc giờ giả định" (`$MT/sync-at.mjs`, chạy ở gốc worktree sau `pnpm build`):

```js
import { createRequire } from "node:module";
const req = createRequire(`${process.cwd()}/apps/worker/package.json`);
const worker = await import(req.resolve("@kinetiq/worker"));
const db = await import(req.resolve("@kinetiq/db"));
const [userId, from, to, nowIso] = process.argv.slice(2);
const { db: conn, pool } = db.createDatabase(process.env.KINETIQ_DATABASE_URL);
console.log(`Nguồn garmin: ${process.env.GARMIN_PERSONAL_API_BASE_URL}; now ${nowIso}; refreshFrom ${worker.activityDetailRefreshFrom(new Date(nowIso))}`);
const r = await worker.syncUser(conn, undefined, { userId, source: "garmin", trigger: "manual", from, to }, { now: new Date(nowIso) });
console.log(r.status, r.status === "succeeded" ? JSON.stringify({ rawPayloads: r.counts.rawPayloads, activityDetailsSkipped: r.counts.activityDetailsSkipped }) : r.errorMessage);
await pool.end();
```

Khối "Bản thô cũ có toạ độ" (`$MT/legacy.sql`; toạ độ là số giả, không phải vị trí thật):

```sql
insert into raw_payloads(user_id, source, endpoint, window_start, window_end, payload, payload_hash, fetched_at) values
 ('mt81-other','garmin','activities-search','2026-09-01','2026-09-03',
  '[{"activityId":99000000001,"activityName":"Quan 2 Running","startTimeGMT":"2026-09-01 22:30:00","startTimeLocal":"2026-09-02 05:30:00","duration":2400.0,"distance":6012.5,"averageHR":148.0,"startLatitude":10.7871,"startLongitude":106.7512,"endLatitude":10.7869,"endLongitude":106.7515,"locationName":"Quan 2","activityType":{"typeKey":"running"}}]'::jsonb,
  'legacy-before-filter', '2026-09-03 01:00:00+00'),
 ('mt81-other','garmin','activity-detail:99000000001','2026-09-02','2026-09-02',
  '{"activityId":99000000001,"activityName":"Quan 2 Running","locationName":"Quan 2","summaryDTO":{"duration":2400.0,"minHR":96.0,"startLatitude":10.7871,"startLongitude":106.7512},"geoPolylineDTO":{"polyline":[{"lat":10.7871,"lon":106.7512}]},"metadataDTO":{"activityImages":[{"url":"https://example.invalid/anh-chay-sang.jpg","latitude":10.787,"longitude":106.751}],"lastUpdateDate":"2026-09-02T00:20:00.0"}}'::jsonb,
  'legacy-before-filter', '2026-09-03 01:00:00+00'),
 ('mt81-other','garmin','sleep-daily','2026-09-02','2026-09-02',
  '{"calendarDate":"2026-09-02","latitude":1}'::jsonb, 'legacy-non-activity', '2026-09-03 01:00:00+00')
on conflict do nothing;
```

Khối kiểm toạ độ sau dọn (`$MT/coords.sql` của MT-81-19, thay khối "Toạ độ" bên dưới khi chạy ca này):

```sql
select 'bản thô buổi tập còn khoá vị trí', user_id, count(*) from raw_payloads
 where (endpoint = 'activities-search' or endpoint like 'activity-detail:%')
   and payload::text ~ '"(startLatitude|startLongitude|endLatitude|endLongitude|latitude|longitude|locationName|geoPolylineDTO|polyline|activityImages)"'
 group by user_id order by user_id;
select 'bản thô khác giữ nguyên', endpoint, payload::text ~ '"latitude"', payload_hash from raw_payloads where user_id='mt81-other' and endpoint='sleep-daily';
select 'tên buổi tập giữ nguyên', payload->0->>'activityName', payload_hash ~ '^[0-9a-f]{64}$' from raw_payloads where user_id='mt81-other' and endpoint='activities-search';
```

Khối "So chuẩn hoá" (`$MT/scrub-normalize-same.mjs`, chạy ở gốc worktree sau `pnpm build`):

```js
// So chuẩn hoá của bản thô buổi tập cũ (có toạ độ) với bản đã dọn: phải giống hệt.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const req = createRequire(`${process.cwd()}/apps/worker/package.json`);
const { normalizeGarmin, stripLocationFields } = await import(req.resolve("@kinetiq/sources"));
const sql = readFileSync(process.argv[2], "utf8");
const payloads = [...sql.matchAll(/'(\[\{"activityId".*?\}\]|\{"activityId".*?\})'::jsonb/g)].map((m) => JSON.parse(m[1]));
const rows = (strip) => [
  { id: "a", endpoint: "activities-search", windowStart: "2026-09-01", windowEnd: "2026-09-03", payload: strip ? stripLocationFields(payloads[0]) : payloads[0], fetchedAt: "2026-09-03T01:00:00Z" },
  { id: "b", endpoint: "activity-detail:99000000001", windowStart: "2026-09-02", windowEnd: "2026-09-02", payload: strip ? stripLocationFields(payloads[1]) : payloads[1], fetchedAt: "2026-09-03T01:00:00Z" },
];
const before = JSON.stringify(normalizeGarmin(rows(false)));
const after = JSON.stringify(normalizeGarmin(rows(true)));
console.log(`payload: ${payloads.length}; activities trước/sau: ${JSON.parse(before).activities.length}/${JSON.parse(after).activities.length}; chuẩn hoá giống hệt: ${before === after}`);
```

Khối "Toạ độ" (`$MT/coords.sql`):

```sql
select 'bản thô có khoá vị trí', count(*) from raw_payloads where user_id = 'mt81-owner'
  and payload::text ~ '"(startLatitude|startLongitude|endLatitude|endLongitude|latitude|longitude|locationName|geoPolylineDTO|polyline|activityImages)"';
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
