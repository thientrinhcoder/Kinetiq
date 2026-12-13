---
phase: 0
title: "Hợp đồng, chốt PO, catalog"
status: completed
priority: P1
effort: "điều phối + 1 luồng contracts"
dependencies: []
---

# Phase 0: Hợp đồng, chốt PO, catalog

## Chốt PO (duyệt plan là chốt)

### #89 Đường chạy GPS

Không vẽ đường chạy ở E5. Không gọi `download-service` (tệp FIT), không lưu `start_lat`, `start_lon`,
`end_lat`, `end_lon`, `location`. Màn chi tiết hoạt động có ô `Đường chạy` với chữ `Chưa hỗ trợ bản đồ`.
Nếu sau này vẽ: server đổi toạ độ thành `path` SVG tương đối, không bản đồ nền bên thứ ba. AC "toạ độ
không rời máy chủ" đạt vì hệ thống không có toạ độ; QA kiểm không request nào chứa `lat`, `lon`.

### #94 Lời văn cảnh báo lệch nền (Spec §9)

Chỉ mô tả số đo so với nền của chính người dùng, không nêu tên bệnh, không chẩn đoán, không khuyên đi
khám ở E5. Mẫu cố định:

| Mã | Tiêu đề | Câu mô tả |
|---|---|---|
| `hrv_low_streak` | `HRV thấp hơn mức nền` | `HRV của bạn thấp hơn mức nền 3 ngày liên tiếp ({ngày đầu}–{ngày cuối}).` |
| `rhr_high_streak` | `Nhịp tim nghỉ cao hơn mức nền` | `Nhịp tim nghỉ cao hơn mức nền {+n bpm} trong 3 ngày liên tiếp.` |
| `resp_high` | `Nhịp thở khi ngủ cao hơn mức nền` | `Nhịp thở khi ngủ cao hơn mức nền 2 đêm liên tiếp.` |
| `illness` | `Nhiều chỉ số cùng lệch nền` | `Hôm nay có {n} chỉ số cùng lệch khỏi mức nền. Nên ưu tiên nghỉ ngơi.` |

Câu chung dưới thẻ: `Đây là so sánh với mức nền của bạn, không phải chẩn đoán.` Không có cảnh báo từ
dữ liệu một đêm (chuỗi theo §9). `temp_high` không làm (không có nhiệt độ da).

### #222 Công thức Căng thẳng (Spec §16)

Duyệt §16 nguyên văn, tham số v1.1.0 (`0,04`, `0,26`, ngưỡng vận động `0,30`, bỏ 30 phút sau hoạt
động). Nhãn bắt buộc dưới mọi số Căng thẳng: `Ước tính từ nhịp tim`. Câu giải thích:
`Căng thẳng ở đây là mức nhịp tim cao hơn nhịp nghỉ của bạn khi không tập luyện. Đây không phải đo cảm
xúc.` Bốn dải: `Nghỉ` 0–25, `Thấp` 26–50, `Vừa` 51–75, `Cao` 76–100; thêm `Vận động` và `Không đo` với
màu khác bốn dải. Phủ dưới 60% giờ thức: `Thiếu dữ liệu đeo`.

### #230 Công thức Năng lượng (Spec §17)

Duyệt §17 nguyên văn. Tên hiển thị `Năng lượng`. Nhãn bốn dải: `Dồi dào` 76–100, `Ổn` 51–75,
`Đang cạn` 26–50, `Cần nghỉ` 5–25. Ba ngày đầu và sau khi đặt lại: `Đang hiệu chỉnh`. Số liệu mới tới
lần đồng bộ gần nhất: `Cập nhật lúc 14:02`. Body Battery của Garmin hiện phụ với nhãn
`Body Battery (Garmin)`.

### #103 Chu kỳ kinh nguyệt và thai kỳ

