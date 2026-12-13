# Manual test #83 (và phần API của #82): API màn Chỉ số, xu hướng, chi tiết hoạt động

Luồng `be-metrics-api` trong [phase-02](../phase-02-chart-lib-api-derived-screens.md); báo cáo
[be-metrics-api-report.md](../reports/be-metrics-api-report.md). Hợp đồng: `packages/contracts/src/metrics.ts`
(`METRIC_SCREEN_RESPONSE_SCHEMAS`, `TrendResponseSchema`, `MetricCatalogResponseSchema`),
`activity-detail.ts` (`ActivityDetailSchema`). Mã: `apps/api/src/metrics/`, `apps/api/src/activities/`.

| Route | Trả |
|---|---|
| `GET /api/metrics/catalog` | Danh mục 196 mã (cùng bảng `METRIC_CATALOG` mà trợ lý đọc) |
| `GET /api/metrics/:screen?date=` | `sleep`, `strain`, `recovery`, `stress`, `fitness`, `body`; mọi mã của màn có mặt kèm `status` |
| `GET /api/metrics/trend?metric=&range=7\|30\|90&end=` | Một điểm mỗi ngày, ngày thiếu `null`; `baseline` cho HRV, nhịp nghỉ, nhịp thở, Căng thẳng TB (`TREND_BASELINE_KEYS`); lớp `cycle` khi có |
| `GET /api/activities/:id` | Chi tiết buổi tập của chính mình; `route` luôn `unsupported` |

Quy tắc trạng thái: mã Garmin mà người dùng (đã có dữ liệu) **chưa từng** có giá trị là `unsupported`; có
lịch sử nhưng ngày xem trống là `no_data`; người chưa có dữ liệu nào thì mọi mã `no_data`. Mã tự tính (nguồn T)
không bao giờ bị ép `unsupported`. Mọi phản hồi được kiểm bằng schema của contracts trước khi trả.

## Chuẩn bị

- Postgres Docker `kinetiq-postgres` cổng 5433, database **`kinetiq_e5_api`**; API cổng **4922**; garmin-fake
  cổng **4942**. `.env` gốc worktree và `apps/api/.env` trỏ `kinetiq_e5_api`; `apps/api/.env` có
  `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4942` và, chỉ cho ca p95, `KINETIQ_RATE_LIMIT_PER_MIN=100000`.
- Kiểm cổng trước khi chạy (`lsof -ti :4922 -sTCP:LISTEN`, `:4942`); cổng bận thì dừng đúng tiến trình cũ,
  không đổi cổng.

```sh
pnpm install --frozen-lockfile
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate          # tới 0015_derived_days
pnpm build
pnpm --filter @kinetiq/worker queue:migrate
```

- Mật khẩu, key thử **không** ghi vào tệp được commit, không in. Sinh vào tệp tạm quyền 600 ngoài repo:

```sh
umask 077; MT=$(mktemp -d)
cat > $MT/secrets.env <<EOF
ADMIN_EMAIL=lan.mtmetrics@kinetiq.local
ADMIN_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')9a
MEMBER_B_EMAIL=minhanh.mtmetrics@kinetiq.local
K_OWNER=fake-key-mt83-owner-$(openssl rand -hex 8)
K_CIRQA=fake-key-mt83-cirqa-$(openssl rand -hex 8)
EOF
set -a; . $MT/secrets.env; set +a
API=http://localhost:4922
db()   { docker exec kinetiq-postgres psql -U postgres -d kinetiq_e5_api -tA -c "$1"; }
call() { curl -s -w "\nHTTP %{http_code} %{time_total}s\n" -b "$MT/$1.jar" -H "Origin: $API" "$API$2"; }
```

- **Người A** (Quản trị, 90 ngày seed): `pnpm --filter @kinetiq/api seed:admin` với `ADMIN_EMAIL`/`ADMIN_PW`
  lấy từ môi trường; `pnpm --filter @kinetiq/db seed:days -- --email $ADMIN_EMAIL --days 90 --seed 7 --end 2026-12-12` (14/09–12/12/2026); rồi
  `pnpm --filter @kinetiq/worker scores:recompute -- --user $AID --from 2026-09-14 --to 2026-12-12` và
  `pnpm --filter @kinetiq/worker derived:recompute -- --user $AID --from 2026-09-14`.
