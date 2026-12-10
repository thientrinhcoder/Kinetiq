---
phase: 1
title: "Quy tắc, thiết kế, mã hoá, adapter, spike pg-boss"
status: completed
priority: P0
effort: "6 luồng song song"
dependencies: [0]
---

# Phase 1: Quy tắc, thiết kế, mã hoá, adapter, spike pg-boss

Sáu luồng độc lập, cắt từ đầu `feat/e2-garmin-sync` sau đợt 0.

## `po-rules` (#40)

Viết `docs/garmin-multi-device-rules.md`: nguồn cho giấc ngủ, buổi tập, nhịp tim, Body Battery khi một
tài khoản ghép Cirqa và Fenix; quy tắc cho khoảng thời gian trùng (không tính strain hai lần). Căn cứ:
mục 3.2 [báo cáo spike](../261114-1052-family-health-tracker/reports/garmin-field-matrix.md),
`docs/garmin-connect-data-catalog.md`, `docs/health-metrics-formula-spec.md`, và JSON thật trong
`data/spike/owner` (đếm `deviceId`, chỉ ghi tên trường, không chép số đo). Mỗi quy tắc có ví dụ với giờ
Việt Nam. Kịch bản `manual-tests/40-multi-device-rules.md` (đối chiếu quy tắc với dữ liệu spike).

- [x] Tài liệu quy tắc, có mục "Câu hỏi còn mở" nếu dữ liệu không đủ để chốt

## `ds-connect` (#31)

Luồng kết nối 4 màn: hướng dẫn tạo key, dán key, kiểm tra, kết quả; có trạng thái key sai, key hết hạn
(`needs_reauth`), Garmin bận, đang nạp lịch sử (`12/28 ngày`). Giao: `docs/design/garmin-connect-screens.md`
theo khuôn `docs/design/login-screens.md`; thành phần trình bày trong
`apps/web/src/components/garmin/` (nhận `state`, không gọi API); trang thử `/thu-garmin` hiện mọi trạng
thái; lời lỗi và cách khắc phục trong `garmin-messages.ts` theo `SourceErrorCode`. Theo
`docs/design-guidelines.md` và tiêu chí chấp nhận chung của backlog. Kịch bản
`manual-tests/31-garmin-connect-design.md` có ca chụp 402×874 và 430×932.

- [x] Tài liệu thiết kế, thành phần, trang thử

## `ds-sync` (#48)

Nút "Đồng bộ ngay" bốn trạng thái: đang chạy, "Cập nhật lúc 14:02", thời gian chờ ("Thử lại sau
04:12", đếm lùi), lỗi. Giao: `docs/design/sync-button.md`, `apps/web/src/components/sync/` (trình bày),
trang thử `/thu-dong-bo`. Kịch bản `manual-tests/48-sync-button-design.md`.

- [x] Tài liệu thiết kế, thành phần, trang thử

## `be-crypto` (#32)

`packages/db/src/secret-cipher.ts`: `encryptSecret(plain, aad)`, `decryptSecret({ciphertext, iv}, aad)`,
`loadEncryptionKey(env)` đọc `KINETIQ_ENCRYPTION_KEY` (base64, đúng 32 byte, sai thì lỗi tiếng Việt
không in giá trị). Hàm `saveSourceKey(tx, {userId, source, apiKey})` và `readSourceKey(tx, …)` ghi/đọc
`source_connections` qua `withUserContext`. Thêm biến vào `apps/api/.env.example` và
`apps/worker/.env.example` (tạo mới) kèm lệnh `openssl rand -base64 32`. Lệnh kiểm tra
`pnpm --filter @kinetiq/db secrets:check` in bằng chứng: cột không chứa bản rõ, đổi AAD thì giải mã hỏng.
Kịch bản `manual-tests/32-key-encryption.md` (SQL đọc cột, grep log).

- [x] Mã hoá, lưu/đọc key, lệnh kiểm tra

## `be-source` (#33, phần gói)

`packages/sources`: `health-source.ts` (interface `HealthSource`: `checkConnection`, `fetchWindow`,
mã lỗi `SourceErrorCode`), `registry.ts` (chọn adapter theo `source`, thêm nguồn không sửa code gọi),
`garmin/personal-api-adapter.ts` (đổi key lấy token, cache token theo người trong bộ nhớ tới hạn, giãn
cách ≥ 2 giây mỗi người, 401 → `INVALID_KEY`/`KEY_EXPIRED`, 429 → `RATE_LIMITED` kèm `retryAfterSec`,
5xx → `UPSTREAM_UNAVAILABLE`, lời tiếng Việt, không đưa key vào thông báo lỗi), `garmin/endpoints.ts`
(dùng lại danh mục của `tools/garmin-spike/garmin-endpoints.ts`, chỉ nhóm cần cho bảng chuẩn hoá).
`tools/garmin-fake/`: máy chủ HTTP phát lại `data/spike/owner` theo ngày; key hợp lệ đọc từ biến
`GARMIN_FAKE_VALID_KEYS`; chế độ qua header hoặc biến (`expire-after-token`, `rate-limit=N` kèm
`Retry-After`, `fail-after=N` lần gọi). Kịch bản `manual-tests/33-health-source.md`.

- [x] Interface, adapter, registry, máy chủ giả lập

## `be-pgboss` (#43)

Thêm `pg-boss` vào `apps/worker`; `apps/worker/src/main.ts` dựng boss, `queues.ts` tên hàng đợi
(`sync-user`, `recompute-scores`). Quyền: `pgboss` schema tạo bởi `kinetiq_owner` bằng migration hoặc
lệnh `worker:migrate-queue`; `kinetiq_app` chỉ DML. Spike `apps/worker/src/spikes/pgboss-restart-spike.ts`
chứng minh: cron đúng giờ `Asia/Ho_Chi_Minh` với một worker; khởi động lại giữa giờ không sinh job trùng
(singletonKey). Báo cáo `docs/spikes/pg-boss.md`. Kịch bản `manual-tests/43-pgboss-spike.md`.

- [x] Spike chạy được, báo cáo có số liệu

## Verification

Mỗi luồng: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` xanh trong worktree, commit cục bộ,
báo cáo `reports/<luồng>-report.md`.
