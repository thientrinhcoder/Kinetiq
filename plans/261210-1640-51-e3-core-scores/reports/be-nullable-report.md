# Báo cáo luồng be-nullable: `scores.value`, `scores.confidence` được null

Nhánh `feat/e3-be-nullable` (cắt từ `feat/e3-core-scores`). Manual test:
[manual-tests/70-nullable-scores.md](../manual-tests/70-nullable-scores.md); evidence: `evidence/70-nullable/`.

## Kết quả

Cả tám ca MT-70-01…08 chạy một lần và đạt. `pnpm build`, `lint`, `typecheck`, `test` xanh theo thứ tự đó (lint có
1 cảnh báo cũ ở `apps/web`, không do thay đổi này). `rls:check` (12 bảng), `spike:rls-pool` và `isolation:check`
(152 lượt, 0 trượt) xanh.

## Đã làm

- **DB**: `scores.value`, `scores.confidence` bỏ `.notNull()`; migration `0011_scores_nullable_value_confidence`
  (kèm snapshot, chú thích của bản nháp). CHECK giữ nguyên, dòng cũ không đổi (MT-70-01: băm ba dòng cũ trước và sau
  như nhau).
- **Contracts**: `ScoreRow.value: number | null`, `confidence: … | null`. `scoreDayFromRows` ghép dòng `recovery`
  null thành chi tiết Hồi phục `value` null, `band` null, kèm `flags` lý do, đúng dạng "không tính được kèm lý do"
  mà web đã vẽ. Fixture mới `scoreRowsMissingHrvFixture`.
- **API**: `toScoreRow` nhận `confidence` null (vẫn ném khi giá trị lạ); `calibrationFor` dùng
  `recovery?.confidence ?? calibrationStage(days)`.
- **Scoring**: `scoreDay` ghi dòng `recovery` null khi có một trong ba cờ `missing_hrv`, `main_sleep_too_short`,
  `no_main_sleep` (`band` null, `cap` null, `components` và `flags` giữ lại); Giấc ngủ, Strain có `confidence` null khi
  nền HRV n < 7. Cờ đều thuộc `ScoreFlagSchema` (do `recovery.ts` phát).
- **PUT `/api/me/profile`**: sau khi lưu xếp job `recompute-scores` `{ userId, dates }` với 28 ngày liền nhau kết
  thúc hôm nay giờ Việt Nam, qua `sendRecomputeScores` của worker (không sửa `queues.ts`). Lớp mới
  `RecomputeScoresQueueService` (`apps/api/src/me/recompute-scores-queue.service.ts`) theo mẫu `SyncQueueService`;
  khoá chống trùng `profile-<uuid>` theo từng lần PUT. Xếp job lỗi chỉ ghi log, vì hồ sơ đã lưu.
- **Web, worker**: không cần sửa; kiểu của worker không đổi và `scoreStateFromDetail` đã xử lý `value` null. Màn
  `/diem/2026-11-08/hoi-phuc` ở 402×874 hiện chip `Thiếu HRV đêm qua` và câu lý do (MT-70-06).
- **OpenAPI**: `pnpm build` tái sinh `apps/api/openapi.json`, không có thay đổi (`ScoreDay` vốn đã nullable, thân
  `PUT` không đổi).

## Test

Test thật được cập nhật: kiểu `!` ở `score-day.test.ts`; thêm test mới cho `confidence` null khi n = 6 và
cho ghép dòng null (`scores-from-rows.test.ts`). Các ca mới còn lại là `it.todo` tiêu đề tiếng Việt (scoring,
contracts, `apps/api/src/scores`, `apps/api/src/me`).

## Quan sát ngoài phạm vi (chưa sửa)

- `recovery.ts` đặt khoá thành phần là `restingHr`, còn `COMPONENT_LABELS` ở `apps/web/src/lib/scores/explain.ts` và
  fixture dùng `resting_hr`: với ngày có điểm màn sẽ hiện khoá thô `restingHr` thay vì "Nhịp tim nghỉ". Chỉ lộ ra
  khi có dòng thật; cần chọn một khoá (đổi producer hoặc thêm nhãn).
- Cờ `respiration_component_skipped` hiện câu "Nhịp thở ngoài khoảng 8–30" cả khi nguyên nhân là không có giấc ngủ
  (ngày 09/11). Lời hơi sai trong trường hợp đó.
- Sleep/Strain lúc nền 7–13 ngày vẫn `full` (chỉ n < 7 mới null), đúng như yêu cầu, nhưng khác Hồi phục `provisional`.
- Dữ liệu cho MT-70-05/06: dòng `scores`, `sleeps`, `daily_metrics` của người A được sao sang thành viên đăng nhập
  được (đặt `raw_payload_id` null) vì người thử được chèn thẳng không có mật khẩu.

## Tiến trình

Đã dừng API 4761, web 4765, giả lập Garmin 4768 và máy chủ cookie-handoff. Giữ database `kinetiq_e3_nullable`.
Các tệp `.env`, `apps/web/.env.local` chỉ ở máy (gitignored).
