---
phase: 0
title: "Spec và backtest"
status: completed
---

# Phase 00: Spec và backtest

Chỉ đọc database. Không sửa code sản phẩm.

## Việc

1. **Backtest Căng thẳng §16** trên `kinetiq_e3_real` (84 ngày):
   - Tái tạo S(t) từ `hr_samples`, nền nhịp nghỉ (`scores.components` của Hồi phục), giấc ngủ chính, ngủ trưa và
     buổi tập.
   - Đối chiếu với Garmin: `stress.avgLevel` và thời gian theo mức `rest/low/medium/high/activity` lấy từ
     `raw_payloads` `daily-summaries` (`data[].stress.*`).
   - Thử: tham số §16 hiện tại (x0 0,04, x1 0,26, ngưỡng vận động 0,30); ngưỡng vận động 0,20 khớp Strain 1.2.0
     với vài giá trị x1 (ví dụ 0,16, 0,18); và bước làm mượt 10 phút như spec.
   - Báo Spearman `stress.avg`, chênh tỷ lệ thời gian từng dải, MAE trung bình ngày cho mỗi phương án.
   - Đề xuất một phương án; không chọn thay chủ dự án.
2. **Spec Trạng thái tập luyện** (mục mới §19):
   - Đầu vào: tải 7/28 ngày (Training Load Garmin từng buổi, TRIMP dự phòng), xu hướng VO2 max 28 ngày, HRV Status.
   - Bảng luật xếp nhãn, thứ tự ưu tiên khi xung đột, trạng thái "Chưa đủ dữ liệu".
   - Test vector, chỉ tiêu xem lại sau 30 và 90 ngày.
   - Ghi rõ phần nào dựa trên mô tả công khai của Garmin, phần nào là lựa chọn của Kinetiq.
3. **Spec Sẵn sàng tập** (mục mới §20):
   - Thành phần, trọng số khởi đầu, thang 0–100, dải màu, nhãn "Tạm tính".
   - Cách ước tính thời gian hồi phục từ Strain các buổi gần đây có suy giảm theo thời gian.
   - Test vector.
   - Phân biệt rõ với Hồi phục để hai điểm không trùng ý nghĩa.
4. Cập nhật §11 (bảng tham số), §12.3 (chỉ tiêu) và §14 (changelog dạng đề xuất).

## Đầu ra

- `plans/reports/backtest-<ngày>-stress-thresholds.md` gồm bảng số thật, script SQL hoặc Python, và cách chạy lại.
- Bản nháp spec trong `docs/health-metrics-formula-spec.md`.
- Danh sách câu hỏi cần chủ dự án quyết.
