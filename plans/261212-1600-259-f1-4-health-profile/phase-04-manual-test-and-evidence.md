---
phase: 4
title: "Manual test và evidence"
status: pending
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
- `extract` không `consent` trả 400; tệp `.txt` đổi đuôi `.jpg` trả 400; lượt thứ 11 trong ngày trả 429;
  thiếu khoá trả 503 `FEATURE_DISABLED`; sau khi đọc, `grep` log API không thấy giá trị xét nghiệm.
- Năm lệnh kiểm tra của plan xanh, lưu đầu ra `.txt`.

## `qa-ui`

Chạy `manual-tests/261-*`, `263-*`, `265-*`, `267-*` bằng Playwright, ảnh 402×874 và 430×932:

- Thẻ hồ sơ trống, đã nhập, lỗi cạnh ô, 503.
- Lưu năm sinh, chờ worker, mở chi tiết điểm thấy cờ "đang dùng tuổi mặc định" đã mất.
- Nhập cân nặng 68 kg, màn Hôm nay có dòng nước.
- Trang xét nghiệm: thêm một lần khám 4 dòng, một dòng ngoài khoảng có chữ và thẻ "Nên liên hệ cơ sở y
  tế"; sửa; xoá.
- Chụp phiếu: đồng ý, chọn ảnh phiếu đã che thông tin, màn soát có dòng tô vàng, bỏ một dòng, lưu; đóng
  màn soát không lưu thì danh sách không đổi.

Evidence ở `evidence/<story>/`; phiếu mẫu đã che họ tên, ngày sinh, mã bệnh nhân, số điện thoại.

- [ ] Evidence đủ 8 story; báo cáo QA ở `reports/`
- [ ] Đánh dấu AC trên issue #260–#267 theo evidence; cập nhật status plan
