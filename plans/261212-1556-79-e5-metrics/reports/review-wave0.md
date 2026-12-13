# Review đợt 0 E5: hợp đồng, fixture, web data-source

Phạm vi: `git diff 863b1ea..feat/e5-metrics -- packages apps` (29 tệp, +2601/−2). Review chỉ đọc, không sửa mã.

Đã chạy: `packages/contracts` test, typecheck và lint đều xanh (18 test qua, 198 `it.todo`). `apps/web` typecheck
xanh, `src/lib` có 29 test qua và 811 todo. Ngoài ra đã chạy các probe đối kháng từ scratchpad với schema thật và
đối chiếu với dữ liệu Garmin spike trong `data/spike/owner` (chỉ đọc kiểu và mốc thời gian, không chép giá trị cá nhân).

## Chặn

### C1. Năng lượng có ba định nghĩa cửa sổ, ba luồng sẽ tính ra ba số khác nhau

- `packages/contracts/src/derived.ts:128` và `:141`: `EnergyDay` là "một ngày sinh lý", còn `charged` là "tổng ΔE
  dương trong ngày sinh lý". Theo Spec §2.1, ngày sinh lý D chạy từ lúc dậy ngày D tới lúc dậy ngày D+1. Như vậy
  nó gồm giấc ngủ đêm D và không gồm đêm trước.
- `packages/contracts/src/fixtures/derived.ts:108-135`: fixture theo test vector §17.3 lại bắt đầu chuỗi từ phút
  `-60` (giấc ngủ đêm trước) và đặt `charged: 65.1`, tức là có tính 63,9 điểm nạp của đêm trước khi dậy D.
- `packages/contracts/src/today.ts:196`: `TodayEnergy.charged` là "từ lúc dậy tới `updatedAt`". Fixture
  `todayEnergyFixture` có `charged: 0` cho cùng ngày mà màn Stress hiện `energy.self_charged` = 65,1.
- Kịch bản lỗi: worker tính `energy.self_charged` theo §2.1 ra khoảng 1,2 cộng phần nạp đêm D. API Hôm nay tính
  từ lúc dậy ra 0. Fixture và test vector ra 65,1. Cùng nhãn `Năng lượng nạp`, ba màn hiện ba số, và test của
  worker theo §17.3 không thể khớp schema mô tả.
- Cách sửa: chốt một cửa sổ cho Năng lượng, ví dụ "từ `sleep.start` đêm trước tới `sleep.start` đêm D" như test
  vector ngầm dùng. Ghi rõ cửa sổ đó vào JSDoc của `EnergyDay` và `TodayEnergy`. Nếu Hôm nay cần số "từ lúc dậy"
  thì đặt tên riêng, ví dụ `chargedSinceWake`.

### C2. Một chuỗi Garmin lệch làm cả màn trả 500

- `packages/contracts/src/metric-catalog.ts:394-396`: `IntradaySeriesSchema` đòi phút là số nguyên trong
  `[-1440, 2880]` và tăng ngặt. `metrics.ts:142-144` cùng `coverage()` buộc mọi chuỗi nằm trong phản hồi màn.
  API kiểm lại đầu ra bằng `.parse` (mẫu ở `apps/api/src/today/build-today-summary.ts:91`), nên chỉ một chuỗi lỗi
  cũng thành 500 cho toàn màn.
- Bằng chứng từ dữ liệu thật trong `data/spike/owner`:
  - `body-battery`: ngày 2026-10-27 và 2026-11-10 có timestamp trùng và không theo thứ tự; ngày 2026-10-18 có một
    mốc không tròn phút.
  - `hrv-daily`: cả 77/77 `readingTimeGMT` đều có giây, ví dụ `16:55:15`.
- Kịch bản lỗi: API đổi ms sang phút theo cách thẳng thắn nhất là `(ts − 00:00) / 60000`. Mọi điểm HRV thành số
  lẻ, nên `hrv.night_series` bị từ chối và màn Hồi phục trả 500 mọi ngày. Body Battery trùng mốc thì màn Stress
  của ngày đó trả 500, kéo theo mất mọi số Căng thẳng và Năng lượng dù chúng đúng.
