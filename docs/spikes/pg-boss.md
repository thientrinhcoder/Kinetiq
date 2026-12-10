# Spike: pg-boss chạy đúng giờ, không chạy trùng khi khởi động lại

Issue: #43 (F2.3 Lịch đồng bộ, Epic #29). Ngày đo: 08/12/2026, máy Mac mini dev, Postgres Docker
`kinetiq-postgres` (cổng 5433), database `kinetiq_e2_pgboss`. Mã: `apps/worker/src/spikes/pgboss-restart-spike.ts`.
Kịch bản QA: `plans/261208-2208-29-e2-garmin-sync/manual-tests/43-pgboss-spike.md`.

## Câu hỏi và trả lời ngắn

| Câu hỏi | Trả lời |
|---|---|
| Cron theo `Asia/Ho_Chi_Minh` có bắn đúng phút? | Có. `schedule(…, { tz })` tạo job trong chính phút của mốc: trễ 0,06–5,7 giây khi worker chạy liên tục, 10,3–11,1 giây ở lượt cron đầu sau khi worker chạy lại (lượt cron 10 giây; 2 lần chạy, 8 job tick). Lịch `28 22 * * *` bắn đúng 15:28Z, `34 22 * * *` đúng 15:34Z. |
| Khởi động lại worker giữa giờ có sinh job trùng? | Không, nếu job đồng bộ dùng **id cố định** từ khoá `<user>:<mốc>` (`sendSyncUser`). Chỉ đặt `singletonKey` trên hàng đợi `standard` **không** chống trùng: đối chứng sinh 2 job cho cùng khoá sau SIGKILL. |
| pg-boss có tự sinh hai job tick cho một mốc khi đổi worker? | Không. Con trỏ lịch (`pgboss.schedule`) chuyển bằng compare-and-set; qua 3 lần đổi tiến trình không mốc nào có hai job tick. |
| Worker dừng lâu hơn 60 giây qua một mốc thì sao? | Mặc định `missed: 'skip'` **bỏ mất** mốc đó (0 job). `missed: 'once'` bù đúng 1 job ngay khi worker chạy lại (0,1 giây sau khi chạy lại). |
| `kinetiq_app` (chỉ DML) chạy worker được không? | Được, với `migrate: false`, `createSchema: false`, `reindex: false`. Schema do `kinetiq_owner` tạo bằng `queue:migrate`. |

## Phiên bản và cấu hình

- `pg-boss` 12.41.0 (npm, cập nhật 04/12/2026), schema phiên bản 48, Node 22.20, Postgres 18.6 (container).
- API kiểm trên định nghĩa kiểu của gói đã cài (`PgBoss.schedule(name, cron, data, { tz, key, missed })`,
  `send(name, data, { id, singletonKey, priority, … })`, `work(name, options, handler)` nhận mảng job,
  `createQueue(name, { policy, retryLimit, retryDelay, retryBackoff, retryDelayMax, expireInSeconds })`).
- Schema `pgboss` trong database ứng dụng, tạo bằng `pnpm --filter @kinetiq/worker queue:migrate`
  (kinetiq_owner); quyền của `kinetiq_app` ở `apps/worker/sql/grant-pgboss-privileges.sql`.
- Cấu hình worker (`createBoss`, `apps/worker/src/boss.ts`):

| Tuỳ chọn | Giá trị | Lý do |
|---|---|---|
| `schema` | `pgboss` | Một schema riêng, tách khỏi `public` (RLS check chỉ quét `public`) |
| `migrate`, `createSchema` | `false` | `kinetiq_app` không có DDL; tắt luôn BAM (lệnh DDL nền chỉ chạy khi `migrate` bật) |
| `reindex` | `false` | `REINDEX INDEX CONCURRENTLY` cần chủ bảng |
| `cronMonitorIntervalSeconds` | 10 (mặc định 30) | Trễ cron tối đa ~10 giây thay vì ~30 giây |
| `schedule`, `supervise` | mặc định `true` ở worker; API đặt `false` | API chỉ `send` |

- Hàng đợi (`QUEUE_OPTIONS`, `apps/worker/src/queues.ts`): `sync-user` policy `standard`, `retryLimit`
  3, `retryDelay` 60, `retryBackoff`, `retryDelayMax` 1800, `expireInSeconds` 900, giữ 7 ngày;
  `recompute-scores` policy `short` (mỗi `<user>:<ngày>` một job đang chờ), `retryLimit` 3.
