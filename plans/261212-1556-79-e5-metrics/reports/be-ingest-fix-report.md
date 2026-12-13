# Báo cáo luồng `be-ingest-fix`: sửa phát hiện review đợt 1 phần nạp dữ liệu Garmin

Nhánh `feat/e5-be-ingest-fix` (đã rebase lên `feat/e5-metrics` sau khi `be-derived` merge), chạy thử 12/12/2026
trên database `kinetiq_e5_ingestfix` với `tools/garmin-fake` cổng 4944 (không gọi Garmin thật). Manual test:
[81-garmin-fields.md](../manual-tests/81-garmin-fields.md) MT-81-13 … MT-81-21. Phát hiện tham chiếu ở
[review-wave1.md](./review-wave1.md).

## Kết quả theo phạm vi

| Mục | Phát hiện | Kết quả |
|---|---|---|
| 1. Ngủ trưa | 5 | Endpoint `sleep-summaries` (khoảng ngày, 1 lời gọi mỗi lần đồng bộ) chuẩn hoá `dailyNapDTOS[]` thành `day_series` `kind = 'nap'`, `points` `[[phút bắt đầu, phút kết thúc], …]` theo 00:00 giờ VN của ngày. Migration `0016_day_series_nap_kind.sql` (phiên điều phối mở lại mục này) chỉ đổi CHECK. Fixture `fixtures/normalize/nap-sessions.json`. `nap.sessions` giờ có nguồn |
| 2. Dọn toạ độ | 1, 10 | Script `raw-payloads:scrub` (`apps/worker/src/scripts/scrub-raw-payloads.ts`), có `--dry-run`, chạy lại 0 dòng đổi; `LOCATION_KEYS` thêm `activityImages` |
| 3. Lỗi chi tiết buổi tập | 3, 6 | 403, 5xx, hết giờ ở chi tiết một buổi: bỏ buổi đó, `console.warn` (run, mã buổi, mã lỗi; không payload), `counts.activityDetailsSkipped`, kéo lại lần sau. Lỗi key, 429 và 3 buổi lỗi liên tiếp vẫn dừng |
| 4. Kéo lại chi tiết gần đây | 4 | Buổi bắt đầu trong 3 ngày gần nhất (giờ VN, `ACTIVITY_DETAIL_REFRESH_DAYS`) luôn kéo lại chi tiết; cũ hơn chỉ kéo khi chưa có |
| 5. `lowWear` | 8 | Chưa có bước thức nào thì `lowWear = false` (độ phủ ghi 0, chưa xác định); `stress-energy:demo` 94/94 (93 ca cũ + 1 ca mới) |
| 6. Tài liệu | 2 | Danh mục §3.4, §7, §13 và `docs/database-schema.md` |

## Tệp chính

- `packages/sources/src/garmin/endpoints.ts`: endpoint `sleep-summaries` (`/sleep-service/sleep/dailySleepSummariesByDate`).
- `packages/sources/src/garmin/normalize.ts`, `normalize-body.ts` (`napIntervals`), `normalize-types.ts`
  (`DAY_SERIES_KINDS` có `nap`); fixture `fixtures/normalize/nap-sessions.json`.
- `packages/sources/src/garmin/personal-api-adapter.ts`: bỏ qua lỗi chi tiết một buổi,
  `ACTIVITY_DETAIL_MAX_CONSECUTIVE_FAILURES = 3`, `LOCATION_KEYS` thêm `activityImages`.
- `packages/sources/src/health-source.ts`: `FetchWindowOptions.onActivityDetailSkipped` (thêm, tuỳ chọn).
- `apps/worker/src/sync/sync-user.ts`: `ACTIVITY_DETAIL_REFRESH_DAYS`, `activityDetailRefreshFrom`, cảnh báo và
  `counts.activityDetailsSkipped`; `normalized-store.ts`: `readKnownActivityDetailIds(…, { refreshFrom })`.
- `apps/worker/src/scripts/scrub-raw-payloads.ts` (lệnh `raw-payloads:scrub`); `sync-once.ts` in số buổi bị
  bỏ; `verify-idempotent.ts` chỉ coi chi tiết ngoài 3 ngày gần nhất là "không kéo lại".
- `packages/db/drizzle/0016_day_series_nap_kind.sql`, `meta/0016_snapshot.json`, `meta/_journal.json`,
  `packages/db/src/schema/health.ts` (`daySeriesKinds`).
