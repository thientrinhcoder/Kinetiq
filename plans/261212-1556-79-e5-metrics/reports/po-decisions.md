# Quyết định PO của E5

Ngày chốt: 12/12/2026, chủ dự án duyệt plan. Lời văn chi tiết ở
[phase-00](../phase-00-contracts-and-po.md#chốt-po-duyệt-plan-là-chốt).

| Story | Quyết định | Hệ quả cho story khác |
|---|---|---|
| #89 Đường chạy GPS | Không vẽ đường chạy, không tải FIT, không lưu toạ độ. Ô `Đường chạy` ghi `Chưa hỗ trợ bản đồ` | #81 bỏ toạ độ khỏi chuẩn hoá; #92 kiểm không request nào chứa `lat`, `lon` |
| #94 Lời văn cảnh báo lệch nền | Chỉ mô tả so với nền cá nhân, không tên bệnh, không khuyên đi khám; bốn mẫu câu và câu chung `Đây là so sánh với mức nền của bạn, không phải chẩn đoán.` | #95, #96, #97 dùng đúng mẫu |
| #222 Công thức Căng thẳng | Duyệt Spec §16 nguyên văn, tham số v1.1.0; nhãn `Ước tính từ nhịp tim`; câu "không phải đo cảm xúc" | #223–#228 |
| #230 Công thức Năng lượng | Duyệt Spec §17 nguyên văn; tên `Năng lượng`; dải `Dồi dào`, `Ổn`, `Đang cạn`, `Cần nghỉ`; `Đang hiệu chỉnh` ba ngày đầu | #231–#235 |
| #103 Chu kỳ và thai kỳ | Chỉ hiển thị lớp giai đoạn chu kỳ khi có dữ liệu. Quy tắc tắt cảnh báo lệch nền và Strain mục tiêu chờ người có chuyên môn y tế duyệt (cùng F6.3) | #104 chỉ hiển thị; không đổi `alerts.ts`, `target-strain.ts` |

Đăng bình luận lên issue và đóng story PO chỉ khi chủ dự án cho phép.