- Spike: 3 người giả `spike-user-1..3`, cron `* * * * *` tz `Asia/Ho_Chi_Minh` `missed: 'once'`,
  hàng đợi tick `expireInSeconds` 15, nghỉ 2 giây giữa từng người khi gửi, worker poll 1 giây, giám sát 2 giây.

## Cách đo

Script cha (bằng `kinetiq_app`) xoá và tạo lại hàng đợi `spike-*`, lập lịch, chạy worker con (cùng tệp
với `--child`, ghi PID) và điều khiển bốn pha. Mỗi người, mỗi mốc, handler tick gửi vào hai hàng đợi:

- `spike-sync-user`: `id = jobIdFromKey(queue, "<user>:<mốc>")` + `singletonKey` (đúng cách `sendSyncUser`);
- `spike-sync-user-naive`: chỉ `singletonKey` (đối chứng để chứng minh phép đo đủ nhạy).

Mốc lấy từ `createdOn` của job tick cắt xuống phút (`scheduledSlotOf`), vì pg-boss 12.41 không ghi mốc
lên job (`singleton_on` rỗng, `data` là dữ liệu tĩnh của lịch). Số đếm đọc thẳng từ `pgboss.job`.

| Pha | Thao tác |
|---|---|
| P1 | Chạy worker A tới khi một mốc gửi đủ 3 người |
| P2 | Ở mốc kế tiếp, ngay khi job đồng bộ đầu tiên xuất hiện: `SIGKILL` A, chạy worker B ngay |
| P3 | `SIGTERM` B (tắt êm) giữa giờ, chạy worker C ngay; chờ mốc kế gửi đủ |
| P4 | `SIGTERM` C, lập hai lịch thưa `MM HH * * *` (once và skip) cho phút kế tiếp, để không có worker tới 70 giây sau mốc, chạy worker D |

## Kết quả lần chạy 1 (08/12/2026 22:26–22:31)

Diễn biến:

```
22:26:12 chạy worker A, pid 98048
22:27:09 P1 xong: mốc 2026-12-08T22:27+07:00 đã gửi đủ
22:28:03 worker A (pid 98048) đã dừng bằng SIGKILL
22:28:03 P2: giết worker A khi mốc 2026-12-08T22:28+07:00 mới gửi 1/3 người
22:28:03 chạy worker B, pid 2493
22:28:22 [worker B] tick 22:28 (lần thử 2): spike-user-1 đã có, bỏ qua; user-2, user-3 đã gửi
22:28:28 worker B (pid 2493) đã dừng bằng SIGTERM, mã thoát 0; chạy worker C, pid 3686
22:29:12 P3 xong: worker C gửi đủ mốc 22:29; worker C dừng bằng SIGTERM, mã thoát 0
22:29:12 P4: không có worker; mốc thưa "30 22 * * *" rơi vào lúc dừng
22:31:10 chạy worker D, pid 6262; 22:31:29 worker D dừng bằng SIGTERM, mã thoát 0
```

Job tick (`spike-tick`):

| Mốc (giờ VN) | Tạo lúc | Trễ từ đầu phút | Lần thử lại | Ghi chú |
|---|---|---|---|---|
| 22:27 | 22:27:03 | 3,59 s | 0 | worker A |
| 22:28 | 22:28:03 | 3,62 s | 1 | A bị SIGKILL giữa lúc gửi; job treo hết hạn 15 s, B thử lại lúc 22:28:22 |
| 22:29 | 22:29:05 | 5,66 s | 0 | C vừa chạy lại sau SIGTERM 37 giây trước |
| 22:30 | — | — | — | không có worker (P4) |
| 22:31 | 22:31:11 | 11,06 s | 0 | D chạy lại 22:31:10, tạo job ở lượt cron đầu |

- Không mốc nào có hai job tick (4 mốc, 4 job).
- Lịch `spike-tz` `28 22 * * *`: 1 job, mốc 15:28Z (đúng 22:28 giờ VN), trễ 3,62 s.
- Lịch thưa `30 22 * * *`: `missed: 'once'` → 1 job, tạo 22:31:11, 71,1 s sau mốc, 0,1 s sau khi D chạy;
  `missed: 'skip'` → **0 job** (mất mốc).

Số job theo `singletonKey` (12 khoá = 4 mốc × 3 người):

| Hàng đợi | Số khoá | Số job | Khoá có > 1 job |
|---|---|---|---|
| `spike-sync-user` (id cố định) | 12 | 12 | **0** |
| `spike-sync-user-naive` (chỉ `singletonKey`) | 12 | 13 | 1 (`spike-user-1:2026-12-08T22:28+07:00` = 2) |

