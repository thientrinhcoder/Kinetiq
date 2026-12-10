# Báo cáo luồng `be-history` (#38, #39)

Ngày 08/12/2026 · nhánh `feat/e2-be-history` · database `kinetiq_e2_history` (5433) · API 4625 · máy chủ
giả lập 4641 · trạng thái: xong, commit cục bộ, chưa merge. Story #38 "[BE] Đồng bộ lại không sinh trùng
dòng" (AC: chạy cùng cửa sổ hai lần, số dòng không đổi); #39 "[BE] Nạp lịch sử lần đầu, tiếp tục được
khi bị ngắt" (AC: ngắt giữa chừng rồi chạy lại không trùng dòng).

## Đã giao

| Tệp | Việc |
|---|---|
| `packages/db/drizzle/0008_history_backfills.sql`, `meta/0008_snapshot.json`, `_journal.json` | Bảng `history_backfills`, RLS ENABLE + FORCE và bốn policy theo mẫu 0003; `sync_runs.trigger` thêm `backfill` |
| `packages/db/src/schema/health.ts` | `historyBackfills`, `historyBackfillStatuses`, `syncTriggers` thêm `backfill`; `healthSchema` có 10 bảng |
| `packages/db/src/history-backfills.ts` (mới, xuất ở `index.ts`) | `ensureHistoryBackfill`, `readHistoryBackfill`, `markHistoryBackfillRunning`, `recordHistoryBackfillChunk`, `markHistoryBackfillFailed`, `closeInterruptedBackfillRuns`, `addDays`, `vietnamToday`, `chunkAt`, hằng 28/7 |
| `apps/worker/src/sync/history-backfill.ts` (mới) | `runHistoryBackfill`: khúc 7 ngày, `syncUser` trigger `backfill`, điểm dừng sau mỗi khúc |
| `apps/worker/src/handlers/history-backfill.ts` (mới) + một mục ở `handlers/index.ts` | Handler hàng đợi `history-backfill` |
| `apps/worker/src/queues.ts` | `QUEUES.historyBackfill`, `HistoryBackfillJob`, `QUEUE_OPTIONS` (heartbeat 30 giây), `historyBackfillKey`, `enqueueHistoryBackfill` |
| `apps/worker/src/sync/sync-user.ts` | **Sửa nhỏ** chỉ trong `upsertRawPayloads`: băm trùng thì giữ `payload`, `updated_at`, chỉ cập nhật `fetched_at` (và `window_end` theo lần kéo) |
| `apps/worker/src/scripts/verify-idempotent.ts`, `backfill-run.ts`, `cli-args.ts` (`parseBackfillArgs`) | Lệnh `sync:verify-idempotent`, `backfill:run` (script trong `apps/worker/package.json`) |
| `apps/api/src/sources/history-backfill.queue.ts` (mới), `source-connection.service.ts`, `sources.module.ts` | PUT thành công lần đầu tạo tiến độ và xếp job; GET/PUT/check trả `historyBackfill` thật |
| `apps/api/package.json` | Phụ thuộc `@kinetiq/worker` (lấy `createBoss`, `enqueueHistoryBackfill`); script `dev`, `seed:admin`, `isolation:check`, `sources:connect-from-env` build thêm `@kinetiq/worker` |
| `docs/database-schema.md` | Bảng thứ mười, cột, mục "Nạp lịch sử lần đầu", hành vi upsert bản thô, lệnh mới, 0008 |
| `*.test.ts` | `it.todo` mới: `packages/db` (history-backfills 28, health +8 thực), worker (history-backfill 15, handler 6, queues +6, cli-args +11, sync-user +2), api (service +11, queue 4) |
| [manual-tests/38-idempotent-resync.md](../manual-tests/38-idempotent-resync.md), [39-history-backfill.md](../manual-tests/39-history-backfill.md) | MT-38-01 … 05, MT-39-01 … 11 |

Không sửa `packages/contracts`, `packages/sources`, `apps/web`, `apps/worker/src/handlers/sync-user.ts`,
`apps/worker/src/schedule/`.

## Quyết định

- **Bảng riêng `history_backfills`, không phải cột trên `source_connections`.** `DELETE
  /api/sources/garmin` xoá dòng `source_connections`; tiến độ nằm ở đó sẽ mất theo, kết nối lại sẽ nạp lại
  28 ngày dù dữ liệu còn. Bảng riêng còn giữ cửa sổ cố định, `attempts`, `last_error`, `last_run_id` mà
  không làm rộng bảng chứa key. Bảng có `user_id` nên tự vào `rls:check` (đạt 10 bảng) và
  `isolation:check` (đếm qua `healthSchema`).
- **Cửa sổ cố định lưu ở dòng** (`window_from`, `window_to`), tạo một lần: tiếp tục ngày hôm sau, hay
  `--end-date` khác, vẫn chia đúng các khúc cũ, nên khoá `raw_payloads (endpoint, window_start)` trùng
  với lần trước. Khúc kéo từ cũ nhất tới mới nhất; điểm dừng `next_chunk_from`.
