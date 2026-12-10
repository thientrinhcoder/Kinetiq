# Báo cáo luồng `be-backoff`: #45 xử lý 429 và lùi thời gian

Nhánh `feat/e2-be-backoff` (cắt từ `feat/e2-garmin-sync` @ `b8a179b`), database `kinetiq_e2_backoff`,
giả lập Garmin cổng 4645, API 4621. Ngày 08/12/2026. Trạng thái: **xong**, chỉ commit cục bộ.

## Kết quả theo AC

| AC | Bằng chứng |
|---|---|
| Tôn trọng `Retry-After` | MT-45-01: giây, ngày HTTP (3 dạng RFC 9110), thiếu header → 60 giây. MT-45-02: ba lần thử lại của Lan cách nhau 24, 20, 22 giây với `Retry-After: 20`. MT-45-03: `Retry-After` dạng ngày HTTP 10 giây → `delay_s` 10, khoảng cách 12, 12 giây. Không lần nào sớm hơn. |
| Một người bị 429 không chặn người khác | MT-45-02: job đầu của Lan xong lúc 16:07:05.444, job của Minh Anh bắt đầu 16:07:07.400 (một lượt poll), `succeeded` lúc 16:07:29 trong khi Lan còn chờ. Không khoá toàn cục, handler không ngủ. |
| Hết lượt thì `failed` tiếng Việt, dòng thủ công không kẹt | MT-45-02: `GET /api/sync/status` của Lan `queued` 62 lần liên tiếp rồi `failed` "Garmin vẫn giới hạn số lần gọi sau 3 lần thử lại…"; không thấy `failed` thoáng qua. |

Evidence: [evidence/45/](../evidence/45/) (`MT-45-01..06.txt`, `MT-45-02.json`). Kịch bản:
[manual-tests/45-rate-limit-backoff.md](../manual-tests/45-rate-limit-backoff.md). Sáu ca đều đạt.

## Thay đổi

- `packages/sources`: `RATE_LIMIT_DEFAULT_WAIT_SEC = 60` (`health-source.ts`, có ghi lý do: Garmin không
  công bố hạn mức, RFC 9110 để client chọn, xa giãn cách 2 giây và vẫn kịp trước mốc kế). Adapter luôn trả
  `retryAfterSec` ≥ 1 với 429. Sửa lỗi có sẵn: `parseRetryAfter` dùng `Date.parse` thẳng nên `-5`, `1.5`,
  `12/09/2026` thành ngày năm 2001 → chờ 0 giây; nay chỉ nhận chuỗi mở đầu bằng tên thứ, asctime hiểu là GMT.
- `apps/worker`:
  - `sync/rate-limit-backoff.ts`: `planRateLimitRetry` (tối đa 3 lần, chờ 2..900 giây, quá 900 thì dừng),
    lời tiếng Việt.
  - `queues.ts`: `SyncUserJob.rateLimit { rootJobId, attempt }`, `sendSyncUserRetry` (`sendAfter`, id
    `jobIdFromKey("sync-user", "<id job đầu>:429:<lần>")`, giữ `priority` 10 cho job thủ công).
  - `sync/sync-user.ts`: `SyncUserDeps.onRateLimited` gọi trước khi đóng dòng; dòng đi thẳng `running` →
    `queued` khi đã xếp lần thử lại; kết quả có `retryQueued`.
  - `handlers/sync-user.ts`: `processSyncUserJob(db, job, { jobId, queue, now })`, xếp lại job giữ `runId`,
    `trigger`, `runTrigger`, `slot`; job theo lịch bị 429 dùng lại dòng `sync_runs` đầu (một dòng mỗi mốc).
  - `sync/run-status.ts`: `failStaleRuns` (mục 3 của yêu cầu, xem dưới).
- `tools/garmin-fake`: chế độ `retry-after-date` (Retry-After dạng ngày HTTP) để thử đầu-cuối dạng ngày.
- `docs/spikes/pg-boss.md`: mục "Đã áp dụng ở #45".
- Test case `it.todo` tiếng Việt cạnh mã: adapter và `parseRetryAfter`, `planRateLimitRetry`,
  `failStaleRuns`, `syncUser` (429 với `onRateLimited`), handler (429, dọn dòng kẹt), `sendSyncUserRetry`,
  chế độ giả lập. Tổng `it.todo` của worker tăng từ 196 lên 233.

## Run kẹt khi pg-boss bỏ cuộc (lo ngại từ #49)

Đã làm, dạng nhỏ, không migration, không đổi cấu hình hàng đợi: đầu mỗi job `sync-user`, worker đóng
`failed` ("Lần đồng bộ bị gián đoạn (worker dừng giữa chừng)…") các dòng `queued`/`running` của chính
người đó không cập nhật quá 1800 giây (2 × `expireInSeconds` 900), trừ `runId` của job hiện tại (MT-45-06).
Job thủ công đến muộn vẫn mở lại được dòng của nó vì `syncUser` nhận mọi dòng chưa `succeeded`.

Giới hạn: dòng kẹt chỉ được đóng khi người đó có job kế tiếp (chậm nhất mốc lịch sau, ≤ 4 giờ). Trong
khoảng đó API vẫn thấy `running`. Cách triệt để hơn là hàng đợi `deadLetter` của pg-boss hoặc quét toàn
cục định kỳ; cả hai cần đổi `queue:migrate` hoặc hàm SQL vượt RLS nên không làm ở luồng này.

## Kiểm tra

Ở gốc worktree: `pnpm lint`, `pnpm typecheck`, `pnpm test` (toàn `it.todo`), `pnpm build` đều mã thoát 0.
`apps/api/openapi.json` không đổi. Không sửa `packages/contracts`, `apps/api`, `apps/web`, migration.

## Ghi chú cho luồng sau

- `fe-sync` (#50): trong lúc chờ thử lại, `latestRun.status` là `queued` và `errorMessage` `null` (API chỉ
  trả lời khi `failed`); lời chờ "Kinetiq sẽ tự thử lại sau 20 giây (lần 1/3)" nằm trong
  `sync_runs.error_message` nhưng hợp đồng hiện tại không đưa ra. Nếu muốn hiện lời này cần thêm trường vào
  `SyncRun` (đổi hợp đồng).
- Thời gian thủ công tệ nhất khi bị 429 mãi: 3 × `Retry-After` + thời gian chờ worker; với `Retry-After`
  60 giây là hơn 3 phút trước khi `failed`, vượt mục tiêu < 60 giây của #50 (mục tiêu đó cho ca thường).
- QA: kịch bản dùng thư mục dữ liệu giả lập rỗng, không cần `data/spike`.

## Câu hỏi còn mở

- Có muốn đưa lời chờ thử lại ra API (`SyncRun.retryMessage` hoặc tương tự) cho màn "Đồng bộ ngay" không?
  Cần đổi `packages/contracts`, ngoài phạm vi luồng này.