- `packages/scoring/src/stress/stress.ts`, `scripts/stress-energy-demo.ts`; `packages/contracts/src/derived.ts`.
- `tools/garmin-fake`: chế độ `detail-error=ID` (chi tiết một buổi trả 500); `data-store.ts` lấy ngày của phần
  tử `sleep-summaries` chỉ có ngủ trưa từ `dailyNapDTOS[0].calendarDate` (route `dailySleepSummariesByDate` đã
  có sẵn).
- Tài liệu: `docs/garmin-connect-data-catalog.md` §3.4, §7, §13; `docs/database-schema.md` (day_series `nap`,
  quy tắc chi tiết buổi tập, tên buổi tập, lệnh `raw-payloads:scrub`, bảng migration 0016).

## Hợp đồng thêm hoặc đổi

- `@kinetiq/sources`: `FetchWindowOptions.onActivityDetailSkipped?` (thêm). `GarminEndpointKey` thêm
  `sleep-summaries`. `DAY_SERIES_KINDS` thêm `nap`; với `nap`, mỗi điểm là `[phút bắt đầu, phút kết thúc]`.
- `@kinetiq/worker`: `SyncUserCounts.activityDetailsSkipped` (thêm), `ACTIVITY_DETAIL_REFRESH_DAYS`,
  `activityDetailRefreshFrom` (thêm).
- `@kinetiq/contracts` `StressDaySchema`: **nới** refine `lowWear` thành `lowWear ⇔ (tổng durations > 0 và
  coveragePct < 60)`. Không đổi kiểu (`coveragePct` vẫn số, không null). Lý do: review yêu cầu sửa cả hàm và hợp
  đồng; nếu giữ refine cũ, ngày chưa có bước thức với `lowWear = false` sẽ không qua schema. Mọi bước thức nằm ở
  đúng một mục `durations`, nên tổng bằng 0 ⇔ chưa có bước thức.

## Migration và tệp meta (để phiên điều phối nối chuỗi)

Đã rebase lên `feat/e5-metrics` (có `0015_derived_days`). Migration nap được sinh lại bằng `drizzle-kit
generate` sau rebase nên snapshot phản ánh cả `derived_days`:

| Tệp | Nội dung |
|---|---|
| `packages/db/drizzle/0016_day_series_nap_kind.sql` | DROP rồi ADD `day_series_kind_check` có `nap`; chú thích rollback |
| `packages/db/drizzle/meta/0016_snapshot.json` | `id` `4b3b589d-7e3d-4f74-a404-d8628602f8ff`, `prevId` `2a7a04d1-6dac-4009-bc67-0044a32d0bb0` (= `id` của `0015_snapshot.json`) |
| `packages/db/drizzle/meta/_journal.json` | thêm mục `idx 16`, `when 1797072952004` (> `when` của 0015 `1797071773577`), `tag 0016_day_series_nap_kind` |

Kiểm: database mới tinh `db:setup` → `migrate` (0000 → 0016) cho 17 dòng `__drizzle_migrations` và CHECK có
`nap`; database tạm dừng ở 0015 rồi `migrate` lần nữa áp đúng 0016 (16 → 17). Hai database tạm đã xoá. Sao lưu
trước thay đổi: `data/db-backups/kinetiq_e5_ingestfix-before-0016-261212.dump`, `…-before-rebase-261212.dump`,
`…-before-scrub-261212.dump` (gitignore).

## Số lời gọi mỗi lần đồng bộ (đếm bằng `/__fake/requests`)

| Lần đồng bộ | Trước luồng này | Sau | Ghi chú |
|---|---|---|---|
| 30 ngày lần đầu (18 buổi) | 153 | **154** | +1 `dailySleepSummariesByDate` |
| 5 ngày đồng bộ lại, ngoài 3 ngày gần nhất | 29 | **30** | +1 `sleep-summaries`; 0 lời gọi chi tiết |
| 3 ngày đồng bộ thường kỳ (cửa sổ lịch) có `k` buổi tập đã có chi tiết | 22 + 0 | **23 + k** | kéo lại chi tiết của mọi buổi trong 3 ngày; thử với mốc 14/11: 26 lời gọi (`k = 3`) |

Tổng quát: thêm 1 lời gọi mỗi lần đồng bộ (`sleep-summaries`, nhận 30 ngày) và mỗi buổi tập trong 3 ngày gần
nhất 1 lời gọi chi tiết mỗi lần đồng bộ thường kỳ. Lấp lịch sử không đổi (khúc cũ hơn 3 ngày).

