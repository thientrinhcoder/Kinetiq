---
phase: 3
title: "Trạng thái tập luyện"
status: completed
---

# Phase 03: Trạng thái tập luyện

## Việc

- `packages/scoring`: hàm thuần theo §19 đã duyệt.
- Lưu trữ: thêm loại điểm `training_status`, tính trong worker. Tính lại lịch sử, sao lưu trước.
- API và hợp đồng: endpoint đọc theo ngày.
- Web: trang `/chi-so/tap-luyen` gồm:
  - nhãn trạng thái;
  - tải 7/28 ngày và ACWR;
  - xu hướng VO2 max;
  - HRV Status;
  - một câu giải thích vì sao ra nhãn đó, dựng từ luật chứ không phải văn bản tự do.

  Đổi mục chờ "Mức gắng sức" ở `/chi-so` thành liên kết "Tập luyện".

## Kiểm

- Test vector §19.
- Liệt kê nhãn từng ngày trên 84 ngày thật, ghi vào `evidence/training-status-84d.txt`.
- Cổng CI xanh.
