---
phase: 2
title: "API kết nối, lưu thô, lịch, POST /api/sync, màn kết nối"
status: completed
priority: P0
effort: "5 luồng song song"
dependencies: [1]
---

# Phase 2: API kết nối, lưu thô, lịch, POST /api/sync, màn kết nối

## `be-connect` (#33 phần API, #34)

Module `apps/api/src/sources/`: `GET /api/sources/garmin`, `PUT /api/sources/garmin` (kiểm tra hình
thức bằng `GarminConnectRequestSchema`, mã hoá, lưu, gọi `checkConnection`, trả
`ConnectionCheckResult`), `POST /api/sources/garmin/check`, `DELETE /api/sources/garmin`. Mọi truy cập
bảng qua `UserContextService`. Lệnh dev `pnpm --filter @kinetiq/api sources:connect-from-env -- --email
<email>` đọc `GARMIN_PERSONAL_API_KEY_OWNER` từ môi trường (không bao giờ in), lưu mã hoá cho người đó
và chạy kiểm tra. #34: migration 0006 thêm `needs_reauth` vào CHECK của `source_connections.status`
và cột `last_error_code`; hàm `markNeedsReauth` cho worker gọi; đồng bộ bỏ qua người `needs_reauth`
(sửa `list_sync_targets()` trong cùng migration); `GET` trả `errorCode: KEY_EXPIRED` để giao diện cảnh
báo. Thêm route vào `isolation:check` nếu cần. Cập nhật `docs/database-schema.md`. Kịch bản
`manual-tests/33-garmin-connect-api.md`, `manual-tests/34-needs-reauth.md`.

## `be-ingest` (#37)

`packages/sources/src/garmin/normalize.ts`: hàm thuần `normalizeGarmin(rawPayloads) → { dailyMetrics,
sleeps, hrSamples, activities }` theo cột bảng 0002 và quy tắc ngày sinh lý. `apps/worker/src/sync/`:
`sync-user.ts` (mở `sync_runs` → `running`, `fetchWindow`, ghi `raw_payloads` với `payload_hash`, chuẩn
hoá từ chính các dòng thô vừa ghi, upsert, đóng `sync_runs`), `renormalize.ts` (lệnh
`pnpm --filter @kinetiq/worker renormalize -- --user <id> --from --to` chuẩn hoá lại từ thô). Mọi ghi
qua `withUserContext` với `userId` của người đang đồng bộ. AC: chuẩn hoá lại cho kết quả giống hệt
(lệnh so sánh băm của các bảng trước và sau). Kịch bản `manual-tests/37-raw-and-normalize.md`.

## `be-schedule` (#44)

`apps/worker/src/schedule/`: đăng ký 6 cron `0 2,6,10,14,18,22 * * *` múi giờ `Asia/Ho_Chi_Minh`; mỗi
lần fire liệt kê `listSyncTargets` rồi `send('sync-user', {userId, trigger:'schedule'}, {singletonKey})`;
mốc trước tin sáng: mỗi phút kiểm người có `morning_time − 15 phút` bằng phút hiện tại (hoặc lịch riêng
từng người), `trigger:'morning'`. Hàm thuần `plannedJobsForDay(targets, date)` cho test đồng hồ giả: đủ 7
job mỗi người, người đặt 07:00 chạy 06:45. Lệnh `pnpm --filter @kinetiq/worker schedule:preview -- --date
2026-12-09` in danh sách job. Kịch bản `manual-tests/44-sync-schedule.md`.

## `be-sync-api` (#49)

Thay giả lập trong `apps/api/src/sync/`: `POST /api/sync` tạo dòng `sync_runs` (`trigger: manual`,
`queued`) và `send` job ưu tiên cao; lần thủ công gần nhất trong 5 phút thì 429 theo
`SyncCooldownErrorSchema` kèm header `Retry-After`; giãn cách tính trên `sync_runs` (không tin client).
`GET /api/sync/status`, `GET /api/sync/:runId` (chỉ của mình; người khác nhận 404). Kịch bản
`manual-tests/49-sync-api.md`.

## `fe-connect` (#35)

Màn `/toi/garmin` (từ thẻ "Hồ sơ và gia đình" ở `/toi`) dùng thành phần của #31; thêm
`getGarminConnection`, `connectGarmin`, `checkGarminConnection`, `disconnectGarmin` vào `DataSource`
(mock theo fixture `sources`, API theo `endpoints.ts`). Key sai hiện lỗi kèm hướng dẫn; `needs_reauth`
hiện cảnh báo. Ô key kiểu mật khẩu, không lưu vào storage. Kịch bản `manual-tests/35-garmin-connect-screen.md`
có ca chụp ở hai kích thước, chế độ mock và API thật.

## Verification

Như phase 1; phiên điều phối merge, giải xung đột `app.module.ts`, chạy bốn lệnh, rồi mở phase 3.