- **Điểm dừng ghi sau khi khúc commit** (transaction riêng, có điều kiện `next_chunk_from = chunkFrom`):
  chết giữa hai transaction thì khúc được kéo lại, upsert nên không trùng; ghi lặp không cộng hai lần.
- **`sync_runs.trigger = 'backfill'`** cho từng khúc (CHECK trong 0008), để lịch sử đồng bộ phân biệt
  được khúc nạp lịch sử.
- **Hàng đợi `history-backfill`**: policy `standard`, id cố định `jobIdFromKey("history-backfill",
  "<user>:garmin:backfill")`, `retryLimit` 5, `retryDelay` 60 lùi luỹ thừa trần 1800, `expireInSeconds`
  3600 (job chạy cả bốn khúc), `heartbeatSeconds` 30 (worker bị giết thì job được thử lại sau khoảng 1
  phút thay vì chờ hết 1 giờ). Handler ném lỗi khi khúc lỗi để pg-boss thử lại; lần thử lại tiếp từ
  điểm dừng. `enqueueHistoryBackfill` gửi trùng trả `exists`; job cùng id đã `failed` hết lượt thì
  `retry` (người dùng dán key mới sau `needs_reauth` là nạp tiếp).
- **API**: PUT kiểm tra đạt + có hàng đợi → `ensureHistoryBackfill` (cửa sổ 28 ngày tới hôm nay giờ Việt
  Nam), chưa `done` thì xếp job. Xếp job lỗi không làm hỏng PUT (ghi log `SourcesModule`, tiến độ ở
  `pending`, lần PUT sau xếp lại). PgBoss của API tạo lười ở lần gửi đầu (`schedule: false`,
  `supervise: false`, role `kinetiq_app`), dừng khi module dừng. `historyBackfill` là null khi chưa kết
  nối (kể cả còn tiến độ cũ sau khi ngắt kết nối) hoặc chưa có tiến độ.
- **Khúc bị bỏ dở**: lần chạy sau đóng `sync_runs` backfill còn `running` của người đó thành `failed`
  với lời "Khúc nạp lịch sử bị ngắt giữa chừng (tiến trình đồng bộ dừng đột ngột). Kinetiq đã chạy lại
  khúc này." (an toàn vì mỗi người chỉ một job nạp lịch sử).

## Kiểm chứng (chạy thật, máy chủ giả lập 4641)

| Ca | Kết quả |
|---|---|
| #38 `sync:verify-idempotent` 10–12/11 | trước 0 → lần 1 → lần 2: raw 11/11, daily_metrics 3/3, sleeps 3/3, hr_samples 2012/2012, activities 4/4, sync_runs 1/2; 11 dòng thô băm trùng chỉ đổi `fetched_at`; `ĐẠT`, mã 0 (47 giây) |
| #38 độ nhạy | Tạm bỏ điều kiện băm trùng (updated_at luôn `now()`): lệnh in 11 dòng `KHÁC … băm trùng mà updated_at đổi`, `KHÔNG ĐẠT`, mã 1; đã hoàn nguyên. **Đây cũng là chỗ code cũ lệch yêu cầu** "băm trùng chỉ cập nhật `fetched_at`" (không sinh dòng trùng, nhưng ghi đè `updated_at`, payload) |
| MT-38-02 SQL độc lập | 11/11 dòng `id=giữ hash=giữ updated_at=giữ fetched_at=mới hơn` |
| MT-38-04 cửa sổ chồng 09–13/11 | raw 11→19 (+6 theo ngày, +2 payload cả cửa sổ), daily_metrics 3→5, hr_samples 2012→3342; 0 `ts` trùng, 0 ngày trùng |
| MT-38-05 lỗi | khoảng ngược: "Ngày bắt đầu phải không sau ngày kết thúc.", mã 1; chưa kết nối: lời tiếng Việt, mã 1 |
| MT-39-01 nạp liền `bh-ref` 18/10–14/11 | 4 khúc 7/28, 14/28, 21/28, 28/28, `done`, 3 phút 7 giây; raw 92, dm 28, sleeps 22, hr 17276, act 17 |
| MT-39-03 `fail-after=34` | dừng ở khúc 25–31/10, `failed 7/28 next=2026-10-25`, lỗi `UPSTREAM_UNAVAILABLE` tiếng Việt, mã 1; khúc 2 không để lại dòng |
| MT-39-04 chạy lại (`--end-date 2026-11-20`) | giữ cửa sổ 18/10–14/11, tiếp từ khúc 2, 3 khúc, `done`; 0 lời gọi tới ngày của khúc 1 |
| MT-39-05 so với nạp liền | `bh-cut` = `bh-ref` ở cả năm bảng (92/28/22/17276/17); sync_runs 4 succeeded + 1 failed |
| MT-39-06/07 qua API + worker, SIGKILL worker | PUT 200 `historyBackfill pending 0/28`, đúng 1 job id = id kỳ vọng `23df0cd4-…`; GET 0/28 → 7/28; `kill -9` worker ở khúc 2; worker mới; job `retry` sau 68 giây, `active retry=1` sau 3 phút, rồi 14/28, 21/28, `done` 28/28; số dòng bằng người đối chứng cùng cửa sổ 11/11–08/12 (17/4/4/2553/3) |
| MT-39-08 PUT lại khi đã done | 200, `historyBackfill done 28/28`, vẫn 1 job `completed` |
| MT-39-09 người khác | `hoa` GET `historyBackfill: null`; dưới RLS `hoa` thấy 0 dòng, `UPDATE 0` trên dòng của `lan` |
| MT-39-10 | `rls:check` "RLS phủ đủ 10 bảng cá nhân"; `t|t`, bốn policy; trigger lạ bị `sync_runs_trigger_check` chặn |
| MT-39-11 SIGKILL lệnh `backfill:run` ở khúc 2 | dòng tiến độ `running 7/28`; chạy lại tiếp từ khúc 2, số dòng bằng MT-39-01, `sync_runs` khúc bị giết thành `failed` với lời "bị ngắt giữa chừng" |
| Bí mật | 0 lần key thử trong log API, worker, giả lập, evidence; không in mật khẩu (sinh ngẫu nhiên vào tệp quyền 600 trong scratchpad) |

