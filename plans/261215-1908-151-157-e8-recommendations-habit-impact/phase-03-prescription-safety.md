---
phase: 3
title: "Kê bài tập và lớp lọc an toàn theo hồ sơ"
status: completed
priority: P1
effort: "1,5 ngày"
dependencies: [1]
---

# Phase 3: Kê bài tập và lọc an toàn (#154)

## Goal
Viết hàm thuần trong `packages/scoring` kê một buổi tập từ đầu vào xác định, rồi áp quy tắc an toàn ở mục A của
[plan](./plan.md). Không I/O: cùng đầu vào cho cùng kết quả.

## Files (chỉ phase này được sửa)
- Create: `packages/scoring/src/recommend/prescription.ts`:
  - `prescribeTraining({ driver, recoveryZone, target, topSport28d, hrZones, strainSoFar?, window })` trả `TrainingPrescription`;
  - môn, thời lượng và vùng theo bảng Spec §10.2;
  - nhịp/phút theo Spec §8: vùng Garmin, không có thì Karvonen;
  - khung `training`: phần Strain còn lại = mục tiêu − `strainSoFar`. Đã đạt thì kê giãn cơ 10 phút vùng 1.
- Create: `packages/scoring/src/recommend/safety.ts`, gồm `applySafety(prescription, profile, age)` trả `{ prescription, applied: SafetyApplied[], extraLines }`:
  - đổi `hr` sang `rpe` theo bảng vùng → RPE;
  - trần vùng, trần Strain;
  - đổi môn theo vùng chấn thương;
  - lấy giới hạn chặt nhất khi nhiều quy tắc cùng áp.
- Create: `packages/scoring/src/recommend/safety-copy.ts` (câu tiếng Việt cố định, không tên thuốc, không chẩn đoán).
- Create test cạnh mỗi file. Modify: `packages/scoring/src/index.ts` (export).

## Test case (`it.todo` trước)
- Thường:
  - Xanh, ACWR 1,1, chạy bộ: kê vùng 4, có bpm, Strain mục tiêu theo §6.5.
  - Vàng: vùng 2, 30–45 phút.
- Biên:
  - ACWR đúng 1,3 vẫn được buổi chất lượng.
  - Khung `training` khi `strainSoFar` ≥ trần mục tiêu thì kê giãn cơ.
  - Không có vùng Garmin thì dùng Karvonen với nhịp nghỉ 52, nhịp tối đa 188.
- An toàn:
  - `beta_blocker` không còn trường bpm, có RPE 3–4 cho vùng 2.
  - `hypertension` biến vùng 4 thành vùng 3 và trần Strain 12.
  - Thai kỳ: trần Strain 10, không sức mạnh nặng.
  - Dưới 18 tuổi: `targetStrain = null`.
  - Chấn thương `knee` khi môn là chạy bộ thì đổi sang đạp xe, kèm "dừng nếu đau tăng".
  - Hai quy tắc cùng áp thì lấy trần thấp hơn.
- Lỗi:
  - `injuries` có vùng lạ thì bỏ qua và ghi `skipped`.
  - Không có Hồi phục thì trả `null` (bản lùi).
- Quét chữ: không chuỗi nào chứa tên thuốc, `mg`, "chẩn đoán".

## Steps
1. Viết `it.todo` như trên.
2. Hiện thực.
3. Chạy `pnpm --filter @kinetiq/scoring typecheck test lint`.
4. Commit.

## Kịch bản manual test (QA chạy qua API ở phase 9)
| Mã | Ca | Mong đợi |
|---|---|---|
| MT-E8-API-10 | Hồ sơ trống, 07:30 | `prescription.intensity.mode = "hr"`, có `bpm` |
| MT-E8-API-11 | PUT hồ sơ `hr_medication = beta_blocker` rồi GET Today | `mode = "rpe"`, không có `bpm`, `safety` có `hr_medication` |
| MT-E8-API-12 | `conditions = ['hypertension']` | vùng ≤ 3, `targetStrain.max ≤ 12` |
| MT-E8-API-13 | `injuries = [{area:'knee', note:'đầu gối phải'}]` | môn đổi, có dòng "dừng nếu đau tăng" |
| MT-E8-API-14 | `pregnant = true` (giới tính nữ) | trần Strain 10 |
| MT-E8-API-15 | Năm sinh 2010 | `targetStrain = null` |
