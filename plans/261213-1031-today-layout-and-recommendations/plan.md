---
title: "Màn Hôm nay: thứ tự vòng, chỉ số chính mới, khuyến nghị theo mục tiêu"
status: in_progress
priority: P1
branch: feat/stress-training-readiness
created: 2026-12-13
---

# Màn Hôm nay: bố cục và khuyến nghị

## Hợp đồng

- **Outcome (yêu cầu chủ dự án 13/12/2026):**
  1. Mỗi khung vòng chỉ còn vòng, tên vòng, trạng thái (nhãn dải). Bỏ dòng phụ `text-caption text-text-muted`
     dưới vòng (`Garmin`, `Garmin · 16:10`, `Cuối ngày`).
  2. Thứ tự vòng: Giấc ngủ, Hồi phục, Năng lượng, Strain.
  3. Chỉ số chính thêm ba ô: Căng thẳng (stress trung bình ngày của Garmin), Calo (tổng, kèm calo vận động),
     Nhịp tim (thấp nhất–cao nhất trong ngày). Giữ bốn ô cũ.
  4. Khuyến nghị: bỏ "Hạn cà phê" và "Hạn ăn tối". Thêm mục tiêu phút cường độ tuần của Garmin
     (`intensityMinutes.goal`, phút mạnh tính gấp đôi như Garmin): còn thiếu bao nhiêu phút và gợi ý buổi bù.
     Giữ nợ ngủ.
  5. Khuyến nghị bài tập theo Training plan/Garmin Coach: thử endpoint Garmin trước (phase 02). Chỉ làm tiếp nếu
     Garmin trả số thật.
- **Ràng buộc:** không số giả; sao lưu DB trước migration; không đổi công thức Hồi phục/Giấc ngủ/Strain;
  khối cảnh báo §9 giữ nguyên; vòng Hồi phục và Strain vẫn là liên kết.
- **Tiêu chí xong:** cổng CI xanh; ảnh 402×874 và 430×932 từ bản sao dữ liệu thật; tài liệu thiết kế cập nhật.

## Phase

| Phase | Nội dung | Trạng thái |
|---|---|---|
| 01 | Vòng, ô chỉ số mới, khuyến nghị (calo và mục tiêu cường độ cần thêm cột từ `daily-summaries`) | đang làm |
| 02 | Thử endpoint lịch bài tập/Garmin Coach | chờ phase 01 xong (key Garmin trong `kinetiq_e3_real` đã mã hoá lại 13/12, kiểm Garmin `ok=true`) |
| 03 | Thêm ô VO2 max (`daily_vo2max`, nạp bằng đồng bộ 30 ngày) và Tuổi thể lực (endpoint `fitness-age`: `fitnessAge`, `chronologicalAge`, nạp mới) vào Chỉ số chính | chờ phase 01 (cùng sửa lưới chỉ số, hợp đồng, migration) |
