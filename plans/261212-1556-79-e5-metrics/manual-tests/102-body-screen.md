# Manual test #102: màn Sinh hoạt và cơ thể

Đặc tả: [`metrics-body.md`](../../../docs/design/metrics-body.md). Chuẩn bị như [MT-97](97-recovery-screen.md#chuẩn-bị). Mã ca `MT-102-NN`.

| Mã | Mục đích | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-102-01 | **AC: số bước `8.432 bước`** | Api: đặt `steps = 8432` cho một ngày (hoặc seed), `?ngay=<ngày>&khoang=7` | Thẻ `Bước chân` đọc `8.432 bước` (dấu chấm hàng nghìn), `+… bước so với nền` khi có nền; câu đọc `… 8.432 bước` |
| MT-102-02 | Bảy thẻ Sinh hoạt | Api ngày 12/12 | Bước chân, Quãng đường đi bộ (`8,9 km`), Tầng leo (+ `Tầng xuống n tầng`), Phút vận động vừa (`0p`), Phút vận động mạnh, Calo vận động (+ `Calo nghỉ 1.620 kcal`), Tổng calo; chú giải `Mục tiêu 8.000 bước` |
| MT-102-03 | Cơ thể có số cân | Api ngày 12/12 | Bốn thẻ đọc lần cân gần nhất (`Thứ Năm, 10/12 · …`), `Mục tiêu 57,0 kg`, thẻ `Thành phần cơ thể khác` kèm `Lần cân …` |
| MT-102-04 | **Chưa từng có số cân** | Mock `kich-ban=cirqa-only` | Một khối `Thiết bị không hỗ trợ` + `Tài khoản Garmin của bạn chưa từng có số cân…`; không gọi xu hướng `body.*`; Sinh hoạt và Nước vẫn đủ; không giai đoạn chu kỳ |
| MT-102-05 | Nước | Mock/api | `Nước đã uống` kèm `Mục tiêu 2.450 ml`; ngày không ghi là `—`/không có dữ liệu, không `0 ml` |
| MT-102-06 | Không có dữ liệu | Mock `no-data` | Mỗi thẻ `Chưa có dữ liệu trong 30 ngày` cùng chiều cao; thẻ thành phần ẩn; không `0` |
| MT-102-07 | Không có trong gói Personal | Mọi ca | `Mẫu thiết bị`, `Pin thiết bị` `Thiết bị không hỗ trợ` |
| MT-102-08 | Khung, lỗi, không cuộn ngang | Hai cỡ; dừng API | Một `h1`, `h2` Sinh hoạt/Cơ thể/Nước/khối không hỗ trợ; không cuộn ngang; vùng chạm ≥ 44; không lỗi console, không request ngoài |

## Kết quả lượt chạy của luồng (12/12/2026)

Api và mock, hai cỡ: MT-102-02, 03, 04, 05 (mock), 06, 07, 08 đạt. MT-102-01 đạt với số seed `11.465 bước` (đúng
định dạng); ca `8.432` cần đặt số riêng. Mock không có xu hướng bước 30 ngày nên mock chỉ thấy `8.432` qua cột 90 ngày nếu
fixture khớp (hiện không khớp, xem báo cáo).