Cổng kiểm ở gốc worktree: `pnpm lint`, `pnpm typecheck`, `pnpm test` (db 261, worker 166, api 328 todo),
`pnpm build` đều mã thoát 0. Mọi lần chạy in `Nguồn garmin: http://127.0.0.1:4641`; không gọi Garmin
thật. Tiến trình đã khởi động và dừng theo PID: giả lập 44315, API 58748, worker 58762 (SIGKILL có chủ
đích trong MT-39-07), worker 60783, lệnh `backfill:run` 66226 (SIGKILL có chủ đích trong MT-39-11), các
lệnh còn lại tự kết thúc; cổng 4625, 4641 trống.

## Đề xuất cho phiên điều phối và luồng khác

- **`packages/contracts`** (không sửa): `HistoryBackfill` hiện đủ; nếu FE muốn hiện lỗi hoặc cửa sổ, đề
  xuất thêm tuỳ chọn `lastError: string | null` và `windowFrom/windowTo`. `SyncRun` không có `trigger`
  nên `backfill` không đụng hợp đồng; nếu #49/#50 thêm `trigger` vào hợp đồng thì cần có `backfill`.
- **#49 (`GET /api/sync/status`, giãn cách 5 phút)**: `sync_runs` giờ có dòng trigger `backfill` (4 dòng
  trong ~3 phút sau khi kết nối). Nên lọc `trigger <> 'backfill'` khi tính giãn cách thủ công, hoặc
  quyết định rõ. `apps/api` đã phụ thuộc `@kinetiq/worker`: #49 dùng chung, tránh hai PgBoss trong API
  khi gộp (có thể gom `PgBossHistoryBackfillQueue` vào provider boss chung).
- **#45 (429)**: handler `history-backfill` hiện để pg-boss lùi theo `retryDelay`, chưa dùng
  `retryAfterSec`; `runHistoryBackfill` đã trả `errorCode`, `retryAfterSec` để #45 áp chung.
- **#46 (dữ liệu về muộn)**: `upsertRawPayloads` giờ giữ `updated_at` khi băm trùng, nên
  `updated_at > fetched_at` cũ là dấu hiệu "payload đổi"; payload cả cửa sổ (`daily-summaries`,
  `activities-search`) có khoá theo `window_start`, cửa sổ khác ngày bắt đầu là dòng thô khác.
- **Gộp `handlers/index.ts`**: mảng `HANDLERS` được tách nhiều dòng; luồng lịch cũng thêm mục, xung đột
  dễ gộp.
- **Lệnh `sources:connect-from-env`** (chạy key thật) không truyền hàng đợi nên không tạo tiến độ; với
  key thật, chạy một lần `backfill:run -- --user <id>` (không `--end-date`, cửa sổ tới hôm nay) theo giới
  hạn của plan.
- Chạy `pnpm --filter @kinetiq/worker queue:migrate` sau khi gộp để tạo hàng đợi `history-backfill`
  (worker dừng nếu thiếu).

## Việc còn mở

- `backfill:run` không chặn chạy song song với worker cho cùng người (ghi trong lệnh và tài liệu); chống
  trùng dòng vẫn giữ nhờ upsert và điều kiện điểm dừng, chỉ tốn lời gọi Garmin.
- Lần đo MT-39-07 dùng bản worker trước khi thêm `closeInterruptedBackfillRuns`, nên dòng `sync_runs` bị
  bỏ dở của `lan` còn `running` trong DB dev; bước đóng đã kiểm ở MT-39-11.