E5 chỉ hiển thị lớp giai đoạn chu kỳ trên biểu đồ xu hướng (#104), chỉ khi tài khoản có dữ liệu
`menstrual-*`. Không tắt cảnh báo lệch nền hay Strain mục tiêu theo chu kỳ hoặc thai kỳ: quy tắc này
ghi "chờ người có chuyên môn y tế duyệt", làm cùng F6.3. Tài khoản hiện trả 204, nên #104 kiểm bằng
fixture.

- [x] Ghi năm quyết định trên vào `reports/po-decisions.md` và bình luận vào issue khi chủ dự án cho
      phép đăng (đã ghi tệp; bình luận issue chưa đăng, chờ chủ dự án)

## Luồng `contracts` (một agent, trên nhánh `feat/e5-metrics`)

Tạo hợp đồng zod trong `packages/contracts/src/`, xuất qua `index.ts`, fixture trong `fixtures/`:

- `metric-catalog.ts` (#82): `MetricCodeSchema` (enum mã ổn định, ví dụ `sleep.asleep`, `sleep.deep`,
  `recovery.hrv_night`, `recovery.rhr`, `recovery.resp_sleep`, `recovery.spo2_sleep`,
  `recovery.skin_temp`, `energy.vendor_max`, `stress.vendor_avg`, `stress.self_avg`, `energy.self_wake`,
  `strain.day`, `load.acwr`, `fitness.vo2max`, `fitness.vendor_age`, `fitness.endurance_score`,
  `fitness.hill_score`, `fitness.race_prediction`, `fitness.training_readiness`, `activity_day.steps`,
  `activity_day.floors_up`, `activity_day.kcal_total`, `body.weight`, `body.fat_pct`, `cycle.phase`, …
  phủ danh mục dữ liệu mục 3–9), `METRIC_CATALOG: Record<MetricCode, {nameVi, unit, source: "G"|"T"|"N",
  screen, support: "supported"|"unsupported", format, trend: boolean}>`. Trường danh mục §11 ghi
  `unsupported`.
- `metrics.ts`: `MetricValueSchema` (`{code, value: number|null, status: "ok"|"no_data"|"unsupported",
  baseline?: {mean, sd}|null}`), `MetricScreenSchema` (enum `sleep|strain|recovery|stress|fitness|body`),
  một schema phản hồi cho mỗi màn (`SleepScreenResponse`, …), `TrendRangeSchema` (`7|30|90`),
  `TrendResponseSchema` (`{metric, range, end, points: [{date, value|null}], baseline: {mean, sd}|null,
  cycle?: [{start, end, phase}]}`), `IntradaySeriesSchema` (`[[phút từ 00:00, giá trị|null], …]`).
- `activity-detail.ts`: `ActivityDetailSchema` (tóm tắt, `laps[]`, `hrZones[5]`, `strengthSets[]`,
  `route: {status: "unsupported"}`).
- `derived.ts`: `StressDaySchema` (`avg`, `max`, `sleepAvg`, `durations` theo `rest|low|medium|high|
  activity|unmeasured` tính giây, `coverage`, `calibration`, `series`), `EnergyDaySchema` (`atWake`,
  `atBed`, `min`, `charged`, `drained`, `band`, `calibration`, `series`, `updatedAt`).
- `today.ts`: **thêm** trường tuỳ chọn `energy: {atWake, current, band, updatedAt}|null` và
  `stressYesterday: {avg, band}|null`; không đổi trường cũ.
- Fixture cho mỗi schema, gồm ca `no_data`, `unsupported`, `learning`, tài khoản chỉ Cirqa.
- `apps/web/src/lib/api/endpoints.ts`: thêm `metricsCatalog`, `metricsScreen(screen)`,
  `metricsTrend`, `activityDetail(id)`; `lib/data-source` thêm phương thức mock đọc fixture.
- Test case `it.todo` tiếng Việt cho từng schema.

- [x] Hợp đồng, fixture, endpoint web, `pnpm lint typecheck test build` xanh
- [x] Phiên điều phối đọc lại hợp đồng với §16, §17, danh mục dữ liệu trước khi mở đợt 1
- [x] `manual-tests/82-metric-catalog.md`

## Rủi ro

Mã chỉ số sai hoặc thiếu làm các luồng sau phải đổi hợp đồng. Phiên điều phối đối chiếu từng mã với
danh mục dữ liệu mục 3–9 và §11.