- Cách sửa:
  - Đưa vào phần chính của `@kinetiq/contracts` (không để trong `fixtures`) một hàm chuẩn hoá chuỗi: làm tròn về
    phút, sắp tăng, bỏ trùng (giữ điểm sau), cắt ngoài biên.
  - Chuyển `screenMetrics` và `screenSeries` (`fixtures/metrics.ts:48-67`) thành builder dùng chung cho API, kèm
    luật: giá trị không hữu hạn (`NaN`, `Infinity`, ví dụ chia cho 0 khi tính `sleep.stage_pct`) hoặc `text`
    rỗng thì thành `no_data`.
  - Ghi rõ API phải hạ chuỗi lỗi thành `no_data` thay vì ném lỗi.
- Trả lời câu hỏi về `superRefine` coverage: nếu API dựng `metrics` bằng cách lặp `scalarMetricsForScreen`, mã
  chưa có nguồn sẽ là `no_data` và không gây 500. Rủi ro 500 thật nằm ở dữ liệu (chuỗi, `NaN`, chuỗi rỗng),
  không nằm ở việc mã thiếu nguồn. Hiện builder chỉ có trong fixture, nên mỗi luồng API dễ tự viết lại và bỏ sót.

## Nên sửa

### S1. `TrendResponseSchema.safeParse` ném `RangeError` thay vì trả lỗi

- Vị trí: `packages/contracts/src/metrics.ts:329` và `:350`.
- Khi `end` sai dạng (probe dùng `"2026-13-45"`) mà `points.length === range`, `superRefine` vẫn chạy.
  `addDays` gọi `new Date(NaN).toISOString()` và ném `RangeError: Invalid time value`. Probe xác nhận lỗi này
  thoát ra khỏi `safeParse`.
- Kịch bản lỗi: API hoặc proxy trả `end` hỏng. `apps/web/src/lib/api/client.ts:130` gọi
  `endpoint.response.safeParse`, lỗi thoát ra không phải `ApiClientError`, làm hỏng bất biến "lỗi luôn là
  `ApiClientError`" của `DataSource`. Màn xu hướng rơi vào error boundary chung thay vì thông báo lỗi hợp đồng.
- Cách sửa: trong `superRefine`, thoát sớm nếu `!LocalDateSchema.safeParse(t.end).success`. Cách khác là để
  `addDays` trả `null` khi gặp ngày không hợp lệ.

### S2. `ActivityLap` mô tả sai dữ liệu Garmin

- Vị trí: `packages/contracts/src/activity-detail.ts:9-29` và `:85-87`.
- Hợp đồng nói các đoạn "sắp theo thứ tự trong buổi" và `index` chạy liên tiếp từ 1. Thực tế `splitSummaries`
  của `activities-search` và `activity-detail` là **tổng theo loại đoạn**, mỗi loại một dòng:
  - `INTERVAL_ACTIVE` với `noOfSplits: 1` bằng toàn bộ buổi;
  - `RWD_RUN` gộp 26 đoạn, `RWD_WALK` gộp 50 đoạn, `RWD_STAND` gộp 30 đoạn;
  - thứ tự các dòng tuỳ ý, có buổi `RWD_STAND` đứng đầu.
- Kịch bản lỗi: giao diện vẽ bảng "Các đoạn" 1, 2, 3 như lap theo thời gian, trong đó có một dòng trùng tổng buổi.
  Schema không có trường `noOfSplits`, nên người dùng không biết "Chạy 15 phút" là 26 đoạn gộp lại.
- Cách sửa:
  - Đổi thành `splitsByType: [{ type, count, durationMin, … }]`.
  - Bỏ ràng buộc `index`.
  - Loại `INTERVAL_ACTIVE` hoặc gắn cờ cho nó là dòng tổng.

### S3. Hiệu chỉnh Năng lượng lệch một ngày so với Spec

- Vị trí: `packages/contracts/src/derived.ts:118`.
- Code coi `ready ⇔ daysCollected >= 3`. Spec §17.1 và PO #230 nói "Ba ngày đầu gắn nhãn Đang hiệu chỉnh".
  Fixture dùng `daysCollected` làm số thứ tự ngày ("ngày thứ hai" là `2/3` ở `fixtures/derived.ts:140-151`,
  `1/3` ở Hôm nay). Như vậy ngày thứ ba có `3/3` và thành `ready`, còn Spec đòi ngày thứ ba vẫn
  `Đang hiệu chỉnh`.
- Test todo `derived.test.ts` ghi "ready từ ngày thứ 3", nên cũng lệch Spec.
- Cách sửa: định nghĩa `daysCollected` là số ngày **đã xong**, hoặc đổi điều kiện thành `> 3`. Ghi lựa chọn vào
  JSDoc.

