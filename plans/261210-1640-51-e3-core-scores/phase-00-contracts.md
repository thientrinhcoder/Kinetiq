---
phase: 0
title: "Hợp đồng và nhánh tích hợp"
status: completed
priority: P0
effort: "phiên điều phối"
dependencies: []
---

# Phase 0: Hợp đồng và nhánh tích hợp

Phiên điều phối làm trên `feat/e3-core-scores`, commit trước khi mở đợt 1.

- `packages/scoring/src/params/v1.ts`: `ALGO_VERSION = "1.1.0"` và mọi tham số của Spec §11 thuộc phạm
  vi E3 (nền, sàn σ, trọng số, k, c, ngưỡng dải, nhu cầu ngủ, TRIMP, thang Strain, Strain mục tiêu,
  EWMA, vùng Karvonen), đặt tên tiếng Anh, chú thích tiếng Việt dẫn mục Spec.
- `packages/scoring/src/types.ts`: kiểu đầu vào chuẩn hoá theo Spec §3 (`NightInput`, `DayHrInput`,
  `ActivityInput`, `ProfileInput`, `BaselineWindow`), kết quả (`RecoveryResult`, `SleepResult`,
  `StrainResult`, `LoadResult`, `TargetStrainResult`), `ScoreComponent` (khoá, giá trị, z, trọng số,
  đóng góp), `ScoreFlag`.
- `packages/contracts/src/scores.ts`: `ProfileSchema` (`birthYear`, `sex`, `sleepNeedBaseMin`),
  `ScoreDaySchema` cho `GET /api/scores/:date` (ngày, `algoVersion`, `calibration`, ba điểm, mỗi điểm
  có `value`, `band`, `confidence`, `components[]`, `flags[]`; Strain có `activities[]` và `target`;
  Giấc ngủ có `need`, `secondary`, `bedtime`), fixture `fixtures/scores.ts` theo test vector §13
  (ngày thường 76% xanh; HRV giảm 15% đỏ; đang học 5/14; tạm tính; độ tin cậy thấp).
- Plan, phase, thư mục `manual-tests/`, `evidence/`, `reports/`.

- [x] `params/v1.ts`, `types.ts`
- [x] `contracts/scores.ts` và fixture
- [x] Bốn lệnh kiểm tra xanh, commit