Kết luận của script: **ĐẠT**. (Lần này script cha báo `kill ESRCH` khi dọn worker A đã bị SIGKILL từ
trước, sau khi in kết luận; đã sửa `killIfRunning` và chạy lại.)

## Kết quả lần chạy 2 (08/12/2026 22:31–22:36, mã thoát 0)

| Mốc (giờ VN) | Tạo lúc | Trễ từ đầu phút | Lần thử lại | Ghi chú |
|---|---|---|---|---|
| 22:32 | 22:32:00 | 0,06 s | 0 | worker A (pid 6725) |
| 22:33 | 22:33:00 | 0,12 s | 1 | A bị SIGKILL khi mới gửi 1/3 người; B (pid 7852) thử lại, gửi nốt 2 người |
| 22:34 | 22:34:02 | 2,14 s | 0 | C (pid 8046) chạy lại sau SIGTERM 38 giây trước |
| 22:35 | — | — | — | không có worker (P4) |
| 22:36 | 22:36:10 | 10,33 s | 0 | D (pid 10763) chạy lại 22:36:10 |

- `spike-tz` `34 22 * * *`: 1 job, mốc 15:34Z, trễ 2,14 s.
- Mốc thưa `35 22 * * *`: once → 1 job lúc 22:36:10 (70,3 s sau mốc, 0,1 s sau khi D chạy); skip → 0 job.
- `spike-sync-user`: 12 khoá / 12 job, 0 khoá trùng; naive: 12 khoá / 13 job, 1 khoá trùng
  (`spike-user-1:2026-12-08T22:33+07:00` = 2).
- Kết luận **ĐẠT**, mã thoát 0. Sau khi chạy, `ps -p` bốn PID worker con: không còn tiến trình nào;
  `pgboss.schedule` không còn lịch `spike-*`.

### Vì sao `singletonKey` một mình không đủ

pg-boss 12 chỉ có chỉ mục duy nhất trên `singleton_key` theo policy: `short` (một job `created`),
`singleton` (một job `active`), `stately` (một `created` + một `active`), `exclusive`, hoặc kèm
`singletonSeconds` (khe thời gian cố định). Policy `standard` không ràng buộc gì, nên job thứ hai cùng khoá
vẫn vào. Các policy kia chỉ chặn trùng khi job trước **còn** ở trạng thái đó; job đã `completed` không chặn.
Khoá chính `(name, id)` thì chặn suốt thời gian job còn trong bảng (7 ngày với `deleteAfterSeconds` đã
đặt), nên `id = UUID(sha1("kinetiq:<queue>:<user>:<mốc>"))` cho chống trùng chắc nhất; `send` trả `null`.

### Quyền

`queue:migrate` chạy hai lần không lỗi, lần hai in `Hàng đợi đã đủ`. Kiểm sau khi cấp: `kinetiq_app`
có `USAGE` trên `pgboss`, không `CREATE`, không sở hữu đối tượng nào, mọi bảng có đủ DML, 0 hàm
SECURITY DEFINER. Worker chính, spike (cả tạo/xoá hàng đợi `spike-*`, `schedule`, `unschedule`) chạy bằng
`kinetiq_app` không gặp lỗi quyền. Worker trỏ vào database chưa chạy `queue:migrate` dừng với lỗi
`pg-boss is not installed. Chạy pnpm --filter @kinetiq/worker queue:migrate (kinetiq_owner)`.

## Khuyến nghị cho các story sau

### #44 Lịch 6 mốc và mốc trước tin sáng

- Một hàng đợi tick riêng (ví dụ `sync-schedule`), mỗi mốc một lịch:
  `boss.schedule("sync-schedule", "0 6 * * *", { slot: "06:00" }, { tz: SYNC_TIME_ZONE, key: "06:00", missed: "once" })`.
  **Bắt buộc `missed: "once"`**: với mặc định `skip`, worker dừng (deploy, khởi động lại container) quá
  60 giây quanh mốc là mất cả lượt đồng bộ của mốc đó (đo được: 0 job).
- Mốc trong khoá: ghép **ngày giờ VN của `createdOn`** với **giờ danh nghĩa trong `data.slot`**, không dùng
  phút của `createdOn` một mình: job bù sau khi dừng mang phút lúc bù (đo được: mốc 22:30 bù lúc 22:31).
  Lưu ý biên: job bù sau nửa đêm của mốc 23:xx sẽ mang ngày hôm sau; chọn mốc không sát nửa đêm.
