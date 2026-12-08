# Báo cáo luồng be-schedule (#44)

Ngày 08/12/2026, nhánh `feat/e2-be-schedule`, database `kinetiq_e2_schedule` (cổng 5433).
Kịch bản QA: [manual-tests/44-sync-schedule.md](../manual-tests/44-sync-schedule.md). Tóm tắt thiết kế cho
người đọc sau: [docs/spikes/pg-boss.md](../../../docs/spikes/pg-boss.md) mục "Đã áp dụng ở #44".

## Kết quả

AC "test giả lập đồng hồ thấy đủ 7 job mỗi người; ai đặt tin 07:00 thì chạy 06:45": **đạt**, chứng minh
bằng `schedule:simulate` (đồng hồ giả, pg-boss thật) và SQL đếm trên `pgboss.job`:

| Người | Tin sáng | Job ngày 09/12 | Mốc trước tin sáng |
|---|---|---|---|
| `schedule-test-0630` | 06:30 | 7 (7/7 đúng kế hoạch, 7 id khác nhau) | `2026-12-09T06:15+07:00` |
| `schedule-test-0700` | 07:00 | 7 (7/7 đúng kế hoạch, 7 id khác nhau) | `2026-12-09T06:45+07:00` |

Chạy simulate lần hai: `gửi mới 0 job, 42 job đã có`, vẫn 7 job mỗi người.

## Thiết kế

| Thành phần | Tệp | Nội dung |
|---|---|---|
| Hàm thuần | `apps/worker/src/schedule/slots.ts` | `plannedSlotsForDay(targets, date)` → `{ userId, source, slot, trigger: 'schedule' \| 'morning' }[]`; `nominalFixedSlot`, `dueMorningSlots`, `fixedSlotJobs`, `morningSlotFor`, `plannedJobKey`, `zonedInstant`, `localDateOf`, `addDays` |
| Fan-out | `apps/worker/src/schedule/fan-out.ts` | `runScheduleTick({ boss, db }, tick, at)`: `loadSyncTargets` rồi gửi `sync-user` cho người đến hạn; `sendPlannedSync` |
| Đăng ký lịch | `apps/worker/src/schedule/register.ts` | `SYNC_SCHEDULES` (7 lịch), `registerSyncSchedules(boss)` |
| Handler | `apps/worker/src/handlers/sync-schedule.ts` | đăng ký lịch rồi `work('sync-schedule', { includeMetadata: true })`, mốc từ `createdOn`; một dòng thêm vào `handlers/index.ts` |
| Lệnh | `apps/worker/src/scripts/schedule-{preview,simulate,test-users}.ts` | `schedule:preview`, `schedule:simulate`, người thử dùng chung |

- **Bảy lịch pg-boss** trên hàng đợi nhịp `sync-schedule`, tất cả `tz: Asia/Ho_Chi_Minh`, `missed: 'once'`:
  `slot-0200` … `slot-2200` (cron `0 2 * * *` … `0 22 * * *`) và `morning` (`* * * * *`). Sáu cron riêng
  thay vì một cron `0 2,6,10,14,18,22 * * *` vì job bù (`missed: 'once'`) mang phút lúc bù: mỗi lịch giữ giờ
  danh nghĩa trong `data.time`, mốc của job = lần gần nhất của `data.time` không muộn hơn `createdOn`
  (job bù mốc 22:00 tạo 00:30 hôm sau vẫn là mốc 22:00 hôm trước). Khoá lịch pg-boss không nhận `:` nên
  dùng `slot-0600`, không dùng `06:00` (lần chạy worker đầu tiên báo lỗi `Key can only contain …`, đã sửa).
- **Khởi động lại không trùng lịch:** `schedule()` upsert theo `(name, key)`; sau đó lịch có khoá không còn
  trong `SYNC_SCHEDULES` bị `unschedule`.
- **Mốc trước tin sáng:** nhịp mỗi phút gửi job cho người có `morning_time − 15 phút` trong
  `(nhịp − 15 phút, nhịp]`. Cửa sổ 15 phút để nhịp bù sau khi worker dừng hay lần thử lại muộn vẫn gửi được
  trước giờ tin; các nhịp sau trong cửa sổ gửi lại nhưng chạm id cố định nên `send` trả `null`. Tin 00:10 cho
  mốc 23:55 ngày hôm trước (nhịp xét tin hôm nay và ngày mai).
