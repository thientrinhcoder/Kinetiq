# Báo cáo sửa hợp đồng E5 theo review đợt 0

Nhánh `feat/e5-contracts-fix`, cắt từ `feat/e5-metrics` (`2ff47a3`). Sửa theo
[review-wave0.md](./review-wave0.md), hai quyết định mới trong [plan.md](../plan.md) (cửa sổ Năng lượng, chuẩn
hoá chuỗi) và ba bổ sung của phiên điều phối (nền có `low`/`high`, `sleep.score` không ghi `%`,
`*intensity_min*` định dạng thời lượng). Hợp đồng đầy đủ sau sửa ở [contracts-report.md](./contracts-report.md).
Không đổi tên mã catalog nào; vẫn 196 mã.

## Từng phát hiện

| Mục | Đã làm |
|---|---|
| **C1** cửa sổ Năng lượng | `EnergyDay` ghi một cửa sổ: từ `sleep_start` giấc chính ngày D (tối D−1) tới `sleep_start` giấc chính D+1, thiếu dòng ngủ là 04:00. `charged`, `drained`, `min`, `series` tính trong cửa sổ; `atWake` là E tại `sleep_end` D. `TodayEnergy.charged`, `drained` cùng cửa sổ, cắt ở `updatedAt`. Fixture §17.3 giữ `charged` 65,1, chuỗi −60…1380. `todayEnergyFixture` đổi sang 16:12: nạp 63,9 (giấc đêm qua), tiêu 36,0, hiện tại 57,9, khớp chuỗi test vector tại cùng thời điểm (trước đây nạp 0). Fixture đang hiệu chỉnh cũng có chuỗi bắt đầu từ giờ đi ngủ đêm trước, nạp 31,7 = 29,4 khi ngủ + 2,3 khi nghỉ. |
| **C2** chuỗi lệch làm 500 | Tệp mới `packages/contracts/src/metric-builders.ts` (phần chính, xuất qua `index.ts`). `normalizeIntradaySeries(points, { date, unit })` đổi mốc `epoch_ms`, `epoch_s`, `minute` hoặc chuỗi ISO sang phút giờ Việt Nam của `date` và làm tròn tới phút gần nhất. Hàm sắp tăng, bỏ trùng giữ điểm sau (mốc gốc muộn hơn), bỏ giá trị không hữu hạn hoặc không phải số, bỏ điểm ngoài −1440…2880, giữ `null` làm khoảng trống. `buildScreenMetrics(screen, values)` và `buildScreenSeries(screen, series)` theo luật: vắng, `null`, NaN, Infinity, nhãn rỗng, khoảng hỏng hay chuỗi chưa chuẩn hoá đều thành `no_data`; mã catalog `unsupported` thành `unsupported`; thứ tự theo catalog. Đầu ra luôn qua schema. Fixture không còn `screenMetrics`, `screenSeries` riêng mà dùng hai builder này. JSDoc của `MetricSeries`, `MetricValue` ghi API phải dùng builder và hạ chuỗi lỗi thành `no_data`. |
| **S1** `RangeError` | `TrendResponseSchema.superRefine` thoát sớm khi `end` không qua `LocalDateSchema`; `addDays` trả `null` với ngày hỏng. `end` là `2026-13-45` hay `abc` giờ cho issue zod. |
| **S2** `ActivityLap` | Đổi thành `splitSummaries: ActivitySplitSummary[]`: `splitType`, `noOfSplits`, `durationMin`, `movingMin`, `distanceM`, `avgSpeedMps`, `maxSpeedMps`, `avgHr`, `maxHr` (nhận số lẻ như Garmin), `avgPowerW`, `avgCadence`, `elevationGainM`, `elevationLossM`, `kcal`. Bỏ `index`, bỏ ràng buộc thứ tự thời gian, mỗi `splitType` một dòng. Dòng tổng `INTERVAL_ACTIVE` bị từ chối (`ACTIVITY_SPLIT_TOTAL_TYPES`). Vẫn `strictObject`: `lat` trong một dòng làm parse hỏng. Trường lấy theo khoá thật của `splitSummaries` trong spike (chỉ đọc tên khoá). |
| **S3** hiệu chỉnh lệch một ngày | `daysCollected` nay là số ngày **đã trọn** trước ngày đang xem; `ready ⇔ daysCollected ≥ 3`. Hàm mới `energyCalibrationForDay(dayNumber)` cho ngày 1, 2, 3 là `calibrating` (0, 1, 2) và ngày 4 là `ready`; tham số không phải số nguyên ≥ 1 thì ném `RangeError`. Fixture dùng hàm này: ngày thứ hai là `1/3`, Hôm nay ngày đầu là `0/3`. |
| **S4** `MetricValue` | Thêm cờ `range: boolean` vào `MetricDefinition`; `true` cho `strain.target`, `hrv.vendor_baseline`, `sleep.vendor_bedtime_window`, `circadian.optimal_window`. Khi `ok`: mã `label` cần `text` không rỗng (kể cả toàn khoảng trắng), `value` và `range` phải `null`; mã có `range: true` cần `range`; mã số khác cần `value` hữu hạn, `range` chỉ là phụ. `text` trên mã không phải `label` bị từ chối. Mã `supported` mang `unsupported` vẫn được nhận theo quyết định plan; `contracts-report.md` đã sửa câu "Mã supported được ok hoặc no_data". `MetricSeries` `ok` cần ít nhất một điểm có giá trị. `TrendResponse` `unsupported` theo cùng quy tắc (mọi ngày `null`). |
| **S5** chặn dải | `intradaySeriesSchema({ min, max })` mới. `StressSeriesSchema` chặn 0–100 cho `StressDay.series`, `EnergySeriesSchema` chặn 5–100 cho `EnergyDay.series`. `EnergyDay.gaps` chỉ nhận `unmeasured`. |
| **S6** mốc `clock` | Doc định dạng `clock` và `IntradaySeries` ghi gốc: phút từ 00:00 giờ Việt Nam của ngày D, âm là tối D−1, lớn hơn 1440 là D+1. Từng mã `clock` ghi rõ đêm. Đêm trước D: `sleep.start`, `sleep.end`, `circadian.last_midpoint`, `circadian.optimal_window` (Garmin trả âm). Đêm của D: `sleep.bedtime_recommended`, `sleep.vendor_bedtime_window`. Fixture `circadian.optimal_window` đổi `1335–1815` thành `-20…420` (23:40–07:00), khớp dạng Garmin `-10…430`. |
| **S7** fixture Căng thẳng | Tổng hợp sinh từ chính chuỗi bằng `stressDayFromSeries`. Thời lượng = số mẫu mỗi dải × 120 giây; `avg` là trung bình mẫu được tính; `max` là trung bình trượt 15 mẫu liền lớn nhất; độ phủ lấy theo mẫu `unmeasured`. Chuỗi có thêm cơn căng thẳng 14:30–16:30 lên tới 84 (dải Cao) và khoảng không đo 13:00–14:00 trong `gaps`. Thêm ràng buộc `max ≥ avg`. |
| Một đơn vị thời lượng Căng thẳng | 12 mã `stress.duration.*` và `stress.self_duration.*` đổi đơn vị sang `giây`, cùng `StressDurations`; mã `stress.self_duration.*` bằng đúng số của `stressDay.durations`. Định dạng `duration` nay đọc `unit` (`phút`, riêng 12 mã này `giây`). Garmin vốn trả giây (`restStressDuration`), nên `be-ingest` không phải đổi. |
| **S8** test | Giữ quy ước `it.todo` (không thân test). Đã thêm `it.todo` cho từng ca từ chối mới ở `derived`, `metrics`, `activity-detail`, `metric-catalog`, `today`, và thêm tệp `metric-builders.test.ts`. Script `packages/contracts/src/scripts/contracts-probe.ts` (lệnh `contracts:probe`) chạy 65 probe đối kháng gồm các probe của reviewer và in `ĐẠT`/`LỆCH`; có ca `LỆCH` thì thoát 1. Manual test MT-82-08, MT-82-09 dùng script này. |
| Nền `low`/`high` (điều phối) | `MetricBaselineSchema` = `{ mean, sd, low, high }`, ràng buộc `low ≤ mean ≤ high`, dùng cho cả `MetricValue` và `TrendResponse`. Fixture HRV dùng dải lệch (54; 48,6–60,1 và 58; 53,54–62,83). Builder bỏ nền hỏng nhưng vẫn giữ giá trị. |
| `sleep.score`, `*intensity_min*` (điều phối) | Vòng điểm (`score-ring.tsx`) chỉ ghi `%` cho Hồi phục, nên `sleep.score` đổi `unit` thành `null`. Năm mã `activity_day.intensity_min.*` và `workout.intensity_min.*` đổi định dạng thành `duration` (phút, hiển thị `45p`). Worktree này không có `docs/design/metric-dictionary.md`. Nếu tệp đó sinh từ catalog thì sau khi merge cần chạy lại `node docs/design/metric-dictionary.mjs` (tệp thuộc luồng `ds-charts`, không sửa ở đây). |

