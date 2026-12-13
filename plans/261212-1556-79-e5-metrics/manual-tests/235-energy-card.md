# Manual test #235: thẻ Năng lượng trên Hôm nay

Đặc tả: `today-screen.md` mục 10. Chuẩn bị như [100-stress-screen.md](./100-stress-screen.md). Ảnh `evidence/235/`.

| Mã | Mục đích | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-235-01 | Vị trí | Mock `ready`, mở `/` | Thẻ nằm sau thẻ khuyến nghị, trước lưới chỉ số |
| MT-235-02 | Đầy đủ | Mock `ready` | Vòng `58`, `Ổn`, `Lúc dậy 94`, `Nạp 64`, `Tiêu 36`, `Body Battery (Garmin) 61 · Cập nhật lúc 16:12` (kèm `, 01/12` vì mốc khác ngày đang xem) |
| MT-235-03 | Đang hiệu chỉnh | Mock `learning` | Chip `Đang hiệu chỉnh (1/3 ngày)`, `Lúc dậy —`, `Nạp 0`, `Tiêu 0`, `Body Battery (Garmin) —` |
| MT-235-04 | Chưa có Năng lượng | Bản api khi `energy` vắng/null | `Chưa có Năng lượng` và lời nhắc, vẫn là liên kết, không lỗi |
| MT-235-05 | Ngày cũ | Bản api, `?ngay=` ngày đã qua | Dòng cuối `Số cuối ngày dd/mm` |
| MT-235-06 | Liên kết | Bấm thẻ ở hôm nay | Tới `/chi-so/stress#nang-luong`; số khớp màn chi tiết cùng `updatedAt` |
| MT-235-09 | Liên kết mang ngày | Mở `/?ngay=2026-12-01` (mock) hoặc ngày đã qua (api), bấm thẻ | `href` là `/chi-so/stress?ngay=2026-12-01#nang-luong`; màn Stress hiện ngày đó và cuộn tới mục `Năng lượng` |
| MT-235-10 | Khung xương | Mở `/` với mạng chậm | Giữa thẻ khuyến nghị và lưới chỉ số có khối khung xương cao 168; khi dữ liệu về, các khối dưới không nhảy |
| MT-235-07 | Trình đọc | Đọc `aria-label` | `Năng lượng 58 trên 100, mức Ổn. … Cập nhật lúc 16 giờ 12. Xem chi tiết Năng lượng.` |
| MT-235-08 | Bố cục | Cả hai cỡ | Thẻ ≈ 170 cao, không cuộn ngang, 0 lỗi console |