- **Khoá chống trùng:** mốc cố định `<user>:<mốc>` qua `sendSyncUser` (id `jobIdFromKey`); mốc trước tin sáng
  `<user>:<mốc>:morning`, gửi cùng cách (id cố định + `singletonKey`).
- **Mốc trước tin sáng trùng một mốc cố định** (tin 06:15 → mốc 06:00): vẫn **2 job riêng** ở 06:00 (một
  `schedule`, một `morning`) nhờ hậu tố `:morning`, nên đủ 7 job như AC. Hệ quả: người đó có hai lần đồng
  bộ gần như cùng lúc; lần sau gần như không có dữ liệu mới nhưng vô hại (ghi đè theo khoá chống trùng).
  Nếu muốn gộp, đổi `plannedJobKey` bỏ hậu tố (khi đó còn 6 job) — cần PO quyết vì đổi AC.
- **Payload `sync-user`:** `{ userId, source, trigger: 'scheduled', slot, runTrigger: 'schedule' | 'morning' }`;
  `runTrigger` để handler `sync-user` ghi đúng `sync_runs.trigger`.
- **Đồng hồ giả (`schedule:simulate`):** đi từng phút trong cửa sổ `[hôm trước 23:45, ngày 23:45)` (gồm 6 mốc
  của ngày và mọi mốc trước tin sáng của tin trong ngày), mỗi phút gọi đúng `runScheduleTick` mà handler gọi
  (nhịp mốc cố định ở 6 giờ chẵn, nhịp morning mỗi phút, lệch 3 giây như job nhịp thật), gửi vào pg-boss
  thật, rồi đếm job `sync-user` theo người trong `pgboss.job` và so với `plannedSlotsForDay` theo id. Sai thì
  in `KHÔNG ĐẠT`, mã thoát 1.
- **Người thử:** `schedule-test-0630`, `schedule-test-0700`; dòng `user` ghi trực tiếp (bảng auth không RLS),
  `notification_prefs` và `source_connections` (`garmin`, `active`, key giả mã hoá AES-256-GCM bằng
  `KINETIQ_ENCRYPTION_KEY`, AAD `<user>:garmin`) ghi trong `withUserContext` của từng người. `--no-seed` để
  bỏ bước này. Không dùng `saveSourceKey` + `update` vì worker không phụ thuộc `drizzle-orm` (cần `eq`);
  upsert bằng query builder của bảng là đủ.

## Thay đổi ở tệp dùng chung (chỉ thêm)

- `apps/worker/src/queues.ts`: thêm `QUEUES.syncSchedule = "sync-schedule"`, `QUEUE_OPTIONS["sync-schedule"]`
  (`standard`, `retryLimit` 2, `retryDelay` 10, `expireInSeconds` 120, `deleteAfterSeconds` 1 ngày — nhịp
  mỗi phút sinh ~1.446 job/ngày), kiểu `SyncScheduleJob`, trường tuỳ chọn `SyncUserJob.runTrigger`,
  `QueuePayloads["sync-schedule"]`. Không đổi hàm nào. `job-keys.ts` không sửa.
- `apps/worker/src/handlers/index.ts`: thêm `syncScheduleHandler`. `handlers/sync-user.ts` không sửa.
- `apps/worker/src/index.ts`: export `schedule/*`. `apps/worker/package.json`: script `schedule:preview`,
  `schedule:simulate`.
- **Triển khai:** hàng đợi mới nên phải chạy lại `pnpm --filter @kinetiq/worker queue:migrate` trước khi khởi
  động worker (không thì `assertQueuesExist` dừng worker và chỉ lệnh này). Đã ghi ở `docs/database-schema.md`.

## Kiểm tra đã chạy

- Chuẩn bị DB: `db:setup` → `db migrate` → `queue:migrate` (lần đầu tạo `sync-user`, `recompute-scores`; sau
  khi thêm hàng đợi chạy lại tạo `sync-schedule`; kiểm quyền đạt).