### S4. `MetricValue` nhận nhiều dạng dữ liệu sai

- Vị trí: `packages/contracts/src/metrics.ts:53-70`. Probe xác nhận cả ba ca dưới đây đều qua schema:
  - `{ code: "hr.resting", status: "ok", value: null, range: {…} }` qua. Mọi mã số học đều được `ok` mà
    `value` là `null`, chỉ cần có `range`. Giao diện thẻ "Nhịp tim nghỉ" sẽ định dạng `null`. Nên chỉ cho
    `range` với danh sách mã khoảng: `sleep.vendor_bedtime_window`, `circadian.optimal_window`,
    `hrv.vendor_baseline`, `strain.target`. Cách gọn là thêm cờ `range: true` vào `MetricDefinition`.
  - `text` qua trên mã không phải `label`.
  - Mã `supported` mang `status: "unsupported"` cũng qua, ví dụ `hr.resting`. Báo cáo contracts
    (`contracts-report.md:40`) lại nói "Mã supported được ok hoặc no_data". Cần chốt một bên: chặn trong schema,
    hoặc sửa tài liệu nếu muốn cho phép "thiết bị này không có", ví dụ Cirqa không đo SpO2. Vấn đề tương tự có ở
    `MetricSeries` (`:82`) và ở `TrendResponse.status` (`:338`).

### S5. Chuỗi Căng thẳng và Năng lượng không bị chặn dải

- Vị trí: `packages/contracts/src/derived.ts:80` và `:148`.
- Hai chuỗi dùng `IntradaySeriesSchema` với giá trị `z.number()` không giới hạn. Probe xác nhận S(t) = 250,
  S(t) = −9 và E(t) = 0 hoặc 140 đều qua, trong khi trường tổng hợp đã bị chặn 0–100 và 5–100. Lỗi clamp ở worker
  sẽ đi thẳng ra biểu đồ.
- `EnergyDay.gaps` ghi "chỉ dùng loại `unmeasured`" nhưng schema vẫn nhận `activity` và `sleep`.
- Cách sửa: dùng một biến thể chuỗi có tham số dải giá trị, và refine `kind === "unmeasured"` cho `EnergyDay.gaps`.

### S6. Mốc `clock` không nói tính theo đêm nào

- Fixture Giấc ngủ (`fixtures/metrics.ts:83-84`, `:110-111`) trộn hai khung:
  - `sleep.start: -30` là đêm trước;
  - `sleep.bedtime_recommended: 1350` và `sleep.vendor_bedtime_window: 1320–1380` là đêm nay;
  - `circadian.optimal_window: 1335–1815` là đêm nay sang sáng mai.
- Garmin `sleep-daily` trả `optimalSleepWindowStartMins` âm theo đêm vừa ngủ (spike có `-10…430`, `-60…380`),
  còn `recommendedBedtimeStartMins` là `1370…1410` theo đêm tới.
- Kịch bản lỗi: API truyền nguyên số Garmin `-10…430`. Giao diện dựng theo fixture lại hiểu khung tối ưu là "tối
  nay 22:15", nên vẽ sai vị trí trên trục.
- Cách sửa: thêm vào JSDoc từng mã `clock` câu "theo đêm trước ngày đang xem" hoặc "theo đêm của ngày đang xem",
  rồi sửa fixture cho khớp Garmin.

### S7. Fixture Căng thẳng tự mâu thuẫn

- Vị trí: `packages/contracts/src/fixtures/derived.ts:30-54`.
- `stressAt` chỉ cho giá trị 16–52, nên chuỗi không có điểm nào thuộc dải `high` và gần như không có `medium`.
  Thế nhưng tổng hợp lại ghi `max: 71.4`, `high: 1_200` giây (20 phút Cao) và `medium: 6_480` giây.
- `unmeasured: 7_080` giây (118 phút) nhưng chuỗi không có khoảng `null` nào ngoài vận động, và `gaps` không có
  khoảng `unmeasured` nào.
- Kịch bản lỗi: nhóm giao diện kiểm chú giải dải và thanh thời gian theo dải bằng fixture này sẽ thấy số không
  khớp đường vẽ, rồi sửa nhầm code đúng.
- Cách sửa: sinh tổng hợp từ chính chuỗi, hoặc thêm đoạn chuỗi có S > 75 và một khoảng `unmeasured` cho khớp.

