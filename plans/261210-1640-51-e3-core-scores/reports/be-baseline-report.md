# Báo cáo luồng `be-baseline` (#55): nền cá nhân, ngày theo giờ dậy, kiểm tra hợp lệ

Nhánh `feat/e3-be-baseline`, ngày 11/12/2026. Kịch bản kiểm thử:
[manual-tests/55-baseline-day-validation.md](../manual-tests/55-baseline-day-validation.md).

## Đã làm

### `packages/scoring/src/` (hàm thuần, không I/O)

| Tệp | Nội dung |
|---|---|
| `baseline.ts` | `median`, `medianAbsoluteDeviation`, `calibrationStage`, `computeBaseline(values, date, sigmaFloor)` trả `BaselineStats`, `zScore(x, stats)`. Cửa sổ `[D − 28, D − 1]`, bỏ `excluded`, cùng ngày giữ bản sau; σ = max(1,4826·MAD, sàn), sàn × 1,5 khi n 7–13; z kẹp ±3 |
| `ewma.ts` | `ewmaLambda`, `ewmaSeries(values, N)`, `ewmaLast` (§2.3) |
| `normal-cdf.ts` | `normalCdf(z)` theo A&S 26.2.17 (§2.4) |
| `validate.ts` | `validateDay(input)` theo bảng §3.1 và §3.2.1: trả giá trị đã lọc, mẫu nhịp tim 30–230, độ phủ đeo, giá trị được vào nền hôm đó, `ScoreFlag[]`; `wearCoverage(samples, window)` |
| `scripts/baseline-demo.ts`, `scripts/fixtures/baseline-sample.json` | Lệnh `pnpm --filter @kinetiq/scoring baseline:demo` |
| `index.ts` | Thêm 4 dòng export |

Kiểu mới khai báo trong tệp của luồng này (không sửa `types.ts`): `DayValidationInput`,
`DayValidationResult`, `BaselineEligibleValues` (`validate.ts`). `params/v1.ts` không đổi.

### Cửa sổ ngày sinh lý

- `packages/sources/src/garmin/merge-devices.ts`: thêm `strainDayWindow(date, wakeOfDay, bedtimeOfNight)`
  trả `[dậy D, ngủ đêm D)`; thiếu giờ ngủ thì 04:00 ngày D + 1; giờ ngủ trước giờ dậy cho cửa sổ rỗng.
  `physiologicalDayWindow` giữ nguyên hành vi `[dậy D, dậy D + 1)`.
- `apps/worker/src/sync/strain-input.ts`: đọc thêm `sleep_start`; mẫu nhịp tim lấy theo
  `strainDayWindow` (`window`); buổi tập vẫn lấy theo ngày sinh lý chứa giờ bắt đầu (`dayWindow`, Spec
  §2.1), để buổi tập không rơi khỏi mọi ngày. Báo cáo thêm trường `dayWindow`; `boundary.end = "sleep"`
  giờ nghĩa là giờ đi ngủ.
- `apps/worker/src/sync/changed-days.ts`: **có đổi**. Cửa sổ Strain D − 1 giờ kết thúc ở `sleep_start`
  của bản `sleeps` ngày D. Trước đây chỉ khi giờ dậy (`sleep_end`) ngày D đổi mới đánh dấu thêm D − 1;
  nếu đồng bộ lại chỉ đổi giờ đi ngủ (ví dụ 23:30 thành 23:50) thì Strain D − 1 không được tính lại.
  Nay `wakeShifted` so cả `sleep_start`. Giấc ngủ bị xoá vẫn luôn thêm D − 1 như cũ. Mẫu nhịp tim lúc
  ngủ vẫn đánh dấu ngày sinh lý chứa nó (D − 1): thừa một ngày tính lại, vô hại, không đổi.

## Quyết định áp và cách hiểu

- Giấc ngủ chính = bản `sleeps` có `sleep_date = D`, không lọc 03:00–14:00 (quyết định 11/12/2026).
  `validateDay` nhận thẳng giấc ngủ đó; không viết `physiological-day.ts` chọn giấc như phase-02 cũ.
