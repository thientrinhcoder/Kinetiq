# Báo cáo luồng `be-metrics-api`

Nhánh `feat/e5-be-metrics-api`, đã merge `feat/e5-metrics` (gồm `be-derived`, migration 0015). Story #83,
phần API của #82 và #95. Manual test: [83-metrics-api.md](../manual-tests/83-metrics-api.md),
[95-baseline-deviation.md](../manual-tests/95-baseline-deviation.md).

## Đã làm

- `GET /api/metrics/catalog`: danh mục 196 mã từ `metricCatalogItems()`, dựng và kiểm một lần khi khởi động.
  Giao diện và trợ lý đọc cùng bảng `METRIC_CATALOG`.
- `GET /api/metrics/:screen?date=` cho sáu màn. Mọi mã của màn có mặt kèm `status`, dựng bằng
  `buildScreenMetrics`/`buildScreenSeries`, kiểm bằng `METRIC_SCREEN_RESPONSE_SCHEMAS` trước khi trả.
  - `unsupported`: mã Garmin chưa từng có giá trị với người đã có dữ liệu (một truy vấn `bool_or` mỗi bảng).
  - `no_data`: có lịch sử nhưng ngày trống, mã không có cột lưu, hoặc người chưa có dữ liệu.
  - Mã tự tính (nguồn T) không bao giờ bị ép `unsupported`.
- Hồi phục:
  - Dải nền HRV, nhịp nghỉ, nhịp thở (`baselineBands`, cùng dải trong `baseline` của `hrv.night_avg`, `hr.resting`).
  - Lịch sử cảnh báo 90 ngày từ `baselineDeviation` (`alertHistory`), câu theo mẫu #94.
  - Nhịp tim bất thường của ngày.
- Strain: Strain ngày và từng buổi, mục tiêu, vùng nhịp tim, chuỗi nhịp tim. `load.chronic`, `load.acwr` chỉ
  hiện khi ngày xem ≥ ngày dữ liệu đầu + 27; trước đó là `no_data`. `load.acute` luôn hiện.
- Căng thẳng:
  - Số Garmin và Body Battery.
  - `stressDay`, `energyDay` và 15 mã `stress.self_*`, `energy.self_*` đọc thật từ `derived_days`
    (`readDerivedDays`) qua RLS và lọc `user_id`.
  - Mỗi (ngày, loại) lấy phiên bản công thức hiện hành, không có thì phiên bản mới nhất.
  - `{...summary, calibration, series}` được parse bằng `StressDaySchema`/`EnergyDaySchema`. Dòng hỏng bị bỏ
    và ghi log không kèm số đo; khi đó ngày đó là `no_data`, không phải 500.
  - Số trong `metrics` làm tròn theo danh mục.
- `GET /api/metrics/trend?metric=&range=&end=`:
  - Một truy vấn tổng hợp theo ngày (`generate_series` nối trái nguồn), ngày thiếu là `null`.
  - Nguồn gồm cột bảng, điểm đã lưu (chọn phiên bản như `GET /api/scores`), giờ ngủ, và `derived_days` (chỉ đọc
    trường số của `summary`, không đọc chuỗi trong ngày).
  - `baseline` cho `hrv.night_avg`, `hr.resting`, `sleep.resp_avg`; lớp `cycle` khi có `cycle_days`; cùng cổng
    28 ngày cho tải mãn tính.
  - Lúc khởi động, service kiểm rằng mọi mã có `trend: true` đều có nguồn.
- `GET /api/activities/:id`:
  - Join `activities` với `activity_details`; ngày sinh lý theo `sleep_end` của giấc chính (không có thì 04:00).
  - Chỉ số buổi tập theo luật trạng thái trên; `workout.strain`, `muscular_load` lấy từ điểm Strain; `rpe` thô chia 10.
  - `splitSummaries` lấy từ bản thô, bỏ `INTERVAL_ACTIVE`, mỗi dòng qua `ActivitySplitSummarySchema`.
  - Kèm vùng nhịp tim và công suất, `bestSplits`, `strengthSets`; `planSteps: []`; `route` luôn `unsupported`.
  - Mã không tồn tại, sai dạng hoặc của người khác đều trả cùng 404 `Không tìm thấy hoạt động này.`
