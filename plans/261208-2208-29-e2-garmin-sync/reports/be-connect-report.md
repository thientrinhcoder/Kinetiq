# Báo cáo luồng `be-connect` (#33 phần API, #34)

Ngày 08/12/2026 · nhánh `feat/e2-be-connect` · database `kinetiq_e2_connect` (5433) · API 4621 ·
giả lập 4639 · trạng thái: xong, commit cục bộ, chưa merge.

## Đã giao

| Hạng mục | Tệp |
|---|---|
| Module `sources`: `GET/PUT/DELETE /api/sources/garmin`, `POST /api/sources/garmin/check` | `apps/api/src/sources/sources.controller.ts`, `sources.module.ts` |
| Nghiệp vụ dùng chung cho API và lệnh dev | `apps/api/src/sources/source-connection.service.ts` |
| Khoá mã hoá đọc khi dựng module, thiếu thì API dừng | `apps/api/src/sources/encryption-key.ts` |
| Migration 0006 (`needs_reauth`, `last_error_code`) | `packages/db/drizzle/0006_source_needs_reauth.sql`, `meta/0006_snapshot.json`, `src/schema/health.ts` |
| Hàm DB trạng thái kết nối, gồm `markSourceNeedsReauth` | `packages/db/src/source-connections.ts` (xuất từ `@kinetiq/db`) |
| `saveSourceKey` xoá `last_error_code` khi dán key mới | `packages/db/src/source-keys.ts` |
| Lệnh dev `sources:connect-from-env` | `apps/api/src/scripts/connect-from-env.ts`, script trong `apps/api/package.json` |
| Kiểm cách ly route mới | `apps/api/src/scripts/isolation-rules.ts`, `isolation-fixtures.ts` |
| OpenAPI | `apps/api/src/openapi/openapi-document.ts` → `apps/api/openapi.json` (sinh bằng `pnpm build`) |
| Tài liệu | `docs/database-schema.md` (cột, mục "Trạng thái kết nối nguồn", 0006, khoá lúc khởi động), `apps/api/.env.example` |
| Test case `it.todo` | `sources/*.test.ts`, `scripts/connect-from-env.test.ts`, `packages/db/src/source-connections.test.ts`, bổ sung ở `health.test.ts`, `source-keys.test.ts`, `system-context.test.ts`, `isolation-*.test.ts`, `openapi-document.test.ts` |
| Manual test | [33-garmin-connect-api.md](../manual-tests/33-garmin-connect-api.md) (MT-33A-01 … 17), [34-needs-reauth.md](../manual-tests/34-needs-reauth.md) (MT-34-01 … 08), [32-key-encryption.md](../manual-tests/32-key-encryption.md) thêm MT-32-06 |

`apps/api` thêm `"@kinetiq/sources": "workspace:*"`; các script `dev`, `seed:admin`,
`isolation:check` build thêm `@kinetiq/sources`. `app.module.ts` thêm `SourcesModule`. Không sửa
`packages/contracts`, `packages/sources`, `apps/web`, `apps/worker/src`, `apps/api/src/sync`.

## Hành vi

- **GET**: luôn lọc theo `user_id` của phiên (Admin được RLS cho đọc mọi dòng nhưng chỉ nhận kết nối của
  mình). `lastSyncedAt` = `max(sync_runs.finished_at)` của lần `succeeded`; `errorCode` = `last_error_code`;
  `historyBackfill` luôn `null` (luồng nạp lịch sử bổ sung).
- **PUT**: `GarminConnectRequestSchema` (400 tiếng Việt khi ngắn/dài/thiếu, không lặp lại giá trị) →
  `saveSourceKey` → kiểm tra → 200 `ConnectionCheckResult` (key sai vẫn 200, `ok: false`).
- **POST check**: đọc trạng thái và giải mã key trong một transaction, gọi Garmin **ngoài** transaction,
  ghi kết quả trong transaction thứ hai với điều kiện `key_iv` còn khớp (key được dán lại giữa chừng thì
  kết quả cũ không ghi đè). `previouslyActive = status ∈ {active, needs_reauth}`.
- **Ánh xạ trạng thái**: ok → `active`; `INVALID_KEY` → `invalid`; `KEY_EXPIRED` → `needs_reauth`;
  `RATE_LIMITED`/`UPSTREAM_UNAVAILABLE` giữ trạng thái cũ, chỉ ghi mã lỗi và `last_checked_at`.
  `retryAfterSec` làm tròn lên, chỉ có khi `RATE_LIMITED` và Garmin gửi `Retry-After`.
- **Key đã lưu không giải mã được** (đổi `KINETIQ_ENCRYPTION_KEY`): `ok: false`, `INVALID_KEY`, lời
  "Không đọc được key Garmin đã lưu. Hãy tạo key mới trong Garmin Connect rồi dán lại.", `invalid`, không gọi Garmin.
- **Khởi động**: thiếu/sai khoá thì `createApiApp` ném "API không khởi động được: Thiếu KINETIQ_ENCRYPTION_KEY …", thoát mã 1 trước khi nghe cổng.
- **Registry**: một instance mỗi tiến trình (`createDefaultRegistry(process.env)`, base URL theo
  `GARMIN_PERSONAL_API_BASE_URL`); controller và service chỉ gọi `registry.get(source)`, không import adapter.

### Hai điểm hợp đồng chốt với phiên điều phối (FE #35 làm theo)

1. `DELETE /api/sources/garmin` trả 204 không thân, chỉ xoá dòng `source_connections` (key) nên đồng bộ
   dừng; **không** xoá `raw_payloads`, bảng chuẩn hoá, `sync_runs`. Chưa kết nối cũng 204. Đã kiểm ở
   MT-33A-12: trước `1 kết nối, 1 sync_runs, 1 raw_payloads`, sau `0 kết nối, 1 sync_runs, 1 raw_payloads`,
   `list_sync_targets` bỏ người đó.
