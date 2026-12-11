# Báo cáo luồng be-hrzones: HRmax và vùng nhịp tim từ `heart-rate-zones`

Nhánh `feat/e3-be-hrzones`, ngày 11/12/2026. Quyết định của chủ dự án (11/12/2026): HRmax và vùng nhịp tim
dùng cho Strain lấy từ endpoint Garmin `heart-rate-zones` (`/biometric-service/heartRateZones/v2`), theo
Spec §3 và §6.1 trong `docs/health-metrics-formula-spec.md`.

## Đã làm

| Hạng mục | Tệp |
|---|---|
| Endpoint tĩnh `heart-rate-zones` (kiểu shape mới `static`) trong nhóm đồng bộ | `packages/sources/src/garmin/endpoints.ts` |
| Adapter gọi endpoint tĩnh đúng một lần mỗi `fetchWindow`; payload có `window_start = window_end` = ngày giờ Việt Nam lúc kéo; rỗng (204, `[]`) thì không lưu | `packages/sources/src/garmin/personal-api-adapter.ts` |
| Bản thô vào `raw_payloads` qua `upsertRawPayloads` có sẵn (không đổi code ghi) | `apps/worker/src/sync/sync-user.ts` |
| `normalizeGarminHrProfile`, `HR_PROFILE_BPM_RANGES`, `HR_ZONES_ENDPOINT` | `packages/sources/src/garmin/normalize.ts` |
| Bảng `source_hr_profiles` + RLS ENABLE/FORCE, bốn policy theo khuôn 0009 | `packages/db/drizzle/0010_source_hr_profiles.sql`, `meta/0010_snapshot.json`, `_journal.json` |
| Schema Drizzle `sourceHrProfiles`, thêm vào `healthSchema` (12 bảng) | `packages/db/src/schema/health.ts` |
| `replaceHrProfile` (upsert theo `(user_id, source)`) và `readHrProfile(db, userId, source)` | `apps/worker/src/sync/normalized-store.ts` |
| `syncUser` gọi `replaceHrProfile` trong cùng transaction ghi bản thô; `counts.sourceHrProfiles` | `apps/worker/src/sync/sync-user.ts`, `apps/worker/src/scripts/sync-once.ts` (in thêm một dòng) |
| Máy chủ giả lập phát lại `heart-rate-zones/static.json` (204 khi không có) | `tools/garmin-fake/src/data-store.ts`, `server.ts`, `README.md` |
| Cách ly: seed một dòng `source_hr_profiles` của B, "11 bảng" thành "12 bảng" | `apps/api/src/scripts/isolation-fixtures.ts`, `isolation-check.ts`, `apps/api/src/database/user-context.service.ts` (chú thích) |
| Tài liệu | `docs/database-schema.md` (bảng cá nhân, cột, luồng đồng bộ, quy tắc chuẩn hoá, RLS, migration) |
| Kịch bản kiểm thử tay | `plans/261210-1640-51-e3-core-scores/manual-tests/hr-zones-sync.md`, evidence ở `evidence/hr-zones/` |

TDD: thêm các ca `it.todo` tiếng Việt (thường, biên, lỗi) vào `endpoints.test.ts`,
`personal-api-adapter.test.ts`, `normalize.test.ts`, `normalized-store.test.ts`, `sync-user.test.ts`,
`packages/db/src/schema/health.test.ts`, `tools/garmin-fake/src/data-store.test.ts`, `server.test.ts`,
`apps/api/src/scripts/isolation-check.test.ts`. Không viết thân unit test; mọi test chạy thật có sẵn vẫn đạt.

## Quy tắc chọn bộ vùng

Garmin trả một mảng, mỗi phần tử là một bộ vùng cho một môn (`sport`). Dữ liệu spike có hai bộ: `DEFAULT`
và `RUNNING`, cả hai `trainingMethod = LACTATE_THRESHOLD`. Quy tắc (ghi trong `pickGeneralZoneSet` của
`normalize.ts`):

1. Chọn phần tử `sport = "DEFAULT"`.
2. Không có thì chọn bộ chung: `sport` là `null` hoặc vắng.
3. Không có cả hai (chỉ có bộ theo môn như `RUNNING`, `CYCLING`) thì không ghi hồ sơ; dòng cũ giữ nguyên.
   Không dùng vùng của một môn cụ thể vì Strain tính nhịp tim cả ngày.

Nhiều bản thô `heart-rate-zones` (mỗi ngày đồng bộ một bản chụp): bản có `fetched_at` mới nhất thắng.

