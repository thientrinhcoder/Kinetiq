# Báo cáo luồng be-sync-api (#49)

Ngày 08/12/2026, nhánh `feat/e2-be-sync-api`, database `kinetiq_e2_syncapi` (cổng 5433), API cổng 4622.
Kịch bản QA: [manual-tests/49-sync-api.md](../manual-tests/49-sync-api.md).

## Kết quả

Giả lập trong `apps/api/src/sync/` đã được thay bằng bản thật:

| Route | Hành vi |
|---|---|
| `POST /api/sync` | 202 `SyncRun` (`queued`): ghi `sync_runs` (`trigger manual`, `queued`) rồi gửi job `sync-user` priority 10 có `runId`. Lần thủ công gần nhất < 300 giây: 429 `SyncCooldownError` + header `Retry-After`. Chưa kết nối hoặc key `invalid`: 409. Body sai: 400. Gửi job lỗi: 500 `INTERNAL`, dòng vừa ghi bị xoá. |
| `GET /api/sync/status` | `SyncStatus` của nguồn `garmin`: `latestRun` (mới nhất theo `requested_at`, mọi trigger), `lastSucceededAt` (`max(finished_at)` của lần `succeeded`), `cooldownRemainingSec`, `nextAllowedAt` (null khi chưa từng bấm thủ công). |
| `GET /api/sync/:runId` | `SyncRun` của chính người gọi. Của người khác (kể cả khi người gọi là Admin), không tồn tại hoặc không phải UUID: 404 `NOT_FOUND` "Không tìm thấy lần đồng bộ này." |

Mọi truy vấn `sync_runs`, `source_connections` đi qua `userContext.run(session, …)` và lọc thêm
`user_id = phiên`: RLS cho Admin đọc mọi dòng, nên chỉ dựa RLS thì Admin sẽ đọc được run của người khác.

### Quyết định

- **Giãn cách tính trên `sync_runs`, đo bằng đồng hồ Postgres.** `extract(epoch from now() - requested_at)`
  của lần `trigger = 'manual'` mới nhất (cùng người, cùng nguồn); `remaining = ceil(300 - elapsed)`, kẹp
  0..300, giá trị âm coi như 0. Không dựa đồng hồ máy API hay dữ liệu client. Lần `schedule`/`morning`
  không tính; lần thủ công đã `failed` vẫn tính (người dùng vẫn đã bấm).
- **Chống hai request đồng thời: khoá tư vấn theo người trong transaction**
  (`pg_advisory_xact_lock(4901, hashtext(user_id))`, hằng `SYNC_LOCK_SPACE`). Lý do không dùng ràng buộc:
  giãn cách là cửa sổ trượt 5 phút, không diễn được bằng unique index (index biểu thức không dùng được
  `now()`; khe thời gian cố định như `date_trunc` cho phép hai lần bấm cách nhau vài giây quanh ranh giới
  khe); exclusion constraint cần `btree_gist` và migration mới (`packages/db/drizzle` là của luồng khác).
  Khoá giữ tới COMMIT/ROLLBACK, request sau chờ rồi đọc thấy dòng của request trước (READ COMMITTED: mỗi
  câu lệnh lấy snapshot mới) và nhận 429. Va chạm `hashtext` giữa hai người chỉ làm họ chờ nhau vài ms,
  không sai kết quả. Đã đo: 5 POST đồng thời → một 202, bốn 429, một dòng, một job.
- **Thứ tự ghi dòng và gửi job.** Ghi dòng, commit, rồi mới `send`: gửi trong transaction thì worker có
  thể lấy job trước khi commit và không thấy dòng. Gửi lỗi thì xoá dòng (policy DELETE cho phép xoá dòng
  của chính mình) để không giữ giãn cách cho lần không chạy, trả 500. Còn hở: tiến trình API chết đúng
  giữa commit và `send` thì dòng nằm `queued` mãi (giãn cách vẫn hết sau 5 phút). Hướng đóng hẳn: gửi job
  trong cùng transaction qua `options.db` của pg-boss (xem "Việc còn mở").
- **Lấy pg-boss cho API: nhập `@kinetiq/worker`** (thêm `"@kinetiq/worker": "workspace:*"`), không thêm
  `pg-boss` trực tiếp. Lý do: dùng chung `createBoss`, `sendSyncUser`, `MANUAL_SYNC_PRIORITY`, `QUEUES`,
  kiểu `SyncUserJob`; tên hàng đợi và payload chỉ định nghĩa ở một nơi. `pg-boss` đến bắc cầu qua worker;
  API không nhập kiểu `pg-boss` (dùng `ReturnType<typeof createBoss>`). Script `dev`, `seed:admin`,
  `isolation:check` của API build thêm `@kinetiq/worker` trước.