### Mục nhỏ

| # | Đã làm hoặc lý do bỏ |
|---|---|
| 1 | `trendRecoveryLearning90Fixture` đã rút khỏi `trendFixtures` chung, chỉ còn trong `SCENARIO_TREND_FIXTURES.learning` của mock. |
| 2 | Mock `getMetricsScreen` đọc `date`. Ngày 01/12/2026 hoặc bỏ trống thì trả fixture theo kịch bản. Ngày khác trả ca `no_data` với đúng `date` được hỏi và `updatedAt: null`, để không đem số của ngày khác sang. Thêm `it.todo` ở `mock.test.ts`. |
| 3 | Đã xử lý ở dòng "Một đơn vị thời lượng Căng thẳng". |
| 4 | `checkMetricCoverage` nay kiểm cả thứ tự danh mục. |
| 5 | Không đổi. `MetricValueSchema` dùng chung cho mọi phản hồi màn; nếu chuyển sang `strictObject` thì web sẽ coi khoá mới thêm sau là lỗi (xem mục 6). API trả kết quả đã parse, nên khoá thừa bị lọc và không rò ra ngoài. Lớp ngoài và `splitSummaries` vẫn từ chối toạ độ. |
| 6 | Không đổi mã. Quy ước ghi ở đây: web và API deploy cùng một phiên bản `@kinetiq/contracts`. Câu hỏi về deploy chung vẫn để phiên điều phối chốt. |
| 7 | Không thêm `energy.self_current`. Thẻ Hôm nay đọc `TodayEnergy.current` chứ không đọc mã catalog, còn màn Stress đọc `energyDay.current`. Thêm mã lúc này sẽ tạo một nguồn thứ hai cho cùng một số. Danh sách khoá cố ý bỏ đã có trong `contracts-report.md` ("Khoá chuẩn mục 3–9 không có trong danh mục"). |
| 8 | `workout.rpe` ghi thang 1–10 (API chia `directWorkoutRpe` thô cho 10); `workout.feel` giữ 0–100. |
| 9 | Đã thêm: `NapSession.endAt > startAt`, `StressDay.max ≥ avg`, `EnergyDay.min` phải `null` khi `current` `null`. Không đối chiếu `ActivityDetail.date` với `startAt`, vì ngày sinh lý có thể khác ngày lịch (buổi 01:30 thuộc ngày trước); lý do ghi trong JSDoc. |
| 10 | `MetricCodeSchema` có lời lỗi ngắn `mã chỉ số không có trong danh mục`; probe kiểm câu này. |

