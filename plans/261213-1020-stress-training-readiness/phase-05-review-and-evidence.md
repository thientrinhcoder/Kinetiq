---
phase: 5
title: "Review và bằng chứng"
status: completed
---

# Phase 05: Review và bằng chứng

- Một agent review đọc toàn bộ diff độc lập (đúng sai, hồi quy, lệch spec).
- Ảnh 402×874 và 430×932 của `/chi-so`, `/chi-so/cang-thang`, `/chi-so/tap-luyen`, chụp từ bản sao dữ liệu thật.
- Người điều phối tự chạy lại cổng CI và đối chiếu số trong database trước khi mở PR.

## Kết quả review (13/12/2026)

Báo cáo: `plans/reports/code-review-261213-stress-training-readiness.md`. Không có phát hiện nghiêm trọng. Các phát
hiện "cần sửa" và "nhỏ" đã xử lý ở nhánh sửa:

| Phát hiện | Cách xử lý |
|---|---|
| Deploy beta tính lại lịch sử khi cột mới còn null | Lệnh `renormalize` xếp tính lại lịch sử có `force` từ `--from` tới ngày dữ liệu muộn nhất; lượt `force` mang `requestId` nên không bị khoá chống trùng của lượt khởi động chặn (`--no-recompute` để bỏ). Runbook ở `docs/deployment-beta.md` (chuẩn hoá lại, kéo 30 ngày để lấp VO2 max và tuổi thể lực) |
| Ngày đánh dấu tính lại thiếu | Tải buổi, mẫu nhịp tim, VO2 max, HRV Status đổi ở ngày d thì đánh dấu mọi ngày từ d tới ngày cuối đồng bộ |
| Dòng `stress` ghi khi cửa sổ thức không có mẫu | Chỉ ghi khi có mẫu trong `[start, end)` của cửa sổ thức. PATCH tài liệu, không tăng `algo_version` (spec 12.1, changelog mục 14) |
| Endpoint tuỳ chọn nuốt lỗi | `vo2max` thành endpoint tuỳ chọn như `fitness-age`; bỏ qua thì ghi cảnh báo (tên endpoint và mã lỗi, không key, không URL); 401 và 429 vẫn dừng |
| Chú thích cũ ở `recompute-scores.ts` | Đã sửa |
| Rollback riêng API về image cũ | `docs/deployment-beta.md` ghi rõ phải rollback cả cụm kèm khôi phục DB khi đã có dòng 1.3.0+ |

Phát hiện 4 (hiệu năng) chưa làm; xem "Việc sau" trong `plan.md`.
