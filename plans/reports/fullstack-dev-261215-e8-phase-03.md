# Báo cáo: kê bài tập và lớp lọc an toàn (phase 3)

- Plan: `plans/261215-1908-151-157-e8-recommendations-habit-impact/`
- Nhánh: `feat/e8-prescription` (commit cục bộ, chưa push)
- Trạng thái: hoàn thành

## File

| File | Nội dung |
|---|---|
| `packages/scoring/src/recommend/prescription.ts` | `prescribeTraining`, `describeSession`, `stretchSession`, `remainingStrain`, bảng nhóm môn, thang RPE |
| `packages/scoring/src/recommend/safety.ts` | `applySafety` cùng các kiểu `SafetyProfile`, `SafetyResult`, `SafetyExtraLine` |
| `packages/scoring/src/recommend/safety-copy.ts` | Câu tiếng Việt cố định: tên môn, tên vùng chấn thương, ghi chú quy tắc, dòng thêm |
| `*.test.ts` cạnh mỗi file | `it.todo` cho ca thường, ca biên và ca lỗi, kèm 16 ca thật cho phần quan trọng |
| `packages/scoring/src/index.ts` | Thêm ba dòng export |

## API cho phase 5

```ts
import { prescribeTraining, applySafety, remainingStrain, PRESCRIPTION_COPY } from "@kinetiq/scoring";

interface PrescribeTrainingInput {
  driver: RecommendationDriver;              // recommendation.driver
  recoveryZone: RecoveryZone | null;         // recommendation.facts.recoveryZone
  target: { min: number | null; max: number } | null; // recommendation.targetStrain (đã qua trần §10.2)
  topSport28d: string | null;
  hrZones: HrZonesInput;                     // { restingHrBpm, hrMaxBpm, zoneFloorsBpm }
  strainSoFar?: number | null;               // chỉ đọc ở khung training
  window: AdviceWindow;
}
function prescribeTraining(input: PrescribeTrainingInput): TrainingPrescription | null;

type SafetyProfile = Pick<AgentProfile, "hrMedication" | "conditions" | "injuries" | "pregnant">;
interface SafetyExtraLine { kind: "training" | "nutrition"; text: string }
interface SafetyResult {
  prescription: TrainingPrescription;
  applied: SafetyApplied[];              // theo thứ tự SAFETY_RULE_CODES → DayAdvice.safety
  extraLines: SafetyExtraLine[];
  skipped: RecommendationSkipped[];      // vùng chấn thương hoặc bệnh nền lạ
}
function applySafety(p: TrainingPrescription, profile: SafetyProfile, age: number | null, zonesInput: HrZonesInput): SafetyResult;

function remainingStrain(target: { min: number | null; max: number }, strainSoFar: number): number;
PRESCRIPTION_COPY.targetReached // "Đã đạt Strain mục tiêu, buổi tối nên giãn cơ 10 phút"
```

Luồng gọi gợi ý:

```ts
const p = prescribeTraining({ ...fromRecommendation, hrZones, window, strainSoFar });
const safe = p === null ? null : applySafety(p, agentProfile, age, hrZones);
```

- `prescribeTraining` trả `null` khi chưa có Hồi phục, khi driver là `none` hoặc khi khung là `evening`. Luồng gọi dùng bản lùi.
- Hàm ném `RangeError` khi `strainSoFar` hay `target` nằm ngoài 0–21, khi `hrZones` không hợp lệ, hoặc khi tuổi âm.

## Quyết định khi plan chưa nói rõ

- **`applySafety` nhận thêm `zonesInput`.** Plan ghi chữ ký `applySafety(prescription, profile, age)`. Khi hạ vùng 4 xuống vùng 3, hoặc khi đổi sang giãn cơ, hàm phải dựng lại khoảng nhịp/phút mà hợp đồng không giữ vùng nhịp tim. Luồng gọi truyền đúng đối tượng `hrZones` đã đưa cho `prescribeTraining`.
- **Bảng buổi kê theo driver.** Spec §10.2 không ghi thời lượng của mọi dòng, nên tôi chọn như sau và đặt trong `PRESCRIPTION`:
  - ốm hoặc cảnh báo: đi bộ nhẹ 10–20 phút vùng 1 nếu muốn;
  - dải đỏ: đi bộ 30 phút vùng 1, sau đó giãn cơ 15 phút;
  - dải vàng và chuỗi Strain cao: vùng 2, 30–45 phút;
  - xanh tải cao: vùng 2 dài 60–75 phút;
  - xanh: vùng 4, 45–60 phút. Spec ghi "vùng 4–5", nhưng hợp đồng chỉ cho một vùng nên tôi kê vùng 4.