2. `POST /api/sources/garmin/check` khi chưa kết nối trả 404 khuôn lỗi chung
   `{"error":{"code":"NOT_FOUND","message":"Bạn chưa kết nối Garmin."}}` (MT-33A-03, MT-33A-11-b).

## #34 `needs_reauth`

- Migration `0006_source_needs_reauth.sql` (sinh bằng `drizzle-kit generate --name source_needs_reauth`):
  CHECK `status` thêm `needs_reauth`; cột `last_error_code text` null được, CHECK theo
  `INVALID_KEY, KEY_EXPIRED, RATE_LIMITED, UPSTREAM_UNAVAILABLE` (hằng `sourceErrorCodes` trong
  `packages/db`, trùng `SourceErrorCode` của contracts vì `packages/db` không phụ thuộc contracts).
- **`list_sync_targets()` không thay**: thân hàm của 0004/0005 đã chỉ chọn `sc.status = 'active'`, nên
  người `needs_reauth`/`invalid`/`unverified` đã bị bỏ. Viết lại hàm y hệt chỉ thêm rủi ro (đổi chủ, cấp
  `CREATE` tạm) mà không đổi hành vi, nên 0006 chỉ ghi chú điều này ở đầu tệp. Chủ `kinetiq_scheduler`,
  SECURITY DEFINER, `search_path`, quyền EXECUTE giữ nguyên (MT-34-04). Không dùng `--custom` vì không
  có SQL tay cần thêm; nếu phiên điều phối vẫn muốn hàm lọc tường minh, chỉ cần thêm khối
  `CREATE OR REPLACE` theo mẫu 0005 vào cuối 0006.
- `markSourceNeedsReauth(tx, { userId, source }): Promise<boolean>` chỉ đổi dòng đang `active` sang
  `needs_reauth` + `KEY_EXPIRED` + `last_checked_at = now()`; gọi lặp lại trả `false`. Worker gọi khi
  `fetchWindow` ném `SourceError` mã `KEY_EXPIRED` (truyền `previouslyActive: true`), rồi dừng người đó,
  không thử lại. Đã mô phỏng đúng hợp đồng này ở MT-34-05: lượt 1 `true, gọi lại: false`, lượt 2 bỏ qua,
  giả lập nhận đúng **một** lời gọi đổi token (401).
- Dán key mới: `unverified` → kiểm tra đạt → `active`, `last_error_code` null, có lại trong
  `list_sync_targets` (MT-34-06). Dán key sai khi đang `needs_reauth` ra `INVALID_KEY` (MT-34-07).

## Lệnh dev `sources:connect-from-env`

`GARMIN_PERSONAL_API_KEY_OWNER=… pnpm --filter @kinetiq/api sources:connect-from-env -- --email <email>`.
Chỉ nhận `--email`; tham số có chữ "key" bị từ chối (pnpm in lại dòng lệnh khi lỗi, nên key không được đi
qua tham số). Kiểm hình thức key như PUT, tìm người theo email, ghi trong `withUserContext` của chính họ,
dùng chung `SourceConnectionService` với API. In `email=… ok=… errorCode=… status=…` (+ `retryAfterSec`,
lời tiếng Việt). Thoát 0/1/2. Chỉ thử với giả lập.

## Kiểm chứng

- Chạy thật toàn bộ MT-33A-01 … 17, MT-34-01 … 08, MT-32-06 trên database dựng lại từ đầu (drop,
  `db:setup`, `migrate`, `seed:admin` với mật khẩu sinh ngẫu nhiên qua biến môi trường): đều khớp mong
  đợi. Evidence của lượt phát triển để ở scratchpad, không commit (QA lưu evidence chính thức).
- `isolation:check`: 63 route, 135 lượt, 135 đạt, 0 trượt, 0 chưa phân loại; 8 lượt `/api/sources/garmin`
  đạt (A: GET 200 không chứa dữ liệu B, PUT 400, check 404, DELETE 204 mà dấu băm bảng B không đổi; khách
  401). Dữ liệu B nay có kết nối `needs_reauth` với giờ kiểm tra riêng của lượt chạy làm dấu dò rò rỉ.
- MT-32-06 (AC #32 "log không in key" trên log thật): `api.log` 84 dòng, `fake.log` 25 dòng; key K1, K2,
  key sai, khoá ứng dụng, token Bearer/JWT, cookie phiên: đều 0; 0 dòng `ERROR`. Đầu ra lệnh dev: key 0.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (api 313 todo, db 223 todo), `pnpm build` xanh ở gốc worktree.
- Không gọi Garmin thật. Đã dừng theo PID mọi tiến trình đã khởi động (API, hai máy chủ giả lập); cổng
  4621, 4626–4628, 4639, 4640 trống.

## Ghi chú cho phiên điều phối và luồng khác

- `packages/contracts`: không thiếu gì. `SourceConnection.historyBackfill` để `null` chờ luồng nạp lịch sử.
- Worker (`sync-user`): đọc key bằng `readSourceKey`; chỉ đồng bộ khi `status = 'active'`; gặp
  `KEY_EXPIRED` thì `markSourceNeedsReauth` rồi dừng; nên ghi `sync_runs.status = 'failed'` kèm lời tiếng
  Việt. Kéo thành công có thể ghi `recordSourceCheck` (status `active`) nếu muốn cập nhật `last_checked_at`.
- `apps/worker` cần thêm `"@kinetiq/sources": "workspace:*"` khi dùng gói (ngoài phạm vi luồng này).
- Kịch bản manual test viết cho bash (zsh coi `status`, `path` là biến đặc biệt).