### S8. Chưa có test hành vi cho schema mới

- Toàn bộ test mới là `it.todo`. Bảo đảm duy nhất là fixture parse khi import, tức chỉ có ca hợp lệ.
- Không test nào chứng minh schema **từ chối** dữ liệu sai. Các lỗ ở S1, S4, S5 đều lọt qua.
- Với hợp đồng mà ba luồng song song sắp dựa vào, nên biến ít nhất các ca "lỗi" và "biên" của `metrics.test.ts`
  và `derived.test.ts` thành test thật trước khi mở đợt 1.

## Nhỏ

1. **Mock trả trend đang học cho kịch bản `ready`.** `trendRecoveryLearning90Fixture` nằm trong `trendFixtures`
   chung (`fixtures/metrics.ts:633`). `mockTrend` (`apps/web/src/lib/data-source/mock.ts:318-319`) vì vậy trả 85
   ngày `null` và `baseline: null` cho `recovery.score` 90 ngày ở kịch bản `ready`, trong khi màn đang ở
   `calibration: full`. Chỉ nên giữ fixture này trong `SCENARIO_TREND_FIXTURES.learning`.
2. **Mock bỏ qua `date`.** `getMetricsScreen` (`mock.ts:492`) luôn trả ngày `2026-12-01`. Khi chuyển sang ngày
   khác, phản hồi có `date` khác ngày được hỏi. Giao diện cần kiểm lệch ngày sẽ không bắt được.
3. **Hai đơn vị trong cùng phản hồi.** `StressDurations` tính giây (`derived.ts:31-40`), còn
   `stress.self_duration.*` trong `metrics` của cùng màn tính phút (`metric-catalog.ts:218-223`). Cùng một số có
   hai nguồn và hai đơn vị. Đã đúng chốt của phase-00, nhưng nên ghi rõ "hiển thị lấy từ `metrics`".
4. **Thứ tự mã không được kiểm.** Tài liệu ghi "theo thứ tự danh mục" nhưng `checkMetricCoverage`
   (`metrics.ts:96-114`) không kiểm thứ tự. Giao diện không được dựa vào thứ tự mảng.
5. **`strictObject` chỉ khoá lớp ngoài.** `MetricValue` trong `ActivityDetail.metrics` là `z.object`, nên khoá
   thừa như `lat` bị lọc bỏ trong im lặng, không làm parse hỏng. Probe xác nhận điều này. Không rò dữ liệu, vì API
   trả kết quả đã parse. Tuy vậy test todo "phản hồi chi tiết hoạt động có khoá toạ độ ném contract" chỉ đúng ở
   lớp ngoài.
6. **Lệch phiên bản giữa web và API.** `MetricCodeSchema` là enum đóng và `ActivityDetail` là `strictObject`.
   Nếu API được deploy trước bản web đang cache, web sẽ coi cả màn là `contract` lỗi chỉ vì có thêm một mã mới hoặc
   một trường mới. Chấp nhận được nếu web và API luôn deploy cùng nhau; nên ghi điều đó thành quy ước.
7. **Danh mục thiếu một số khoá mục 3–9 mà không có danh sách loại trừ.** Các khoá vắng:
   `sleep.vendor_score.components`, `sleep.vendor_feedback`, `sleep_need.vendor_adjustments`,
   `env.altitude_level`, `energy.vendor_feedback`, `device.wear_window`, `nutrition.goals`, `sleep.from_device`.
   Hợp đồng cũng không có mã cho Năng lượng hiện tại (`EnergyDay.current`), nên thẻ trên màn Stress phải đọc
   `energyDay`. Nên liệt kê rõ các khoá cố ý bỏ trong `contracts-report.md`.
8. **Thang `workout.rpe` chưa định nghĩa.** Garmin `directWorkoutRpe` thô theo thang 10–100 (spike có `30`),
   `directWorkoutFeel` 0–100. Fixture lại dùng `rpe: 6` (`fixtures/activity-detail.ts:62`). Cần ghi rõ "API chia
   10" hoặc giữ thang gốc.
9. **Còn thiếu vài ràng buộc chéo:**
   - `ActivityDetail.date` không đối chiếu với `startAt`;
   - `NapSession` không kiểm `endAt > startAt`;
   - `StressDay` không kiểm `max >= avg`;
   - `EnergyDay` cho phép `min` có số khi `current` là `null`.
