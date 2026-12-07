# Lược đồ cơ sở dữ liệu Kinetiq

Nguồn sự thật là mã Drizzle trong [`packages/db/src/schema/`](../packages/db/src/schema/) và các
migration trong [`packages/db/drizzle/`](../packages/db/drizzle/). Tài liệu này tóm tắt bảng, cột
chính và khoá chống trùng; tên và kiểu đầy đủ của từng cột xem trong mã.

## Role và quyền

| Role | Thuộc tính | Dùng cho |
|---|---|---|
| `kinetiq_owner` | `LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`, chủ database và mọi bảng | Chạy migration (`pnpm --filter @kinetiq/db migrate`) |
| `kinetiq_app` | Cùng thuộc tính, không sở hữu bảng nào, không có quyền `CREATE` trên schema `public` | Kết nối lúc chạy của API và worker; chỉ `SELECT`, `INSERT`, `UPDATE`, `DELETE` |

Cả hai role đều không vượt được RLS. Role tạo và cấp quyền bằng
[`setup-database.ts`](../packages/db/src/scripts/setup-database.ts) và
[`grant-app-privileges.sql`](../packages/db/sql/grant-app-privileges.sql); quyền mặc định
(`ALTER DEFAULT PRIVILEGES`) tự cấp DML cho bảng mới mà migration tạo.

Chuẩn bị một database mới tinh:

```sh
pnpm --filter @kinetiq/db db:setup   # tạo role, database, cấp quyền (đọc .env ở gốc repo)
pnpm --filter @kinetiq/db migrate    # áp toàn bộ migration bằng kinetiq_owner
```

## Bảng auth (không bật RLS)

`user`, `session`, `account`, `verification`, `passkey` (Better Auth) và `login_throttle`. Better Auth
đọc các bảng này lúc đăng nhập, trước khi có ngữ cảnh người dùng, nên chúng không bật RLS. Quy tắc tài
khoản ở [auth-account-rules.md](./auth-account-rules.md).

## Bảng cá nhân

Chín bảng dưới đây là **bảng cá nhân**: mỗi dòng thuộc đúng một người. Mọi bảng có
`user_id text not null` tham chiếu `user(id) on delete cascade` (xoá user là xoá sạch dữ liệu của
người đó), một khoá hoặc index bắt đầu bằng `user_id`, và `created_at`, `updated_at` kiểu
`timestamptz`. RLS bật và ép (`FORCE`) trên đúng chín bảng này ở migration riêng. Trong mã, danh sách
là `healthSchema` của [`health.ts`](../packages/db/src/schema/health.ts).

| Bảng | Nội dung | Khoá chống trùng |
|---|---|---|
| `source_connections` | Key API của nguồn, mã hoá AES-256-GCM | `(user_id, source)` |
| `sync_runs` | Mỗi lần đồng bộ: nguồn kích hoạt, trạng thái, thời điểm, lỗi | khoá chính `id` (mỗi lần chạy là một dòng mới) |
| `raw_payloads` | Payload nguồn nguyên bản trước khi chuẩn hoá | `(user_id, source, endpoint, window_start)` |
| `daily_metrics` | Chỉ số theo ngày sinh lý | `(user_id, source, metric_date)` |
| `sleeps` | Giấc ngủ chính của đêm | `(user_id, source, sleep_date)` |
| `hr_samples` | Chuỗi nhịp tim trong ngày | khoá chính `(user_id, source, ts)` |
| `activities` | Buổi tập | `(user_id, source, source_activity_id)` |
| `scores` | Điểm Hồi phục, Giấc ngủ, Strain | `(user_id, score_date, kind, algo_version)` |
| `notification_prefs` | Cài đặt tin sáng | khoá chính `user_id` |

Đồng bộ lại cùng dữ liệu thì ghi đè theo khoá chống trùng (`insert … on conflict … do update`), không
tạo bản trùng.

### Quy ước chung

- **Nguồn.** Cột `source` mặc định `'garmin'`, ràng buộc `CHECK` chỉ nhận nguồn đã hỗ trợ. Thêm nguồn
  (Apple Health, Xiaomi) thì mở rộng ràng buộc bằng migration.
- **Ngày sinh lý.** Các cột `*_date` kiểu `date`, là ngày lịch giờ Asia/Saigon của lần thức dậy sau
  giấc ngủ chính (mục 2.1 của [đặc tả công thức](./health-metrics-formula-spec.md)).