- Handler tick: `listSyncTargets(db)` rồi `sendSyncUser(boss, { userId, source, trigger: "scheduled", slot })`
  cho từng người. Job tick có thể chạy lại (worker chết giữa chừng, đo được ở P2); nhờ id cố định, lần chạy
  lại chỉ gửi phần còn thiếu. Đặt `expireInSeconds` của hàng đợi tick ngắn (60–120 giây) để job treo được
  thử lại sớm.
- Mốc trước tin sáng (`morning_time − 15 phút` theo từng người): nên một lịch tick mỗi 5 phút
  (`*/5 * * * *`, `missed: "once"`) và chọn người có `morning_time − 15 phút` rơi vào khe đó, khoá
  `<user>:<ngày>T<HH:MM>+07:00` của mốc riêng người đó; tránh mỗi người một lịch (đổi giờ phải `unschedule`).
- Độ trễ: cron 0,1–11 giây sau mốc + thời gian worker lấy job (`pollingIntervalSeconds`, mặc định 2 giây).
  Đủ cho yêu cầu "trước tin sáng 15 phút".

### #45 Lỗi 429 của Garmin

- Không ném lỗi để pg-boss thử lại: `retryDelay`/backoff của hàng đợi không biết `Retry-After`, và lần thử
  lại tính vào `retryLimit` 3.
- Bắt 429 trong handler `sync-user`: kết thúc job hiện tại bình thường (ghi `output`/trạng thái lần chạy là
  bị giới hạn) và xếp job mới bằng `boss.sendAfter("sync-user", job, { id: jobIdFromKey("sync-user",
  \`${key}:429:${n}\`), singletonKey: key }, retryAfterSeconds)` với `n` là số lần đã lùi, dừng sau vài lần.
  Id cố định giữ tính chống trùng nếu handler bị chạy lại.
- Giãn cách ≥ 2 giây giữa các lời gọi Garmin cùng key: giữ `localConcurrency` 1 (mặc định) cho `sync-user`
  khi chỉ có một worker.

### #49 POST /api/sync (Đồng bộ ngay)

- API: `createBoss(url, { schedule: false, supervise: false })`, `start()` khi khởi động module, `stop()` khi
  tắt; gửi bằng `sendSyncUser(boss, { userId, source, trigger: "manual" })`.
- Ưu tiên: job thủ công mang `priority` 10 (`MANUAL_SYNC_PRIORITY`), worker `sync-user` lấy job theo
  `priority` nên job thủ công chạy trước hàng job theo lịch đang chờ.
- Giãn cách 5 phút: kiểm ở API (lần chạy gần nhất của người đó) rồi trả `SyncCooldownError`; đừng dựa vào
  `singletonKey` trên policy `standard` (không chặn, đã đo). Nếu muốn thêm chốt ở hàng đợi:
  `singletonKey: "<user>:manual"` + `singletonSeconds: 300` (chỉ mục `job_i4`), nhưng khe là khung cố định
  5 phút theo đồng hồ, không phải cửa sổ trượt.
- Trả `runId` cho FE: dùng id job trả về hoặc id lần chạy riêng của #49; nếu `send` trả `null` thì coi như
  đã có lần chạy đang chờ.

## Đã áp dụng ở #44 (lịch đồng bộ)

Mã ở `apps/worker/src/schedule/`, handler `handlers/sync-schedule.ts`, hàng đợi nhịp `sync-schedule`
(`standard`, thử lại 2 lần cách 10 giây, hết hạn 120 giây, giữ 1 ngày; tạo bằng `queue:migrate`).

- Bảy lịch trong `pgboss.schedule`, tất cả `tz: Asia/Ho_Chi_Minh`, `missed: 'once'`, đăng ký (upsert theo
  `(name, key)`) mỗi lần worker khởi động, lịch có khoá lạ bị gỡ: `slot-0200` … `slot-2200`
  (`0 2 * * *` … `0 22 * * *`, cộng lại là `0 2,6,10,14,18,22 * * *`, `data.time` giữ giờ danh nghĩa) và
  `morning` (`* * * * *`). Khoá lịch chỉ nhận chữ, số, `_`, `-`, `.`, `/` (không nhận `:`).