- garmin-fake nền (ghi PID để dừng):
  `GARMIN_FAKE_PORT=4942 GARMIN_FAKE_DATA_DIR=<repo gốc>/data/spike/owner GARMIN_FAKE_VALID_KEYS="$K_OWNER,$K_CIRQA" GARMIN_FAKE_CIRQA_KEYS="$K_CIRQA" pnpm --filter @kinetiq/garmin-fake start`.
- API nền: `pnpm --filter @kinetiq/api start`; đăng nhập A vào `$MT/a.jar` bằng `POST /api/auth/sign-in/email`.
- **Người B** (chỉ Cirqa) và **người C** (key đủ): A gọi `POST /api/admin/users` (tên `Nguyễn Minh Anh`,
  `Trần Quốc Bảo`), chấp nhận lời mời bằng token trong `invite.url` vào `$MT/b.jar`/`$MT/c.jar` (không in token),
  thêm một dòng `passkey` thử bằng SQL như `isolation-check`, `PUT /api/sources/garmin` với `K_CIRQA`/`K_OWNER`,
  rồi `sync:once` 16/10–14/11/2026, `scores:recompute` 15/10–14/11, `derived:recompute --from 2026-10-15`.

## Ca kiểm

| Mã | AC | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-83-01 | Danh mục chung (#82) | `call a /api/metrics/catalog` | 200, 196 mã; phần tử cuối `workout.route` `support: "unsupported"`; khách không cookie 401 `UNAUTHENTICATED` |
| MT-83-02 | Màn Giấc ngủ | `call a "/api/metrics/sleep?date=2026-12-10"` | 200; `sleep.score 83`, `sleep.need 510`; `sleep.start -46` (23:14 tối 09/12), `sleep.end 417`; `circadian.optimal_window` `range {-80, 400}`; `sleep.vendor_bedtime_window` `{1335, 1395}`; `sleep.breathing_disruption` `no_data`, `sleep.vendor_score`, `nap.total`, `sleep.hypnogram` `unsupported` |
| MT-83-03 | Màn Hồi phục | `call a "/api/metrics/recovery?date=2026-12-10"` | `recovery.score 88`, `hrv.night_avg 61.8` kèm `baseline`; chuỗi `hrv.night_series` 93 điểm, `spo2.hourly` 8; `recovery.skin_temp`, `fitness.training_readiness` `unsupported`. Chi tiết dải và cảnh báo: [95-baseline-deviation.md](95-baseline-deviation.md) |
| MT-83-04 | Màn Strain | `call a "/api/metrics/strain?date=2026-12-12"` | `strain.target` `range {14.1, 17.1}`; `load.acute 34`, `load.chronic 51`, `load.acwr 0.68`; buổi `Đạp xe buổi sáng` Strain 8,4; `hrZones` 5/17,5/20/6,5/1 phút; `hr.series` 720 điểm |
| MT-83-05 | Màn Căng thẳng: số Garmin và số tự tính | `call a "/api/metrics/stress?date=2026-12-10"` | `stress.avg 27` (Garmin); `stress.self_avg 34`, `self_max 60`, `self_coverage 100`, `energy.self_wake 100`, `self_bed 65`, `self_charged 50`, `self_drained 42` (đọc từ `derived_days`, làm tròn theo danh mục); `stressDay.band "low"`, `energyDay.band "good"`, `calibration.stage "ready"`; `energy.vendor_series` 96 điểm; `stress.vendor_series` `unsupported` |
| MT-83-06 | Căng thẳng ngày chưa tính | `call a "/api/metrics/stress?date=2026-09-14"` (ngày đầu, chưa có dòng `derived_days`) | `stressDay`, `energyDay` `null`; 15 mã `stress.self_*`, `energy.self_*` đều `no_data` (không `unsupported`, không 0) |
| MT-83-07 | Căng thẳng người B (thiếu đeo) | `call b "/api/metrics/stress?date=2026-11-14"` | `stress.self_avg 70`, `self_coverage 38.5`, `stressDay.lowWear true`, `energy.self_bed 5`, `energyDay.band "depleted"` |
| MT-83-08 | Màn Thể lực | `call a "/api/metrics/fitness?date=2026-12-10"` | `fitness.vo2max 51.9`, `fitness.vendor_age 29`; `zones.*`, `fitness.endurance_score`… `unsupported` |
| MT-83-09 | Màn Cơ thể | `call a "/api/metrics/body?date=2026-12-10"` | `activity_day.steps 4515`; `body.weight_goal` `no_data` (không có cột lưu); `body.visceral_fat`, `device.*` `unsupported` |
| MT-83-10 | Cirqa: VO2 max `unsupported` | `call b "/api/metrics/fitness?date=2026-11-14"`; `call b "/api/metrics/trend?metric=fitness.vo2max&range=30&end=2026-11-14"` | `fitness.vo2max` `status "unsupported"`, `value null`; xu hướng `status "unsupported"`, 30 điểm `null`. Màn Cơ thể của B: `body.weight`… `unsupported` |
| MT-83-11 | `unsupported` khác `no_data` | So MT-83-02 và MT-83-06 | Mã chưa từng có số: `unsupported`; mã có lịch sử, ngày trống hoặc không có cột lưu: `no_data`; không mã nào bị bỏ khỏi `metrics` |
| MT-83-12 | Xu hướng 7 | `call a "/api/metrics/trend?metric=hrv.night_avg&range=7&end=2026-12-10"` | 7 điểm 04/12–10/12, cũ trước, `61.4 … 61.8`; `baseline {54.3, 5.72, 48.87, 60.32}`; `cycle` 2 khoảng |
| MT-83-13 | Xu hướng 30 | `call a "/api/metrics/trend?metric=hrv.night_avg&range=30"` | 30 điểm 13/11–12/12; `sleep.start&range=7`: phút âm trước nửa đêm (`-96`, `-25`) |
| MT-83-14 | Xu hướng 90 và ngày thiếu | `metric=load.acwr&range=90&end=2026-12-12`; `metric=stress.self_avg&range=90`; `metric=fitness.vo2max&range=30` | ACWR 90 điểm, 63 có số: 27 ngày đầu `null` (chưa đủ 28 ngày); Căng thẳng 89/90 (14/09 `null`, 15/09 86 … 12/12 59); VO2 max 12/30 có số, ngày thiếu `null` chứ không 0 |
| MT-83-15 | Xu hướng tự tính `no_data` | `call b "/api/metrics/trend?metric=stress.self_sleep_avg&range=7&end=2026-10-14"` | `status "no_data"`, 7 điểm `null` |
| MT-83-16 | Chi tiết hoạt động | `call a /api/activities/seed-7-2026-12-12`; `call c /api/activities/25003648031` | A: `cycling`, `date 2026-12-12`, `workout.strain 8.4`, `workout.rpe 7` (thô 70), `powerZones` có, `route {status:"unsupported"}`. C (`trail_running`, 08/11): `splitSummaries` RWD_STAND/RWD_RUN/RWD_WALK, **không có** `INTERVAL_ACTIVE`; RWD_RUN `noOfSplits 26`, `durationMin 15.1`, `distanceM 1798.6`, `avgSpeedMps 1.99` |
| MT-83-17 | 400 tiếng Việt | `sleep?date=2026-12-13`; `sleep?date=2026-02-30`; `sleep?date=`; `/api/metrics/vitals`; `trend?metric=abc&range=7`; `trend?metric=sleep.bedtime_recommended&range=7`; `trend?metric=hrv.night_avg&range=14`; `trend?range=7`; `trend?…&end=2026-12-13` | Đều 400 `VALIDATION_FAILED`, `details[0]` lần lượt: `date` `Không xem được ngày trong tương lai.`; `date` câu dạng YYYY-MM-DD (hai ca); `screen` `Màn phải là một trong: sleep, strain, recovery, stress, fitness, body.`; `metric` `Mã chỉ số không có trong danh mục.`; `metric` `Chỉ số này không có biểu đồ xu hướng.`; `range` `Khoảng xu hướng phải là 7, 30 hoặc 90 ngày.`; `metric` `Thiếu mã chỉ số (metric).`; `end` ngày tương lai |
| MT-83-18 | 404 | `call a /api/activities/999999`; `call a "/api/activities/%27%3Bdrop"` | 404 `NOT_FOUND` `Không tìm thấy hoạt động này.` |
| MT-83-19 | Cách ly | `call b /api/activities/seed-7-2026-12-12` (của A); `call a /api/activities/25073232194` (của B); `call a /api/activities/25003648031` (của C); rồi `KINETIQ_ISOLATION_PORT=4923 pnpm --filter @kinetiq/api isolation:check -- --out $MT/isolation` | Ba lệnh curl đều 404 cùng câu. `isolation:check`: sáu màn (query `date` là ngày B có dữ liệu), xu hướng, catalog đạt với A (200, thân không chứa dấu của B) và khách (401); `/api/activities/act-<dấu>` của B: A 404, khách 401; dòng `derived_days` của B: A thấy 0. Tổng `76 route, 180 lượt kiểm: 180 đạt` |
| MT-83-20 | p95 < 500 ms | `node tools/perf/today-p95.mjs --url "$API/api/<route>" --cookie-file $MT/a.cookie --requests 300 --concurrency 10 --warmup 30` cho từng route (cookie lấy từ `a.jar`, tệp quyền 600) | Mọi route p95 < 500 ms, `Không phải 2xx: 0` (bảng dưới) |
| MT-83-21 | EXPLAIN | `explain analyze` truy vấn xu hướng (`generate_series` nối trái `daily_metrics`, `scores` chọn phiên bản, `derived_days`) 90 ngày của A | Thực thi < 1 ms; với `enable_seqscan=off` dùng `daily_metrics_natural_key (user_id, …)`; không cần index mới |
| MT-83-22 | Ngủ trưa, ngày có giấc ngủ chính và ngủ trưa | Người có dữ liệu spike `sync:once` 16/10–14/11/2026 (garmin-fake): `call a "/api/metrics/sleep?date=2026-10-17"`; `call a "/api/metrics/sleep?date=2026-10-25"` | 17/10: `nap.total` `ok`, `value 64` (`sleeps.nap_seconds 3840`, `daily_metrics.nap_seconds` null); `naps` một giấc `startAt 2026-10-17T08:24:00.000Z`, `endAt …09:28:00.000Z` (15:24–16:28 giờ VN), `durationMin 64`, `source null`. 25/10: `nap.total 114`, `naps` hai giấc `[682, 718]` (11:22–11:58, 36p) và `[814, 892]` (13:34–14:52, 78p), sắp theo giờ bắt đầu |
| MT-83-23 | Ngủ trưa, ngày chỉ có ngủ trưa | `call a "/api/metrics/sleep?date=2026-10-18"` | 18/10 không có giấc ngủ chính: `sleep.asleep` `no_data`, nhưng `nap.total` `ok` `93` (lấy `daily_metrics.nap_seconds 5580`); `naps` một giấc `[831, 924]` (13:51–15:24 giờ VN), `durationMin 93` |
| MT-83-24 | Ngủ trưa, ngày không ngủ trưa | `call a "/api/metrics/sleep?date=2026-10-27"`; `call a "/api/metrics/sleep?date=2026-10-20"` | 27/10 (không có cột ngủ trưa ở hai bảng, người dùng từng có): `nap.total` `no_data`, `value null`, `naps []`. 20/10: Garmin báo `napTimeSeconds 0` nên `nap.total` `ok` `0` (số đo của nguồn, không phải thiếu dữ liệu), `naps []` |
| MT-83-25 | Xu hướng `nap.total` | `call a "/api/metrics/trend?metric=nap.total&range=30&end=2026-11-14"` | `status ok`, 30 điểm; 17/10 `64`, 18/10 `93`, 20/10 `0`, 25/10 `114`, 06/11 `49` (ngày chỉ ngủ trưa, lấy từ `daily_metrics`); 4 ngày `null`. Người chưa từng có cột ngủ trưa ở cả `sleeps` lẫn `daily_metrics` (có dữ liệu khác): `status unsupported` |

## Ngủ trưa (luồng `be-fix-w3`)

Chạy 12/12/2026 trên `kinetiq_e5_befix` (API cổng 4953, garmin-fake cổng 4954, `.env` có
`GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4954`): MT-83-22 … MT-83-25 **đạt**. Dữ liệu: một người (Quản trị)
nối key giả `fake-key-mt83n-…` (tệp tạm quyền 600), `sync:once` 16/10–14/11/2026 từ spike, rồi `scores:recompute`
15/10–14/11. Phản hồi thực tế (cookie không ghi):

```text
GET /api/metrics/sleep?date=2026-10-17 -> nap.total {status: ok, value: 64}; naps [{startAt: 2026-10-17T08:24:00.000Z, endAt: 2026-10-17T09:28:00.000Z, durationMin: 64, source: null}]
GET /api/metrics/sleep?date=2026-10-18 -> sleep.asleep no_data; nap.total {ok, 93}; naps [{startAt: 2026-10-18T06:51:00.000Z, endAt: 2026-10-18T08:24:00.000Z, durationMin: 93, source: null}]
GET /api/metrics/sleep?date=2026-10-25 -> nap.total {ok, 114}; naps 2 giấc (36p, 78p)
GET /api/metrics/sleep?date=2026-10-27 -> nap.total {no_data, null}; naps []
GET /api/metrics/sleep?date=2026-10-20 -> nap.total {ok, 0}; naps []
GET /api/metrics/trend?metric=nap.total&range=30&end=2026-11-14 -> ok; 17/10 64, 18/10 93, 20/10 0, 25/10 114, 06/11 49; 4 ngày null
```

`nap.sessions` là mã `list`: giá trị nằm ở trường `naps`, không ở `metrics`; suy được từ `day_series` `nap` nên
trả đúng cả ngày chỉ ngủ trưa.
| MT-83-22 | Dải nền Căng thẳng trên xu hướng | `call c "/api/metrics/trend?metric=stress.self_avg&range=30&end=2026-11-14"` (C, dữ liệu garmin-fake, `derived_days` từ 15/10) | `status "ok"`, `baseline {mean 40.96, sd 12.42, low 28.55, high 53.38}`: nền 28 ngày 17/10–13/11, không gồm 14/11; `low = μ − σ`, `high = μ + σ` như dải HRV. Giao diện ghi `Nền của bạn 29–53`. Cùng nền khi `range=90` (nền theo `end`, không theo cửa sổ) |
| MT-83-23 | Nền Căng thẳng đang học | `call c "/api/metrics/trend?metric=stress.self_avg&range=7&end=2026-10-22"`; rồi `end=2026-10-23` | 22/10 (7 ngày Căng thẳng trước đó): `status "ok"`, `baseline null` (`learning`, web hiện đang học vì `trendHasBaseline("stress.self_avg")` đúng). 23/10 (8 ngày): `baseline {32.47, 8.78, 23.69, 41.25}` |

## Kết quả lần chạy 12/12/2026

21/21 ca ĐẠT trên `kinetiq_e5_api` (đã merge `feat/e5-metrics`, migration tới 0015). Lượt bổ sung nền Căng thẳng (sau khi merge lại `feat/e5-metrics`): MT-83-22, MT-83-23 ĐẠT; trend `stress.self_avg` 90 ngày p50 12,4 ms, p95 16,2 ms, max 24,1 ms (C, 300 request, 10 luồng); truy vấn nền dùng `derived_days_natural_key`, thực thi 0,1 ms.

p95 với 300 request, 10 luồng, dữ liệu 90 ngày của A:

| Route | p50 | p95 | max |
|---|---|---|---|
| `catalog` | 5,1 ms | 7,0 ms | 20,2 ms |
| `sleep?date=2026-12-10` | 14,1 ms | 18,7 ms | 26,2 ms |
| `recovery?date=2026-12-10` | 148,9 ms | 178,8 ms | 220,4 ms |
| `strain?date=2026-12-12` | 16,9 ms | 20,9 ms | 25,7 ms |
| `stress?date=2026-12-10` | 20,0 ms | 23,8 ms | 26,6 ms |
| `fitness?date=2026-12-10` | 12,2 ms | 14,9 ms | 24,5 ms |
| `body?date=2026-12-10` | 14,3 ms | 20,0 ms | 30,9 ms |
| `trend hrv.night_avg 90` | 11,0 ms | 16,4 ms | 26,5 ms |
| `trend load.acwr 90` | 11,2 ms | 15,2 ms | 18,3 ms |
| `trend stress.self_avg 90` | 9,0 ms | 15,1 ms | 22,5 ms |
| `activities/seed-7-2026-12-12` | 26,2 ms | 57,7 ms | 76,7 ms |

Màn Hồi phục chậm nhất vì tính lại lịch sử lệch nền 90 ngày (`baselineDeviation`, CPU) mỗi request; một
luồng tuần tự p95 30,5 ms.