10. **Lời báo lỗi enum dài.** Lỗi enum của `MetricCodeSchema` liệt kê cả 196 mã. Nếu API trả nguyên `issues` của
    `TrendQuery` cho `metric=foo`, thân lỗi 400 sẽ rất dài. Danh mục vốn công khai nên không phải rò dữ liệu, chỉ
    gây nhiễu.

## Đã kiểm, không có lỗi

- **Dải Căng thẳng và Năng lượng.** `stressBandOf` và `energyBandOf` (`derived.ts:19-25`, `:101-107`) xếp trên số
  đã làm tròn theo §2.5 và đúng biên:
  - Căng thẳng: 25 là `rest`, 26 là `low`, 50 là `low`, 51 là `medium`, 75 là `medium`, 76 là `high`; 25,5 là
    `low`, khớp số hiển thị `26`.
  - Năng lượng: 25 là `depleted`, 26 là `low`, 51 là `good`, 76 là `full`.
  - Dải giá trị Căng thẳng 0–100, Năng lượng 5–100. Ngưỡng phủ 60% đúng §16.2.
- **`TodayResponse` tương thích ngược.** Hai trường mới là `.nullable().optional()`. `todayReadyFixture` cũ vẫn
  parse. `openapi.json` không thêm vào `required`. Schema là `z.object` nên client cũ lọc bỏ khoá lạ. Trong repo
  không có client nào sinh từ OpenAPI.
- **Không import vòng.** Chuỗi import là `today` → `derived` → `metric-catalog`, và `metrics` → `today`, `derived`.
- **Danh mục §11 và toạ độ.** Mã danh mục là khoá object nên không thể trùng. Có 15 trường §11 cộng
  `workout.route` ở `unsupported`, khớp đúng bảng §11. Không có mã hay trường toạ độ nào; `route` chỉ có
  `{ status: "unsupported" }`.
- **Mã lạ.** Mã ngoài danh mục cho `ZodError`; `superRefine` không chạy với mã sai nên không ném lỗi.
- **Hiệu năng không đáng lo.** Đo trên fixture:

  | Phép parse | Thời gian mỗi lần |
  |---|---|
  | Màn Stress đầy đủ (chuỗi 490 điểm) | 0,16 ms |
  | Xu hướng 90 ngày | 0,056 ms |

  `checkMetricCoverage` lọc 196 mã mỗi lần parse, cũng không đáng kể.
- **Web.** Kiểu `metricsScreen` theo từng màn đúng. `type-checks.ts` có `@ts-expect-error` cho màn `activity`.
  `searchParams` bỏ qua `undefined` nên không gửi `end` rỗng. Mock dùng `structuredClone` khi trả dữ liệu.

## Theo dõi plan (phase-00, không sửa plan)

- Đã làm: hợp đồng zod, fixture, endpoint web, data-source api và mock, test todo, `manual-tests/82-metric-catalog.md`.
- Đã xác minh xanh: lint, typecheck và test của contracts; typecheck và test `src/lib` của web; test `openapi`
  của API (chỉ có todo). Chưa chạy `pnpm build`, vì lệnh này ghi ra `dist`.
- Mục "Phiên điều phối đọc lại hợp đồng với §16, §17" có kết quả ở báo cáo này: C1, S3 và S5 cần sửa trước khi mở
  đợt 1.

## Câu hỏi còn mở

1. Cửa sổ của `EnergyDay` (C1): theo ngày sinh lý §2.1, hay từ giờ ngủ tới giờ ngủ như test vector §17.3 ngầm
   dùng? Trong hai cách, cách nào là định nghĩa chuẩn?
2. Mã `supported` có được mang `status: "unsupported"` theo từng thiết bị (S4) không?
3. Web và API có luôn deploy cùng lúc không? Câu trả lời quyết định ghi chú ở mục Nhỏ 6.

Status: DONE_WITH_CONCERNS
Summary: Hợp đồng đợt 0 đúng dải và biên Căng thẳng, Năng lượng, giữ tương thích `TodayResponse`, không có toạ độ,
hiệu năng ổn. Còn hai lỗi chặn: cửa sổ Năng lượng có ba định nghĩa, và chuỗi Garmin thật (Body Battery trùng mốc,
HRV có giây) làm cả màn trả 500. Ngoài ra có 8 mục nên sửa, gồm `safeParse` ném `RangeError` và `ActivityLap` hiểu
sai `splitSummaries`.
Concerns/Blockers: C1, C2 cần chốt trước khi mở đợt 1.