## Lệnh kiểm tra và kết quả

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (sau rebase) | Xanh. `lint` còn 1 cảnh báo có sẵn ở `apps/web` (không thuộc luồng này) |
| `pnpm --filter @kinetiq/db rls:check` | `RLS phủ đủ 18 bảng cá nhân` |
| `pnpm --filter @kinetiq/scoring stress-energy:demo` | `94/94 ca ĐẠT` (93 cũ + ca "Chưa có bước thức nào → độ phủ 0, không gắn Thiếu dữ liệu đeo, parse được") |
| `sync:once` 30 ngày | `succeeded`; `day_series` 93 (thêm 10 ngày `nap`, 11 giấc, tổng phút từng ngày khớp `napTimeSeconds`) |
| `sync:verify-idempotent` 10–14/11 | `ĐẠT`; 61 lời gọi, 0 `activity/ID` |
| Chế độ `detail-error=25071166680` | `succeeded`, `activityDetailsSkipped 1`, log cảnh báo không có payload; bản thô cũ giữ nguyên; buổi chưa có chi tiết thì `detail_fetched = f`, lần sau khi hết lỗi kéo lại được (`t`) |
| `raw-payloads:scrub` trên 2 bản thô cũ có toạ độ | `--dry-run` 2 sẽ đổi, không ghi; lần 1: 2 đã đổi; lần 2: 0 đã đổi; không còn khoá vị trí; `sleep-daily` không bị sửa; tên `Quan 2 Running` giữ nguyên; `renormalize --compare` giống hệt, chuẩn hoá bản gốc và bản đã dọn giống hệt |
| MT-224-08, MT-231S-07 (trên dữ liệu spike, giấc 23/10 14:10–14:41) | Đạt: Căng thẳng bước 850–880 `null`, khoảng `sleep` 850–882; Năng lượng đi lên 32,30 → 34,07. Bỏ dòng `nap` thì như không ngủ trưa (`rest` +32 phút, Năng lượng chỉ 32,59 → 33,34) |

Chi tiết từng ca: [81-garmin-fields.md](../manual-tests/81-garmin-fields.md) MT-81-13 … MT-81-21; MT-81-01, 03,
06, 08, 09, 11 cập nhật số cho endpoint mới.

## Tiến trình nền

`tools/garmin-fake` cổng 4944 (PID 77665, rồi khởi động lại PID 88221 để nạp sửa `data-store`): đã dừng cả hai,
`lsof -i :4944` trống. Không chạy API (4928), web hay worker nền.

## Lệch so với đề bài và lý do

- Mục 1 lúc đầu bị CHECK chặn; phiên điều phối mở lại với migration `0016_day_series_nap_kind.sql`.
- Route garmin-fake `dailySleepSummariesByDate` đã có sẵn; phần sửa là lấy ngày của phần tử chỉ có ngủ trưa (spike
  thật có 2 ngày như vậy, thiếu sửa này thì mất 2/11 giấc).
- Chuẩn hoá ngủ trưa gắn ngày theo `calendarDate` của phần tử (thiếu thì `dailyNapDTOS[].calendarDate`), không
  theo ngày giờ VN của mốc bắt đầu; spike cho hai cách cùng ngày. Giấc qua nửa đêm giữ phút kết thúc > 1440.
- Thêm `ACTIVITY_DETAIL_MAX_CONSECUTIVE_FAILURES = 3` để Garmin sập không làm mỗi buổi chờ hết giờ 60 giây.
- Phát hiện 6 (404 kéo lại mỗi lần): không lưu dấu "không có chi tiết". Với quy tắc kéo lại 3 ngày, buổi gần
  đây vốn được gọi lại mỗi lần; buổi cũ 404 chỉ bị gọi lại khi lấp lịch sử. Số lời gọi có trần.
- Script dọn liệt kê người có bản thô buổi tập bằng ngữ cảnh `admin` (policy SELECT cho admin đọc mọi dòng; mã
  người dùng `raw-payloads-scrub` không phải người thật), ghi bằng ngữ cảnh `member` của chính chủ dòng.
- Contracts `StressDaySchema` đổi refine (xem "Hợp đồng"), ngoài danh sách tệp nêu ở đề bài nhưng là phần "cả hai
  phía" của phát hiện 8.

## Câu hỏi còn mở

- `NapSessionSchema.source` của contracts mô tả `napSource` dạng chuỗi (`DEVICE`), nhưng spike trả số (`0`, `1`) và
  `day_series` không lưu nguồn. Màn Giấc ngủ (luồng API) cần `source` thì phải lưu thêm hoặc trả `null`.
- `seed:days` chưa sinh dòng `nap` cho dữ liệu thử 90 ngày; nếu đợt hiệu năng cần, luồng sở hữu `seed-days` thêm.
- `raw-payloads:scrub` phải chạy trên beta trước lần deploy có E5 (đã ghi ở `docs/database-schema.md`).

Status: DONE
