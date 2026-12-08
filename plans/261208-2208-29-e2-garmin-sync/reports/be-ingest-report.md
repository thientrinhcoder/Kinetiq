# Báo cáo luồng `be-ingest` (#37)

Ngày 08/12/2026 · nhánh `feat/e2-be-ingest` · database `kinetiq_e2_ingest` (5433) · máy chủ giả lập
cổng 4638 · trạng thái: xong, commit cục bộ, chưa merge. Story #37 "[BE] Lưu raw_payloads (có cột
source) rồi chuẩn hoá vào bảng". AC: chuẩn hoá lại từ payload thô cho kết quả giống hệt.

## Đã giao

| Tệp | Việc |
|---|---|
| `packages/sources/src/garmin/normalize.ts` | Hàm thuần `normalizeGarmin`, tiện ích `vietnamDateOf`, `vietnamDayBounds`, `parseGarminInstant`; xuất trong `index.ts` |
| `apps/worker/src/sync/sync-user.ts` | `syncUser`, `upsertRawPayloads`, `SyncFailure`, ba lời tiếng Việt |
| `apps/worker/src/sync/normalized-store.ts` | Đọc bản thô, chuẩn hoá và upsert bốn bảng, xoá và băm theo khoảng (dùng chung cho đồng bộ và chuẩn hoá lại) |
| `apps/worker/src/sync/renormalize.ts` | `renormalize` (một transaction, tuỳ chọn so sánh băm) |
| `apps/worker/src/sync/canonical-json.ts`, `date-range.ts` | JSON sắp khoá + SHA-256; kiểm khoảng ngày |
| `apps/worker/src/scripts/sync-once.ts`, `renormalize.ts`, `cli-args.ts` | Lệnh `sync:once`, `renormalize` |
| `packages/db/src/schema/health.ts`, `packages/db/drizzle/0007_daily_metrics_nap_seconds.sql` | Cột `daily_metrics.nap_seconds` (Q2, phương án A) |
| `docs/database-schema.md` | `nap_seconds`, mục "Từ bản thô tới bảng chuẩn hoá", lệnh, migration 0007 |
| `docs/garmin-multi-device-rules.md` | Mục 4.2 bước 4 và Q2: ghi quyết định đã chốt (sửa hai dòng) |
| `*.test.ts` | `it.todo` mới: 58 cho `normalize`, 68 trong 6 tệp test ở `apps/worker/src/sync` và `scripts`, 2 ở `health.test.ts` |
| [manual-tests/37-raw-and-normalize.md](../manual-tests/37-raw-and-normalize.md) | MT-37-01 … MT-37-09 |

`apps/worker/package.json`: thêm `@kinetiq/sources`, `drizzle-orm` (`^0.45.4`, cùng bản `@kinetiq/db`),
hai script. `apps/worker/tsconfig.build.json`: `customConditions: []` như các gói khác (bản build đọc
`dist` của gói phụ thuộc). `apps/worker/.env.example`: thêm `GARMIN_PERSONAL_API_BASE_URL`. Không sửa
`packages/contracts`, `apps/api`, phần khác của `packages/sources`, `apps/worker/src/index.ts` chỉ
thêm ba dòng `export`.

## Migration 0007

Tạo bằng `drizzle-kit generate --name daily_metrics_nap_seconds` (ra `0006_…`), rồi đổi tên tệp
thành `0007_daily_metrics_nap_seconds.sql`, snapshot thành `meta/0007_snapshot.json`, và `tag` trong
`meta/_journal.json` thành `0007_daily_metrics_nap_seconds` (vẫn `idx: 6`, ngay sau `0005`). Drizzle
áp theo thứ tự journal nên chạy được ngay trên nhánh này (đã `migrate` trên `kinetiq_e2_ingest`).
**Khi gộp với `be-connect` (0006)**, phiên điều phối cần sắp lại journal: đặt mục 0006 của
`be-connect` ở `idx: 6`, mục 0007 này ở `idx: 7`, và để snapshot 0007 chứa thay đổi của cả 0006
(sinh lại bằng `drizzle-kit generate` sau khi gộp `health.ts`; nếu nó đòi thêm migration thì nghĩa là
snapshot lệch). SQL:

```sql
ALTER TABLE "daily_metrics" ADD COLUMN "nap_seconds" integer;
ALTER TABLE "daily_metrics" ADD CONSTRAINT "daily_metrics_nap_seconds_check"
  CHECK ("daily_metrics"."nap_seconds" is null or "daily_metrics"."nap_seconds" >= 0);
```

