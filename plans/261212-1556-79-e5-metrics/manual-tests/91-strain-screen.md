# Manual test #91: màn Strain `/chi-so/strain`

Luồng `fe-sleep-strain`; thiết kế `docs/design/metrics-strain.md` mục 1. Chuẩn bị giống [87-sleep-screen.md](87-sleep-screen.md)
(database `kinetiq_e5_fess`, API 4924, web 4935, người A seed 90 ngày, người C đồng bộ garmin-fake).

## Ca UI

| Mã | AC | Dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-91-01 | Thứ tự khối | api, A, `?ngay=2026-12-12` | Mở màn ở 402×874 | Thẻ tóm tắt (vòng `8,5` `Nhẹ`, `Strain mục tiêu 9,4–12,4`, `Phút vận động mạnh 26p`, `Phút vận động vừa 0p`, `Mục tiêu phút vận động trong tuần 2g30p`), `Hoạt động trong ngày` (`Đạp xe buổi sáng · Đạp xe · 07:10 · 50p · 8,4 Strain`), `Vùng nhịp tim` (`Tổng 50p trong năm vùng`), `Nhịp tim trong ngày` (`49–142 nhịp/phút`), `Tải luyện tập`, `Xu hướng` |
| MT-91-02 | Dòng hoạt động mở chi tiết | như trên | Bấm dòng `Đạp xe buổi sáng` | Đi `/chi-so/hoat-dong/seed-7-2026-12-12`; hai buổi đầu nằm trên thanh đáy ở 402×874 |
| MT-91-03 | Tải 7/28 chỉ khi đủ 28 ngày | A (đủ) và mock `kich-ban=learning` (chưa đủ) | Xem `Tải luyện tập` và `Xu hướng` | Đủ: `Tải 7 ngày 36 TRIMP`, `Tải 28 ngày 52 TRIMP`, `Tỷ lệ tải 7/28 ngày 0,69` nhãn `Tải đang giảm`, `Tải 7 ngày thấp hơn 28 ngày 31%`, bốn thẻ xu hướng. Chưa đủ: không dòng `Tải 28 ngày`, dòng ACWR chỉ ghi `Hiện khi có đủ 28 ngày dữ liệu.`, ba thẻ xu hướng (không `Tỷ lệ tải 7/28 ngày`), không số ACWR nào |
| MT-91-04 | Mã không hỗ trợ | A | Xem ba dòng cuối `Tải luyện tập` | `Training Status`, `Acute Load (Garmin)`, `Tỷ lệ tải (Garmin)` hiện `Thiết bị không hỗ trợ` |
| MT-91-05 | Vùng nhịp tim | mock `?ngay=2026-12-01` (có mốc vùng từ màn Thể lực) | Chạm hàng Vùng 2 | Dòng đọc `Vùng 2 · 32p`, dòng phụ khoảng nhịp và tên vùng; ngày không có buổi: `Không có dữ liệu vùng nhịp tim` |
| MT-91-06 | Bộ chọn 7/30/90 và ngày | A | Đổi `?khoang=`, `‹`, `›`, ngày sai dạng | Như MT-87-03, MT-87-04 |
| MT-91-07 | Thiếu dữ liệu | mock `kich-ban=no-data` | Mở màn | Vòng `—`, bốn ô `—`, `Chưa có hoạt động`, `Không có dữ liệu vùng nhịp tim`; không số nào bằng 0 thay số thiếu |
| MT-91-08 | Tên hoạt động nguyên văn | C, `?ngay=2026-11-08` | Xem dòng hoạt động | Hiện `Da Lat Trail Running` đúng như Garmin, không cắt địa danh, không dịch |
| MT-91-09 | Chụp 402×874 và 430×932 | A, C, mock | Chụp toàn trang | `scrollWidth = clientWidth`; vùng chạm ≥ 44; không lỗi console; không request ra ngoài |