- Lỗi đầu vào:
  - `date`/`end` sai dạng hoặc ở tương lai trả 400 tiếng Việt, dùng lại câu của `TodayDatePipe`/`ScoreDatePipe`.
  - Màn lạ, `metric` ngoài danh mục hoặc không có xu hướng, `range` khác 7/30/90 đều trả 400 tiếng Việt.
- OpenAPI: thêm 4 route vào `openapi-document.ts`, sinh lại `apps/api/openapi.json`.
- `isolation-check`: thêm target `metricScreen` (gọi đủ sáu màn với ngày B có dữ liệu), `trend` và `activity`
  (mã hoạt động của B phải 404).
- Test: tệp `it.todo` tiếng Việt cho mọi tệp mới và các route.

## Tệp chính

- `apps/api/src/metrics/`
  - `metrics.{controller,service,module}.ts`, `metric-query.pipes.ts`
  - `screen-context.ts`, `screen-reads.ts`, `screen-helpers.ts`, `metric-columns.ts`
  - `build-sleep-recovery.ts`, `build-strain-stress.ts`, `build-fitness-body.ts`, `build-trend.ts`
  - `recovery-baselines.ts`, `derived-days.ts`
- `apps/api/src/activities/`: `activities.{controller,service,module}.ts`, `build-activity-detail.ts`
- `apps/api/src/app.module.ts`, `apps/api/src/openapi/openapi-document.ts`, `apps/api/openapi.json`
- `apps/api/src/scripts/isolation-{check,rules,fixtures}.ts`

## Hợp đồng thêm vào (chỉ thêm, không đổi trường cũ)

- `packages/contracts/src/today.ts`: `RecommendationAlertSchema` thêm `signCount` **tuỳ chọn**, số nguyên 2–4,
  theo yêu cầu của phiên điều phối.
  - Màn Hồi phục điền trường này cho cảnh báo `illness`.
  - Câu khi ngày xem là hôm nay: `Hôm nay có {n} chỉ số cùng lệch khỏi mức nền. Nên ưu tiên nghỉ ngơi.`
  - Câu cho ngày khác: `Ngày 09/12 có {n} chỉ số cùng lệch khỏi mức nền.`
  - Fixture E4 vẫn parse.
- `packages/contracts/src/metrics.ts`:
  - `TREND_BASELINE_KEYS` thêm `"stress.self_avg": "stress"` (chỉ thêm khoá); kiểu giá trị mở rộng thành
    `keyof RecoveryBaselineBands | "stress"`, thêm kiểu `TrendBaselineSource`. `trendHasBaseline` giữ nguyên
    nên API và web (`isTrendLearning`) cùng coi Căng thẳng là mã có nền.
  - `RecoveryBaselineBandsSchema`: `{hrv, restingHr, respiration}`, mỗi dải `MetricBaseline | null`.
  - `BaselineAlertEventSchema`: `RecommendationAlert` kèm `date`, `title`, `message`.
  - `BaselineAlertHistorySchema`: `{from, to, note, events}`, sự kiện mới nhất trước, `from ≤ to`.
  - `RecoveryScreenResponseSchema` thêm `baselineBands`, `alertHistory` **tuỳ chọn**.
- Không thêm migration. Không thêm dependency.

## Kiểm tra (12/12/2026)

- Chạy thật trên `kinetiq_e5_api`. Ba người dùng:
  - A: seed 90 ngày.
  - B: chỉ Cirqa, đồng bộ từ garmin-fake.
  - C: key đủ, đồng bộ từ garmin-fake.
  - Sau đó chạy `scores:recompute` và `derived:recompute` cho cả ba.
- Gọi mọi route bằng curl với cookie trong thư mục tạm quyền 600: 21/21 ca của #83 và 8/8 ca của #95 ĐẠT.
- p95 lớn nhất là 178,8 ms (màn Hồi phục, 10 luồng); các route khác dưới 60 ms. `EXPLAIN ANALYZE` truy vấn xu
  hướng chạy dưới 1 ms và dùng `*_natural_key (user_id, …)`, nên không cần index mới.
- `isolation:check`: `76 route, 180 lượt kiểm: 180 đạt, 0 trượt`.
- Trước khi áp 0015 và trước khi sửa dữ liệu ở MT-95-03/04, đã sao lưu bằng `pg_dump` (tệp trong thư mục tạm). Dữ
  liệu đã khôi phục sau đó.
- Cổng chất lượng: xem mục cuối.