`nap_seconds` chỉ được ghi cho ngày **không** có giấc ngủ chính; ngày có giấc ngủ chính thì ngủ trưa ở
`sleeps.nap_seconds`, cột mới để null (không lưu hai nơi).

## Chữ ký cho luồng lịch, sync-api, history, backoff, late-data

```ts
// trong apps/worker (cũng xuất lại ở src/index.ts):
import { syncUser, type SyncUserResult } from "./sync/sync-user.js";
import { renormalize } from "./sync/renormalize.js";

interface SyncJobQueue { send(name: string, data: object, options?: object): Promise<string | null> } // khớp PgBoss#send

interface SyncUserInput {
  userId: string;
  source: DataSource;            // "garmin"
  trigger: SyncTrigger;          // "schedule" | "manual" | "morning"
  from: string; to: string;      // YYYY-MM-DD giờ Việt Nam, gồm hai đầu, ≤ 30 ngày
  runId?: string;                // dòng sync_runs có sẵn (POST /api/sync tạo queued)
}
interface SyncUserDeps { registry?: HealthSourceRegistry; encryptionKey?: Buffer }

type SyncUserResult =
  | { runId: string; status: "succeeded"; counts: { rawPayloads; dailyMetrics; sleeps; hrSamples; activities } }
  | { runId: string; status: "failed"; errorCode?: SourceErrorCode; errorMessage: string;
      retryAfterSec?: number; cause: unknown };

function syncUser(db: Database, queue: SyncJobQueue | undefined, input: SyncUserInput,
  deps?: SyncUserDeps): Promise<SyncUserResult>;

function renormalize(db: Database, input: { userId; source; from; to; compare?: boolean }):
  Promise<{ deleted; written; before?; after?; differences?: NormalizedTable[] }>;
```

Hành vi cần biết:

- **`sync_runs`.** Có `runId`: dòng đó (của đúng người, nguồn, chưa `succeeded`) chuyển `running`,
  xoá `finished_at`, `error_message` cũ, nên job thử lại dùng lại được cùng `runId`. Không có `runId`:
  tạo dòng mới thẳng ở `running`. Thành công: `succeeded` trong **cùng transaction** với bản thô và
  bốn bảng. Thất bại: `failed`, `finished_at`, `error_message` tiếng Việt.
- **Không ném** khi nguồn lỗi, thiếu key, key `invalid` hay lỗi ghi: trả `status: "failed"`. Handler
  tự quyết thử lại: `errorCode === "RATE_LIMITED"` kèm `retryAfterSec` cho #45; `KEY_EXPIRED` để
  `be-connect` gọi `markNeedsReauth` (luồng này không đổi `source_connections`). Chỉ ném khi đầu vào sai
  (`RangeError`, trước khi tạo `sync_runs`) hoặc không mở/đóng được `sync_runs`.
- **`error_message`:** `SourceError.messageVi` của adapter; "Chưa kết nối Garmin. …"; "Key Garmin đã
  lưu không hợp lệ …"; lỗi khác: "Đồng bộ thất bại do lỗi hệ thống. Kinetiq sẽ thử lại ở lần đồng bộ
  sau." (chi tiết kỹ thuật chỉ ở `cause` để handler ghi log; không chứa key hay token).
- **Key:** `readSourceKey` trong `withUserContext({ userId, role: "member" })`; `previouslyActive` là
  `status === "active"`. Registry và khoá mã hoá mặc định tạo một lần mỗi tiến trình
  (`createDefaultRegistry(process.env)`, `loadEncryptionKey()`), để cache token và giãn cách của adapter
  có tác dụng; handler pg-boss chỉ cần gọi `syncUser(db, boss, {...})`.
