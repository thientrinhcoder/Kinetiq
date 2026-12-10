# Chạy với key Garmin thật (08/12/2026)

Theo yêu cầu của chủ dự án: chạy luồng E2 với key Personal API thật, trên Postgres Docker local
(`kinetiq-postgres`, 127.0.0.1:5433), database riêng `kinetiq_e2_real`, commit `6eaaff0` của
`feat/e2-garmin-sync`. API chạy cổng 4661, worker cùng database, gọi `https://personal.connectapi.garmin.com`.

Key chỉ đi qua `sources:connect-from-env` (đọc `GARMIN_PERSONAL_API_KEY_OWNER` từ
`tools/garmin-spike/.env` của checkout chính ngay trong lệnh, không in). Tài khoản thử
`owner@kinetiq.test`, mật khẩu sinh ngẫu nhiên, không ghi lại. Evidence chỉ có phản hồi API (cookie đã
che), số dòng và ngày; không có giá trị đo sức khoẻ. Đã quét: không có key, mật khẩu, cookie,
`KINETIQ_ENCRYPTION_KEY`, `KINETIQ_AUTH_SECRET`.

| Mã ca | Việc | Kết quả | Evidence |
|---|---|---|---|
| MT-REAL-01 | Lưu key mã hoá, kiểm tra với Garmin thật; `encrypted_key` không chứa bản rõ; `kinetiq_app` không ngữ cảnh thấy 0 dòng | Đạt | `MT-REAL-01.txt` |
| MT-REAL-02 | `GET /api/sources/garmin` trước khi nạp: `active`, `historyBackfill: null` | Đạt | `MT-REAL-02-get-before.json` |
| MT-REAL-03 | `POST /api/sources/garmin/check`: `ok: true` | Đạt | `MT-REAL-03-check.json` |
| MT-REAL-04 | Nạp lịch sử 28 ngày (11/11–08/12) theo 4 khúc 7 ngày, 3 phút 46 giây | Đạt | `MT-REAL-04-backfill.txt` |
| MT-REAL-05 | `GET /api/sources/garmin` sau nạp: `historyBackfill` `done` 28/28 | Đạt | `MT-REAL-05-get-after-backfill.json` |
| MT-REAL-06/07 | `POST /api/sync` trả 202 `queued`; worker xong `succeeded` sau 28 giây (< 60 giây) | Đạt | `MT-REAL-06-post-sync.json`, `MT-REAL-07-run-final.json` |
| MT-REAL-08 | Bấm lại trong 5 phút: 429 `RATE_LIMITED` "Thử lại sau 03:18", `retryAfterSec` 198 | Đạt | `MT-REAL-08-post-sync-cooldown.json` |
| MT-REAL-09/10 | `GET /api/sync/status` và kết nối cuối | Đạt | `MT-REAL-09-sync-status.json`, `MT-REAL-10-get-final.json` |
| MT-REAL-11 | Số dòng: raw 94, daily_metrics 28 (11/11–08/12), sleeps 27, hr_samples 17913, activities 15; 5 `sync_runs` đều `succeeded` | Đạt | `MT-REAL-11-counts.txt` |
| MT-REAL-12 | Đồng bộ lại 06–08/12 hai lần: số dòng không đổi, 11 dòng thô băm trùng chỉ đổi `fetched_at` | Đạt | `MT-REAL-12-idempotent.txt` |

Ghi chú: `sources:connect-from-env` không xếp job nạp lịch sử (khác `PUT /api/sources/garmin`), nên ở
đây nạp lịch sử chạy bằng `backfill:run`. Lần nạp đầu có một ngày không có giấc ngủ (27/28), đúng với
dữ liệu nguồn.
