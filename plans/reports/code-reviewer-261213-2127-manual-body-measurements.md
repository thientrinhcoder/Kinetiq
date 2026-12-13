# Rà soát: số đo cơ thể tự nhập

Kết luận: RLS, cô lập người dùng, đồng bộ Garmin không chạm dòng `manual`, logic gộp theo chỉ số và tra cân nặng
theo ngày đều đúng. Các điểm dưới đây đã xử lý trước khi commit, trừ hai điểm ghi rõ.

| # | Mức | Vấn đề | Xử lý |
|---|---|---|---|
| 1 | Cao | Migration ghi ngày dòng chuyển từ hồ sơ theo `updated_at`, nên tính lại điểm những ngày cũ mất cân nặng | Đổi sang `created_at` của hồ sơ; kiểm trên bản sao DB |
| 2 | Trung bình | Job tính lại điểm gửi qua pool riêng, worker có thể đọc trước khi lần ghi commit | `sendRecent` ghi job bằng chính giao dịch (`transactionExecutor(tx)`), cả hồ sơ lẫn số đo |
| 3 | Trung bình | Lần khám cũ chỉ tính lại 28 ngày gần nhất | Tính lại từ ngày khám tới hôm nay, ít nhất 28, tối đa 365 ngày |
| 4 | Trung bình | Thêm lần khám trùng ngày xoá các chỉ số không gõ lại | Chọn ngày đã có thì mở lần khám đó để sửa; gửi trùng ngày thì báo lỗi ở ô ngày |
| 5 | Trung bình | Bỏ cột cùng bản phát hành ngừng đọc cột | Giữ nguyên; ghi trong PR: dừng API và worker cũ trước khi migrate |
| 6 | Thấp | Cửa sổ 365 ngày áp cho màn và nước, không áp cho điểm | Giữ nguyên (lần cân quá một năm không còn đại diện) |
| 7, 8 | Thấp | BMI và cân nặng có thể từ hai lần đo khác nhau; xu hướng BMI chỉ dựa cột `bmi` | Giữ nguyên; dòng nguồn trên màn cho thấy nguồn từng chỉ số |
| 9 | Thấp | Hai lần lưu cùng ngày đọc cân nặng cũ không khoá | `SELECT … FOR UPDATE` |
| 10 | Thấp | `weightOn` thừa, todo cũ về `profiles.weightKg` | Đã xoá và thay todo |
