# Lược đồ cơ sở dữ liệu Kinetiq

Nguồn sự thật là mã Drizzle trong [`packages/db/src/schema/`](../packages/db/src/schema/) và các
migration trong [`packages/db/drizzle/`](../packages/db/drizzle/). Tài liệu này tóm tắt bảng, cột
chính và khoá chống trùng; tên và kiểu đầy đủ của từng cột xem trong mã.

## Role và quyền

| Role | Thuộc tính | Dùng cho |
|---|---|---|
| `kinetiq_owner` | `LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`, chủ database và mọi bảng | Chạy migration (`pnpm --filter @kinetiq/db migrate`) |
| `kinetiq_app` | Cùng thuộc tính, không sở hữu bảng nào, không có quyền `CREATE` trên schema `public` | Kết nối lúc chạy của API và worker; chỉ `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| `kinetiq_scheduler` | `NOLOGIN`, không mật khẩu, `NOBYPASSRLS`; thành viên duy nhất là `kinetiq_owner` (`INHERIT FALSE`, `SET TRUE`) | Chủ hàm `list_sync_targets()`; xem [Ngữ cảnh hệ thống cho scheduler](#ngữ-cảnh-hệ-thống-cho-scheduler) |

Không role nào vượt được RLS. `kinetiq_app` không là thành viên của `kinetiq_scheduler`; `db:setup` dừng
với lỗi nếu phát hiện điều đó. Role tạo và cấp quyền bằng
[`setup-database.ts`](../packages/db/src/scripts/setup-database.ts) và
[`grant-app-privileges.sql`](../packages/db/sql/grant-app-privileges.sql); quyền mặc định
(`ALTER DEFAULT PRIVILEGES`) tự cấp DML cho bảng mới mà migration tạo.

Chuẩn bị một database mới tinh:

```sh
pnpm --filter @kinetiq/db db:setup   # tạo role (kể cả kinetiq_scheduler), database, cấp quyền (đọc .env ở gốc repo)
pnpm --filter @kinetiq/db migrate    # áp toàn bộ migration bằng kinetiq_owner
pnpm --filter @kinetiq/worker queue:migrate   # schema pgboss (hàng đợi pg-boss) bằng kinetiq_owner
```

Schema `pgboss` của hàng đợi pg-boss không đi qua migration drizzle: `queue:migrate` dùng chính pg-boss
tạo hoặc nâng schema (chủ `kinetiq_owner`), tạo hàng đợi rồi chạy
[`grant-pgboss-privileges.sql`](../apps/worker/sql/grant-pgboss-privileges.sql) để `kinetiq_app` chỉ có
`USAGE` và DML (không `CREATE`, không sở hữu đối tượng nào). Worker và API chạy pg-boss bằng `kinetiq_app`
với `migrate: false`. Thêm hàng đợi mới (ví dụ `sync-schedule` của lịch đồng bộ) thì chạy lại
`queue:migrate` trước khi khởi động worker. Chi tiết: [spike pg-boss](./spikes/pg-boss.md).

## Bảng auth (không bật RLS)

`user`, `session`, `account`, `verification`, `passkey` (Better Auth), `login_throttle` và `member_invite`
(link mời thành viên: chỉ SHA-256 của mã, dùng một lần, hết hạn 24 giờ, mỗi thành viên tối đa một link còn
hiệu lực). Các bảng này được đọc lúc đăng nhập hoặc mở link, trước khi có ngữ cảnh người dùng, nên không bật RLS. Quy tắc tài
khoản ở [auth-account-rules.md](./auth-account-rules.md).

## Bảng cá nhân

Ba mươi ba bảng dưới đây là **bảng cá nhân**: mỗi dòng thuộc đúng một người. Mọi bảng có
`user_id text not null` tham chiếu `user(id) on delete cascade` (xoá user là xoá sạch dữ liệu của
người đó), một khoá hoặc index bắt đầu bằng `user_id`, và `created_at`, `updated_at` kiểu
`timestamptz` (riêng `derived_days` chỉ có `computed_at`; `recommendations`, `weekly_summaries` chỉ có `generated_at`;
`proactive_alerts`, `ai_memories` chỉ có `created_at`; `ai_usage` chỉ có `updated_at`). RLS bật và ép (`FORCE`) trên đúng ba mươi ba bảng này (xem [RLS](#rls-và-ngữ-cảnh-người-dùng)).
Trong mã, danh sách là `healthSchema` của [`health.ts`](../packages/db/src/schema/health.ts).

| Bảng | Nội dung | Khoá chống trùng |
|---|---|---|
| `source_connections` | Key API của nguồn, mã hoá AES-256-GCM | `(user_id, source)` |
| `sync_runs` | Mỗi lần đồng bộ: nguồn kích hoạt, trạng thái, thời điểm, lỗi | khoá chính `id` (mỗi lần chạy là một dòng mới) |
| `history_backfills` | Tiến độ và điểm dừng của lần nạp lịch sử 28 ngày đầu tiên | `(user_id, source)` |
| `history_extensions` | Tiến độ nạp thêm dữ liệu cũ hơn 28 ngày, chỉ có khi người dùng bấm nạp | `(user_id, source)` |
| `raw_payloads` | Payload nguồn nguyên bản trước khi chuẩn hoá | `(user_id, source, endpoint, window_start)` |
| `daily_metrics` | Chỉ số theo ngày sinh lý | `(user_id, source, metric_date)` |
| `sleeps` | Giấc ngủ chính của đêm | `(user_id, source, sleep_date)` |
| `hr_samples` | Chuỗi nhịp tim trong ngày | khoá chính `(user_id, source, ts)` |
| `activities` | Buổi tập | `(user_id, source, source_activity_id)` |
| `scores` | Điểm Hồi phục, Giấc ngủ, Strain, Trạng thái tập luyện, Sẵn sàng tập | `(user_id, score_date, kind, algo_version)` |
| `notification_prefs` | Cài đặt tin sáng, giờ nhắc nhật ký và giờ tổng kết tuần | khoá chính `user_id` |
| `profiles` | Hồ sơ: năm sinh, giới tính, nền nhu cầu ngủ, cân nặng, chiều cao, hút thuốc | khoá chính `user_id` |
| `source_hr_profiles` | HRmax, nhịp nghỉ, LTHR và mốc năm vùng nhịp tim người dùng đặt trên nguồn | khoá chính `(user_id, source)` |
| `day_series` | Chuỗi trong ngày (HRV đêm, Body Battery, SpO2, nhịp bất thường, giấc ngủ trưa) | `(user_id, source, metric_date, kind)` |
| `activity_details` | Chi tiết một buổi tập: lap, Training Effect, tải, công suất, guồng chân, running dynamics, hiệp tạ | `(user_id, source, source_activity_id)` |
| `fitness_metrics` | VO2 max và tuổi thể lực theo ngày | `(user_id, source, metric_date)` |
| `body_measurements` | Lần cân sau cùng của ngày và thành phần cơ thể | `(user_id, source, measure_date)` |
| `cycle_days` | Ngày trong chu kỳ kinh nguyệt và giai đoạn | `(user_id, source, cycle_date)` |
| `derived_days` | Căng thẳng và Năng lượng tự tính theo ngày (chuỗi 2 phút, tổng hợp, hiệu chỉnh, số dư Năng lượng) | `(user_id, metric_date, kind, algo_version)` |
| `lab_results` | Kết quả xét nghiệm người dùng nhập tay hoặc đọc từ ảnh phiếu khám, mỗi dòng một chỉ số | khoá chính `id` (không có khoá tự nhiên: cùng chỉ số, cùng ngày được phép lặp) |
| `lab_extract_usage` | Bộ đếm lượt đọc phiếu khám bằng Claude của một người trong một ngày giờ Việt Nam | khoá chính `(user_id, day)` |
| `journal_items` | Danh mục mục nhật ký của từng người: mục có sẵn (có `key`) và mục riêng | khoá chính `id`; unique `(user_id, key)` |
| `journal_days` | Một ngày nhật ký đã ghi hoặc bị bỏ qua | khoá chính `(user_id, date)` |
| `journal_entries` | Mục đã ghi của một ngày; có dòng nghĩa là "có" | khoá chính `(user_id, date, item_id)` |
| `agent_profiles` | Hồ sơ an toàn của trợ lý: thuốc ảnh hưởng nhịp tim, bệnh nền, chấn thương, thai kỳ | khoá chính `user_id` |
| `recommendations` | Lời khuyên buổi sáng đã sinh, kèm ảnh chụp `facts` | khoá chính `(user_id, date, window)` |
| `weekly_summaries` | Tổng kết tuần Thứ Hai–Chủ nhật kèm chữ tin dựng sẵn | khoá chính `(user_id, week_start)` |
| `proactive_alerts` | Cảnh báo khuyên đi khám hoặc dấu hiệu ốm của một ngày kèm chữ tin dựng sẵn | khoá chính `(user_id, date, code)` |
| `ai_settings` | Trợ lý AI: đồng ý gửi dữ liệu và đọc lịch sử (kèm phiên bản thông báo, thời điểm), mục tiêu, cách xưng hô | khoá chính `user_id` |
| `ai_keys` | Khoá AI riêng, mã hoá AES-256-GCM; hãng, mô hình, bốn ký tự cuối, trạng thái `active`, `invalid`, `no_credit` | khoá chính `user_id` (mỗi người một khoá) |
| `ai_conversations` | Cuộc trò chuyện với trợ lý | khoá chính `id` |
| `ai_messages` | Câu hỏi và câu trả lời, trạng thái, số liệu dẫn chứng, hãng và mô hình đã trả lời; xoá cuộc trò chuyện là xoá theo | khoá chính `id`; unique `(user_id, client_message_id)` chống gửi trùng |
| `ai_memories` | Điều người dùng nhờ trợ lý ghi nhớ, 1–200 ký tự mỗi dòng | khoá chính `id` |
| `ai_usage` | Bộ đếm lượt hỏi (`chat`) và nhận định (`advice`) cùng số token theo ngày giờ Việt Nam | khoá chính `(user_id, day, kind)` |

Đồng bộ lại cùng dữ liệu thì ghi đè theo khoá chống trùng (`insert … on conflict … do update`), không
tạo bản trùng.

### Quy ước chung

- **Nguồn.** Cột `source` mặc định `'garmin'`, ràng buộc `CHECK` chỉ nhận nguồn đã hỗ trợ. Thêm nguồn
  (Apple Health, Xiaomi) thì mở rộng ràng buộc bằng migration.
- **Ngày sinh lý.** Các cột `*_date` kiểu `date`, là ngày lịch giờ Asia/Saigon của lần thức dậy sau
  giấc ngủ chính (mục 2.1 của [đặc tả công thức](./health-metrics-formula-spec.md)).
- **Đơn vị giữ như nguồn trả:** giây cho thời lượng, ms cho HRV, nhịp/phút, nhịp thở/phút, %. Tầng
  tính điểm đổi đơn vị khi cần (ví dụ giây sang phút). Ngoại lệ: thời lượng stress Garmin trả mili giây
  được đổi sang giây; khối lượng Garmin trả gam (cân nặng, xương, cơ, tạ) được đổi sang kg; giờ trong
  ngày (cửa sổ giờ ngủ, nhịp sinh học, điểm của `day_series`) là phút tính từ 00:00 giờ Việt Nam.
- **Bản thô.** `daily_metrics`, `sleeps`, `hr_samples`, `activities`, `source_hr_profiles`, `day_series`,
  `activity_details`, `fitness_metrics`, `body_measurements`, `cycle_days` có `raw_payload_id` (cho phép
  null) với khoá ngoại ghép `(user_id, raw_payload_id) → raw_payloads (user_id, id)`: dòng chuẩn hoá
  chỉ trỏ được tới bản thô của chính người đó. Không xoá lẻ được bản thô đang được tham chiếu; xoá user
  thì cascade cả hai phía.
- **Giá trị có danh sách cố định** dùng `text` kèm `CHECK`, cùng cách với bảng auth. Nhãn thô của
  nguồn (`stress_qualifier`, `hrv_status`, `circadian_status`, `te_label`) lưu nguyên, không CHECK.
- **Không lưu toạ độ.** Không cột nào nhận `startLatitude`, `startLongitude`, `endLatitude`,
  `endLongitude`, `locationName`, đường chạy hay ảnh buổi tập (`activityImages`); adapter bỏ các khoá đó
  khỏi bản thô `activities-search` và `activity-detail` trước khi lưu. Bản thô lưu trước khi có bộ lọc
  được dọn bằng `raw-payloads:scrub` (xem lệnh vận hành).
- **Tên buổi tập** (`activities.name`, `activityName` trong bản thô) giữ nguyên văn như Garmin, có thể chứa
  địa danh do Garmin tự đặt (`Quan 2 Running`). Trợ lý (E8) không được gửi tên buổi tập khi chưa bỏ địa danh.

### Cột chính

**`source_connections`**: `source`; `status` (`unverified` mặc định, `active`, `invalid`,
`needs_reauth`); `encrypted_key` (`bytea`, bản mã nối auth tag GCM 16 byte); `key_iv` (`bytea`);
`last_checked_at`; `last_error_code` (`INVALID_KEY`, `KEY_EXPIRED`, `RATE_LIMITED`,
`UPSTREAM_UNAVAILABLE` hoặc null, khớp `SourceErrorCode` của `@kinetiq/contracts`). Vòng đời trạng thái
ở [Trạng thái kết nối nguồn](#trạng-thái-kết-nối-nguồn).

**`sync_runs`**: `source`; `trigger` (`schedule` theo lịch, `manual` từ nút "Đồng bộ ngay",
`morning` trước tin sáng, `backfill` cho từng khúc nạp lịch sử); `status` (`queued` mặc định, `running`, `succeeded`, `failed`);
`requested_at`, `started_at`, `finished_at` (không sớm hơn `started_at`); `error_message`. Index
`(user_id, requested_at desc)` cho truy vấn lần đồng bộ gần nhất.

**`history_extensions`**: `source`; `status` (`pending`, `running`, `paused`, `cancelled`, `done`, `failed`); cửa sổ
`window_from`…`window_to` nạp từ ngày mới về ngày cũ, `next_chunk_to` là ngày cuối của khúc kế; `days_loaded`,
`days_total`; `empty_days` (số ngày liền không có dữ liệu), `source_exhausted`; `revision` tăng mỗi lần người dùng
đổi trạng thái để job cũ tự bỏ qua; `failures`, `last_error`, `next_run_at`.

**`history_backfills`**: `source`; `status` (`pending` mặc định, `running`, `done`, `failed`, trùng
`HistoryBackfill.status` của hợp đồng); cửa sổ cố định `window_from`, `window_to` (ngày giờ Việt Nam,
gồm hai đầu) và `days_total` (bằng số ngày của cửa sổ, 28); `chunk_days` (7); `days_loaded`;
`next_chunk_from` (điểm dừng: ngày đầu của khúc chưa xong, null khi và chỉ khi đã nạp đủ); `attempts`;
`last_error` (lời tiếng Việt của lần lỗi gần nhất); `last_run_id` (`sync_runs` của khúc gần nhất);
`started_at`, `finished_at`. CHECK giữ tiến độ nhất quán (`days_loaded` trong `0…days_total`,
`next_chunk_from` nằm trong cửa sổ, `done` thì không còn điểm dừng). Tách khỏi `source_connections` để
ngắt kết nối (xoá dòng key) không làm mất tiến độ: kết nối lại khi đã `done` thì không nạp lại. Xem
[Nạp lịch sử lần đầu](#nạp-lịch-sử-lần-đầu).

**`raw_payloads`**: `source`; `endpoint` (ví dụ `sleep-daily`); `window_start`, `window_end` (khoảng
ngày đã yêu cầu, gồm hai đầu); `payload jsonb`; `payload_hash` (SHA-256 hex); `fetched_at`.

**`daily_metrics`**: `metric_date`; `hrv_night_avg_ms`; `resting_hr_bpm`, `min_hr_bpm`, `max_hr_bpm`;
`steps`; `intensity_minutes_moderate`, `intensity_minutes_vigorous`; `stress_avg`;
`body_battery_max`, `body_battery_min`, `body_battery_latest`; `nap_seconds` (tổng ngủ trưa của ngày
**không có giấc ngủ chính**, không âm; ngày có giấc ngủ chính thì ngủ trưa nằm ở `sleeps.nap_seconds`
và cột này để null). Từ migration 0014: hoạt động ngày `steps_goal`, `distance_m`, `floors_up`,
`floors_down`, `kcal_active`, `kcal_resting`, `kcal_total`, `intensity_minutes_goal`, `water_ml`,
`water_goal_ml`; stress `stress_max`, `stress_rest_seconds`, `stress_low_seconds`,
`stress_medium_seconds`, `stress_high_seconds`, `stress_activity_seconds`,
`stress_uncategorized_seconds`, `stress_qualifier`; Body Battery `body_battery_charged`,
`body_battery_drained`, `body_battery_events jsonb` (`[{type, startAt, durationSec, impact}]`, null khi
nguồn không có mảng sự kiện); nhịp thở `resp_avg_brpm`, `resp_min_brpm`, `resp_max_brpm`; nhịp tim
`resting_hr_7d_bpm`, `abnormal_hr_threshold_bpm`; HRV `hrv_night_5min_high_ms`, `hrv_weekly_avg_ms`,
`hrv_baseline_low_upper_ms`, `hrv_baseline_balanced_low_ms`, `hrv_baseline_balanced_upper_ms`,
`hrv_status`; SpO2 `spo2_avg_pct`, `spo2_min_pct`, `spo2_latest_pct`, `spo2_sleep_avg_pct`,
`spo2_avg_7d_pct`; nhu cầu ngủ `sleep_need_baseline_min`, `sleep_need_actual_min`,
`sleep_need_next_min`; cửa sổ giờ ngủ `bedtime_window_start_min`, `bedtime_window_end_min`; nhịp sinh
học `circadian_window_start_min`, `circadian_window_midpoint_min`, `circadian_window_end_min`,
`circadian_last_midpoint_min`, `circadian_status`. Mọi cột chỉ số cho phép null (đêm không đeo đồng hồ).

**`sleeps`**: `sleep_date`; `sleep_start`, `sleep_end` (bắt buộc, `sleep_end > sleep_start`);
`asleep_seconds` (bắt buộc, không âm); `deep_seconds`, `light_seconds`, `rem_seconds`,
`awake_seconds`; `awake_count`; `avg_respiration_brpm`; `avg_spo2_pct`; `nap_seconds` (tổng ngủ trưa
của ngày); `vendor_score` (Sleep Score của Garmin, chỉ hiển thị). Từ migration 0014:
`unmeasurable_seconds`, `avg_hr_bpm`, `min_respiration_brpm`, `max_respiration_brpm`, `min_spo2_pct`,
`max_spo2_pct`, `spo2_avg_hr_bpm`, `avg_stress`, `deep_pct`, `light_pct`, `rem_pct`.

**`hr_samples`**: `ts`; `bpm` (lớn hơn 0). Lọc mẫu ngoài 30–230 là việc của tầng tính điểm.

**`activities`**: `source_activity_id` (mã buổi tập phía nguồn, dạng chuỗi); `activity_type`; `name`;
`start_at`; `duration_seconds`; `distance_m`; `avg_hr_bpm`, `max_hr_bpm`; `hr_zone_1_seconds` …
`hr_zone_5_seconds` (Strain dự phòng). Index `(user_id, start_at)`.

**`scores`**: `score_date`; `kind` (`recovery`, `sleep`, `strain`, `training_status`, `readiness`); `value numeric` (Hồi phục, Giấc
ngủ, Sẵn sàng tập trong 0–100, Strain trong 0–21, Trạng thái tập luyện là ACWR; Căng thẳng không nằm ở
đây mà ở `derived_days`); `algo_version` (semver); `confidence` (`provisional` khi nền có
7–13 ngày, `full` từ 14 ngày; dưới 7 ngày thì không có dòng điểm); `components jsonb not null`
(mặc định `{}`): thành phần, trọng số và cờ chất lượng (`flags`) ghi cùng lúc với điểm để lời giải thích
luôn khớp điểm đã lưu, hình dạng do `@kinetiq/scoring` quyết định. Khác `algo_version` thì lưu song
song.

**`notification_prefs`**: `morning_time time` (mặc định `06:25` từ 0025, trước đó `06:30`; giờ Asia/Saigon): giờ đồng
bộ và sinh khuyến nghị buổi sáng, lượt đồng bộ chạy đúng giờ này rồi job sinh khuyến nghị xếp ngay sau, người dùng
sửa ở `PUT /api/me/profile` (`morningTime`);
`telegram_enabled` (mặc định `false`); `journal_reminder_time time` (mặc định `22:00`, giờ Asia/Ho_Chi_Minh: từ giờ
này tới 03:59 form nhật ký tự hiện) và `journal_auto_prompt boolean` (mặc định `true`), cả hai thêm ở 0022;
`weekly_summary_time time` (mặc định `21:00`, giờ Asia/Ho_Chi_Minh, chạy Chủ nhật) thêm ở 0023.

**`journal_items`**: `id uuid`; `key text` (khoá cố định của mục có sẵn như `zinc`, `sick`; null với mục riêng; unique
`(user_id, key)` nên nhiều mục riêng cùng người vẫn lưu được); `name` (CHECK 1–40 ký tự sau khi bỏ khoảng trắng hai đầu);
`category` (CHECK `supplement`, `activity`, `tracking`); `kind` (CHECK `check`, `dose`, `quantity`, `scale`, `note`);
`default_amount numeric(10,2)` (null được, CHECK `> 0` và `<= 100000`); `unit` (null được, CHECK `mg`, `g`, `mcg`, `IU`,
`ml`, `vien`, `goi`, `tach`, `kcal`); CHECK `journal_items_kind_amount_check`: kiểu khác `dose`, `quantity` thì
`default_amount` và `unit` đều null; `enabled`, `is_private` (mặc định `true`, `false`); `sort_order integer`;
`archived_at timestamptz` (mục riêng đã "xoá"; CHECK `journal_items_preset_archive_check`: mục có `key` không lưu trữ
được, chỉ tắt). Unique `(user_id, id)` làm đích cho khoá ngoại ghép của `journal_entries`. Bộ 21 mục có sẵn là
`JOURNAL_PRESETS` trong [`journal.ts`](../packages/db/src/journal.ts); `ensureJournalPresets` chèn mục còn thiếu bằng
`on conflict (user_id, key) do nothing`, không ghi đè mục người dùng đã sửa.

**`journal_days`**: `date date` (ngày lịch giờ Asia/Ho_Chi_Minh; nhật ký ngày D gắn với Hồi phục sáng D + 1); `status`
(CHECK `filled` hoặc `skipped`). Ngày không có dòng là `empty` ở API.

**`journal_entries`**: `date`, `item_id uuid`; `amount numeric(10,2)` (CHECK `> 0` và `<= 100000`) và `unit` (CHECK như
`journal_items`) cho `dose`, `quantity`; `value smallint` (CHECK 1–5) cho `scale`; `text` (CHECK 1–500 ký tự) cho `note`.
Khớp trường với kiểu mục do API kiểm. Khoá ngoại ghép `(user_id, date)` tới `journal_days` (`on delete cascade`: xoá
ngày là xoá entry) và `(user_id, item_id)` tới `journal_items (user_id, id)` (NO ACTION: entry chỉ trỏ tới mục của chính
người đó, mục đang có entry không xoá được). Chỉ mục `journal_entries_user_item_date_idx` trên `(user_id, item_id, date)`
cho truy vấn theo mục. `readSickDates` trả các ngày có entry của mục `key = 'sick'` (ngày ốm cho công thức điểm và nền
nhịp nghỉ của Căng thẳng, Năng lượng). `PUT /api/me/journal/days/:date` chỉ thay entry của mục chưa lưu trữ; entry của
mục riêng đã lưu trữ giữ nguyên. API chặn liều dưới 0,01 hoặc lẻ quá hai chữ số thập phân trước khi xuống cột
`numeric(10,2)` (làm tròn 0,004 thành 0 sẽ vi phạm CHECK `> 0`), và chỉ nhận giờ nhắc 18:00–23:30 bước 15 phút; cột
`journal_reminder_time` không có CHECK nên giá trị cũ ngoài khoảng vẫn đọc được.

**`agent_profiles`**: hồ sơ an toàn của trợ lý (Spec §10.9), mỗi người một dòng; chưa có dòng thì API trả mặc định.
`hr_medication text` (mặc định `none`, CHECK `none`, `beta_blocker`, `other_rate_control`, `unspecified`); `conditions
text[]` (mặc định `{}`, CHECK là tập con của `cardiovascular`, `hypertension`, `diabetes`, `asthma`, `other` và không có
phần tử null); `injuries jsonb` (mặc định `[]`, CHECK `agent_profiles_injuries_check`: mảng tối đa 10 phần tử, mỗi phần
tử có `area` thuộc `knee`, `ankle`, `lower_back`, `shoulder`, `wrist`, `other`, `note` là chuỗi tối đa 80 ký tự hoặc
null); `pregnant boolean` (mặc định `false`; chỉ đặt được khi `profiles.sex` khác `male`, do API kiểm vì nằm ở bảng
khác). Không lưu tên thuốc hay chẩn đoán. Danh mục bệnh nền cần người có chuyên môn y tế duyệt trước khi mở cho người
ngoài gia đình.

**`recommendations`**: lời khuyên buổi sáng đã sinh (Spec §10.8). `date date` (ngày giờ Asia/Ho_Chi_Minh); `window text`
(mặc định và CHECK chỉ `morning`: bản 16:00 và 21:00 tính khi đọc; `window` là từ khoá SQL nên câu lệnh viết tay phải
đặt trong ngoặc kép); `source` (CHECK `rules`, `llm`); `model text` (CHECK `recommendations_model_check`: có khi và chỉ
khi `source = 'llm'`); `payload jsonb` (`DayAdvice` của contracts, CHECK object); `facts jsonb` (ảnh chụp đầu vào để
tin Telegram và thẻ dùng cùng số, CHECK object); `algo_version`; `generated_at`; `data_status text` (mặc định
`insufficient_data`, CHECK `recommendations_data_status_check`: `ready` khi sinh lúc đã có Hồi phục đêm qua,
`insufficient_data` khi là bản lùi). Sinh lại cùng khoá thì ghi đè, trừ hai trường hợp: bản `ready` không bị thay bằng
bản thiếu dữ liệu, và lượt sinh lại khi dữ liệu về muộn chỉ thay bản thiếu dữ liệu. API chỉ dùng bản `ready`; bản thiếu
dữ liệu thì dựng lại khi đọc.

**`weekly_summaries`**: tổng kết tuần (Spec §10.10). `week_start date` (CHECK `weekly_summaries_week_start_check`: Thứ
Hai, `extract(isodow) = 1`); `payload jsonb` (`WeeklySummary` của contracts, CHECK object); `message_text` (chữ tin
Telegram, CHECK không rỗng sau khi bỏ khoảng trắng); `generated_at`. Chạy lại cùng tuần thì ghi đè, không thêm dòng.

**`proactive_alerts`**: cảnh báo chủ động (Spec §9, §10.10). `date date`; `code` (CHECK `illness`, `rhr_very_high`,
`spo2_low`); `payload jsonb` (`RecommendationAlert` của contracts, CHECK object); `message_text` (CHECK không rỗng);
`created_at`. Khoá chính `(user_id, date, code)` nên sinh lại cùng ngày không tạo dòng thứ hai.

**`profiles`**: `birth_year integer` (null được, CHECK `1900` đến năm hiện tại giờ Asia/Ho_Chi_Minh;
giá trị chặn trên chỉ tăng nên dòng đã ghi không thành sai); `sex` (`male`, `female`, `unspecified`,
mặc định `unspecified`); `sleep_need_base_min integer` (null được, CHECK 390–570 phút);
`height_cm real` (null được, CHECK 100–230 cm); `smoking_status` (`never`,
`former`, `current`, `unspecified`, mặc định `unspecified`); `smoking_quit_year integer` (null được, CHECK `1900`
đến năm hiện tại giờ Asia/Ho_Chi_Minh, và CHECK chỉ có giá trị khi `smoking_status = 'former'`);
`weekly_intensity_goal_min integer` (null được, CHECK 30–1500 phút: mục tiêu phút cường độ tuần, null thì công thức
dùng 150); `training_goal text` (`maintain`, `improve`, `biohack`, mặc định `maintain`: mục tiêu thể lực quyết định
vùng tim được khuyên tập). Chiều cao dùng để tính BMI cho lần khám tự nhập;
hút thuốc chưa vào công thức nào. Cân nặng không còn ở `profiles` (từ 0021): nó là dòng `source = 'manual'` của
`body_measurements`. Chưa có dòng thì `GET /api/me/profile` trả mặc định
`{ birthYear: null, sex: "unspecified", sleepNeedBaseMin: null, heightCm: null, smokingStatus: "unspecified", smokingQuitYear: null,
weeklyIntensityGoalMin: null, trainingGoal: "maintain", morningTime: "06:25" }` (`morningTime` đọc và ghi ở
`notification_prefs.morning_time` bằng upsert, thân chỉ có `morningTime` không tạo dòng `profiles`);
`PUT` upsert trong `withUserContext` của chính người gọi, kiểm lại hồ sơ sau khi gộp (năm bỏ thuốc chỉ đi với
`former` và không trước năm sinh, sai thì 400), và chỉ xếp tính lại 28 ngày gần nhất khi thân có `birthYear`,
`sex` hoặc `sleepNeedBaseMin`; thân còn gửi `weightKg` thì 400. Chính sách RLS của `profiles` lọc theo dòng nên phủ cả các cột này.

**`lab_results`**: `id uuid`; `measured_on date` (ngày khám); `analyte` (CHECK 13 mã của
[danh mục xét nghiệm](./lab-results-catalog.md): `glucose_fasting`, `hba1c`, `cholesterol_total`, `ldl_c`, `hdl_c`,
`triglycerides`, `bp_systolic`, `bp_diastolic`, `uric_acid`, `creatinine`, `alt`, `ast`, `other`); `name` (null được;
bắt buộc với `other`); `value real` (nguyên đơn vị đã nhập, không quy đổi); `unit text` (rỗng được với `other`);
`ref_low`, `ref_high real` và `ref_text` (khoảng tham chiếu in trên phiếu, null khi phiếu không có); `lab_name`
(nơi khám, null được); `source` (CHECK `manual` hoặc `photo`; `photo` chỉ ghi lại số được đọc từ ảnh, không lưu
ảnh). Chỉ mục `lab_results_user_measured_idx` trên `(user_id, measured_on desc)`. Cờ "ngoài khoảng tham chiếu" không
lưu mà tính lúc đọc từ `value`, `ref_low`, `ref_high`. Ràng buộc đơn vị theo chỉ số và tên bắt buộc của `other` nằm ở
hợp đồng (`LabResultSchema`) và API kiểm trên dòng sau khi gộp, không ở CHECK. `/api/me/lab-results` luôn lọc theo
phiên; dòng của người khác trả 404. Kết quả xét nghiệm không vào công thức điểm nào.

**`lab_extract_usage`**: `user_id`, `day date` (ngày giờ `Asia/Ho_Chi_Minh` lúc API nhận tệp), `count integer` (CHECK
`>= 0`), `updated_at`. Chỉ là bộ đếm: không lưu tệp, tên tệp hay kết quả đọc. `POST /api/me/lab-results/extract` tăng
`count` bằng một câu lệnh `insert … on conflict (user_id, day) do update set count = count + 1 where count < giới hạn`
nên đúng khi nhiều instance cùng chạy; không có dòng được trả về nghĩa là đã hết lượt. Lượt không hoàn lại. Mỗi
người mỗi ngày dùng tối đa một dòng, nên bảng không cần dọn.

**`source_hr_profiles`**: `source`; `hr_max_used_bpm` (CHECK 100–240), `hr_rest_used_bpm` (25–120),
`lthr_bpm` (80–240), `zone1_floor_bpm` … `zone5_floor_bpm` (mỗi mốc 30–240, hai mốc liền nhau cùng có
giá trị thì mốc sau lớn hơn); mọi cột bpm cho phép null; `raw_payload_id` trỏ bản thô `heart-rate-zones`
đã dùng. Upsert mỗi lần đồng bộ từ bản thô `heart-rate-zones` mới nhất. Luồng tính điểm đọc bằng
`readHrProfile(db, userId, source)` trong
[`normalized-store.ts`](../apps/worker/src/sync/normalized-store.ts), trả `{ hrMaxBpm, hrZoneFloorsBpm }`
khớp `ProfileInput` của `@kinetiq/scoring` (thiếu một mốc thì `hrZoneFloorsBpm` null; chưa có dòng thì cả
hai null, công thức dùng Tanaka và Karvonen, Spec §6.1, §8). Cột `training_method` (từ 0014) giữ nhãn
`trainingMethod` của bộ vùng đã chọn.

**`day_series`**: `metric_date`; `kind` (`hrv`, `body_battery`, `spo2`, `hr_abnormal`, `nap` từ 0016);
`points jsonb` (CHECK là mảng) dạng `[[phút từ 00:00 giờ Việt Nam, giá trị | null], …]`, phút tăng dần, có
thể âm (mẫu HRV, SpO2 trước nửa đêm của đêm gắn ngày thức dậy) trong `-1440…2880`. Riêng `nap`: mỗi phần tử
là một giấc ngủ trưa `[phút bắt đầu, phút kết thúc]` tính từ 00:00 giờ Việt Nam của `calendarDate`, sắp theo
giờ bắt đầu (`[[785, 830]]` là 13:05–13:50). Ngày không có điểm nào thì không có dòng.

**`activity_details`**: một dòng cho mỗi dòng `activities` (khoá ngoại
`(user_id, source, source_activity_id) → activities` cascade); `start_at`; `detail_fetched` (đã có bản
thô `activity-detail:<id>`); `is_pr`, `lap_count`; `moving_seconds`, `elapsed_seconds`;
`speed_avg_mps`, `speed_max_mps`, `gap_mps`; `hr_min_bpm`; `power_avg_w`, `power_max_w`,
`power_norm_w`, `power_zone_1_seconds` … `power_zone_5_seconds`; `cadence_avg_spm`, `cadence_max_spm`,
`ground_contact_ms`, `vertical_oscillation_cm`, `vertical_ratio_pct`, `stride_length_cm`;
`elevation_gain_m`, `elevation_loss_m`, `elevation_min_m`, `elevation_max_m`; `te_aerobic`,
`te_anaerobic`, `te_label`, `vendor_load`; `kcal`, `kcal_bmr`; `intensity_minutes_moderate`,
`intensity_minutes_vigorous`; `body_battery_delta`; `water_loss_ml`; `stamina_begin_pct`,
`stamina_end_pct`, `stamina_min_pct`; `impact_load`; `temp_avg_c`, `temp_min_c`, `temp_max_c`;
`recovery_hr_bpm`; `rpe`, `feel`, `compliance_pct`; `total_sets`, `total_reps`; `splits`, `best_splits`,
`strength_sets` (jsonb, mặc định `[]`, CHECK là mảng; hiệp tạ có `maxWeightKg`, `volumeKg` đã đổi từ gam).

**`fitness_metrics`**: `metric_date`; `vo2max`, `vo2max_cycling`; `fitness_age`,
`fitness_age_previous`, `chronological_age`, `fitness_age_bmi`, `fitness_age_rhr_bpm`,
`vigorous_days_avg`, `vigorous_minutes_avg`. Thiết bị không đo VO2 max (Cirqa) thì cột null hoặc không
có dòng.

**`body_measurements`**: `measure_date`; `measured_at`; `weight_kg` (CHECK null hoặc > 0), `bmi`,
`body_fat_pct`, `body_water_pct`, `bone_mass_kg`, `muscle_mass_kg`, `visceral_fat`, `metabolic_age`,
`physique_rating`. Ngày mà mọi số đo đều null thì không có dòng. `source` là `garmin` hoặc `manual` (từ 0021):
dòng `manual` là một lần khám người dùng tự nhập qua `/api/me/body-measurements/:date` (tối đa một dòng mỗi ngày,
`raw_payload_id` luôn null, CHECK `body_measurements_manual_raw_check`), không có `bmi` (BMI tính lúc đọc từ cân
nặng của dòng và `profiles.height_cm`). Màn chỉ số, xu hướng, nước gợi ý và Strain đọc qua
[`packages/db/src/body-measurements.ts`](../packages/db/src/body-measurements.ts): với từng chỉ số lấy lần đo mới
nhất của mọi nguồn, trùng ngày thì `manual` thắng; công thức dùng cân nặng tính đến từng ngày. Đồng bộ Garmin chỉ
xoá và ghi dòng `source = 'garmin'`. Lưu hay xoá lần khám làm đổi cân nặng thì xếp tính lại điểm 28 ngày gần nhất.

**`cycle_days`**: `cycle_date`; `phase` (`menstrual`, `follicular`, `ovulation`, `luteal`, null khi
nguồn không đủ thông tin); `day_in_cycle` (≥ 1); `cycle_start` (≤ `cycle_date`); `predicted`.

**`derived_days`** (từ 0015): Căng thẳng (Spec §16) và Năng lượng (Spec §17) do worker tự tính, không gắn
nguồn. `metric_date`; `kind` (`stress`, `energy`); `algo_version`; `summary jsonb` (object) là `StressDay`
hoặc `EnergyDay` của `@kinetiq/contracts` bỏ `series` và `calibration`; `series jsonb` (mảng)
`[[phút từ 00:00 giờ Việt Nam, giá trị | null], …]` (Căng thẳng mỗi 2 phút, `null` ở bước không tính;
Năng lượng mỗi 10 phút); `calibration jsonb` (object; Căng thẳng: nền nhịp nghỉ theo §2.2, Năng lượng:
`calibrating`/`ready` với `daysCollected` 0…3); `carry jsonb` số dư mang sang ngày sau
`{ level, gapMin, daysCollected }` (CHECK: bắt buộc ở `energy`, null ở `stress`); `computed_at` lần tính gần
nhất. Đối tượng đầy đủ để trả API là `{ ...summary, calibration, series }`, parse lại bằng `StressDaySchema`
hoặc `EnergyDaySchema`. Ngày D của cả hai là cửa sổ từ `sleep_start` giấc chính D (thiếu thì 04:00 D) tới
`sleep_start` giấc chính D + 1 (thiếu thì 04:00 D + 1), cắt ở lần đồng bộ cuối khi ngày chưa hết. Ngày không
có mẫu nhịp tim thì không có dòng (thiếu dữ liệu, không ghi 0). Nền 28 ngày của `stress.avg` không lưu: tính
khi đọc bằng `stressBaselines` của `@kinetiq/scoring` từ các dòng `stress` trước ngày đó.

Job `recompute-derived` (xếp sau mỗi job `recompute-scores` xong, cùng ngày) tính lại trong một transaction
giữ `pg_advisory_xact_lock` theo người dùng: Căng thẳng các ngày đổi P và P + 1 (chỉ cập nhật dòng có nội
dung khác, bỏ qua `updatedAt`, nên `computed_at` chỉ đổi ở ngày thật sự đổi), Năng lượng tuần tự từ ngày
sớm nhất đổi tới hôm nay, bắt đầu từ `carry` của dòng `energy` đã đóng (`atBed` khác null) gần nhất trước
đó; dòng chưa đóng ở giữa được tính lại cả Căng thẳng và Năng lượng (không có thì từ ngày đầu có mẫu,
E = 50). Lô cuối của `recompute-history` xếp job `full` tính lại cả chuỗi với điểm của phiên bản mới. Giấc ngủ trưa đọc từ `day_series` loại `nap` (`[[phút bắt đầu, phút kết thúc], …]`), chưa có
dòng thì coi như không ngủ trưa.

```bash
# Tính lại Căng thẳng mọi ngày từ --from tới hôm nay và Năng lượng tuần tự (không qua hàng đợi); cần
# scores:recompute của khoảng đó trước để có Hồi phục và nhu cầu ngủ. Mã thoát 1 khi có ngày không qua schema.
pnpm --filter @kinetiq/worker derived:recompute -- --user <email hoặc id> --from YYYY-MM-DD
```

## Từ bản thô tới bảng chuẩn hoá

Một lần đồng bộ (`syncUser` trong [`apps/worker/src/sync/sync-user.ts`](../apps/worker/src/sync/sync-user.ts))
đi theo thứ tự dưới đây; mọi bước đọc, ghi bảng cá nhân chạy trong `withUserContext` của chính người
đang đồng bộ:

1. Mở `sync_runs`: nhận dòng `queued` có sẵn hoặc tạo dòng mới, đặt `running` và `started_at`.
2. Đọc key bằng `readSourceKey`, kéo dữ liệu bằng `HealthSource.fetchWindow` (adapter từ registry).
   Endpoint theo khoảng (`daily-summaries`, `activities-search`) luôn cho một payload, kể cả rỗng
   (`[]`), để payload đó thay bản cũ của cùng cửa sổ; endpoint theo ngày bỏ ngày không có dữ liệu.
   Endpoint tĩnh `heart-rate-zones` (không theo ngày) gọi đúng một lần mỗi lần kéo; payload mang
   `window_start = window_end` = ngày giờ Việt Nam lúc kéo, nên đồng bộ lại trong ngày ghi đè đúng một dòng
   và mỗi ngày đồng bộ giữ một bản chụp; rỗng (204) thì không lưu. `daily-stress` chỉ nhận tối đa 7
   ngày nên được chia thành các cửa sổ 7 ngày liền nhau, mỗi cửa sổ một payload. `fitness-age` và
   `menstrual-summary` hỏi trạng thái tại ngày `to`; 204 là không có dữ liệu (không lưu, không lỗi);
   chu kỳ lùi theo ngày đầu chu kỳ để phủ cả khoảng (tối đa 4 lời gọi). Chi tiết buổi tập
   (`activity-detail`) gọi cho buổi trong `activities-search` chưa có bản thô `activity-detail:<id>`
   (`readKnownActivityDetailIds`) và cho mọi buổi bắt đầu trong 3 ngày gần nhất theo giờ Việt Nam
   (`ACTIVITY_DETAIL_REFRESH_DAYS`, bắt sửa đổi trên Garmin Connect), lưu với
   `endpoint = activity-detail:<id>` và cửa sổ là ngày bắt đầu buổi; 404 (buổi đã xoá) bị bỏ qua. Lỗi
   riêng của một buổi (403, 5xx, hết giờ chờ) chỉ bỏ qua buổi đó: lần đồng bộ vẫn thành công, worker ghi
   cảnh báo (mã buổi, mã lỗi, không có payload), `counts.activityDetailsSkipped` tăng, lần sau kéo lại; 3
   buổi lỗi liên tiếp, lỗi key hay 429 vẫn dừng cả lần đồng bộ. Bản thô `activities-search` và
   `activity-detail` được bỏ khoá toạ độ, địa danh, đường chạy, ảnh trước khi lưu.
3. Ghi `raw_payloads`, upsert theo `(user_id, source, endpoint, window_start)`. `payload_hash` là
   SHA-256 hex của JSON đã sắp khoá ở mọi tầng, nên cùng nội dung cho cùng băm dù thứ tự khoá khác.
   Đồng bộ lại cùng khoá không thêm dòng: băm trùng thì chỉ `fetched_at` (và `window_end` theo lần kéo
   mới, cùng cửa sổ thì không đổi) được cập nhật, `payload`, `updated_at` giữ nguyên; băm khác thì thay
   `payload`, `payload_hash`, `updated_at`.
4. Đọc lại từ database các dòng `raw_payloads` có khoảng ngày giao `[from − 1, to + 1]` (nới một ngày
   để giấc ngủ, HRV của payload ngày giáp ranh vẫn vào đúng ngày), rồi chuẩn hoá bằng hàm thuần
   `normalizeGarmin` của `@kinetiq/sources`
   ([`normalize.ts`](../packages/sources/src/garmin/normalize.ts)). Chuẩn hoá luôn đi từ dòng đã lưu,
   không từ đối tượng trong bộ nhớ, nên chuẩn hoá lại cho kết quả giống hệt.
5. Thay các dòng chuẩn hoá của `[from, to]` (`replaceNormalizedRange` trong
   [`normalized-store.ts`](../apps/worker/src/sync/normalized-store.ts)): upsert `daily_metrics`,
   `sleeps`, `hr_samples`, `activities`, `day_series`, `activity_details` (sau `activities`),
   `fitness_metrics`, `body_measurements`, `cycle_days` theo khoá chống trùng, mỗi dòng có `raw_payload_id` và
   `updated_at = now()`; rồi xoá dòng trong khoảng mà bước này không ghi (`updated_at < now()`), tức
   dòng đã biến mất khỏi nguồn (buổi tập bị xoá trên Garmin Connect). Dòng còn nguyên giữ `id`.
   Cùng transaction, `replaceHrProfile` chuẩn hoá bản thô `heart-rate-zones` mới nhất (`fetched_at`) và
   upsert `source_hr_profiles` theo `(user_id, source)`; không có bộ vùng dùng được thì giữ dòng cũ. Đổi
   hồ sơ nhịp tim không tự xếp `recompute-scores`.
6. Dữ liệu về muộn: so kết quả chuẩn hoá của bản thô trước và sau lần ghi, cộng dòng vừa xoá, ra các
   ngày sinh lý có dữ liệu đổi (`changedPhysiologicalDays` trong
   [`changed-days.ts`](../apps/worker/src/sync/changed-days.ts)): giấc ngủ gắn ngày thức dậy (giờ dậy
   đổi thì thêm ngày trước), mẫu nhịp tim và buổi tập theo ngày sinh lý `[giờ dậy D, giờ dậy D + 1)`,
   thiếu giấc ngủ chính thì mốc 04:00 (buổi qua mốc chạm cả hai ngày); chi tiết buổi tập theo ngày sinh
   lý của giờ bắt đầu; `day_series`, `fitness_metrics`, `body_measurements`, `cycle_days` theo ngày của
   dòng. Có ngày đổi thì xếp một job
   `recompute-scores` `{ userId, dates }`, id `jobIdFromKey("recompute-scores", "<user>:<run>")`, ngay
   trong transaction (pg-boss ghi job qua tuỳ chọn `db`): dữ liệu commit thì job có; không có gì đổi
   thì không xếp. Handler gọi `recomputeScores` của `@kinetiq/scoring` (hiện chỉ ghi log có cấu trúc).
   Bước 3–6 và đóng `sync_runs` (`succeeded`) nằm trong một transaction; lỗi ở đâu cũng đóng `failed`
   kèm `error_message` tiếng Việt.

Quy tắc chuẩn hoá Garmin (theo [quy tắc nhiều thiết bị](./garmin-multi-device-rules.md)):

| Bảng | Nguồn | Quy tắc |
|---|---|---|
| `sleeps` | `sleep-daily` | `sleep_date` = ngày giờ Việt Nam của `sleepEndTimestampGMT`; `sleepTimeSeconds` null thì không có dòng; `nap_seconds` = `napTimeSeconds` |
| `daily_metrics` | `daily-summaries` (`calendarDate`), `heart-rate-daily`, `hrv-daily`, `sleep-daily` | Nhịp nghỉ, thấp, cao lấy `heart-rate-daily` trước, thiếu thì `daily-summaries`; HRV gắn ngày giờ Việt Nam của `sleepEndTimestampGMT` trong `hrv-daily`; ngủ trưa của ngày không có giấc ngủ chính vào `nap_seconds`. Ngày mọi trường đều null thì không có dòng. `raw_payload_id` ưu tiên `daily-summaries`, rồi `heart-rate-daily`, `hrv-daily`, `sleep-daily` |
| `hr_samples` | `heart-rate-daily: heartRateValues` | Mẫu nhịp null hoặc ≤ 0 bị bỏ; trùng `ts` giữ một |
| `activities` | `activities-search` | Mỗi `activityId` một dòng; `startTimeGMT` không có hậu tố hiểu là UTC; buổi chồng nhau đều lưu |
| `daily_metrics` (cột 0014) | `daily-summaries`, `daily-stress`, `body-battery`, `spo2-daily`, `heart-rate-daily`, `hrv-daily`, `sleep-daily` | Stress trung bình và thời gian theo mức: `daily-summaries` trước (mili giây đổi giây), thiếu thì `daily-stress` (giây); Body Battery nạp/tiêu/sự kiện: `daily-summaries` trước, thiếu thì `body-battery`; SpO2 trung bình/thấp/gần nhất: `spo2-daily` trước, thiếu thì `daily-summaries.pulseOx`; stress âm (giá trị gác -1, -2) thành null; nhu cầu ngủ, cửa sổ giờ ngủ, nhịp sinh học từ `sleep-daily` theo `calendarDate`. `raw_payload_id` theo thứ tự `daily-summaries`, `heart-rate-daily`, `hrv-daily`, `sleep-daily`, `spo2-daily`, `daily-stress`, `body-battery` |
| `day_series` | `hrv-daily: hrvReadings`, `body-battery: bodyBatteryValuesArray`, `spo2-daily: spO2HourlyAverages`, `heart-rate-daily: abnormalHRValuesArray`, `sleep-summaries: dailyNapDTOS` | Cột giá trị theo danh sách mô tả (`…DescriptorDTOList`), thiếu thì cột 1; mẫu giá trị null bị bỏ; trùng phút thì mẫu sau thắng; HRV gắn ngày thức dậy. `nap`: `napStartTimestampGMT`, `napEndTimestampGMT` theo `calendarDate`, giấc thiếu mốc hoặc kết thúc không sau bắt đầu bị bỏ; payload `sleep-summaries` kéo sau thay giấc trưa của ngày chung |
| `activity_details` | `activities-search` + `activity-detail:<id>` | `summaryDTO` thắng ở tốc độ, công suất, độ cao, calo, tải, nhiệt độ; phần tử tìm thắng ở guồng chân, running dynamics, Training Effect; `splits` từ `splitSummaries`; `best_splits` từ `fastestSplit_<mét>` > 0; `strength_sets` từ `summarizedExerciseSets` (gam đổi kg). Có dòng cho mọi buổi tập, `detail_fetched` cho biết đã có bản chi tiết |
| `fitness_metrics` | `vo2max` (`generic`, `cycling`), `fitness-age` | VO2 max `vo2MaxPreciseValue`, thiếu thì `vo2MaxValue`, ≤ 0 là không có; tuổi thể lực gắn ngày cuối của lần kéo |
| `body_measurements` | `weight: dailyWeightSummaries` | `latestWeight`, thiếu thì phần tử cuối của `allWeightMetrics`; gam đổi kg |
| `cycle_days` | `menstrual-summary` | Mỗi ngày của chu kỳ một dòng; ngày 1…`periodLength` là `menstrual`, cửa sổ thụ thai là `ovulation`, giữa hai khoảng `follicular`, sau cửa sổ `luteal`; payload chỉ quyết định ngày trong cửa sổ của nó |
| `source_hr_profiles` | `heart-rate-zones` (bản mới nhất) | Garmin trả một bộ vùng cho mỗi môn (`sport`). Chọn bộ `sport = "DEFAULT"`; không có thì bộ chung (`sport` null hoặc vắng); chỉ có bộ theo môn (`RUNNING`, …) thì không ghi. `maxHeartRateUsed`, `restingHeartRateUsed`, `lactateThresholdHeartRateUsed`, `zone1Floor`…`zone5Floor` làm tròn sang số nguyên; ngoài khoảng CHECK thì null; năm mốc không tăng dần thì cả năm mốc null |

Trường vắng để null, không gán 0. Hai payload cùng ghi một khoá thì payload có `fetched_at` mới hơn
thắng (hoà thì xếp theo `endpoint`, `window_start`, `id` cho ổn định). Payload theo khoảng kéo sau là
bản đầy đủ của mọi ngày trong cửa sổ của nó: phần tử của ngày đó trong payload cũ chồng ngày bị bỏ
(ngày của buổi tập theo `startTimeLocal`). "Thuộc khoảng `[from, to]`":
`metric_date`, `sleep_date` trong khoảng; `hr_samples.ts`, `activities.start_at` trong
`[00:00 ngày from, 00:00 ngày sau to)` giờ Việt Nam.

Lệnh vận hành (nạp `.env` gốc, `apps/api/.env`, rồi `apps/worker/.env`):

```sh
# Đồng bộ một lần (trigger manual), in số dòng theo bảng, ngày đổi và id job recompute-scores đã xếp
# (cần queue:migrate); Garmin lấy từ GARMIN_PERSONAL_API_BASE_URL
pnpm --filter @kinetiq/worker sync:once -- --user <id> --from 2026-11-10 --to 2026-11-12
# Xoá dòng chuẩn hoá của khoảng rồi chuẩn hoá lại từ raw_payloads (không gọi nguồn), trong một
# transaction; dùng để lấp lịch sử cho bảng, cột mới từ bản thô đã có. --compare in băm nội dung chín
# bảng (bỏ id, created_at, updated_at) trước và sau, khác nhau thì mã thoát 1.
pnpm --filter @kinetiq/worker renormalize -- --user <id> --from 2026-11-10 --to 2026-11-12 --compare
# Chống trùng: đồng bộ cùng cửa sổ hai lần, in số dòng mười một bảng trước, sau lần 1, sau lần 2. Đạt
# khi mười bảng dữ liệu không đổi giữa hai lần, sync_runs thêm đúng một dòng mỗi lần và bản thô trong
# cửa sổ giữ id, băm (chỉ fetched_at mới hơn; chi tiết buổi tập cũ hơn 3 ngày gần nhất không bị kéo lại); không đạt thì mã
# thoát 1.
pnpm --filter @kinetiq/worker sync:verify-idempotent -- --user <id> --from 2026-11-10 --to 2026-11-12
# Dọn một lần toạ độ, locationName, đường chạy, activityImages khỏi mọi bản thô buổi tập đã lưu (mọi người),
# tính lại payload_hash; chạy lại thì 0 dòng đổi. Chỉ in số dòng. Bắt buộc trước lần deploy beta có E5;
# pg_dump trước khi chạy. --dry-run chỉ đếm số dòng sẽ đổi.
pnpm --filter @kinetiq/worker raw-payloads:scrub -- --dry-run
pnpm --filter @kinetiq/worker raw-payloads:scrub
```

## Nạp lịch sử lần đầu

`runHistoryBackfill` ([`history-backfill.ts`](../apps/worker/src/sync/history-backfill.ts)) nạp 28 ngày
tới hôm nay (giờ Việt Nam) theo khúc 7 ngày, từ khúc cũ nhất:

1. `ensureHistoryBackfill` tạo dòng `history_backfills` `pending` với cửa sổ cố định nếu chưa có; đã có
   thì giữ nguyên cửa sổ và điểm dừng. Dòng `done` thì dừng, không gọi nguồn.
2. Đóng `sync_runs` trigger `backfill` còn `running` của người đó (khúc bị bỏ dở khi tiến trình chết)
   thành `failed` kèm lời "Khúc nạp lịch sử bị ngắt giữa chừng …"; đặt `running`, tăng `attempts`. Với khúc `[next_chunk_from, +6 ngày]` (cắt ở `window_to`), gọi
   `syncUser` trigger `backfill`: bản thô, bốn bảng và `sync_runs` của khúc nằm trong một transaction.
3. Khúc thành công: transaction sau ghi điểm dừng (`days_loaded` += 7, `next_chunk_from` sang khúc kế;
   hết cửa sổ thì `done`). Điểm dừng chỉ dời khi `next_chunk_from` còn đúng ngày đầu khúc vừa xong, nên
   ghi lặp không cộng hai lần.
4. Khúc lỗi (nguồn ngắt, 429, key hết hạn): `failed` kèm `last_error`, điểm dừng giữ nguyên.

Chạy lại sau khi bị ngắt (lỗi nguồn hay tiến trình bị giết) bắt đầu từ `next_chunk_from` với đúng ranh
giới khúc cũ, nên khoá `raw_payloads (endpoint, window_start)` trùng với lần trước và không sinh dòng mới.
Khúc đã ghi dữ liệu nhưng tiến trình chết trước khi ghi điểm dừng thì được kéo lại; upsert theo khoá nên
số dòng vẫn không đổi.

Kích hoạt: `PUT /api/sources/garmin` kiểm tra key đạt mà chưa có tiến độ `done` thì tạo tiến độ
`pending` và gửi job `history-backfill` với id cố định `jobIdFromKey("history-backfill",
"<user>:garmin:backfill")` (gửi lại không sinh job thứ hai; job cũ đã `failed` hết lượt thử thì được
`retry`). Worker xử lý bằng handler `history-backfill` (thử lại 5 lần, lùi luỹ thừa từ 60 giây;
heartbeat 30 giây nên worker bị giết thì job được thử lại sau khoảng một phút). `GET
/api/sources/garmin` trả `historyBackfill: { status, daysLoaded, daysTotal }` từ bảng này (null khi chưa
kết nối hoặc chưa có tiến độ).

```sh
# Chạy hoặc tiếp tục nạp lịch sử ngay trong tiến trình (không qua pg-boss), in tiến độ từng khúc.
# --end-date chỉ có tác dụng khi chưa có tiến độ; dữ liệu máy chủ giả lập chỉ tới 14/11/2026.
pnpm --filter @kinetiq/worker backfill:run -- --user <id> --end-date 2026-11-14
```

## Cửa sổ đồng bộ và khoảng trống

Mỗi lần đồng bộ thường (`sync-user`) đọc 3 ngày gần nhất. Khi lần đồng bộ thành công gần nhất cũ hơn hôm qua, cửa sổ
nới về `ngày đó − 2`, tối đa 30 ngày ([`sync-window.ts`](../apps/worker/src/sync/sync-window.ts)), nên worker dừng dài
ngày thì lần chạy kế tự lấp. Cửa sổ quá 7 ngày kéo theo khúc 7 ngày, mới trước, chung một dòng `sync_runs`; mỗi khúc
commit riêng, dòng chỉ `succeeded` khi hết cửa sổ. Bị 429 hay worker chết giữa chừng thì lần sau bỏ các ngày đã kéo
xong, nhận ra nhờ bản thô `activities-search` của khúc trong `raw_payloads`. Dừng quá 30 ngày thì phần cũ hơn không tự lấp. Hạn chế: chỉ dựa vào ngày của lần chạy
thành công, không dò lỗ trong từng bảng.

## Nạp thêm lịch sử cũ

Chỉ chạy khi người dùng bấm ở `/toi/garmin` (`POST /api/sources/garmin/history`, `range` là `3m`, `1y`, `2y`); không có
lịch nào tự bắt đầu. `runHistoryExtensionPart` ([`history-extension.ts`](../apps/worker/src/sync/history-extension.ts))
nạp khúc 7 ngày từ mới về cũ, dùng lại `syncUser` với trigger `history`:

- Phần đầu 4 khúc (28 ngày, khoảng 9 phút) chạy ngay; các phần sau 13 khúc (91 ngày) mỗi đêm trong khung 23:00–05:00
  giờ Việt Nam, lệch nhau tới 89 phút giữa các người dùng ([`night-window.ts`](../apps/worker/src/schedule/night-window.ts)).
- Job ở hàng đợi `history-extend` (policy `singleton` theo người và nguồn). Đổi tiến độ và gửi job kế nằm trong một
  transaction. Môi trường đang chạy cần `queue:migrate` để có hàng đợi này.
- 429 hoặc lỗi tạm: dừng ngay, giữ điểm dừng, thử lại sau `Retry-After` hoặc lùi dần từ 30 phút, trong khung đêm; quá 6
  lần liền thì `failed`, người dùng bấm nạp tiếp.
- 28 ngày liền không có dữ liệu đeo thì coi là nguồn đã hết: `done` với `source_exhausted`.
- Tạm dừng và huỷ có hiệu lực sau khúc đang kéo; dữ liệu đã nạp giữ nguyên. Khúc cuối xong thì lượt là `done` kể cả khi
  vừa bấm tạm dừng. `recompute-history` xếp trong chính transaction kết thúc phần, nên worker chết không làm mất nó; nó và
  `recompute-derived` chạy lại theo thứ tự ngày từ ngày cũ nhất vừa nạp tới hôm nay.
- Lần chạy trigger `history` không tính là lần đồng bộ gần nhất ở API, màn hình hay cửa sổ đồng bộ.

## RLS và ngữ cảnh người dùng

Migration [`0003_rls_personal_tables.sql`](../packages/db/drizzle/0003_rls_personal_tables.sql) bật
`ENABLE` và `FORCE ROW LEVEL SECURITY` trên chín bảng cá nhân;
[`0008_history_backfills.sql`](../packages/db/drizzle/0008_history_backfills.sql) làm y hệt cho bảng thứ
mười `history_backfills`;
[`0009_profiles_and_score_components.sql`](../packages/db/drizzle/0009_profiles_and_score_components.sql)
làm y hệt cho bảng thứ mười một `profiles` (đọc: chủ dòng hoặc Admin, tức chủ gia đình; ghi: chỉ chủ
dòng); [`0010_source_hr_profiles.sql`](../packages/db/drizzle/0010_source_hr_profiles.sql) làm y hệt cho
bảng thứ mười hai `source_hr_profiles`;
[`0014_metric_detail_tables.sql`](../packages/db/drizzle/0014_metric_detail_tables.sql) và
[`0015_derived_days.sql`](../packages/db/drizzle/0015_derived_days.sql) làm y hệt cho sáu bảng `day_series`,
`activity_details`, `fitness_metrics`, `body_measurements`, `cycle_days`, `derived_days`;
[`0018_lab_results.sql`](../packages/db/drizzle/0018_lab_results.sql) làm y hệt cho bảng thứ mười chín
`lab_results`; [`0019_lab_extract_usage.sql`](../packages/db/drizzle/0019_lab_extract_usage.sql) làm y hệt
cho bảng thứ hai mươi `lab_extract_usage`; [`0022_journal.sql`](../packages/db/drizzle/0022_journal.sql) làm y hệt
cho ba bảng `journal_items`, `journal_days`, `journal_entries`; [`0023_e8_advice.sql`](../packages/db/drizzle/0023_e8_advice.sql)
làm y hệt cho bốn bảng `agent_profiles`, `recommendations`, `weekly_summaries`, `proactive_alerts`.
[`0026_ai_assistant.sql`](../packages/db/drizzle/0026_ai_assistant.sql) bật RLS cho sáu bảng `ai_*` với policy đọc chặt hơn (xem dưới). `FORCE` cộng `NOBYPASSRLS` nghĩa là cả
`kinetiq_owner` (chủ bảng) cũng chịu chính sách; chỉ superuser `postgres` vượt được.

Ngữ cảnh đến từ hai GUC cấp transaction, đọc qua hai hàm SQL `stable`:

| Hàm | Trả về |
|---|---|
| `app_user_id()` | `nullif(current_setting('app.user_id', true), '')`: id người dùng hoặc `null` |
| `app_role()` | `nullif(current_setting('app.role', true), '')`: `admin`, `member` hoặc `null` |

Mỗi bảng có bốn policy, tên `<bảng>_select`, `<bảng>_insert`, `<bảng>_update`, `<bảng>_delete`, áp
cho mọi role:

| Lệnh | Điều kiện |
|---|---|
| `SELECT` | `using (user_id = app_user_id() or app_role() = 'admin')` |
| `INSERT` | `with check (user_id = app_user_id())` |
| `UPDATE` | `using (user_id = app_user_id()) with check (user_id = app_user_id())` |
| `DELETE` | `using (user_id = app_user_id())` |

Riêng sáu bảng `ai_settings`, `ai_keys`, `ai_conversations`, `ai_messages`, `ai_memories`, `ai_usage` có policy `SELECT` là
`using (user_id = app_user_id())`: khoá, hội thoại và ghi nhớ chỉ chính chủ đọc được, vai trò admin cũng thấy 0 dòng.
`isolation:check` kiểm điều này bằng ngữ cảnh của một tài khoản admin.

Hệ quả:

- Thiếu ngữ cảnh: đọc 0 dòng, mọi `insert` bị từ chối (`42501 new row violates row-level security
  policy`), `update`/`delete` ảnh hưởng 0 dòng.
- Thành viên chỉ thấy và ghi dòng của chính mình; đổi `user_id` của dòng sang người khác bị từ chối.
- Admin đọc được dòng của mọi người (trừ sáu bảng `ai_*`) nhưng ghi lên dòng người khác thì bị chặn như thành viên:
  `insert` báo `42501`, `update`/`delete` ảnh hưởng 0 dòng.
- Khoá ngoại ghép `(user_id, raw_payload_id) → raw_payloads` và cascade khi xoá `user` vẫn chạy: Postgres
  kiểm ràng buộc tham chiếu bằng quyền chủ bảng và không áp `FORCE` cho bước đó. Dòng chuẩn hoá vẫn chỉ
  trỏ được tới bản thô của chính người đó vì khoá ghép có `user_id`.
- Bảng auth (`user`, `session`, `account`, `verification`, `passkey`, `login_throttle`, `member_invite`) không bật RLS.

### `withUserContext`

Mọi truy vấn bảng cá nhân đi qua
[`withUserContext`](../packages/db/src/with-user-context.ts) của `@kinetiq/db`:

```ts
withUserContext<T>(db: Database, context: { userId: string; role: "admin" | "member" },
  run: (tx: UserTransaction) => Promise<T>): Promise<T>
