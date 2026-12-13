---
phase: 2
title: "Căng thẳng trong ngày"
status: completed
---

# Phase 02: Căng thẳng

Bắt đầu khi tham số §16 đã được chủ dự án duyệt.

## Việc

- `packages/scoring`: hàm thuần tính S(t), `stress.avg`, `stress.max`, thời gian theo dải, chuỗi lấy mẫu
  10 phút. Thêm tham số vào `params` và tăng `ALGO_VERSION` theo §12.1.
- Lưu trữ: thêm loại điểm `stress` vào `scores` (migration cho `scoreKinds`); chuỗi lưu trong `components`.
- Worker: tính khi đồng bộ và khi tính lại lịch sử. Tính lại 84 ngày trên `kinetiq_e3_real`, sao lưu trước.
- API và hợp đồng: endpoint đọc stress theo ngày.
- Web: trang `/chi-so/cang-thang` gồm đường S(t) trong ngày, thời gian theo dải, số Garmin hiển thị phụ để
  đối chiếu, và nhãn "Ước tính từ nhịp tim". Đổi mục chờ "Căng thẳng" ở `/chi-so` thành liên kết.
- Tài liệu thiết kế trang mới trong `docs/design/`.

## Kiểm

- Test vector §16.
- Chạy lại backtest trên số đã lưu; phải khớp phase 00.
- Cổng CI xanh.

## Kết quả

Xong ngày 13/12/2026. ALGO_VERSION 1.3.0 (spec 14). Backtest trên số đã lưu: Spearman 0,756 (n=71) khớp A0. Chi tiết ở evidence/stress-stored-vs-backtest-output.txt.