- **Boss của API** (`SyncQueueService`): `createBoss(url, { schedule: false, supervise: false,
  application_name: "kinetiq-api" })`, khởi động ở lần gửi đầu (không lúc dựng app, để route khác vẫn chạy
  khi schema `pgboss` chưa có; khởi động lỗi thì lần sau thử lại), dừng ở `onApplicationShutdown`.
- **Lỗi chưa kết nối: 409 `VALIDATION_FAILED`** theo khuôn `ApiError`, `details: [{ path: "source", … }]`.
  Lời: "Bạn chưa kết nối Garmin. Vào Tôi › Garmin để dán key rồi đồng bộ." (không có dòng) và "Key Garmin
  không còn dùng được. Vào Tôi › Garmin để nhập lại key rồi đồng bộ." (`status = invalid`). Được đồng bộ
  khi `status` là `active` hoặc `unverified`. Bảng chỉ có `unverified/active/invalid`; `needs_reauth` của
  hợp đồng `sources` chưa có trong DB, khi thêm thì không nằm trong tập được phép nên tự rơi vào 409.
  Chọn 409 thay vì 400 để giao diện phân biệt "body sai" với "chưa kết nối" mà không cần mã mới.
- **Bộ lọc lỗi** (`common/api-exception.filter.ts`): kiểm `SyncCooldownErrorSchema` trước `ApiErrorSchema`
  (schema chung bỏ trường lạ nên sẽ làm rơi `retryAfterSec`, `nextAllowedAt`) và đặt `Retry-After`.
- **`SyncRun.nextAllowedAt`** (bắt buộc trong hợp đồng) = `requested_at` lần thủ công gần nhất + 5 phút;
  chưa từng bấm thủ công thì là thời điểm hiện tại. `cooldownRemainingSec` là giãn cách hiện tại của
  người gọi, giống nhau ở mọi run trả về cùng lúc. Thời điểm trả dạng ISO UTC (`…Z`), hợp lệ với
  `IsoDateTimeSchema` (`offset: true`).

## Worker: điểm nối với syncUser (tạm thời, phải thay khi gộp)

- `SyncUserJob` chỉ **thêm** trường `runId?: string` (`apps/worker/src/queues.ts`).
- `apps/worker/src/handlers/sync-user.ts`: job có `runId` → `markSyncRunRunning` (`queued`/`failed` →
  `running`, `started_at`) → `runSync` → `markSyncRunSucceeded` (`finished_at`); `runSync` ném lỗi thì
  `markSyncRunFailed` với "Đồng bộ thất bại: <lý do>" rồi ném lại để pg-boss thử lại. Dòng không còn hoặc
  đã `succeeded` thì bỏ qua. Job không có `runId` (theo lịch) vẫn `notImplemented("#44")` như trước.
- **`runSync` hiện rỗng**, có chú thích "ĐIỂM NỐI KHI GỘP": phiên điều phối thay thân hàm bằng lời gọi
  `syncUser` của luồng #44. Nghĩa là `succeeded` hôm nay **không** có nghĩa đã lấy dữ liệu Garmin.
- `apps/worker/src/sync-runs.ts` (mới): ba hàm cập nhật trong `withUserContext` (role `member`, userId của
  job), luôn lọc cả `id` và `user_id`. Worker thêm phụ thuộc `drizzle-orm` (cùng phiên bản với API).
- #45 (xử lý 429 của Garmin bằng `sendAfter`) cần giữ `runId` trong job lùi lại để dòng không kẹt ở
  `running`.

## Kiểm tra

- Gốc worktree: `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` mã thoát 0 (api 25 tệp, 286
  `it.todo`; worker 11 tệp, 70 `it.todo`). `apps/api/openapi.json` sinh lại bằng `pnpm build`.
- Test case mới (`it.todo`, tiếng Việt, ca thường/biên/lỗi): `sync.controller.test.ts` (viết lại),
  `sync-cooldown.test.ts`, `sync-queue.service.test.ts`, `worker/src/sync-runs.test.ts`,
  `worker/src/handlers/sync-user.test.ts`; thêm khối vào `api-exception.filter.test.ts`,
  `isolation-rules.test.ts`, `openapi-document.test.ts`, `queues.test.ts`.
- `isolation:check` (cổng 4623 vì API thật đang nghe 4622): 61 route, 131 lượt, **131 đạt, 0 trượt,
  0 chưa phân loại**. Dòng mới: A `POST /api/sync` 409, A `GET /api/sync/<run B>` 404, A
  `GET /api/sync/status` 200 không chứa dữ liệu B, khách 401 cả ba; tầng DB `sync_runs` của B: A thấy 0.
  Quy tắc mới: target `syncRun` đặt mã dòng `sync_runs` của B vào `:runId`; mã đó cũng là dấu "lộ".
- Manual test, chạy thật với API + worker trên `kinetiq_e2_syncapi`:

