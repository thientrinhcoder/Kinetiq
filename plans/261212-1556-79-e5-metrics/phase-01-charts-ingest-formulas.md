---
phase: 1
title: "Thiết kế biểu đồ, nạp dữ liệu, công thức"
status: completed
priority: P0
effort: "3 luồng song song"
dependencies: [0]
---

# Phase 1: Thiết kế biểu đồ, nạp dữ liệu, công thức

## `ds-charts` (#106 P0, #84)

Agent `ui-ux-designer`, skill `ak:frontend-design` và `ak:design`. Viết `docs/design/charts.md`: vòng
điểm (đã có `ScoreRing`, chỉ thêm biến thể nhỏ cho thẻ), biểu đồ xu hướng (cột hoặc đường, dải nền cá
nhân μ±σ, điểm hôm nay, ngày thiếu để trống không nối), đường cong trong ngày 24 giờ (trục 00:00–24:00,
khoảng không đeo, khoảng ngủ, màu theo dải), cột giai đoạn ngủ (chạm hiện `Sâu · 1g05p`), thanh vùng
nhịp tim (`Vùng 2 · 32p`), bộ chọn `7 ngày | 30 ngày | 90 ngày`. Mỗi thành phần có biến thể trống, đang
học (`Đang học cơ thể bạn (5/14 ngày)`), thiếu dữ liệu, `Thiết bị không hỗ trợ`. Token màu dùng
`tokens.css` sẵn có (`sleep`, `strain`, `stress`, `recovery-*`); thêm token cho bốn dải Căng thẳng, bốn
dải Năng lượng, `Vận động`, `Không đo` và kiểm tương phản ≥ 3:1 bằng `docs/design/contrast-check.mjs`.
Mô tả cho trình đọc màn hình (tóm tắt bằng lời: `Xu hướng HRV 30 ngày, trung bình 58 ms, hôm nay 62 ms`),
`prefers-reduced-motion`, vùng chạm ≥ 44×44.

`docs/design/metric-dictionary.md` (#84): bảng tên tiếng Việt, đơn vị, định dạng, ví dụ cho từng mã của
`METRIC_CATALOG`; kiểm bằng script so khớp mã (đọc `@kinetiq/contracts`), không chép tay.

- [x] `charts.md`, `metric-dictionary.md`, token mới, báo cáo tương phản
- [x] `manual-tests/106-chart-design.md`, `manual-tests/84-metric-dictionary.md`

## `be-ingest` (#81)

Agent `fullstack-developer`, skill `ak:backend-development` và `ak:databases`. Sao lưu database luồng
trước migration.

- `packages/sources/src/garmin/endpoints.ts`: thêm `daily-stress` (khoảng 7 ngày, chia cửa sổ),
  `body-battery`, `spo2-daily`, `vo2max`, `fitness-age`, `weight`, `menstrual-summary`, `activity-detail`
  (mỗi hoạt động chưa có chi tiết). Đường dẫn lấy từ `tools/garmin-spike/garmin-endpoints.ts`. Không có
  `download-service`.
- `normalize.ts`: thêm trường `daily-summaries` còn thiếu (tầng, quãng đường, calo, mục tiêu bước, stress
  max và thời gian theo mức, Body Battery nạp/tiêu, nước), chuỗi Body Battery, SpO2 ngày, VO2 max, tuổi
  thể lực, cân nặng và thành phần cơ thể, chu kỳ, chi tiết hoạt động (lap/splits, Training Effect, tải,
  công suất, guồng chân, độ cao, bài sức mạnh). Thiếu là `null`, không bao giờ 0. Không lấy toạ độ.
- Migration `0014_metric_detail_tables.sql`: cột mới của `daily_metrics`, bảng `day_series` (chuỗi theo
  ngày `jsonb`, khoá `user_id, source, metric_date, kind`), `activity_details`, `fitness_metrics`,
  `body_measurements`, `cycle_days`; RLS như `0003`; `rls:check` qua; `docs/database-schema.md`.
- `apps/worker/src/sync/normalized-store.ts`: thêm bảng vào `NORMALIZED_TABLES`, `replaceNormalizedRange`;
  script `renormalize` lấp lịch sử từ `raw_payloads`.
- `tools/garmin-fake`: route cho từng endpoint mới, dữ liệu xác định; một tài khoản giả chỉ có Cirqa.
- `packages/db/src/scripts/seed-days.ts`: sinh thêm dữ liệu cho bảng mới (dùng cho đợt 4).
- Fixture chuẩn hoá cho từng trường (AC #81) và test case `it.todo`.

- [x] Endpoint, chuẩn hoá, migration, RLS, worker, fake, seed
- [x] `manual-tests/81-garmin-fields.md` (sync với `garmin-fake`, SQL đối chiếu từng trường, renormalize)

## `be-formulas` (#223, #231 phần hàm thuần, #95 phần tính)

Agent `fullstack-developer`, skill `ak:backend-development`. Chỉ trong `packages/scoring`:

- `stress/stress.ts`: `stressSeries(input)` theo §16.1 (trung vị 5 mẫu, loại giấc ngủ, hoạt động và 30
  phút sau, `x ≥ 0,30` là vận động), `stressDay()` theo §16.2 (avg, max trượt 30 phút, thời gian theo dải
  + vận động + không đo, `sleepAvg`, độ phủ < 60% thì cờ `low_wear`, `μ_rhr` thiếu dùng `hr_rest_used` và
  cờ `provisional`).
- `energy/energy.ts`: `energySeries(input, startE)` theo §17.1 (bước 2 phút, nạp ngủ theo R, nghỉ ≥ 20 phút,
  rút theo S và x, không có mẫu −2/giờ và cờ ước tính, clamp 5–100, thiếu > 24 giờ đặt lại 50),
  `energyDay()` theo §17.2, `calibration` ba ngày đầu.
- `baseline-deviation.ts`: dải nền μ±σ theo ngày cho HRV, nhịp nghỉ, nhịp thở (dùng `computeBaseline`),
  lịch sử cảnh báo 90 ngày dùng `alerts.ts`.
- Tham số vào `params/v1.ts` (không đổi giá trị đã có). Script `stress-energy:demo` chạy đúng test vector
  §17.3 (S 10, 66, vận động; Năng lượng 94 → 29, charged 65,1, drained 66,0, min 27,9) và in ĐẠT/LỆCH.
- Test case `it.todo` cho mọi hàm (ca thường, biên: S đúng 25 và 26, x đúng 0,30, mẫu ở phút thứ 30 sau
  hoạt động, độ phủ đúng 60%, khoảng trống đúng 24 giờ).

- [x] Hàm thuần, tham số, demo in ĐẠT cho mọi vector
- [x] `manual-tests/223-stress-formula.md`, `manual-tests/231-energy-formula.md`

## Cổng chất lượng của đợt

Merge ba nhánh vào `feat/e5-metrics`, chạy bốn lệnh và `rls:check`; `code-reviewer` đọc diff (chú ý: số
0 thay cho null, toạ độ lọt vào chuẩn hoá, công thức lệch đặc tả).
