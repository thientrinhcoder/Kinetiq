# Manual test #101: màn Thể lực

Đặc tả: [`metrics-fitness.md`](../../../docs/design/metrics-fitness.md). Chuẩn bị như [MT-97](97-recovery-screen.md#chuẩn-bị);
mock dùng `?kich-ban=cirqa-only` cho tài khoản chỉ có Cirqa. Mã ca `MT-101-NN`.

| Mã | Mục đích | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-101-01 | Đầy đủ (mock) | `/chi-so/the-luc?ngay=2026-12-01` | Bộ chọn khoảng dính; khối VO2 max, Tuổi thể lực + lưới `Garmin tính từ` (`BMI 22,4`, `54 nhịp/phút`, `3,1 ngày/tuần`, `2g22p/tuần`), Vùng nhịp tim năm hàng, `Không có trong gói Garmin Personal` năm dòng |
| MT-101-02 | **AC: Cirqa thấy `Thiết bị không hỗ trợ` đúng trường** | Mock `kich-ban=cirqa-only` | VO2 max: khối `Thiết bị không hỗ trợ` + `Tài khoản Garmin của bạn chưa từng có VO2 max.`; không gọi xu hướng `fitness.vo2max` (kiểm log request); Tuổi thể lực `38 tuổi` + lưới `23,1`, `58 nhịp/phút`, `1,4 ngày/tuần`, `46p/tuần`; vùng nhịp tim vẫn hiện |
| MT-101-03 | Mã tự tính/Garmin có lịch sử nhưng thiếu | Api: VO2 max có lịch sử, khoảng 7 ngày trống | Thẻ `Chưa có dữ liệu trong 7 ngày`, bộ chọn vẫn bấm được; chọn 90 ngày có số |
| MT-101-04 | Vùng nhịp tim | Mock đầy đủ | `Theo ngưỡng lactate`, `184`, `54`, `166 nhịp/phút`; `Vùng 2 · Nền hiếu khí 129–146 nhịp/phút`, `Vùng 5 … từ 170 nhịp/phút`; hàng không bấm được |
| MT-101-05 | Không có dữ liệu | Mock `no-data` | `Chưa có vùng nhịp tim` + `Đồng bộ Garmin để lấy vùng nhịp tim từ cài đặt đồng hồ.`; khối không hỗ trợ vẫn năm dòng; không lưới thành phần |
| MT-101-06 | Năm mã không hỗ trợ | Mọi ca | `Endurance Score`, `Hill Score`, `Dự đoán thành tích`, `Thích nghi nhiệt`, `Thích nghi độ cao` đều `Thiết bị không hỗ trợ`, kể cả ngày không có dữ liệu |
| MT-101-07 | Khung, lỗi, không cuộn ngang | Hai cỡ; dừng API | Một `h1` `Thể lực`, bốn `h2`; không cuộn ngang; vùng chạm ≥ 44; lỗi hiện `Không tải được dữ liệu` |

## Kết quả lượt chạy của luồng (12/12/2026)

MT-101-01, 02, 04, 05, 06, 07 (không cuộn ngang, không vùng chạm nhỏ, không console lỗi, không request ngoài) đạt ở
mock và api (seed không có vùng nhịp tim nên api ra `Chưa có vùng nhịp tim`). MT-101-03 chưa chạy.
