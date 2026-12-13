#!/usr/bin/env bash
# Xuất dữ liệu thật (CHỈ ĐỌC) từ kinetiq_e3_real ra CSV cho các script backtest.
# Dùng: extract.sh <thư-mục-đầu-ra>
set -euo pipefail
OUT="${1:?cần thư mục đầu ra}"
mkdir -p "$OUT"
q() { # q <tên> <câu SQL>
  docker exec kinetiq-postgres psql -U postgres -d kinetiq_e3_real -v ON_ERROR_STOP=1 \
    -c "\\copy ($2) to stdout with csv header" > "$OUT/$1.csv"
}

q hr "select extract(epoch from ts)::bigint ts, bpm from hr_samples where source='garmin' order by ts"

q sleeps "select sleep_date, extract(epoch from sleep_start)::bigint s_start, extract(epoch from sleep_end)::bigint s_end,
  coalesce(nap_seconds,0) nap_seconds, asleep_seconds, vendor_score from sleeps where source='garmin' order by sleep_date"

q activities "select a.source_activity_id id, a.activity_type, extract(epoch from a.start_at)::bigint start_ts,
  a.duration_seconds, a.avg_hr_bpm,
  (select (e->>'activityTrainingLoad')::float from raw_payloads r, jsonb_array_elements(r.payload) e
     where r.endpoint='activities-search' and e->>'activityId'=a.source_activity_id limit 1) garmin_load
  from activities a where a.source='garmin' order by a.start_at"

q strain "select score_date, value strain, (components->>'trimp')::float trimp,
  (select (c->>'value')::float from jsonb_array_elements(components->'components') c where c->>'key'='hr_rest') hr_rest,
  (select (c->>'value')::float from jsonb_array_elements(components->'components') c where c->>'key'='hr_max') hr_max,
  components->'flags' flags, (components->'load'->>'acute')::float acute, (components->'load'->>'chronic')::float chronic, (components->'load'->>'acwr')::float acwr
  from scores where kind='strain' and algo_version='1.2.0' order by score_date"

q garmin_stress "select distinct on (d->>'calendarDate') d->>'calendarDate' as day,
  (d->'stress'->>'avgLevel')::int avg_level, (d->'stress'->>'maxLevel')::int max_level,
  (d->'stress'->>'restDurationInMillis')::bigint rest_ms,
  (d->'stress'->>'lowStressDurationInMillis')::bigint low_ms,
  (d->'stress'->>'mediumStressDurationInMillis')::bigint medium_ms,
  (d->'stress'->>'highStressDurationInMillis')::bigint high_ms,
  (d->'stress'->>'activityDurationInMillis')::bigint activity_ms,
  (d->'stress'->>'uncategorizedDurationInMillis')::bigint uncategorized_ms
  from raw_payloads r, jsonb_array_elements(r.payload->'data') d
  where r.endpoint='daily-summaries' and d->'stress' is not null
  order by d->>'calendarDate', r.fetched_at desc"

q hrv_status "select distinct on (payload->'hrvSummary'->>'calendarDate') payload->'hrvSummary'->>'calendarDate' as day,
  payload->'hrvSummary'->>'status' status, (payload->'hrvSummary'->>'weeklyAvg')::float weekly_avg,
  (payload->'hrvSummary'->>'lastNightAvg')::float last_night
  from raw_payloads where endpoint='hrv-daily' order by payload->'hrvSummary'->>'calendarDate', fetched_at desc"

q recovery "select score_date, value recovery, confidence from scores where kind='recovery' and algo_version='1.2.0' order by score_date"
q sleepscore "select score_date, value sleep_kinetiq, (select (c->>'value')::float from jsonb_array_elements(components->'components') c where c->>'key'='need_debt') need_debt, (select (c->>'value')::float from jsonb_array_elements(components->'components') c where c->>'key'='need') need_min, (select (c->>'value')::float from jsonb_array_elements(components->'components') c where c->>'key'='asleep') asleep_min from scores where kind='sleep' and algo_version='1.2.0' order by score_date"
q daily "select metric_date, steps, stress_avg, body_battery_max, body_battery_min, resting_hr_bpm, hrv_night_avg_ms from daily_metrics order by metric_date"
echo "xong: $OUT"