```

Hàm kiểm `userId` không rỗng và `role` thuộc `admin|member`, mở `db.transaction`, đặt hai GUC bằng một
câu `select set_config('app.user_id', $1, true), set_config('app.role', $2, true)` (tham số bind), rồi
trả kết quả của `run(tx)`. `is_local = true` làm Postgres xoá ngữ cảnh khi transaction kết thúc, dù
commit hay rollback, nên kết nối trả về pool không mang ngữ cảnh cũ (đã đo ở spike
[`rls-pool-spike.ts`](../packages/db/src/spikes/rls-pool-spike.ts)). Không có hàm đặt ngữ cảnh cấp
phiên; truy vấn bằng `db` gốc thay vì `tx` là không ngữ cảnh và nhận 0 dòng.

### Kiểm RLS phủ đủ

```sh
pnpm --filter @kinetiq/db rls:check
```

[`check-rls-coverage.ts`](../packages/db/src/scripts/check-rls-coverage.ts) đọc `pg_class` và
`pg_policies` bằng `KINETIQ_DATABASE_URL`, liệt kê mọi bảng trong schema `public` có cột `user_id` (trừ
danh sách bảng auth loại trừ trong mã), và thoát mã 1 khi bảng nào thiếu `ENABLE`, thiếu `FORCE` hoặc
thiếu policy chung (áp cho `PUBLIC`) cho một trong `SELECT`, `INSERT`, `UPDATE`, `DELETE` (policy `FOR
ALL` tính là đủ). Ngoài policy chung, lệnh chỉ chấp nhận policy `SELECT` dành riêng cho
`kinetiq_scheduler`; policy áp cho role khác, hoặc policy của `kinetiq_scheduler` cho lệnh khác `SELECT`,
bị báo trượt. Policy riêng không bù được policy chung còn thiếu. Bảng cá nhân mới phải có migration RLS
tương tự `0003` thì lệnh mới xanh.

## Ngữ cảnh hệ thống cho scheduler

Scheduler của worker cần biết ai có kết nối nguồn để lên lịch đồng bộ, khi chưa có ngữ cảnh người
dùng nào. Không dùng GUC kiểu `app.role = 'system'`: `kinetiq_app` tự đặt được mọi GUC nên ngữ cảnh đó
giả mạo được và sẽ lộ cả cột key mã hoá. Thay vào đó, migration
[`0004_scheduler_context.sql`](../packages/db/drizzle/0004_scheduler_context.sql) tạo hàm:

```sql
list_sync_targets() returns table (user_id text, source text, morning_time time)
```

- `SECURITY DEFINER`, chủ là `kinetiq_scheduler`, `SET search_path = public, pg_temp`, mọi tên bảng
  trong thân hàm ghi kèm schema `public`.
- Trả người không đang bị khoá và có kết nối `source_connections.status = 'active'` (kết nối
  `unverified`, `invalid` và `needs_reauth` không được đồng bộ), kèm
  `notification_prefs.morning_time` (mặc định `06:25` khi chưa có dòng, từ 0025; trước đó `06:30`), sắp theo
  `user_id`, `source`.
- "Đang bị khoá" là `banned = true` và `ban_expires` trống hoặc còn ở tương lai. Khoá có hạn đã qua
  thì người đó được đồng bộ lại, dù Better Auth chỉ gỡ cờ `banned` ở lần đăng nhập kế tiếp
  ([`0005_scheduler_ban_expiry.sql`](../packages/db/drizzle/0005_scheduler_ban_expiry.sql)).
- `REVOKE ALL … FROM PUBLIC`; chỉ `kinetiq_app` có `EXECUTE`.

Quyền của `kinetiq_scheduler` chỉ gồm `USAGE` trên schema `public` và `SELECT` theo cột:

| Bảng | Cột đọc được |
|---|---|
| `user` | `id`, `banned`, `ban_expires` |
| `source_connections` | `user_id`, `source`, `status` |
| `notification_prefs` | `user_id`, `morning_time` |

Hai bảng cá nhân trên có thêm policy `<bảng>_select_scheduler` (`for select to kinetiq_scheduler using
(true)`), OR với policy `<bảng>_select` chung, nên hàm thấy mọi dòng mà không cần ngữ cảnh. Đọc
`encrypted_key`, `key_iv` hay bất kỳ bảng cá nhân nào khác dưới role này đều báo `permission denied`.
`kinetiq_app` gọi `set role kinetiq_scheduler` bị từ chối, và không sửa được hàm (không phải chủ, không có
`CREATE` trên schema).

Đổi chủ hàm cần `kinetiq_owner` `SET ROLE` được sang `kinetiq_scheduler` (do `db:setup` cấp) và chủ mới
có `CREATE` trên schema; migration cấp `CREATE` tạm rồi thu lại ngay trong cùng transaction.

Phía TypeScript:

```ts
listSyncTargets(db: Database): Promise<SyncTarget[]>
// SyncTarget = { userId: string; source: DataSource; morningTime: string /* "HH:MM:SS" */ }
```

[`system-context.ts`](../packages/db/src/system-context.ts) gọi hàm bằng `db` gốc (không bọc
`withUserContext`), kiểm từng dòng trả về và ném lỗi gốc của Postgres khi có. Worker dùng qua
`loadSyncTargets(db)` trong [`list-sync-targets.ts`](../apps/worker/src/list-sync-targets.ts).

## Trạng thái kết nối nguồn

| Trạng thái | Khi nào | `last_error_code` |
|---|---|---|
| `unverified` | Vừa dán key (`saveSourceKey`), chưa kiểm tra xong; lần kiểm gặp 429 hay lỗi Garmin cũng giữ nguyên | null, hoặc `RATE_LIMITED`/`UPSTREAM_UNAVAILABLE` |
| `active` | Kiểm tra hoặc đồng bộ gần nhất thành công | null, hoặc lỗi tạm thời của lần kiểm sau đó |
| `invalid` | Garmin từ chối key khi dán hoặc khi kiểm tra một key chưa từng chạy; key đã lưu không giải mã được | `INVALID_KEY` |
| `needs_reauth` | Key từng `active` bị Garmin từ chối (hết hạn, bị thu hồi) khi kiểm tra hoặc khi worker đổi token lúc đồng bộ | `KEY_EXPIRED` |

Lỗi tạm thời (`RATE_LIMITED`, `UPSTREAM_UNAVAILABLE`) chỉ ghi mã lỗi và `last_checked_at`, không đổi
`status`. Dán key mới đưa mọi trạng thái về `unverified`, `last_error_code` về null.

Phía TypeScript, gọi trong `withUserContext` của chính người sở hữu kết nối
([`source-connections.ts`](../packages/db/src/source-connections.ts)):

```ts
readSourceConnectionState(tx, { userId, source }): Promise<{ status; lastCheckedAt; lastErrorCode; lastSyncedAt; keyIv } | null>
recordSourceCheck(tx, { userId, source, keyIv, status, errorCode, checkedAt }): Promise<boolean>
// chỉ ghi khi key_iv còn khớp: key được dán lại trong lúc kiểm thì kết quả cũ bị bỏ
markSourceNeedsReauth(tx, { userId, source }): Promise<boolean>
// chỉ đổi dòng đang 'active' → 'needs_reauth', 'KEY_EXPIRED'; gọi lặp lại trả false
deleteSourceConnection(tx, { userId, source }): Promise<boolean>
```

Worker gọi `markSourceNeedsReauth` khi đổi key lấy token bị 401/403 với kết nối `active` (adapter báo
`KEY_EXPIRED` khi nhận `previouslyActive: true`), rồi dừng đồng bộ của người đó, không thử lại.
`list_sync_targets()` không trả người đó nữa cho tới khi họ dán key mới và kiểm tra đạt.

## Mã hoá key API của nguồn

`source_connections.encrypted_key` và `key_iv` không bao giờ chứa bản rõ. Mã hoá ở tầng ứng dụng
([`secret-cipher.ts`](../packages/db/src/secret-cipher.ts)):

- AES-256-GCM, khoá ứng dụng 32 byte đọc từ `KINETIQ_ENCRYPTION_KEY` (base64, tạo bằng
  `openssl rand -base64 32`). API và worker dùng cùng một khoá; thiếu, sai base64 hay sai độ dài thì
  `loadEncryptionKey()` ném lỗi tiếng Việt chỉ nêu số byte, không nêu giá trị.
- IV 12 byte ngẫu nhiên mỗi lần ghi (`key_iv`); `encrypted_key` = bản mã ‖ auth tag 16 byte.
- AAD = `user_id:source`: chép bản mã sang dòng của người khác hay nguồn khác thì giải mã hỏng.
- Đổi khoá ứng dụng làm mọi key đã lưu không giải mã được; "Kiểm tra kết nối" khi đó trả
  `INVALID_KEY` kèm lời nhắc dán lại, `status` về `invalid`.
- API đọc khoá một lần khi dựng module `sources`; thiếu hay sai thì API dừng ngay lúc khởi động với lời
  "API không khởi động được: …".

Khoá AI riêng (`ai_keys.encrypted_key`, `key_iv`) mã hoá cùng cách, cùng khoá ứng dụng, với AAD = `user_id:ai:provider`.
`key_last4` là phần duy nhất của khoá được lưu dạng chữ và trả ra API. Hàm đọc, ghi ở
[`ai-store.ts`](../packages/db/src/ai-store.ts). Đổi khoá ứng dụng thì người dùng phải nhập lại khoá AI.

Phía TypeScript, gọi trong `withUserContext` của chính người sở hữu key
([`source-keys.ts`](../packages/db/src/source-keys.ts)):

```ts
loadEncryptionKey(env?: NodeJS.ProcessEnv): Buffer
saveSourceKey(tx, { userId, source, apiKey }, encryptionKey: Buffer): Promise<void>
// upsert theo (user_id, source); status về 'unverified', last_checked_at và last_error_code về null
readSourceKey(tx, { userId, source }, encryptionKey: Buffer): Promise<{ apiKey; status } | null>
```

`pnpm --filter @kinetiq/db secrets:check` chạy bằng `kinetiq_app` trên database thật: tạo hai người
dùng tạm, lưu key giả, tìm bản rõ (UTF-8, base64, hex) trong `encrypted_key` và mọi cột
text/varchar/json/jsonb của schema `public`, thử giải mã với AAD sai, khoá sai và bản mã chép sang
người khác, làm lại với một khoá AI giả trong `ai_keys`, rồi xoá dữ liệu tạm. Lệnh đọc `.env` gốc rồi `apps/api/.env`, thoát mã 1 khi có bước trượt.

## Migration

| Tệp | Nội dung |
|---|---|
| `0000_auth_tables.sql` | Bảng Better Auth |
| `0001_login_throttle.sql` | Bộ đếm sai mật khẩu cho email không có tài khoản |
| `0002_health_tables.sql` | Chín bảng cá nhân |
| `0003_rls_personal_tables.sql` | Hàm `app_user_id()`, `app_role()`; RLS và bốn policy cho chín bảng cá nhân |
| `0004_scheduler_context.sql` | Quyền cột và policy `SELECT` riêng cho `kinetiq_scheduler`; hàm `list_sync_targets()` |
| `0005_scheduler_ban_expiry.sql` | `list_sync_targets()` bỏ qua khoá đã hết hạn; `kinetiq_scheduler` đọc thêm cột `user.ban_expires` |
| `0006_source_needs_reauth.sql` | `source_connections.status` nhận thêm `needs_reauth`; cột `last_error_code` có CHECK theo mã lỗi nguồn; `list_sync_targets()` giữ nguyên (đã chỉ chọn `active`) |
| `0007_daily_metrics_nap_seconds.sql` | Cột `daily_metrics.nap_seconds` (null được, ≥ 0) cho ngủ trưa của ngày không có giấc ngủ chính |
| `0008_history_backfills.sql` | Bảng `history_backfills` (tiến độ, điểm dừng nạp lịch sử) kèm RLS ENABLE + FORCE và bốn policy theo mẫu 0003; `sync_runs.trigger` nhận thêm `backfill` |
| `0009_profiles_and_score_components.sql` | Bảng `profiles` (năm sinh, giới tính, nền nhu cầu ngủ) kèm RLS ENABLE + FORCE và bốn policy theo mẫu 0003; cột `scores.components jsonb not null default '{}'` |
| `0010_source_hr_profiles.sql` | Bảng `source_hr_profiles` (HRmax, nhịp nghỉ, LTHR, mốc năm vùng từ `heart-rate-zones`, khoá `(user_id, source)`, CHECK khoảng bpm và thứ tự mốc) kèm RLS ENABLE + FORCE và bốn policy theo mẫu 0003 |
| `0011_scores_nullable_value_confidence.sql` | `scores.value` và `scores.confidence` cho phép null |
| `0012_member_invite.sql` | Bảng `member_invite` (link mời thành viên): `token_hash` unique, index unique một phần "một link còn hiệu lực mỗi thành viên", CHECK `expires_at > created_at`; không RLS |
| `0013_profiles_weight_kg.sql` | Cột `profiles.weight_kg real` (null được) kèm CHECK 30–250; RLS của `profiles` giữ nguyên, không thêm policy |
| `0014_metric_detail_tables.sql` | Cột chỉ số mở rộng của `daily_metrics`, `sleeps`, `source_hr_profiles.training_method`; năm bảng `day_series`, `activity_details`, `fitness_metrics`, `body_measurements`, `cycle_days` kèm RLS ENABLE + FORCE và bốn policy theo mẫu 0003. Lấp lịch sử: `renormalize` trên khoảng đã đồng bộ (không gọi nguồn) |
| `0015_derived_days.sql` | Bảng `derived_days` (Căng thẳng, Năng lượng tự tính theo ngày; khoá `(user_id, metric_date, kind, algo_version)`; CHECK `kind`, dạng jsonb, `carry` theo loại) kèm RLS ENABLE + FORCE và bốn policy theo mẫu 0003. Lấp dữ liệu: `derived:recompute` (tính lại từ dữ liệu đã có, không gọi nguồn); lùi lại: drop bảng |
| `0016_day_series_nap_kind.sql` | CHECK `day_series_kind_check` nhận thêm `nap` (giấc ngủ trưa từ `sleep-summaries`); không đổi dữ liệu, RLS giữ nguyên. Giấc trưa của khoảng đã đồng bộ cần đồng bộ lại (bản thô `sleep-summaries` chưa từng được kéo) |
| `0017_profiles_height_smoking.sql` | Cột `profiles.height_cm` (CHECK 100–230), `smoking_status` (CHECK theo bốn giá trị, mặc định `unspecified`), `smoking_quit_year` (CHECK 1900 đến năm hiện tại và chỉ đi với `former`); RLS của `profiles` giữ nguyên |
| `0018_lab_results.sql` | Bảng `lab_results` (kết quả xét nghiệm, CHECK `analyte` 13 mã và `source`, chỉ mục `(user_id, measured_on desc)`) kèm RLS ENABLE + FORCE và bốn policy theo mẫu 0009 |
| `0019_lab_extract_usage.sql` | Bảng `lab_extract_usage` (bộ đếm lượt đọc phiếu khám theo người theo ngày, khoá chính `(user_id, day)`, CHECK `count >= 0`) kèm RLS ENABLE + FORCE và bốn policy theo mẫu 0018 |
| `0021_body_measurements_manual.sql` | `body_measurements_source_check` nhận thêm `manual`, thêm `body_measurements_manual_raw_check`; chuyển `profiles.weight_kg` khác null của từng người thành một dòng `manual` ngày `created_at` của hồ sơ (giờ Asia/Ho_Chi_Minh, để những ngày đã có điểm vẫn thấy cân nặng khi tính lại), đặt `app.user_id` theo từng người vì FORCE RLS; rồi bỏ cột `profiles.weight_kg`. Lùi lại: thêm lại cột, chép cân nặng của dòng `manual` mới nhất về, xoá dòng `manual`, trả CHECK về `garmin` |
| `0020_scores_training_status_readiness_kinds.sql` | `scores_kind_check` nhận thêm `training_status` và `readiness` (năm loại điểm); chỉ nới ràng buộc, không đụng dòng đã có. Lấp lịch sử: `scores:recompute` trên khoảng đã đồng bộ; lùi lại: xoá dòng hai loại mới rồi trả ràng buộc về ba loại |
| `0022_journal.sql` | Ba bảng nhật ký `journal_items`, `journal_days`, `journal_entries` (CHECK nhóm, kiểu, đơn vị, liều 0–100000, thang 1–5, ghi chú ≤ 500, mục có sẵn không lưu trữ; khoá ngoại ghép theo `user_id`) kèm RLS ENABLE + FORCE và bốn policy theo mẫu 0014; `notification_prefs` thêm `journal_reminder_time` (mặc định `22:00`) và `journal_auto_prompt` (mặc định `true`). Bảng mới, không có dữ liệu cần chuyển. Lùi lại: drop ba bảng (entries, days, items), drop hai cột, xoá dòng 0022 trong `drizzle.__drizzle_migrations` |
| `0023_e8_advice.sql` | Bốn bảng `agent_profiles` (CHECK thuốc nhịp tim, bệnh nền, chấn thương), `recommendations` (CHECK khung `morning`, nguồn, model đi với `llm`), `weekly_summaries` (CHECK tuần bắt đầu Thứ Hai), `proactive_alerts` (CHECK mã cảnh báo chủ động) kèm RLS ENABLE + FORCE và bốn policy theo mẫu 0022; `notification_prefs` thêm `weekly_summary_time` (mặc định `21:00`). Bảng mới, không có dữ liệu cần chuyển. Lùi lại: drop bốn bảng (proactive_alerts, weekly_summaries, recommendations, agent_profiles), drop cột, xoá dòng 0023 trong `drizzle.__drizzle_migrations` |
| `0024_advice_data_status.sql` | `recommendations` thêm `data_status` (mặc định `insufficient_data`, CHECK `ready`, `insufficient_data`). Dòng cũ nhận mặc định vì RLS FORCE không cho chủ bảng cập nhật dữ liệu cũ: bản sáng của hôm nay được dựng lại khi đọc, không mất dữ liệu. Lùi lại: drop constraint và cột, xoá dòng 0024 trong `drizzle.__drizzle_migrations` |
| `0025_profiles_training_goal.sql` | `profiles` thêm `weekly_intensity_goal_min` (null được, CHECK 30–1500) và `training_goal` (mặc định `maintain`, CHECK `maintain`, `improve`, `biohack`); `notification_prefs.morning_time` đổi mặc định sang `06:25` và dòng đang `06:30` (mặc định cũ, chưa có màn sửa giờ) chuyển sang `06:25`: câu UPDATE tạm tắt FORCE RLS trong chính transaction của migration rồi bật lại; `list_sync_targets()` đổi giờ lùi sang `06:25` (giữ chủ hàm `kinetiq_scheduler`, SECURITY DEFINER, quyền EXECUTE). Lùi lại: drop hai constraint và hai cột của `profiles`, đặt lại mặc định `06:30`, tạo lại `list_sync_targets()` như 0005, xoá dòng 0025 trong `drizzle.__drizzle_migrations` |
| `0026_ai_assistant.sql` | Sáu bảng trợ lý AI `ai_settings`, `ai_keys`, `ai_conversations`, `ai_messages`, `ai_memories`, `ai_usage` kèm RLS ENABLE + FORCE và bốn policy chỉ chính chủ (admin không đọc được); `recommendations` thêm `input_hash` (null được) và `recommendations_window_check` nhận `morning`, `training`, `evening`. Lùi lại: drop sáu bảng, xoá dòng khung `training`, `evening`, trả ràng buộc về `morning`, drop cột `input_hash` |
| `0027_history_extensions.sql` | Bảng `history_extensions` (tiến độ nạp thêm lịch sử cũ) kèm RLS ENABLE + FORCE và bốn policy theo mẫu 0003; `sync_runs_trigger_check` nhận thêm `history` |

Sinh migration mới sau khi sửa schema: `pnpm --filter @kinetiq/db db:generate`. SQL viết tay (RLS,
hàm, role) dùng `pnpm --filter @kinetiq/db exec drizzle-kit generate --custom --name <tên>`. Tệp schema mới phải
được thêm vào `schema` trong [`drizzle.config.ts`](../packages/db/drizzle.config.ts).