- Mốc cố định: lần gần nhất của `data.time` không muộn hơn `createdOn`, nên job bù sau nửa đêm của mốc
  22:00 vẫn mang mốc 22:00 hôm trước. Job `sync-user`: khoá `<user>:<mốc>` qua `sendSyncUser`.
- Mốc trước tin sáng: nhịp mỗi phút gửi job cho người có `morning_time − 15 phút` trong `(nhịp − 15 phút,
  nhịp]`; khoá `<user>:<mốc>:morning`; mốc trước tin sáng trùng mốc cố định (tin 06:15 → 06:00) được gộp vào job mốc cố định, người đó còn 6 job. Id cố định nên
  gửi lại trong cửa sổ không sinh job trùng.
- `SyncUserJob.runTrigger` (`schedule` hoặc `morning`) cho `sync_runs.trigger`.
- Kiểm tra: `pnpm --filter @kinetiq/worker schedule:preview -- --date <ngày>` (bảng job dự kiến) và
  `schedule:simulate -- --date <ngày>` (đồng hồ giả, gửi vào pg-boss thật, đếm job theo người). Kịch bản:
  `plans/261208-2208-29-e2-garmin-sync/manual-tests/44-sync-schedule.md`.

## Đã áp dụng ở #45 (429 của Garmin)

Mã ở `apps/worker/src/handlers/sync-user.ts`, `sync/rate-limit-backoff.ts`, `sync/run-status.ts`,
`queues.ts` (`sendSyncUserRetry`); adapter `packages/sources/src/garmin/personal-api-adapter.ts`.
Kịch bản: `plans/261208-2208-29-e2-garmin-sync/manual-tests/45-rate-limit-backoff.md`.

- Adapter: `Retry-After` dạng giây hoặc ngày giờ HTTP (IMF-fixdate, RFC 850, asctime) → `retryAfterSec`,
  tối thiểu 1; thiếu hoặc sai dạng → `RATE_LIMIT_DEFAULT_WAIT_SEC` 60 giây. Chuỗi ngày phải mở đầu bằng
  tên thứ vì `Date.parse` của V8 nhận cả `-5`, `1.5` thành ngày năm 2001.
- Handler không ném khi 429 (không dùng `retryDelay`/`retryLimit` của hàng đợi): `syncUser` gọi
  `onRateLimited` trước khi đóng dòng, handler `sendAfter` job mới chạy sau đúng `retryAfterSec` (tối
  thiểu 2 giây) với `id = jobIdFromKey("sync-user", "<id job đầu>:429:<lần>")`, giữ `runId`, `trigger`,
  `runTrigger`, `slot` và `priority` 10 của job thủ công. Dòng `sync_runs` đi thẳng `running` → `queued`,
  nên `GET /api/sync/status` không thấy `failed` thoáng qua.
- Trần: 3 lần thử lại mỗi lần đồng bộ; `Retry-After` > 900 giây thì dừng ngay. Hết lượt: `failed` với
  lời tiếng Việt, mốc kế tiếp kéo lại cùng cửa sổ.
- Không khoá toàn cục, không ngủ trong handler: job bị 429 kết thúc ngay, worker lấy job kế (người
  khác) ở lượt poll sau (đo được ≈ 2 giây). Ngược lại, lần thử lại có thể chạy muộn hơn `Retry-After` vài
  giây khi worker đang bận job khác (`localConcurrency` 1), không bao giờ sớm hơn.
- Dòng kẹt khi tiến trình chết: đầu mỗi job `sync-user`, `failStaleRuns` đóng `failed` các dòng
  `queued`/`running` của chính người đó không cập nhật quá 1800 giây (2 × `expireInSeconds`). Không cần
  `deadLetter` hay migration; dòng được đóng chậm nhất ở mốc đồng bộ kế tiếp của người đó.

## Giới hạn

- Một lần đo trên máy dev, một worker mỗi lúc; chưa đo nhiều worker chạy song song (pg-boss chốt lượt cron
  bằng cập nhật có điều kiện trên `pgboss.version.cron_on` nên về thiết kế vẫn một job mỗi mốc).
- Container thật chưa dựng (chưa có Dockerfile worker); "khởi động lại container" được mô phỏng bằng
  `SIGKILL`/`SIGTERM` tiến trình, tương đương `docker kill`/`docker stop`.
- Trễ 0,06–11 giây phụ thuộc lượt cron (`cronMonitorIntervalSeconds` 10) rơi vào đâu so với đầu phút và
  việc worker vừa chạy lại (lượt cron đầu chờ lượt trước hết hạn).