## Tệp đổi

- `packages/contracts/src/metric-catalog.ts`: cờ `range`, doc `clock`, đơn vị giây cho thời lượng Căng thẳng, `sleep.score`, `intensity_min`, `intradaySeriesSchema`, `IntradayMinuteSchema`, lời lỗi enum.
- `packages/contracts/src/metric-builders.ts` (mới) và `metric-builders.test.ts` (mới).
- `packages/contracts/src/{metrics,derived,today,activity-detail,index}.ts` và các `*.test.ts` cạnh chúng.
- `packages/contracts/src/fixtures/{metrics,derived,today,activity-detail}.ts`.
- `packages/contracts/src/scripts/contracts-probe.ts` (mới) và lệnh `contracts:probe` trong `packages/contracts/package.json`.
- `apps/web/src/lib/data-source/mock.ts`, `mock.test.ts`.
- `plans/…/manual-tests/82-metric-catalog.md` (cập nhật script cho `splitSummaries` và đơn vị giây, thêm MT-82-08, MT-82-09), `reports/contracts-report.md`.

## Ảnh hưởng tới luồng sau

- `be-ingest`, `be-metrics-api`: dựng `metrics`, `series` bằng `buildScreenMetrics` và `buildScreenSeries`; chuỗi Garmin đi qua `normalizeIntradaySeries(points, { date, unit })` trước. Thời lượng Căng thẳng giữ giây. `splitSummaries` bỏ dòng `INTERVAL_ACTIVE`. `workout.rpe` chia 10. Nền phải có `low`/`high`.
- `be-formulas`, `be-derived`: tính Năng lượng theo cửa sổ `sleep_start`→`sleep_start` và dùng `energyCalibrationForDay`. Chuỗi phải nằm trong 0–100 (Căng thẳng) và 5–100 (Năng lượng).
- `ds-charts`, FE: định dạng `duration` đọc `unit` (giây với 12 mã Căng thẳng). Mã có `range: true` đọc `range`. Mốc `clock` âm là tối hôm trước. Vẽ dải nền theo `low`…`high`, không dùng `mean ± sd`.

## Lệnh kiểm tra (gốc worktree)

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile` | Thoát 0 |
| `pnpm build` | Thoát 0; build `@kinetiq/contracts` parse mọi fixture |
| `pnpm lint` | Thoát 0; một cảnh báo có sẵn ở `apps/web` (không thuộc thay đổi này) |
| `pnpm typecheck` | Thoát 0 |
| `pnpm test` | Thoát 0; contracts 18 passed, 253 todo; web 63 passed, 2.065 todo; các gói khác không đổi |
| `pnpm --filter @kinetiq/contracts contracts:probe` | 65 dòng `ĐẠT`, `TẤT CẢ ĐẠT (65 ca)`, thoát 0 |
| Script MT-82 | 50 dòng `ĐẠT`, `TẤT CẢ ĐẠT`, thoát 0 |

Không chạy tiến trình nền, không dùng database.

## Câu hỏi còn mở

- Web và API có luôn deploy cùng lúc không (mục nhỏ 6)? Báo cáo này tạm ghi đó là quy ước.
- Nếu `docs/design/metric-dictionary.md` sinh từ catalog, luồng `ds-charts` cần chạy lại generator sau khi merge.