- **Đơn vị giữ như nguồn trả:** giây cho thời lượng, ms cho HRV, nhịp/phút, nhịp thở/phút, %. Tầng
  tính điểm đổi đơn vị khi cần (ví dụ giây sang phút).
- **Bản thô.** `daily_metrics`, `sleeps`, `hr_samples`, `activities` có `raw_payload_id` (cho phép
  null) với khoá ngoại ghép `(user_id, raw_payload_id) → raw_payloads (user_id, id)`: dòng chuẩn hoá
  chỉ trỏ được tới bản thô của chính người đó. Không xoá lẻ được bản thô đang được tham chiếu; xoá user
  thì cascade cả hai phía.
- **Giá trị có danh sách cố định** dùng `text` kèm `CHECK`, cùng cách với bảng auth.

### Cột chính

**`source_connections`**: `source`; `status` (`unverified` mặc định, `active`, `invalid`);
`encrypted_key` (`bytea`, bản mã nối auth tag GCM 16 byte); `key_iv` (`bytea`); `last_checked_at`.

**`sync_runs`**: `source`; `trigger` (`schedule` theo lịch, `manual` từ nút "Đồng bộ ngay",
`morning` trước tin sáng); `status` (`queued` mặc định, `running`, `succeeded`, `failed`);
`requested_at`, `started_at`, `finished_at` (không sớm hơn `started_at`); `error_message`. Index
`(user_id, requested_at desc)` cho truy vấn lần đồng bộ gần nhất.

**`raw_payloads`**: `source`; `endpoint` (ví dụ `sleep-daily`); `window_start`, `window_end` (khoảng
ngày đã yêu cầu, gồm hai đầu); `payload jsonb`; `payload_hash` (SHA-256 hex); `fetched_at`.

**`daily_metrics`**: `metric_date`; `hrv_night_avg_ms`; `resting_hr_bpm`, `min_hr_bpm`, `max_hr_bpm`;
`steps`; `intensity_minutes_moderate`, `intensity_minutes_vigorous`; `stress_avg`;
`body_battery_max`, `body_battery_min`, `body_battery_latest`. Mọi cột chỉ số cho phép null (đêm
không đeo đồng hồ).

**`sleeps`**: `sleep_date`; `sleep_start`, `sleep_end` (bắt buộc, `sleep_end > sleep_start`);
`asleep_seconds` (bắt buộc, không âm); `deep_seconds`, `light_seconds`, `rem_seconds`,
`awake_seconds`; `awake_count`; `avg_respiration_brpm`; `avg_spo2_pct`; `nap_seconds` (tổng ngủ trưa
của ngày); `vendor_score` (Sleep Score của Garmin, chỉ hiển thị).

**`hr_samples`**: `ts`; `bpm` (lớn hơn 0). Lọc mẫu ngoài 30–230 là việc của tầng tính điểm.

**`activities`**: `source_activity_id` (mã buổi tập phía nguồn, dạng chuỗi); `activity_type`; `name`;
`start_at`; `duration_seconds`; `distance_m`; `avg_hr_bpm`, `max_hr_bpm`; `hr_zone_1_seconds` …
`hr_zone_5_seconds` (Strain dự phòng). Index `(user_id, start_at)`.

**`scores`**: `score_date`; `kind` (`recovery`, `sleep`, `strain`); `value numeric` (Hồi phục, Giấc
ngủ trong 0–100, Strain trong 0–21); `algo_version` (semver); `confidence` (`provisional` khi nền có
7–13 ngày, `full` từ 14 ngày; dưới 7 ngày thì không có dòng điểm). Khác `algo_version` thì lưu song
song.

**`notification_prefs`**: `morning_time time` (mặc định `06:30`, giờ Asia/Saigon);
`telegram_enabled` (mặc định `false`).

## Migration

| Tệp | Nội dung |
|---|---|
| `0000_auth_tables.sql` | Bảng Better Auth |
| `0001_login_throttle.sql` | Bộ đếm sai mật khẩu cho email không có tài khoản |
| `0002_health_tables.sql` | Chín bảng cá nhân |

Sinh migration mới sau khi sửa schema: `pnpm --filter @kinetiq/db db:generate`. Tệp schema mới phải
được thêm vào `schema` trong [`drizzle.config.ts`](../packages/db/drizzle.config.ts).
