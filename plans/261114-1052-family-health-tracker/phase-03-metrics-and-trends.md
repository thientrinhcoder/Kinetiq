---
title: "Phase 3: Chỉ số chi tiết và xu hướng"
status: todo
priority: P1
effort: "3w"
dependencies: [2]
---

# Phase 3: Chỉ số chi tiết và xu hướng

## Overview

Đưa toàn bộ trường nguồn Garmin trong danh mục dữ liệu vào app và dựng tab "Chỉ số" với các màn
Giấc ngủ, Strain và hoạt động, Hồi phục, Stress và năng lượng, Thể lực, kèm xu hướng 7/30/90 ngày.

Liên kết: [báo cáo brainstorm](../reports/brainstorm-261114-1705-family-health-tracker.md) mục 4.2
và 4.6, [kết quả spike](./reports/garmin-field-matrix.md).

## Requirements

- [ ] Mọi trường nguồn G mà giai đoạn 1 xác nhận lấy được đều được chuẩn hoá và lưu.
- [ ] Trường mà thiết bị không đo hiển thị "Thiết bị không hỗ trợ", không ẩn.
- [ ] Màn Giấc ngủ: biểu đồ giai đoạn, nhu cầu, nợ ngủ, hiệu suất, hiệu quả, độ đều, ngủ trưa, nhịp thở, SpO2, giờ ngủ khuyến nghị.
- [ ] Màn Strain: strain ngày và từng buổi, vùng nhịp tim, strain mục tiêu, tỷ lệ tải 7/28 ngày, danh sách và chi tiết hoạt động (lap, GPS, công suất, bài sức mạnh).
- [ ] Màn Hồi phục: HRV, nhịp tim nghỉ, nhịp thở, nhiệt độ da so với nền, Body Battery, Training Readiness, cảnh báo lệch nền từ 3 ngày.
- [ ] Màn Stress và năng lượng: stress cả ngày, thời gian theo mức, biểu đồ năng lượng.
- [ ] Màn Thể lực: VO2 max, tuổi thể lực, Endurance Score, Hill Score, ngưỡng lactate, dự đoán thành tích.
- [ ] Sinh hoạt và cơ thể: bước, tầng, calo, cân nặng và thành phần cơ thể từ Garmin, chu kỳ nếu có.
- [ ] Mỗi chỉ số có xu hướng 7/30/90 ngày.

## Architecture

- Bảng thêm: `stress_samples`, `body_battery_samples`, `respiration_samples`, `spo2_samples`,
  `activity_laps`, `activity_tracks`, `strength_sets`, `fitness_metrics`, `body_measurements`,
  `womens_health`, `devices`. Tất cả có `user_id` và RLS như giai đoạn 2.
- Bảng `metric_catalog` (tĩnh, không theo người): mã chỉ số, tên tiếng Việt, đơn vị, nguồn G/T/N,
  thiết bị hỗ trợ. Giao diện và về sau trợ lý AI cùng đọc từ đây để không lặp định nghĩa.
- Chuỗi mẫu trong ngày lưu theo ngày dạng mảng nén thay vì mỗi mẫu một dòng.
- Thêm vào `packages/scoring`: strain từng buổi, strain mục tiêu, tỷ lệ tải 7/28, tải cơ bắp, độ
  đều giờ ngủ, biểu đồ năng lượng, phát hiện lệch nền.
- Xu hướng tính bằng truy vấn tổng hợp theo ngày; chỉ thêm bảng tổng hợp sẵn nếu đo thấy chậm.

## Files to Create / Modify

- Modify: `packages/db/` (schema và migration mới, RLS cho bảng mới, `metric-catalog.ts`)
- Modify: `packages/sources/garmin/normalize.ts` (chuẩn hoá các loại payload còn lại)
- Modify: `packages/scoring/` (`activity-strain.ts`, `target-strain.ts`, `load-ratio.ts`,
  `sleep-consistency.ts`, `energy-curve.ts`, `baseline-deviation.ts`, test)
- Create: `apps/web/src/app/chi-so/` (`giac-ngu`, `strain`, `hoi-phuc`, `stress`, `the-luc`,
  `hoat-dong/[id]`)
- Create: `apps/web/src/components/charts/` (`hypnogram.tsx`, `trend-chart.tsx`,
  `hr-zone-bars.tsx`, `day-curve.tsx`, `range-switch.tsx`)

## Implementation Steps

1. Sao lưu cơ sở dữ liệu, rồi viết migration cho các bảng mới và RLS; mở rộng test cách ly cho bảng mới.
2. Mở rộng `normalize.ts` theo bảng trường của giai đoạn 1; chạy lại chuẩn hoá trên `raw_payloads`
   đã có để lấp lịch sử mà không gọi lại Garmin.
3. Điền `metric_catalog` từ mục 4.6 và cột thiết bị từ bảng trường.
4. Viết các phép tính mới trong `packages/scoring` cùng unit test.
5. Dựng các thành phần biểu đồ dùng chung, rồi lần lượt năm màn hình.
6. Dựng màn chi tiết hoạt động: bản đồ đường chạy, lap, vùng nhịp tim, bài sức mạnh.
7. Thêm bộ chọn 7/30/90 ngày và trạng thái trống cho người mới có ít dữ liệu.
8. Đo thời gian tải với 90 ngày dữ liệu; thêm index hoặc bảng tổng hợp nếu vượt 500 ms mỗi truy vấn.

## Todo

- [ ] Migration bảng mới và RLS
- [ ] Chuẩn hoá toàn bộ payload, lấp lịch sử từ payload thô
- [ ] `metric_catalog`
- [ ] Phép tính mới và unit test
- [ ] Màn Giấc ngủ
- [ ] Màn Strain và chi tiết hoạt động
- [ ] Màn Hồi phục
- [ ] Màn Stress và năng lượng
- [ ] Màn Thể lực
- [ ] Xu hướng 7/30/90 ngày
- [ ] Kiểm tra hiệu năng

## Success Criteria

- Mỗi trường nguồn G được giai đoạn 1 đánh dấu "có" xuất hiện ở ít nhất một màn hình với giá trị
  khớp app Garmin Connect cho cùng ngày (kiểm tra tay 3 ngày cho mỗi thiết bị).
- Màn hình hiện "Không có dữ liệu" ở đúng những trường mà danh mục `docs/garmin-connect-data-catalog.md` ghi là không có hoặc mà tài khoản không ghi (ví dụ cân nặng, chu kỳ).
- `pnpm test` qua; test cách ly bao phủ mọi bảng mới.
- Mỗi màn hình tải dưới 2 giây với 90 ngày dữ liệu.

## Risk Assessment

- Khối lượng mẫu trong ngày lớn: lưu mảng nén theo ngày, không lập index trên từng mẫu.
- Giá trị lệch so với app Garmin do khác cách gom ngày: dùng cùng mốc ngày với Garmin cho chỉ số
  nguồn G, chỉ chỉ số tự tính mới theo ngày thức dậy.

## Security Considerations

- Đường GPS là dữ liệu vị trí nhà ở: áp cùng RLS, không đưa toạ độ vào log.
