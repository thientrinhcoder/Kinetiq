---
phase: 3
title: "Chống trùng, lịch sử, gộp thiết bị, 429, nút đồng bộ"
status: completed
priority: P0
effort: "4 luồng song song"
dependencies: [2]
---

# Phase 3: Chống trùng, lịch sử, gộp thiết bị, 429, nút đồng bộ

## `be-history` (#38, #39)

#38: lệnh `pnpm --filter @kinetiq/worker sync:once -- --user <id> --from --to` và bằng chứng chạy cùng
cửa sổ hai lần số dòng mọi bảng không đổi (`raw_payloads` cập nhật `fetched_at` khi băm trùng, không thêm
dòng). #39: nạp 28 ngày theo khúc 7 ngày, điểm dừng lưu trong migration 0007 (bảng `history_backfills`
có RLS, hoặc cột trên `source_connections`), job tự tiếp tục khúc chưa xong; `GET /api/sources/garmin`
trả `historyBackfill`. Kết nối thành công lần đầu xếp job nạp lịch sử. Kịch bản
`manual-tests/38-idempotent-resync.md`, `manual-tests/39-history-backfill.md` (ngắt bằng `fail-after`
của máy chủ giả lập rồi chạy lại).

## `be-merge` (#41)

Áp quy tắc `docs/garmin-multi-device-rules.md` trong `normalize.ts` (nhánh `merge-devices.ts`): khoảng
thời gian trùng không tính hai lần (hoạt động trùng giờ, mẫu nhịp tim trùng `ts`, vùng nhịp tim).
Fixture tối thiểu hoá từ dữ liệu spike (ẩn danh). Kịch bản `manual-tests/41-merge-devices.md`.

## `be-backoff` (#45)

Adapter tôn trọng `Retry-After` (giây hoặc ngày HTTP); worker: job của người bị 429 được
`retryDelay` theo `Retry-After`, giới hạn số lần, các job người khác vẫn chạy (`teamConcurrency`, không
dùng khoá toàn cục); `sync_runs.error_message` tiếng Việt. Kịch bản `manual-tests/45-rate-limit-backoff.md`
(hai người, máy chủ giả lập chỉ trả 429 cho một key).

## `fe-sync` (#50)

Nút "Đồng bộ ngay" trên màn Hôm nay (`/`) dùng thành phần #48; gọi `POST /api/sync`, hỏi
`GET /api/sync/status` mỗi 2 giây tới khi xong (dừng khi rời màn), cập nhật "Cập nhật lúc …"; 429 hiện
"Thử lại sau 04:12" đếm lùi theo `retryAfterSec`. Thêm `getSyncStatus` vào `DataSource`. Kịch bản
`manual-tests/50-sync-button.md` (đo thời gian từ bấm tới "Cập nhật lúc" mới, mục tiêu < 60 giây).

## Verification

Như phase 1.
