---
phase: 4
title: "Lưu điểm và API điểm"
status: in-progress
priority: P0
effort: "2 luồng song song"
dependencies: [3]
---

# Phase 4: Lưu điểm và API điểm

## `be-recompute` (#66)

Thay thân `recomputeScores` (giữ chữ ký, thêm deps đọc/ghi). Phần thuần
`packages/scoring/src/score-day.ts` sắp thứ tự một ngày (Strain D−1 → Giấc ngủ D → Hồi phục D → Strain
D, tải 7/28). Phần I/O `apps/worker/src/scores/` đọc `sleeps`, `daily_metrics`, `hr_samples`,
`activities`, `profiles` trong `withUserContext` (dùng lại `readStrainInput`), nền 28 ngày trước D,
rồi upsert `scores` (khoá `user_id, score_date, kind, algo_version`) kèm `components`. Ngày n < 7 không
ghi dòng. Lệnh dev `scores:recompute --user --from --to` và `scores:show`. Test chạy thật: chạy hai lần
cho cùng bảng `scores` (so tổng băm). Kịch bản `manual-tests/66-recompute-scores.md` (sync bằng máy
chủ giả lập `tools/garmin-fake`, xếp job, đọc SQL, chạy lại so kết quả).

- [ ] Điểm một ngày, ghi `scores`, idempotent

## `be-scores-api` (phục vụ #69)

`ScoresModule` trong `apps/api`: `GET /api/scores/:date` theo `ScoreDaySchema`, đọc `scores` trong
`withUserContext`, chọn `ALGO_VERSION` nếu có, không thì phiên bản mới nhất; ngày chưa có điểm trả
`calibration` đang học; ngày sai dạng 400 tiếng Việt. Đổi `load-score-day.ts` của web sang API thật,
giữ fixture cho trang thử. Kịch bản `manual-tests/69-scores-api.md` (người A không đọc điểm người B).

- [ ] API, nối màn giải thích