- Cờ: giấc ngủ chính < 180 phút cho `main_sleep_too_short` **và** `missing_hrv` (bảng §3.1: HRV chỉ hợp
  lệ khi giấc ngủ chính hợp lệ; §3.2.1 hiện "Thiếu HRV đêm qua"). Không có giấc ngủ chính chỉ cho
  `missing_hrv`. Nhịp nghỉ, nhịp thở thiếu (`null`) cũng gắn `rhr_component_skipped`,
  `respiration_component_skipped` vì thành phần bị bỏ như khi ngoài khoảng.
- Vào nền: nhịp nghỉ hợp lệ vào nền cả khi không có giấc ngủ chính; HRV, nhịp thở chỉ khi giấc ngủ chính
  hợp lệ (§3.2.1); ngày ốm không vào nền chỉ số nào. HRV vào nền dạng `ln(ms)` vì sàn σ là `lnHrv`.
- Giai đoạn học (n < 7): vẫn trả μ, σ (sàn không nhân) để hiển thị, công thức không cho điểm.
- EWMA "khởi tạo bằng trung bình các ngày có dữ liệu đầu tiên": N ngày đầu trả trung bình cộng dồn,
  từ ngày N + 1 dùng truy hồi. Đặc tả không nói rõ số ngày mồi; cần PO xác nhận.
- Độ phủ đeo: Σ min(Δt tới mẫu kế, 5 phút) / độ dài giờ thức, mẫu cuối không cộng (cùng quy ước
  `sampleSeconds` của `strainInputForDay`).

## Kiểm thử

- Test chạy thật: `normal-cdf.test.ts` (Φ tại 0, ±1, ±2, ±3 sai số < 1e−7, đối xứng), `baseline.test.ts`
  (trung vị, MAD, σ có sàn trên dãy tính tay: 14 giá trị sàn thắng, 7 giá trị MAD thắng, 9 giá trị sàn
  × 1,5), `merge-devices.test.ts` (ca 23:30–06:10 gắn ngày dậy 11/12; cửa sổ Strain 10/12 cắt 23:30).
  Còn lại là `it.todo` tiếng Việt (thường, biên, lỗi) trong `ewma`, `validate`, `baseline`,
  `strainDayWindow`, `strain-input`, `changed-days`.
- `pnpm install`, `pnpm build && pnpm lint && pnpm typecheck && pnpm test`: xanh. `scoring` 14 passed |
  53 todo; `sources` 3 passed | 219 todo. `apps/web` lint có 1 cảnh báo có sẵn, không thuộc luồng này.
- `pnpm --filter @kinetiq/scoring baseline:demo`: in đúng các số trong kịch bản (MT-55-02 … MT-55-12).

## Việc còn lại, rủi ro

- `apps/worker/src/scripts/strain-input-show.ts` (ngoài phạm vi sở hữu) vẫn in nhãn mốc cuối là "giờ
  dậy"; con số giờ nay là giờ đi ngủ. Cần đổi nhãn thành "giờ ngủ" và có thể in thêm `dayWindow`.
- `params/v1.ts` còn `PHYSIOLOGICAL_DAY.mainSleepEndWindow` (03:00–14:00) không còn dùng theo quyết định
  mới; luồng PO bỏ hoặc ghi chú. Code luồng này không đọc hằng đó.
- Đặc tả §2.1, §3.2 (quy tắc 1–2, ca đêm, đi xa) và §3.2.6 còn chữ cũ về khung 03:00–14:00 và cửa sổ
  Strain tới giờ dậy; luồng PO đang cập nhật.
- `computeBaseline` nhận sàn σ dạng số; lớp gọi chọn `BASELINE.sigmaFloor.<chỉ số>`. Đổi thiết bị
  (§3.2.5, đặt lại cửa sổ) do lớp gọi lọc giá trị trước khi truyền vào.