- MT-44-01 preview `--date 2026-12-09`: 14 dòng, `Tổng: 2 người, 14 job (schedule-test-0630: 7, schedule-test-0700: 7)`, người 07:00 có `2026-12-09T06:45+07:00`.
- MT-44-02/05 simulate hai lần: lần 1 `1446 nhịp, gửi mới 14 job, 28 job đã có`, lần 2 `gửi mới 0 job, 42 job
  đã có`; cả hai `ĐẠT`, mã thoát 0, ~4 giây mỗi lần.
- MT-44-03/04 SQL: mỗi người 7 job, 1 `morning`, 7 id khác nhau; 14 cặp (người, mốc) mỗi cặp 1 job; khoá
  `schedule-test-0700:2026-12-09T06:45+07:00:morning`.
- MT-44-06 worker thật: `pgboss.schedule` đúng 7 dòng, `timezone` `Asia/Ho_Chi_Minh`, `options` có
  `"missed": "once"`; nhịp `morning` 22:47:05 `completed`.
- MT-44-07 khởi động lại (SIGTERM rồi chạy lại, hai lần): vẫn 7 lịch, `created_on` giữ nguyên, `updated_on`
  mới; lịch lạ `slot-0300` thêm tay bị gỡ khi chạy lại.
- MT-44-08 nhịp thật: đặt tin người 07:00 = 23:04 → job `morning` mốc `2026-12-08T22:49+07:00` tạo lúc
  22:49:07; các nhịp sau log `0 job mới, 1 job đã có`, vẫn 1 job. Đã trả giờ tin về 07:00 và xoá job thử.
- Biên tin 00:10 (đổi tạm người 06:30, simulate `--date 2026-12-10 --no-seed`): mốc trước tin sáng
  `2026-12-09T23:55+07:00`, vẫn 7/7; đã trả giờ tin về 06:30 và xoá job của lần thử này.
- MT-44-09: `--date 2026-02-30` → `Ngày không hợp lệ "2026-02-30" (cần YYYY-MM-DD)`, mã thoát 1; tham số lạ
  `--ngay` → `Tham số không hỗ trợ "--ngay" …`.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` ở gốc worktree: mã thoát 0 (worker: 16 tệp test,
  118 `it.todo`; thêm 7 tệp test mới và 2 ca ở `queues.test.ts`).

## Tiến trình và dữ liệu để lại

- Worker đã chạy và dừng bằng SIGTERM theo PID (log `pid …`): 32325, 35157, 35684 (thoát êm); lần chạy hỏng
  đầu tiên (khoá lịch có `:`) tự thoát mã 1. `ps` không còn tiến trình `main.js` nào của luồng này.
- `pgboss.schedule`: đã xoá 7 lịch `sync-schedule` (chỉ là thử; worker đăng ký lại khi chạy).
- `pgboss.job`: còn 14 job `sync-user` ngày 09/12 của hai người thử (để QA đếm; simulate chạy lại không thêm)
  và các job nhịp `sync-schedule` đã `completed`. Hai người thử còn trong database với giờ tin 06:30 và 07:00.

## Việc còn mở

- `syncUserKey` không chứa nguồn: khi một người có hai nguồn (`list_sync_targets` trả hai dòng), cùng mốc
  chỉ được một job. Hiện chỉ có `garmin`; khi thêm nguồn cần thêm nguồn vào khoá (đổi `job-keys.ts`).
- Handler `sync-user` (luồng khác) nên đọc `runTrigger` để ghi `sync_runs.trigger` (`schedule`/`morning`).
- Worker dừng lâu hơn 15 phút quanh mốc trước tin sáng của ai đó thì mốc đó không được bù (nhịp bù chỉ nhìn
  lại 15 phút, tới giờ tin); 6 mốc cố định vẫn được bù nhờ `missed: 'once'`.
- Nhịp mỗi phút tạo ~1.440 job `sync-schedule`/ngày (giữ 1 ngày); nếu thấy nặng có thể đổi sang `*/5` và
  nới cửa sổ tương ứng.
