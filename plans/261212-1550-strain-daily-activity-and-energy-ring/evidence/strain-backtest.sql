-- Backtest ngưỡng TRIMP trên kinetiq_e3_real. Chỉ đọc.
with days as (
  select s.user_id, s.score_date d, s.value stored_strain,
         (s.components->>'trimp')::float stored_trimp,
         (select (c->>'value')::float from jsonb_array_elements(s.components->'components') c where c->>'key'='hr_max') hrmax,
         (select (c->>'value')::float from jsonb_array_elements(s.components->'components') c where c->>'key'='hr_rest') hrrest,
         s.components->'flags' flags
  from scores s where s.kind='strain' and s.algo_version='1.1.0'
), win as (
  select d.*,
    coalesce((select sleep_end from sleeps w where w.user_id=d.user_id and w.source='garmin' and w.sleep_date=d.d),
             (d.d::timestamp + interval '4 hour') at time zone 'Asia/Ho_Chi_Minh') ws,
    coalesce((select sleep_start from sleeps w where w.user_id=d.user_id and w.source='garmin' and w.sleep_date=d.d+1),
             ((d.d+1)::timestamp + interval '4 hour') at time zone 'Asia/Ho_Chi_Minh') we,
    ((d.d+1)::timestamp + interval '4 hour') at time zone 'Asia/Ho_Chi_Minh' dayend_fallback
  from days d
), series as (
  select w.user_id, w.d, h.ts, h.bpm, w.hrmax, w.hrrest, w.ws, w.we,
         lead(h.ts) over (partition by w.user_id, w.d order by h.ts) nts
  from win w join hr_samples h on h.user_id=w.user_id and h.source='garmin' and h.ts>=w.ws and h.ts<w.we
  where h.bpm between 30 and 230
), smp as (
  select *, least(extract(epoch from (nts-ts))/60.0, 5) dtm,
         greatest(0, least(1, (bpm-hrrest)/nullif(hrmax-hrrest,0))) x
  from series where nts is not null
), per as (
  select *, x*0.64*exp(1.8*x) tpm from smp
), agg as (
  select user_id, d,
    sum(case when x>=0.30 then dtm*tpm else 0 end) t30,
    sum(case when x>=0.25 then dtm*tpm else 0 end) t25,
    sum(case when x>=0.20 then dtm*tpm else 0 end) t20,
    sum(greatest(0,least(1,(x-0.20)/0.10))*dtm*tpm) tramp,
    sum(case when x>=0.20 and x<0.30 then dtm else 0 end) min_light
  from per group by user_id, d
), act as (
  select w.user_id, w.d, count(a.*) n_act
  from win w left join activities a on a.user_id=w.user_id and a.source='garmin'
    and a.start_at>=w.ws and a.start_at< coalesce((select sleep_end from sleeps z where z.user_id=w.user_id and z.source='garmin' and z.sleep_date=w.d+1), w.dayend_fallback)
  group by w.user_id, w.d
)
select w.d, w.stored_trimp, a.t30, a.t25, a.t20, a.tramp, a.min_light, c.n_act,
       coalesce((select (value->>'steps')::int from (select null::jsonb value) z),0) steps,
       w.flags::text
from win w join agg a using (user_id, d) join act c using (user_id, d)
order by w.d;
