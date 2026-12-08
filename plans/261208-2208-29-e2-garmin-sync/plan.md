---
title: "E2: Kết nối và đồng bộ Garmin"
description: "18 story của Epic #29: kết nối key Garmin, lưu thô và chuẩn hoá, lịch đồng bộ pg-boss, nút Đồng bộ ngay."
status: in-progress
priority: P0
effort: "6 đợt agent"
issue: 29
branch: feat/e2-garmin-sync
tags: [backend, frontend, design, database, worker]
blockedBy: []
blocks: []
created: 2026-12-08
---

# E2: Kết nối và đồng bộ Garmin

Epic [#29](https://github.com/thientrinhcoder/Kinetiq/issues/29) có 4 feature và 18 story:

| Feature | Story |
|---|---|
| F2.1 Kết nối tài khoản Garmin (#30) | #31 DS, #32 BE, #33 BE (L), #34 BE (P1), #35 FE |
| F2.2 Lưu và chuẩn hoá (#36) | #37 BE, #38 BE, #39 BE, #40 PO, #41 BE |
| F2.3 Lịch đồng bộ (#42) | #43 BE spike, #44 BE, #45 BE, #46 BE (P1) |
| F2.4 Đồng bộ ngay (#47) | #48 DS, #49 BE, #50 FE |

Quyết định gốc: [kế hoạch tổng](../261114-1052-family-health-tracker/plan.md) (đồng bộ 6 mốc và
mốc trước tin sáng, `HealthSource` đa nguồn, NestJS riêng), [phase 2](../261114-1052-family-health-tracker/phase-02-foundation-and-today.md),
[báo cáo spike Garmin](../261114-1052-family-health-tracker/reports/garmin-field-matrix.md) (một key
một tài khoản, Garmin tự gộp thiết bị, token 24 giờ không có refresh, giãn cách ≥ 2 giây, lịch sử ≥ 2 năm),
[backlog](../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md) (tiêu chí chấp nhận chung
cho DS và FE), [lược đồ DB](../../docs/database-schema.md). Quy ước worktree, kiểm thử và evidence kế
thừa từ [F1.1](../261207-2219-12-f1-1-db-isolation/plan.md).

## Hợp đồng

- **Outcome:** nhánh `feat/e2-garmin-sync` (cắt từ `main` tại `0b39eb0`) có đủ 18 story: người dùng
  dán key Garmin, key lưu mã hoá, "Kiểm tra kết nối" trả lỗi tiếng Việt; worker kéo dữ liệu, lưu
  `raw_payloads` rồi chuẩn hoá vào bảng, không trùng dòng, nạp lịch sử tiếp tục được; lịch pg-boss 6
  mốc và mốc trước tin sáng; 429 lùi thời gian; `POST /api/sync` thật với giãn cách 5 phút; màn kết
  nối Garmin và nút "Đồng bộ ngay".
- **Ràng buộc:** mỗi luồng một worktree ở `.worktrees/<luồng>` của worktree điều phối; mỗi luồng một
  database `kinetiq_e2_<luồng>` trên `kinetiq-postgres:5433` và cổng riêng dải 46xx (phiên khác đang
  dùng 41xx–45xx); chỉ commit cục bộ, không push, không PR; conventional commit không nhắc tới AI;
  không in key, token, mật khẩu, cookie ra log hay evidence.
- **Ngoài phạm vi:** tính điểm thật (E3), màn Hôm nay đầy đủ (E4), cảnh báo Admin khi lâu chưa đồng
  bộ (F7.2), adapter dự phòng ngoài API chính thức.
- **Tiêu chí hoàn thành:** trên `feat/e2-garmin-sync` bốn lệnh `pnpm lint`, `pnpm typecheck`,
  `pnpm test`, `pnpm build` xanh; mỗi story có test case `it.todo`; AC của 18 story được chứng minh bằng
  kịch bản manual test do agent QA chạy; evidence ở [evidence/](./evidence/) gồm JSON request/response
  cho API, ảnh chụp 402×874 và 430×932 cho UI, và một lần chạy thật với key Garmin của chủ dự án.

## Quyết định thiết kế (08/12/2026)

| Quyết định | Lý do |
|---|---|
| Hợp đồng API chốt ở đợt 0 trong `packages/contracts/src/sources.ts` và `sync.ts` (`SourceConnection`, `ConnectionCheckResult`, `SyncStatus`, `SyncCooldownError`) | FE và BE làm song song từ đợt 2; FE chạy bằng fixture |
| Route: `GET/PUT/DELETE /api/sources/garmin`, `POST /api/sources/garmin/check`, `POST /api/sync`, `GET /api/sync/status`, `GET /api/sync/:runId` | Theo module `sources`, `sync` của phase 2 |
| Mã hoá: AES-256-GCM, khoá 32 byte base64 trong `KINETIQ_ENCRYPTION_KEY`, IV 12 byte ngẫu nhiên mỗi lần ghi, `encrypted_key` = bản mã ‖ tag 16 byte (khớp cột đã có), AAD = `user_id:source` | AAD chặn việc chép bản mã của người này sang dòng người khác |
| Key thật chỉ đi qua lệnh dev `sources:connect-from-env` đọc `GARMIN_PERSONAL_API_KEY_OWNER` | Agent không được gõ key thật vào ô nhập; key không đi qua hội thoại |
| Máy chủ Garmin giả lập `tools/garmin-fake` phát lại JSON spike trong `data/spike/owner`, có chế độ 401, 429 kèm `Retry-After`, ngắt giữa chừng | Ca lỗi không tái hiện được với Garmin thật; adapter đổi base URL qua `GARMIN_PERSONAL_API_BASE_URL` như spike |
| `needs_reauth`: 401 khi đổi key lấy token lúc đồng bộ (key từng `active`) thì dừng đồng bộ của người đó, không thử lại; `invalid` chỉ dùng khi key sai lúc dán hoặc kiểm tra | AC #34: không thử lại vô hạn |
| Hàng đợi: pg-boss trong schema `pgboss` của database ứng dụng; API chỉ `send`, worker `work` và `schedule` | Theo kế hoạch tổng; #43 chứng minh không chạy trùng khi khởi động lại |
| Lịch: 6 cron mốc giờ `Asia/Ho_Chi_Minh` sinh job cho mỗi người qua `list_sync_targets()`; job trước tin sáng tính từ `notification_prefs.morning_time − 15 phút`; khoá chống trùng `singletonKey = <user>:<mốc>` | AC #44 và #43 |
| Cửa sổ đồng bộ thường: 3 ngày gần nhất (hôm nay, hôm qua, hôm kia); nạp lịch sử: 28 ngày, theo khúc 7 ngày, có điểm dừng | Dữ liệu về muộn (#46) và nền 28 ngày; đủ để tiếp tục khi bị ngắt (#39) |
| Chống trùng dựa vào khoá duy nhất đã có trong 0002 và `insert … on conflict do update` | #38 |
| Gộp hai thiết bị: Garmin đã gộp theo tài khoản; quy tắc chi tiết do #40 chốt ở `docs/garmin-multi-device-rules.md` trước khi #41 làm | Story PO chặn story BE cùng feature |
| #46: payload mới của ngày đã qua đánh dấu ngày đó và xếp job `recompute-scores` cho đúng ngày; job gọi `recomputeScores` của `@kinetiq/scoring` | Tính điểm thật là E3; E2 chứng minh đúng ngày được xếp tính lại |

## Quy ước kiểm thử

Không viết thân unit test. Mỗi story ghi test case `it.todo("…")` tiếng Việt trong `*.test.ts` cạnh
code (ca thường, biên, lỗi); `pnpm test` xanh. Script spike (#43), máy chủ giả lập, lệnh dev là sản
phẩm chạy thật. Mỗi story viết kịch bản `manual-tests/<story>-<slug>.md` (mã ca `MT-<story>-NN`, chuẩn
bị, bước, dữ liệu, kết quả mong đợi). Story DS/FE có ca chụp ảnh ở 402×874 và 430×932. Agent QA chạy
kịch bản, lưu evidence ở `evidence/<story>/`: `MT-<story>-NN.json` cho API (method, URL, header đã che,
body gửi, status, body nhận), `.txt` cho SQL và log, `.png` cho UI.

## Thứ tự theo phụ thuộc

| Đợt | Luồng (worktree, nhánh) | Story | Phụ thuộc | Database, cổng |
|---|---|---|---|---|
| 0 | điều phối, `feat/e2-garmin-sync` | hợp đồng API, plan | — | — |
| 1 | `po-rules`, `feat/e2-po-multi-device` | #40 | — | — |
| 1 | `ds-connect`, `feat/e2-ds-connect` | #31 | — | web 4631 |
| 1 | `ds-sync`, `feat/e2-ds-sync` | #48 | — | web 4632 |
| 1 | `be-crypto`, `feat/e2-be-crypto` | #32 | — | `kinetiq_e2_crypto` |
| 1 | `be-source`, `feat/e2-be-source` | #33 (gói, máy chủ giả lập) | — | giả lập 4639 |
| 1 | `be-pgboss`, `feat/e2-be-pgboss` | #43 | — | `kinetiq_e2_pgboss` |
| 2 | `be-connect`, `feat/e2-be-connect` | #33 (API), #34 | #32, #33 | `kinetiq_e2_connect`, api 4621 |
| 2 | `be-ingest`, `feat/e2-be-ingest` | #37 | #33 | `kinetiq_e2_ingest` |
| 2 | `be-schedule`, `feat/e2-be-schedule` | #44 | #43 | `kinetiq_e2_schedule` |
| 2 | `be-sync-api`, `feat/e2-be-sync-api` | #49 | #43 | `kinetiq_e2_syncapi`, api 4622 |
| 2 | `fe-connect`, `feat/e2-fe-connect` | #35 | #31, hợp đồng | web 4633 |
| 3 | `be-history`, `feat/e2-be-history` | #38, #39 | #37 | `kinetiq_e2_history` |
| 3 | `be-merge`, `feat/e2-be-merge` | #41 | #37, #40 | `kinetiq_e2_merge` |
| 3 | `be-backoff`, `feat/e2-be-backoff` | #45 | #33, #44 | `kinetiq_e2_backoff` |
| 3 | `fe-sync`, `feat/e2-fe-sync` | #50 | #48, #49 | web 4634, api 4624 |
| 4 | `be-late`, `feat/e2-be-late-data` | #46 | #37, #38 | `kinetiq_e2_late` |
| 5 | `qa-api`, HEAD tách rời | manual test BE, chạy key thật | đợt 4 | `kinetiq_e2_qa`, api 4651, giả lập 4659; key thật trên `kinetiq_e2_real` |
| 5 | `qa-ui`, HEAD tách rời | manual test DS, FE, ảnh chụp | đợt 4 | `kinetiq_e2_qaui`, api 4652, web 4653 |

Sau mỗi đợt, phiên điều phối merge các nhánh vào `feat/e2-garmin-sync`, chạy lại bốn lệnh kiểm tra,
rồi mới mở đợt sau từ đầu nhánh tích hợp.

## Phases

| # | Phase | Status |
|---|---|---|
| 0 | [Hợp đồng và nhánh tích hợp](./phase-00-contracts.md) | Done |
| 1 | [Quy tắc, thiết kế, mã hoá, adapter, spike pg-boss](./phase-01-foundations.md) | Pending |
| 2 | [API kết nối, lưu thô, lịch, POST /api/sync, màn kết nối](./phase-02-connect-ingest-schedule.md) | Pending |
| 3 | [Chống trùng, lịch sử, gộp thiết bị, 429, nút đồng bộ](./phase-03-history-merge-backoff-sync-ui.md) | Pending |
| 4 | [Dữ liệu về muộn](./phase-04-late-data.md) | Pending |
| 5 | [Manual test, evidence, chạy key thật](./phase-05-manual-test-and-evidence.md) | Pending |

## Sở hữu tệp dùng chung

| Tệp | Ai được sửa |
|---|---|
| `packages/contracts/src/*` | đợt 0; sau đó chỉ thêm, luồng nào thêm phải ghi trong báo cáo |
| `packages/db/drizzle/*` (migration) | đợt 2: `be-connect` (0006), `be-ingest` (0007, cột `nap_seconds`); đợt 3: chỉ `be-history` (0008); số khác cần phiên điều phối cấp |
| `packages/db/src/schema/health.ts` | cùng luồng sở hữu migration của đợt |
| `apps/api/src/app.module.ts` | `be-connect` thêm `SourcesModule`, `be-sync-api` sửa `SyncModule`; phiên điều phối gộp |
| `apps/worker/src/index.ts`, `main.ts` | `be-pgboss` dựng; các luồng sau chỉ đăng ký handler trong tệp của mình |
| `.env.example` các gói | luồng thêm biến thì thêm dòng kèm chú thích |

## Giới hạn đã biết

- #46: E3 chưa có, nên `recomputeScores` mới ghi nhận ngày cần tính; AC "điểm ngày đó cập nhật" được
  chứng minh tới mức job tính lại chạy đúng ngày.
- #50: màn Hôm nay hiện dùng dữ liệu mẫu (E4 chưa có); "dữ liệu mới lên màn hình dưới 60 giây" đo bằng
  dòng "Cập nhật lúc …" và trạng thái lần chạy lấy từ API thật.
- Chạy key thật bị giới hạn tần suất của Garmin: chỉ chạy một lần nạp 28 ngày và một lần "Đồng bộ ngay".

<!-- slug: e2-garmin-sync -->