| Ca | Kết quả |
|---|---|
| MT-49-01 chưa kết nối | 409, lời "Bạn chưa kết nối Garmin…", `status` trả `latestRun: null` |
| MT-49-03 bấm lần một | 202 `queued`, `cooldownRemainingSec` 300; **~1 giây** sau `succeeded`; job `priority 10`, `completed`, có `runId` |
| MT-49-04 bấm lần hai (AC) | 429, `Retry-After: 299`, `retryAfterSec` 299, "Thử lại sau 04:59.", không thêm dòng |
| MT-49-05 5 POST đồng thời | một 202, bốn 429; 1 dòng `sync_runs`, 1 job |
| MT-49-06 lùi `requested_at` 301 giây bằng SQL | 202, lần mới tới `succeeded` |
| MT-49-07 run người khác | A 404, Admin 404, chủ 200; UUID lạ 404; `abc` 404; không phiên 401 |
| MT-49-08 key `invalid` | 409 "Key Garmin không còn dùng được…" |
| MT-49-09 body sai | 400 `VALIDATION_FAILED`, path `source` |
| MT-49-10 isolation:check | như trên |

- Dữ liệu thử: Admin tạo bằng `seed:admin`, mật khẩu sinh ngẫu nhiên truyền qua biến môi trường của lệnh,
  giữ trong tệp tạm quyền 600 ở scratchpad, không in; cookie ở tệp jar tạm. Đã xoá cả ba tài khoản
  `*.mt49@kinetiq.local` (cascade `sync_runs`, `source_connections`) và tệp tạm sau khi chạy.
  `source_connections` chèn bằng superuser vì nhánh chưa có `PUT /api/sources/garmin`.
- Tiến trình: API PID 32509 (cha pnpm 32485) và worker PID 32523 (cha pnpm 32491), dừng bằng SIGTERM;
  worker in "nhận SIGTERM, đang tắt êm"; cổng 4622 trống, `ps` không còn PID nào. Có một worker PID 32325
  của worktree `be-schedule` (database khác) đang chạy, không phải của luồng này, không đụng tới.

## Tệp

- `apps/api/src/sync/`: `sync.controller.ts`, `sync.module.ts` (sửa); `sync.service.ts`,
  `sync-cooldown.ts`, `sync-queue.service.ts` (mới) + test `it.todo`.
- `apps/api/src/common/api-exception.filter.ts`: thân `SyncCooldownError` và header `Retry-After`.
- `apps/api/src/scripts/isolation-rules.ts`, `isolation-check.ts`: route mới, target `syncRun`.
- `apps/api/src/openapi/openapi-document.ts`, `apps/api/openapi.json`: `POST /api/sync` (202, 400, 401,
  403, 409, 429 union `SyncCooldownError | ApiError` + header, 500), `GET /api/sync/status`,
  `GET /api/sync/{runId}`.
- `apps/api/package.json` (phụ thuộc `@kinetiq/worker`, script build thêm worker),
  `apps/worker/package.json` (`drizzle-orm`), `pnpm-lock.yaml`.
- `apps/worker/src/queues.ts` (`runId?`), `handlers/sync-user.ts`, `sync-runs.ts`.
- Không sửa `packages/contracts`, `packages/sources`, `apps/web`, `packages/db/drizzle`, `apps/api/src/sources`.

## Đề xuất hợp đồng (chưa sửa `packages/contracts`)

1. Thêm mã lỗi `SOURCE_NOT_CONNECTED` (409) vào `ERROR_CODES`, hoặc một `SyncNotConnectedErrorSchema`
   có `error.reason: "not_connected" | "needs_reauth"`, để giao diện không phải đoán từ status 409 +
   `VALIDATION_FAILED`. Khi đổi, chỉ cần sửa `assertConnected` trong `sync.service.ts`.
2. Ghi rõ trong `SyncRunSchema` ý nghĩa `nextAllowedAt` khi chưa từng bấm thủ công (hiện API trả thời điểm
   hiện tại) hoặc cho phép `null` như `SyncStatus`.
3. Thiết kế nút (#48, `docs/design/sync-button.md`) chưa có trạng thái cho 409 "chưa kết nối"; #50 cần
   ánh xạ sang lời nhắc kết nối Garmin.

## Việc còn mở

- Phiên điều phối: thay `runSync` bằng `syncUser` (#44) khi gộp; `app.module.ts` không đổi trong luồng này.
- Hở nhỏ giữa commit và `send` (mục Quyết định); có thể đóng bằng `send(…, { db })` trong cùng
  transaction nếu bọc được client của transaction Drizzle thành `executeSql`.
- Worker chết giữa lúc chạy: job hết hạn (`expireInSeconds` 900) rồi pg-boss thử lại; `markSyncRunRunning`
  nhận mọi dòng chưa `succeeded` (kể cả `running`) nên lần thử lại vẫn chạy. Hết số lần thử mà lần cuối
  không tới được handler thì dòng nằm `running`; #44/#45 nên đánh dấu `failed` khi bỏ cuộc.
