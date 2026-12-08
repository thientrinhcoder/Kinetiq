# Báo cáo luồng be-pgboss (#43)

Ngày 08/12/2026, nhánh `feat/e2-be-pgboss`, database `kinetiq_e2_pgboss` (cổng 5433).
Kết quả spike và khuyến nghị chi tiết: [docs/spikes/pg-boss.md](../../../docs/spikes/pg-boss.md).
Kịch bản QA: [manual-tests/43-pgboss-spike.md](../manual-tests/43-pgboss-spike.md).

## Kết quả

- `pg-boss@^12.41.0` (schema phiên bản 48) thêm vào `apps/worker`. `apps/api` **chưa** thêm phụ thuộc:
  #49 nhập `@kinetiq/worker` (gói đã có `exports`) hoặc thêm `pg-boss` khi cần; không sửa module API.
- Spike `pnpm --filter @kinetiq/worker spike:pgboss` chạy thật: **ĐẠT** (số liệu ở tài liệu spike).
- AC "khởi động lại container giữa giờ không sinh job trùng": chứng minh bằng P2 (SIGKILL giữa lúc gửi)
  và P3 (SIGTERM rồi chạy lại giữa giờ): 0 khoá trùng ở hàng đợi dùng id cố định; đối chứng chỉ dùng
  `singletonKey` thì trùng.

## Quyền và schema (đã chọn `queue:migrate`, không dùng migration drizzle)

- `pnpm --filter @kinetiq/worker queue:migrate` đọc `KINETIQ_DATABASE_OWNER_URL` ở `.env` gốc, **từ chối**
  nếu `current_user` không phải `kinetiq_owner`, rồi:
  1. `new PgBoss({ migrate: true, createSchema: true, schedule: false, supervise: false })` tạo hoặc
     nâng schema `pgboss` (chủ: `kinetiq_owner`);
  2. tạo hàng đợi `sync-user`, `recompute-scores` nếu thiếu (`ensureQueues`);
  3. chạy `apps/worker/sql/grant-pgboss-privileges.sql`: `USAGE` schema, `SELECT/INSERT/UPDATE/DELETE`
     mọi bảng, `USAGE/SELECT` sequence, `EXECUTE` hàm (đều SECURITY INVOKER), thu hồi của `PUBLIC`,
     `ALTER DEFAULT PRIVILEGES FOR ROLE kinetiq_owner IN SCHEMA pgboss` cho đối tượng tạo sau;
  4. tự kiểm: `kinetiq_app` có USAGE, không CREATE, không sở hữu đối tượng nào, không bảng nào thiếu DML,
     không hàm SECURITY DEFINER; lệch thì thoát mã 1.
- Vì sao không dùng migration drizzle: DDL của pg-boss gắn với phiên bản thư viện (nâng pg-boss là nâng
  schema bằng chính pg-boss, có migration riêng và BAM), chép SQL vào drizzle sẽ lệch khi nâng bản; 0006 do
  luồng khác giữ. Lệnh chạy lại nhiều lần không lỗi (đã chạy 2 lần).
- Worker và API chạy bằng `kinetiq_app` với `migrate: false`, `createSchema: false` (pg-boss chỉ kiểm
  phiên bản, không DDL; BAM chỉ chạy khi `migrate` bật), `reindex: false` (REINDEX cần chủ bảng). Đã chạy
  worker và spike bằng `kinetiq_app`: không lỗi quyền. Tạo hàng đợi không partition chỉ là `INSERT` nên
  `kinetiq_app` làm được (spike tự tạo hàng đợi `spike-*`); hàng đợi chính thức vẫn do `queue:migrate` tạo,
  worker chỉ kiểm có đủ (`assertQueuesExist`) rồi mới `work`.
- Thứ tự chuẩn bị một database: `db:setup` → `db migrate` → `worker queue:migrate`.

## API khung cho luồng khác

Nhập từ `@kinetiq/worker` (`apps/worker/src/index.ts`):

| Tên | Chữ ký | Dùng cho |
|---|---|---|
| `createBoss` | `(connectionString: string, overrides?: ConstructorOptions) => PgBoss` | Mọi nơi. API chỉ gửi: `createBoss(url, { schedule: false, supervise: false })`, `await boss.start()`, `boss.stop()` khi tắt |
| `PGBOSS_SCHEMA`, `APP_BOSS_DEFAULTS` | hằng | Schema `pgboss`; mặc định cho `kinetiq_app` (cron 10 giây) |
| `QUEUES` | `{ syncUser: "sync-user", recomputeScores: "recompute-scores" }` | Tên hàng đợi |
| `SyncUserJob` | `{ userId; source; trigger: "scheduled" \| "manual"; slot? }` | Payload `sync-user` |
| `RecomputeScoresJob` | `{ userId; date: "YYYY-MM-DD" }` | Payload `recompute-scores` |
| `sendSyncUser` | `(boss, job) => Promise<string \| null>` | #44 (theo lịch: id cố định từ `<user>:<mốc>`, trả `null` nếu đã có), #49 (thủ công: `priority` 10) |
| `sendRecomputeScores` | `(boss, job) => Promise<string \| null>` | #46 (policy `short`, `singletonKey` `<user>:<ngày>`) |
| `MANUAL_SYNC_PRIORITY` | `10` | #49 |
| `QUEUE_OPTIONS`, `ensureQueues`, `assertQueuesExist` | | Cấu hình và kiểm hàng đợi |
| `SYNC_TIME_ZONE` | `"Asia/Ho_Chi_Minh"` | `tz` của `schedule()` |
| `formatSlot` | `(at: Date, tz?) => "2026-12-08T06:00+07:00"` | Mốc trong khoá |
| `scheduledSlotOf` | `(createdOn: Date) => Date` | Mốc của job do `schedule()` sinh (cắt `createdOn` xuống phút; cần `includeMetadata: true`) |
| `syncUserKey`, `jobIdFromKey` | `(userId, slot)`, `(queue, key) => uuid` | Khoá `<user>:<mốc>` và UUID cố định |