Kiểm tra giá trị: ngoài khoảng thì null (HRmax 100–240, nhịp nghỉ 25–120, LTHR 80–240, mỗi mốc vùng
30–240); năm mốc không tăng dần thì cả năm mốc null, các trường khác giữ. Migration có CHECK cùng khoảng và
thứ tự mốc, nên chuẩn hoá không bao giờ ghi giá trị bị CHECK từ chối.

`readHrProfile` trả `{ hrMaxBpm, hrZoneFloorsBpm }` (kiểu `Pick<ProfileInput, …>` của `@kinetiq/scoring`):
thiếu một trong năm mốc thì `hrZoneFloorsBpm = null`; chưa có dòng thì cả hai null (công thức dùng
Tanaka và Karvonen).

## Manual test

Chạy một lượt ngày 11/12/2026, database `kinetiq_e3_hrzones`, máy chủ giả lập cổng 4729, hai người thử
`mthrz-a`, `mthrz-b` (đã dọn sau khi chạy). Evidence: `plans/261210-1640-51-e3-core-scores/evidence/hr-zones/`.

| Ca | Kết quả |
|---|---|
| MT-HRZ-01 Đồng bộ lần đầu | Đạt: `heartRateZones` gọi 1 lần cho cửa sổ 3 ngày; 1 bản thô (`window 2026-12-11..2026-12-11`), 1 dòng `source_hr_profiles` |
| MT-HRZ-02 Cột khớp bộ `DEFAULT` | Đạt: payload có `DEFAULT,RUNNING`; mọi cột và `raw_payload_id` khớp bộ `DEFAULT` |
| MT-HRZ-03 Chạy lại cùng ngày | Đạt: số dòng, id, băm, `updated_at` bản thô và `created_at` hồ sơ không đổi; `updated_at` hồ sơ mới hơn |
| MT-HRZ-04 `readHrProfile` | Đạt: đúng hai khoá, 5 mốc tăng dần; người chưa đồng bộ nhận hai null; `userId` rỗng bị từ chối |
| MT-HRZ-05 Cách ly A/B | Đạt: A đọc 0 dòng hồ sơ và 0 bản thô của B (B tự đọc 1); A sửa `UPDATE 0`; A chèn dòng mang `user_id` B bị RLS chặn |
| MT-HRZ-06 RLS và CHECK | Đạt: `rls:check` phủ 12 bảng; CHECK `hr_max` và `zone_order` chặn số sai |

## Kiểm tra

- `pnpm build && pnpm lint && pnpm typecheck && pnpm test`: đạt (một cảnh báo lint ở `apps/web` có từ trước,
  không thuộc luồng này).
- `pnpm --filter @kinetiq/db rls:check`: RLS phủ đủ 12 bảng cá nhân.
- `pnpm --filter @kinetiq/db spike:rls-pool`: đạt.
- `pnpm --filter @kinetiq/api isolation:check`: 69 route, 150 lượt kiểm, 150 đạt (có
  `source_hr_profiles của <B>`).
- Máy chủ giả lập đã dừng; không còn tiến trình nghe cổng 4729, 4731.

## Lưu ý cho luồng sau

- **Hồ sơ đổi không tự tính lại điểm.** `changedDays` chỉ theo bốn bảng chuẩn hoá theo ngày; người dùng
  đổi HRmax hay vùng trên Garmin thì Strain các ngày cũ không được tính lại tự động. Nếu cần, luồng tính
  điểm quyết định phạm vi tính lại (ví dụ 28 ngày gần nhất).
- **Một bản thô mỗi ngày đồng bộ.** `raw_payloads` thêm tối đa một dòng `heart-rate-zones` mỗi ngày
  (bản chụp có ngày); nạp lịch sử 4 khúc trong cùng ngày gọi endpoint 4 lần nhưng chỉ ghi một dòng.
- **`renormalize` không động tới hồ sơ nhịp tim**; chỉ `syncUser` gọi `replaceHrProfile`.
- **Hai bản khoảng bpm:** `HR_PROFILE_BPM_RANGES` (`@kinetiq/sources`) và `hrProfileBpmRanges`
  (`@kinetiq/db`, sinh CHECK) phải giữ giống nhau vì `@kinetiq/sources` không phụ thuộc `@kinetiq/db`.
- `sync:verify-idempotent` (không thuộc luồng này) chưa in `source_hr_profiles`; MT-HRZ-03 kiểm thay.
- Tệp ngoài danh sách sở hữu có sửa nhỏ: `apps/worker/src/scripts/sync-once.ts` (in một dòng đếm),
  `apps/api/src/database/user-context.service.ts` (chú thích), các tệp `isolation-*` (theo yêu cầu).