- **Không phụ thuộc pg-boss.** Tham số `queue` hiện chưa dùng; để sẵn cho #46 xếp `recompute-scores`.
- **Nạp lịch sử (#39):** gọi `syncUser` theo khúc 7 ngày; mỗi khúc là một transaction độc lập nên khúc
  đã xong giữ lại khi bị ngắt.
- **Chống trùng (#38):** đồng bộ lại cùng khoảng ghi đè theo khoá, đã đo: 2 lần cùng khoảng vẫn 11 bản
  thô, 2012 mẫu nhịp tim.
- **#46:** `raw_payloads.payload_hash` đổi khi payload đổi; `upsertRawPayloads` hiện luôn ghi đè và
  chuẩn hoá lại, chưa so băm cũ.

## Quy tắc chuẩn hoá (tóm tắt)

Chi tiết ở `docs/database-schema.md`, mục "Từ bản thô tới bảng chuẩn hoá". `sleep_date` = ngày giờ
Việt Nam của giờ dậy; HRV gắn ngày giờ Việt Nam của `sleepEndTimestampGMT` trong `hrv-daily`; nhịp
nghỉ/thấp/cao lấy `heart-rate-daily` trước rồi `daily-summaries`; trường vắng là null; ngày mọi trường
null không có dòng; mẫu nhịp null hoặc ≤ 0 bị bỏ; trùng `ts` giữ một; mọi `activityId` đều lưu (gộp
buổi trùng là việc của #41 lúc đọc). Payload `fetched_at` mới hơn thắng; hoà thì xếp theo `endpoint`,
`window_start`, `id`. `raw_payload_id` của `daily_metrics` ưu tiên `daily-summaries`, rồi
`heart-rate-daily`, `hrv-daily`, `sleep-daily`. Bản thô được đọc trong `[from − 1, to + 1]`, dòng
chuẩn hoá chỉ ghi trong `[from, to]`. Múi giờ Việt Nam cố định UTC+7.

## Kiểm chứng (chạy thật, máy chủ giả lập 4638)

| Ca | Kết quả |
|---|---|
| MT-37-01 `sync:once` 10–12/11/2026 | `succeeded`; 11 bản thô, 3 `daily_metrics`, 3 `sleeps`, 2012 `hr_samples`, 4 `activities`; khoảng 26 giây |
| MT-37-02 SQL bản thô | 5 endpoint, `source = garmin`, băm 64 hex; mọi dòng chuẩn hoá có `raw_payload_id` |
| MT-37-03 đồng bộ lại | vẫn 11 bản thô, 2012 mẫu |
| MT-37-04 `renormalize --compare` | băm trước = sau ở bốn bảng, mã thoát 0 |
| MT-37-05 sửa `steps`, xoá một mẫu nhịp tim | lần 1 báo KHÁC ở `daily_metrics`, `hr_samples`, mã thoát 1, băm sau bằng băm gốc; lần 2 mã thoát 0 |
| MT-37-06 RLS | `mt37-other` đếm 0 ở 6 bảng; `renormalize` của họ xoá 0, không đụng dòng của `mt37-owner` |
| MT-37-07 ngủ trưa không có giấc chính (17–19/10) | `daily_metrics.nap_seconds` chỉ có ở 18/10, không có `sleeps` 18/10 |
| MT-37-08 lỗi | thiếu key, 429 (`RATE_LIMITED`, "khoảng 2 phút"), khoảng ngược: lời tiếng Việt, mã thoát 1 |
| MT-37-09 bí mật | 0 lần key trong log giả lập, đầu ra lệnh, `raw_payloads`, `sync_runs`; `payload_hash` khớp băm tính lại 22/22 |

`normalizeGarmin` cũng chạy thử trực tiếp trên dữ liệu spike: đảo thứ tự đầu vào cho cùng đầu ra.
Cổng kiểm ở gốc worktree: `pnpm lint`, `pnpm typecheck`, `pnpm test` (worker 76 todo, sources 136,
db 192), `pnpm build` đều mã thoát 0. Không gọi Garmin thật: mọi lần chạy in
`Nguồn garmin: http://127.0.0.1:4638`. Máy chủ giả lập đã dừng theo PID, cổng 4638 trống.

## Lưu ý cho phiên điều phối

- Sắp lại journal migration khi gộp với 0006 (mục trên).
- `readSourceKey` ném khi `status` không thuộc `connectionStatuses`; sau khi gộp 0006 (`needs_reauth`)
  cần mở rộng danh sách đó, và `syncUser` nên coi `needs_reauth` như `invalid` (dừng, không gọi nguồn).
- `apps/worker/.env` (không commit) phải có `GARMIN_PERSONAL_API_BASE_URL` trỏ vào máy chủ giả lập;
  bỏ trống là Garmin thật.
- Lệnh `sync:once`, `renormalize` build các gói phụ thuộc trước khi chạy (vài giây), như
  `secrets:check`.
