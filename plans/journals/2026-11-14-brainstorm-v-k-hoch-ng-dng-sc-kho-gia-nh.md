---
title: Brainstorm và kế hoạch ứng dụng sức khoẻ gia đình
date: 2026-11-14
summary: Chốt hợp đồng brainstorm và lập kế hoạch 7 giai đoạn cho web app theo dõi sức khoẻ lấy dữ liệu Garmin.
---

# Brainstorm và kế hoạch ứng dụng sức khoẻ gia đình

## What happened
- Brainstorm ứng dụng theo dõi sức khoẻ gia đình kiểu Whoop/Bevel, nguồn dữ liệu Garmin Connect (Cirqa, Fenix).
- Kiểm chứng đường lấy dữ liệu: Garmin mở lại chương trình nhà phát triển ngày 21/10/2026 với gói Personal (pull, dữ liệu của chính mình). `garth` hỏng từ 03/2026; `python-garminconnect` ≥ 0.3.x chạy lại nhưng kém ổn định.
- Báo cáo: `plans/reports/brainstorm-261114-1705-family-health-tracker.md`.
- Kế hoạch: `plans/261114-1052-family-health-tracker/plan.md`, 7 giai đoạn, `ak plan validate` qua.

## Decision
- Dữ liệu: API chính thức gói Personal, thư viện không chính thức làm dự phòng sau adapter `GarminSource`.
- Chạy Docker trên Mac mini hoặc máy local; sau này AWS ECS.
- Công thức cố định tính điểm; trợ lý AI riêng từng người viết khuyến nghị và trò chuyện.
- Đồng bộ mỗi 4 giờ, thêm một lần 15 phút trước tin sáng (06:15), và nút Đồng bộ ngay.
- Dữ liệu tách biệt bằng Row-Level Security. Admin đọc được mọi dữ liệu thành viên gồm hội thoại AI, chỉ đọc. Người dùng yêu cầu không ghi nhật ký audit.
- Danh mục dữ liệu là hợp của Whoop, Bevel, Garmin Connect+.

## Next steps
- Giai đoạn 1: lấy hai API key Personal, kéo 30 ngày từ một Cirqa và một Fenix, lập bảng trường, đọc điều khoản cho trường hợp gia đình.
- Còn mở: số thành viên và có ai dưới 18 tuổi; có thông báo cho thành viên rằng Admin đọc được hội thoại AI hay không.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