## Bổ sung: dải nền Căng thẳng trên xu hướng

Theo phiên điều phối, sau khi merge lại `feat/e5-metrics`:

- `GET /api/metrics/trend?metric=stress.self_avg` trả `baseline` từ `stressBaselines(days, end)` của
  `@kinetiq/scoring` (nền 28 ngày §2.2, không gồm `end`), trên các ngày Căng thẳng ở `derived_days` của chính
  người gọi (`apps/api/src/metrics/stress-baseline.ts`).
- Quy ước dải, thống nhất với dải HRV, nhịp nghỉ, nhịp thở của `recovery-baselines.ts` (hàm `band` của
  `baseline-deviation.ts`): `mean` = μ, `sd` = σ, `low` = μ − σ, `high` = μ + σ, làm tròn 2 chữ số; nền
  `learning` thì `baseline: null`. (HRV tính trên ln nên dải của HRV không đối xứng; Căng thẳng tính trực tiếp
  nên đối xứng.)
- Đọc qua `readStressSummaries` (cùng RLS, cùng luật chọn phiên bản với `readDerivedDays`) chỉ lấy
  `summary.avg` và `summary.durations`. Lý do lệch so với gợi ý dùng `readDerivedDays`: parse đủ `StressDay`
  (chuỗi ~730 điểm mỗi ngày) cho 28 ngày đẩy p95 trend Căng thẳng 90 ngày lên 108,7 ms; đọc tóm tắt đưa về
  16,2 ms. `stressBaselines` không đọc chuỗi khi tính nền.
- Chạy thật (MT-83-22, MT-83-23): C 14/11 có dải 28,55–53,38; 22/10 còn `learning` (`null`), 23/10 có dải.
- Sự cố môi trường: tệp mật khẩu tạm cũ ở `scratchpad/mt/` đã bị một phiên khác ghi đè (trùng đường dẫn),
  nên không đăng nhập lại được người A; không đổi gì ở tài khoản A. Lượt này chạy bằng phiên của C trong thư
  mục riêng `scratchpad/api-mt/`.

## Lệch so với plan và lý do

1. Không có cột lưu nên luôn `no_data`: `sleep.breathing_disruption`, `nap.sessions`, `body.weight_goal`,
   `workout.plan_steps`. Gói Personal chưa kéo `activity-workouts`, nên `planSteps: []`.
2. VO2 max, tuổi thể lực và cân nặng trên màn hiện **lần đo mới nhất không sau ngày xem**, vì đây là số đo thưa.
   Xu hướng của chúng vẫn theo ngày, ngày không đo là `null`.
3. `splitSummaries` đọc từ bản thô (`raw_payloads`) vì dòng split đã chuẩn hoá thiếu `noOfSplits`,
   `movingDuration`, `maxSpeed`, `elevationLoss`.
   - Thứ tự như bộ chuẩn hoá: bản `activity-detail` nếu danh sách khác rỗng, không thì phần tử cùng
     `activityId` trong `activities-search`.
   - Không có bản thô (dữ liệu seed) thì trả danh sách rỗng.
4. `illness` bật theo luật sẵn có (≥ 2 dấu hiệu trong cùng một ngày). "Không cảnh báo từ một đêm" áp cho ba
   luật chuỗi; ca MT-95-03 xác nhận điều này.
5. Màn Hồi phục tính lại lịch sử 90 ngày mỗi request. Vẫn dưới ngân sách 500 ms, nên chưa thêm cache.
6. Phiên điều phối yêu cầu nối `derived_days` sau khi merge. Phần này đã làm trong luồng này, thay cho `TODO`
   ban đầu.

## Câu hỏi còn mở

- Mã tự tính khi người dùng không bao giờ có mẫu nhịp tim (ví dụ chỉ nhập tay) hiện là `no_data`, không phải
  `unsupported`, theo quy tắc "mã T không bị ép". PO có muốn đổi thành `unsupported` không?
- `displayUrl` trong log của `isolation-check` che `metric`/`range` thành `<B>`. Chỉ ảnh hưởng hiển thị, không
  ảnh hưởng phán định.

## Cổng chất lượng

Chạy theo thứ tự ở gốc worktree sau khi merge:

- `pnpm install --frozen-lockfile`
- `pnpm build`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm --filter @kinetiq/db rls:check`

Kết quả ghi ở tin nhắn trả về của luồng.
