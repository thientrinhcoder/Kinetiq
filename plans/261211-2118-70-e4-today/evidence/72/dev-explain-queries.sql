begin;
set local role kinetiq_app;
\echo '== 1. scores của ngày xem'
explain (analyze, buffers) select kind, value, confidence, algo_version, components from scores where user_id = '<user_id>' and score_date = '2026-12-11';
\echo '== 2. Strain 7 ngày'
explain (analyze, buffers) select score_date, value from scores where user_id = '<user_id>' and kind = 'strain' and algo_version = '1.1.0' and score_date between '2026-12-05' and '2026-12-10';
\echo '== 3. daily_metrics 29 ngày'
explain (analyze, buffers) select metric_date, hrv_night_avg_ms, resting_hr_bpm, steps from daily_metrics where user_id = '<user_id>' and metric_date between '2026-11-13' and '2026-12-11';
\echo '== 4. sleeps 29 ngày'
explain (analyze, buffers) select sleep_date, asleep_seconds, avg_respiration_brpm from sleeps where user_id = '<user_id>' and sleep_date between '2026-11-13' and '2026-12-11';
\echo '== 5. cân nặng'
explain (analyze, buffers) select weight_kg from profiles where user_id = '<user_id>';
\echo '== 6. môn tập nhiều nhất 28 ngày'
explain (analyze, buffers) select activity_type from activities where user_id = '<user_id>' and start_at >= '2026-11-14T17:00:00Z' and start_at < '2026-12-11T17:00:00Z' group by activity_type order by count(*) desc, sum(duration_seconds) desc, activity_type asc limit 1;
\echo '== 7. buổi tập của ngày (khi chưa có Strain)'
explain (analyze, buffers) select source_activity_id, activity_type, name, start_at, duration_seconds from activities where user_id = '<user_id>' and start_at >= '2026-12-10T17:00:00Z' and start_at < '2026-12-11T17:00:00Z' order by start_at;
\echo '== 8. updatedAt'
explain (analyze, buffers) select (select max(finished_at) from sync_runs where user_id = '<user_id>' and status = 'succeeded') as last_sync, greatest((select max(created_at) from daily_metrics where user_id = '<user_id>'), (select max(created_at) from sleeps where user_id = '<user_id>')) as last_row;
rollback;