Worker (`apps/worker/src/main.ts`): `startWorker(url, handlers = HANDLERS)` dựng boss + `createDatabase`
(`@kinetiq/db`), kiểm hàng đợi, gọi `register` của từng handler; SIGTERM/SIGINT → `boss.stop({ graceful:
true, timeout: 30000 })` rồi đóng pool, thoát 0 (đã thử: thoát mã 0).

Thêm handler: mỗi luồng giữ tệp của mình trong `apps/worker/src/handlers/` và dùng
`defineHandler<T>(queue, workOptions, (deps: { boss, database }) => async (jobs) => { … })`:

- #44 thay thân `handlers/sync-user.ts` (đang là `notImplemented` ném lỗi để job thành `failed` rõ lý do),
  thêm hàng đợi tick riêng (ví dụ `sync-schedule`) vào `QUEUE_OPTIONS` + một dòng ở `handlers/index.ts`,
  gọi `boss.schedule(...)` khi khởi động.
- #46 thay thân `handlers/recompute-scores.ts`.
- #45 xử lý 429 trong handler `sync-user` (xem khuyến nghị: `boss.sendAfter`/`retryDelay`, không ném lỗi
  để pg-boss tự thử lại ngay).

## Tệp

- `apps/worker/package.json`: phụ thuộc `pg-boss`, `pg`; dev `@types/pg`, `tsc-watch`; `exports`; script
  `dev`, `start`, `queue:migrate`, `spike:pgboss`.
- `apps/worker/.env.example` (mới): `KINETIQ_DATABASE_URL`.
- `apps/worker/sql/grant-pgboss-privileges.sql`.
- `docs/database-schema.md`: thêm bước `queue:migrate` và đoạn về schema `pgboss`.
- `apps/worker/src/`: `boss.ts`, `queues.ts`, `job-keys.ts`, `main.ts`, `handlers/{define-handler,sync-user,
  recompute-scores,index}.ts`, `scripts/migrate-queue.ts`, `spikes/pgboss-restart-spike.ts`, `index.ts`
  (thêm export) và `*.test.ts` chỉ có `it.todo`.
- `docs/spikes/pg-boss.md`, `plans/…/manual-tests/43-pgboss-spike.md`, báo cáo này.
- Không sửa `packages/contracts`, `packages/sources`, `apps/api/src`, `packages/db/drizzle`.

## Kiểm tra

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` ở gốc worktree: mã thoát 0 (worker: 9 tệp test,
  toàn `it.todo`). Lưu ý: `pnpm typecheck` của `apps/web` cần `pnpm build` trước (gói contracts chưa có
  `dist`), như trước nay.
- `queue:migrate` chạy 3 lần: lần đầu tạo 2 hàng đợi, các lần sau `Hàng đợi đã đủ`, kiểm quyền đạt.
  `set role kinetiq_app` rồi `create table pgboss.…` → `permission denied for schema pgboss`;
  `drop table pgboss.job` → `must be owner of table job`.
- Spike chạy 2 lần trọn vẹn, cả hai kết luận ĐẠT (lần 2 mã thoát 0; lần 1 lỗi dọn PID sau kết luận, đã sửa).
- Worker chính (`start`) bằng `kinetiq_app`: khởi động, gửi job theo lịch hai lần → lần 2 `null`, job
  `sync-user` thành `retry` với lỗi `chưa có handler (#44)`; SIGTERM → thoát 0. Trỏ vào database chưa có
  `pgboss` → thoát 1 với `pg-boss is not installed. Chạy pnpm --filter @kinetiq/worker queue:migrate`.
- Tiến trình đã khởi động và dừng theo PID: worker 90717 (SIGTERM); spike lần 1 98048, 2493, 3686, 6262;
  lần 2 6725, 7852, 8046, 10763 (spike tự dừng, đã kiểm `ps -p` rỗng); lần chạy hỏng đầu tiên 94150 và cha
  94149 (dừng bằng SIGINT). Không còn tiến trình nào; không còn lịch `spike-*` trong `pgboss.schedule`.
- Job `spike-*` còn trong `pgboss.job` của `kinetiq_e2_pgboss` để QA đếm; spike chạy lại sẽ xoá và tạo lại.

## Việc còn mở

- Mốc trong khoá cho job bù (`missed: 'once'`) phải lấy giờ danh nghĩa từ `data` của lịch (#44), không lấy
  phút của `createdOn`; `scheduledSlotOf` chỉ đúng cho job tạo đúng giờ.
- `apps/api` chưa có phụ thuộc pg-boss; #49 quyết định nhập `@kinetiq/worker` hay thêm `pg-boss` trực tiếp.
- Chưa có Dockerfile worker: "khởi động lại container" mô phỏng bằng SIGKILL/SIGTERM tiến trình.