- **Môn cho buổi vùng 1–2.** Môn quen là bóng, sức mạnh hoặc môn lạ thì đổi sang đi bộ. Ở dải vàng, môn quen là sức mạnh thì kê "sức mạnh kỹ thuật nhẹ".
- **Thiếu cả vùng Garmin lẫn nhịp nghỉ.** Khi `hrZones()` trả `null`, buổi kê dùng thang RPE (`mode = "rpe"`) dù hồ sơ không có thuốc. Trường hợp này không có mã `hr_medication`.
- **Đổi môn khi chấn thương:**
  - Đầu gối và cổ chân: chạy, nhảy, bóng, cùng môn lạ hoặc không rõ môn, đều đổi sang đạp xe.
  - Vai và cổ tay: bơi đổi sang đạp xe; sức mạnh (kể cả nhẹ) đổi sang đi bộ.
  - Lưng dưới, thai kỳ, dưới 18 tuổi: sức mạnh nặng (môn sức mạnh từ vùng 4) đổi sang đi bộ nhanh, tối đa vùng 3.
- **Không chèn ghi chú chấn thương người dùng gõ vào lời khuyên.** Ví dụ trong plan viết `Đầu gối phải đang đau…` bằng ghi chú của người dùng. Tôi dùng tên vùng cố định (`Đầu gối đang đau: đổi chạy bộ thành đạp xe; dừng nếu đau tăng`) để chữ tự do không đưa tên thuốc hay liều vào câu. Nhiều chấn thương gộp thành một dòng.
- **Trần Strain mới thấp hơn `strainSoFar` ở khung `training`.** Khi trần sau lớp lọc nằm dưới Strain đã đạt, buổi cũng đổi sang giãn cơ 10 phút. Ở ca dưới 18 tuổi, phép so dùng trần trước khi bỏ số.
- **Giá trị lạ trong hồ sơ.** Vùng chấn thương hoặc bệnh nền lạ thì bỏ qua và ghi vào `skipped`. `hrMedication` lạ được coi là có thuốc (đổi sang RPE) vì đó là hướng an toàn hơn.

## Việc phase 5 cần làm (ngoài phạm vi phase này)

- Thai kỳ không áp mục tiêu phút cường độ tuần, chỉ báo phần thiếu. Luồng dựng lời khuyên xét `applied.some(a => a.code === "pregnancy")` và coi như `holdBack`.
- Dưới 18 tuổi: phần ngủ dùng nhu cầu theo tuổi đã có. Mọi chỗ khác hiện Strain mục tiêu, như headline hay `reason.figures`, cũng không được nêu số.
- `extraLines` có thể có tới 3 dòng tập luyện; phần `training` của `DayAdvice` cho tối đa 4 dòng nên phase 5 cần cắt hoặc gộp. Dòng `nutrition` đi vào phần Dinh dưỡng.

## Kiểm tra

- `pnpm --filter @kinetiq/scoring typecheck test lint build`: xanh, 211 test qua cùng 331 todo.
- `pnpm -r typecheck`: xanh.
- Ở worktree mới phải chạy `pnpm --filter @kinetiq/contracts build` trước, nếu không vitest và tsc của `scoring` không tìm thấy `@kinetiq/contracts`. Lỗi này đã có từ trước, không do thay đổi ở đây.

## Câu hỏi còn mở

- Plan có cần nêu ghi chú chấn thương người dùng gõ (ví dụ "đầu gối phải") trong câu không? Hiện câu chỉ dùng tên vùng cố định.
- Bảng quy tắc an toàn vẫn cần người có chuyên môn y tế duyệt trước khi mở cho người ngoài gia đình.
