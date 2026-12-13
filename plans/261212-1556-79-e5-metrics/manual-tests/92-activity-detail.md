# Manual test #92: chi tiết hoạt động `/chi-so/hoat-dong/[id]`

Luồng `fe-sleep-strain`; thiết kế `docs/design/metrics-strain.md` mục 2. Chuẩn bị như [87-sleep-screen.md](87-sleep-screen.md).
Mã buổi tập: người A `seed-7-2026-12-12` (đạp xe); người C `25003648031` (chạy địa hình, có lap), `24950826402` (sức mạnh
`Sức bền`), `25071166680` (`Quyền anh`); mock `act-20261201-0612` (chạy), `act-20261201-1745` (sức mạnh), `act-20261201-0705` (đi bộ Cirqa).

## Ca UI

| Mã | AC | Dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-92-01 | Khối theo thứ tự | api, C, `25003648031` | Mở ở 402×874 | `‹ Strain`; `h1 Da Lat Trail Running`; dòng `Chạy địa hình · Chủ Nhật, 08/11 · 07:33`; thẻ tóm tắt (`Thời lượng 1g03p`, `Quãng đường 5,1 km`, `Tốc độ trung bình 12:21/km`, `Nhịp tim trung bình 104 nhịp/phút`, `Calo 335 kcal`, `Hiệu quả tập hiếu khí 1,7` + `Hồi phục`); `Vùng nhịp tim`; `Đường chạy`; `Vùng công suất`; `Các đoạn`; `Thời gian tốt nhất`; các nhóm chi tiết |
| MT-92-02 | Lap/split | như trên | Xem `Các đoạn` | Ba dòng: `Đứng nghỉ · 30 đoạn` `3p`; `Chạy · 26 đoạn` `1,8 km · 8:23/km · 106 nhịp/phút` `15p`; `Đi bộ · 50 đoạn` `44p`; không dòng `INTERVAL_ACTIVE`; `Thời gian tốt nhất`: `1 km 9:22`, `1 dặm 16:24`, `5 km 1:01:31` |
| MT-92-03 | Ô bản đồ | mọi buổi (C, A, mock sức mạnh) | Xem mục `Đường chạy` | Luôn có ô `Chưa hỗ trợ bản đồ` + `Kinetiq không tải và không lưu toạ độ GPS của buổi tập.`; không ảnh bản đồ; không bấm được |
| MT-92-04 | Không toạ độ | C | Mở DevTools Network hoặc dùng Playwright, mở buổi `25003648031` | Không request nào có `lat`, `lon`, `latitude`, `longitude` trong URL hay thân; thân `GET /api/activities/:id` không có trường toạ độ (hợp đồng `strictObject` từ chối) |
| MT-92-05 | Tên nguyên văn | C: `25003648031`, `25071166680` | Xem `h1` | `Da Lat Trail Running`, `Quyền anh` đúng như Garmin; buổi không có tên (mock sức mạnh, đi bộ) dùng tên loại `Tập sức mạnh`, `Đi bộ` |
| MT-92-06 | Bài sức mạnh | mock `act-20261201-1745` | Xem `Bài tập sức mạnh` | `Squat` `4 hiệp · 32 lần · tối đa 60 kg` `1.680 kg`; `Đẩy ngực` `4 hiệp · 36 lần · tối đa 50 kg` `1.620 kg`; `Kéo xà` `3 hiệp · 24 lần` (không giá trị khối lượng); thẻ tóm tắt có `Tải cơ bắp 3.300 kg`; không có `Vùng công suất` |
| MT-92-07 | Vùng nhịp tim | A: `seed-7-2026-12-12` | Xem khối vùng | `Tổng 50p trong năm vùng`: Vùng 1 `5p`, Vùng 2 `18p`, Vùng 3 `20p`, Vùng 4 `7p`, Vùng 5 `1p`; chạm hàng đổi dòng đọc số `Vùng 2 · 18p` |
| MT-92-08 | Thiếu dữ liệu và không hỗ trợ | mock `act-20261201-0705`; C `24950826402` | Xem thẻ và nhóm chi tiết | `Hiệu quả tập hiếu khí —`; `Vùng công suất`: `Không có dữ liệu vùng công suất` (đi bộ Cirqa); nhóm mà mọi mã `no_data` thành một dòng `… Không có dữ liệu cho buổi tập này`; không số nào bằng 0 thay số thiếu |
| MT-92-09 | Không tìm thấy | api, `/chi-so/hoat-dong/khong-co` và id của người khác | Mở | `‹ Strain` (không `?ngay=`) + `Không tìm thấy buổi tập` + `Buổi tập này không có hoặc không thuộc tài khoản của bạn.` + nút `Về Strain`; không lộ buổi của người khác (API 404 như nhau) |
| MT-92-10 | Liên kết Strain | A: `seed-7-2026-12-12`; C: `25003648031` | Bấm `‹ Strain` | A: `/chi-so/strain` (ngày hôm nay); C: `/chi-so/strain?ngay=2026-11-08` |
| MT-92-11 | Lỗi mạng | api | Dừng API, tải lại | `Không tải được buổi tập` + nút `Thử lại` |
| MT-92-12 | Chụp 402×874 và 430×932 | các buổi trên | Chụp toàn trang | `scrollWidth = clientWidth`, vùng chạm ≥ 44, không lỗi console, không request ra ngoài |

## Ca API

| Mã | Bước | Kết quả mong đợi |
|---|---|---|
| MT-92-13 | `GET /api/activities/25003648031` (cookie C) | 200; `name "Da Lat Trail Running"`, `splitSummaries` RWD_STAND 30, RWD_RUN 26, RWD_WALK 50, `route {status:"unsupported"}`, không trường toạ độ |
| MT-92-14 | `GET /api/activities/25003648031` (cookie A) | 404 `NOT_FOUND` |
