# Báo cáo đợt 0: hợp đồng và chốt PO

Ngày: 11/12/2026 · Nhánh: `feat/e4-today` · Trạng thái: xong.

## Tệp đã đổi

- `plans/261211-2118-70-e4-today/reports/po-member-picker.md` (mới), `docs/design/app-frame.md` (ghi chú dòng avatar).
- `packages/contracts/src/score-common.ts` (mới), `today.ts`, `scores.ts`, `index.ts`, `fixtures/today.ts`, `today.test.ts`, `fixtures/fixtures.test.ts`.
- `packages/scoring/src/recommend/types.ts` (mới), `packages/scoring/src/index.ts` (một dòng export), `packages/scoring/package.json` và `pnpm-lock.yaml` (`@kinetiq/contracts` chuyển từ devDependencies sang dependencies, vì `recommend/types.ts` import kiểu từ contracts; contracts không phụ thuộc scoring nên không có vòng).
- `apps/web/src/app/page.tsx` (`calibration.status` thành `calibration.stage`), `lib/data-source/config.ts` (thêm kịch bản `provisional`, `alert`), `lib/data-source/mock.ts` (bảng fixture theo kịch bản). `type-checks.ts` không cần sửa.

## Hình dạng schema cuối

- `score-common.ts`: `RECOVERY_ZONE_THRESHOLDS`, `RecoveryZoneSchema`, `recoveryZoneOf`, `BASELINE_DAYS_REQUIRED`, `ScoreCalibrationSchema` và kiểu `ScoreCalibration`; tên export không đổi, `index.ts` export thêm tệp này.
- `ScoreCalibration`: `stage` (`learning` | `provisional` | `full`), `daysCollected`, `daysRequired` (14).
- `TodayActivity`: `activityId`, `type`, `name | null`, `startAt` (ISO có offset), `durationMin` (≥ 0), `strain` (0–21, một chữ số, `null`).
- `Recommendation`: `status` (`ready` | `insufficient_data`), `driver` (10 giá trị theo §10.1, mảng `RECOMMENDATION_DRIVERS`), `headline`, `items[{ kind: training|sleep|recovery|nutrition, text }]`, `targetStrain` (`{ min: number | null, max }` hoặc `null`), `facts`.
- `RecommendationFacts`: `recoveryZone`, `recoveryScore`, `alerts[{ code: illness|hrv_low_streak|rhr_high_streak|resp_high, series: number[], unit: ms|bpm|brpm|null }]`, `acwr`, `loadBand`, `highStrainStreakDays`, `sleepDebtMin`, `sleepConsistency`, `bedtime`, `caffeineCutoff`, `dinnerCutoff` (`HH:mm`), `waterMl`, `topSport28d`, `skipped[{ rule, reason }]`.
- `TodayResponse`: thêm `recommendation`, `activities` (kiểm tra sắp theo `startAt`); `calibration` dùng `ScoreCalibrationSchema`; bỏ `CalibrationSchema`.
- Ràng buộc chéo của `Recommendation`: `insufficient_data` thì `driver = none` và `targetStrain = null`; `ready` cần `recoveryZone`; `recoveryZone` khớp `recoveryScore`.
- `RecommendInput` (scoring): ngày, Hồi phục, Giấc ngủ, z HRV, nền (ln HRV, nhịp nghỉ, nhịp thở), 3 ngày số đo gần nhất, cờ dấu hiệu ốm, Strain 7 ngày, tải, mục tiêu, nhu cầu và nợ ngủ, độ đều, giờ đi ngủ, cân nặng, giờ vận động, môn tập 28 ngày; `RecommendFn = (input) => Recommendation`.

## Quyết định

- `facts.alerts` mang chuỗi số trong `series` và đơn vị trong `unit`; dấu hiệu ốm có `series` rỗng.
- Fixture mới `todayProvisionalFixture` (9/14, dải vàng) và `todayAlertFixture` (HRV 58 → 52 → 49 ms, dải vàng); fixture `ready` và `learning` bổ sung khuyến nghị và hoạt động.
- Kịch bản mock `provisional`, `alert` thêm vào `MOCK_SCENARIOS`; kịch bản khác vẫn dùng fixture `ready`.
- Test: chỉ thêm `it.todo` tiếng Việt vào `today.test.ts`, `fixtures.test.ts`; không viết thân test mới.

## Kết quả kiểm tra

`pnpm lint` (0 lỗi, 1 cảnh báo sẵn có ở `garmin-key-form.tsx`), `pnpm build`, `pnpm typecheck`, `pnpm test` đều xanh. Cần `pnpm build` trước typecheck và test trên worktree mới vì các gói đọc `dist` của nhau. `GET /api/scores/:date` và màn giải thích E3 không đổi (`scores.ts` chỉ đổi nơi import).
