---
phase: 4
title: "Manual test và evidence"
status: in-progress
priority: P1
effort: "2 luồng QA song song"
dependencies: [3]
---

# Phase 4: Manual test và evidence

Chạy trên HEAD của `feat/f1.4-health-profile` sau đợt 3, database `kinetiq_f14_qa` có hai thành viên
(A, B) và một Admin, A có ít nhất 14 ngày dữ liệu Garmin để kiểm tính lại điểm.

## `qa-api`

Chạy `manual-tests/262-*`, `264-*`, `266-*`. Ca bắt buộc:

- `PUT /api/me/profile` với chiều cao 99 và 231 trả 400 tiếng Việt; `smokingQuitYear` kèm `current`
  trả 400; chỉ đổi chiều cao thì không có job `recompute-scores` mới (`.txt` truy vấn pg-boss).
- A không đọc, sửa, xoá được xét nghiệm của B (404, dấu băm bảng của B không đổi); Admin gọi
  `/api/me/lab-results` chỉ thấy của chính mình.
- `extract` không `consent` trả 400; tệp `.txt` đổi đuôi `.jpg` trả 400; thiếu khoá trả 503
  `FEATURE_DISABLED` và `extract/status` trả `enabled: false`. Các ca cần khoá Claude thật (đọc thành công,
  lượt thứ 11 trả 429, `grep` log sau khi đọc, 3 phiếu thật) để **hoãn**, ghi "hoãn: chưa có khoá" trong
  evidence; không chặn phase này.
- Năm lệnh kiểm tra của plan xanh, lưu đầu ra `.txt`.

## `qa-ui`

Chạy `manual-tests/261-*`, `263-*`, `265-*`, `267-*` bằng Playwright, ảnh 402×874 và 430×932:

- Thẻ hồ sơ trống, đã nhập, lỗi cạnh ô, 503.
- Lưu năm sinh, chờ worker, mở chi tiết điểm thấy cờ "đang dùng tuổi mặc định" đã mất.
- Nhập cân nặng 68 kg, màn Hôm nay có dòng nước.
- Trang xét nghiệm: thêm một lần khám 4 dòng, một dòng ngoài khoảng có chữ và thẻ "Nên liên hệ cơ sở y
  tế"; sửa; xoá.
- Chụp phiếu khi chưa có khoá: nút **Chụp phiếu khám** ẩn, nhập tay vẫn dùng được. Màn soát (dòng tô
  vàng, bỏ một dòng, lưu; đóng không lưu thì danh sách không đổi) chạy ở chế độ mock với
  `extractLabResultsFixture` nếu web hỗ trợ; luồng đọc phiếu thật để **hoãn** tới khi có khoá.

Evidence ở `evidence/<story>/`; phiếu mẫu đã che họ tên, ngày sinh, mã bệnh nhân, số điện thoại.

- [x] Evidence đủ 8 story (#260 kiểm bằng test hợp đồng); báo cáo QA ở `reports/qa-api-*` và `reports/qa-ui-*`
- [ ] Đánh dấu AC trên issue #260–#267 theo evidence; cập nhật status plan
