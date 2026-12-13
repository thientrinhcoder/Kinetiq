---
phase: 4
title: "Sẵn sàng tập"
status: completed
---

# Phase 04: Sẵn sàng tập

## Việc

- `packages/scoring`: hàm thuần theo §20 đã duyệt, dùng stress hôm trước từ phase 02 và tải từ phase 03.
- Lưu trữ: thêm loại điểm `readiness`, tính trong worker. Tính lại lịch sử, sao lưu trước.
- API và hợp đồng.
- Web: thẻ "Sẵn sàng tập" ở đầu trang `/chi-so/tap-luyen`, gồm điểm, dải, nhãn "Tạm tính" và các thành
  phần đóng góp.

## Kiểm

- Test vector §20.
- Phân bố điểm trên 84 ngày thật, và tương quan với Hồi phục để cho thấy hai điểm khác nhau ở đâu. Ghi vào
  `evidence/readiness-84d.txt`.
- Cổng CI xanh.
