# Evidence #264: kết quả xét nghiệm (`/api/me/lab-results`)

Chạy ngày 13/12/2026 (giờ Asia/Saigon), HEAD `6826e36`, database `kinetiq_f14_qaapi`, API cổng 4953. Người thử và
cách dựng như [../262/README.md](../262/README.md). `ROW_HBA1C` = dòng HbA1c 2026-12-05 của Lan, `ROW_ANH` = dòng
LDL-C 2026-12-01 của Minh Anh. Dấu băm bảng của B: `select count(*), md5(string_agg(t::text, '|' order by id))
from lab_results t where user_id = '<ANH_ID>'`.

| Mã | Kết quả | Evidence |
|---|---|---|
| MT-264-01 | Đạt | [MT-264-01.txt](MT-264-01.txt) |
| MT-264-02 | Đạt | [MT-264-02.txt](MT-264-02.txt) |
| MT-264-03 | Đạt | [MT-264-03.txt](MT-264-03.txt) |
| MT-264-04 | Đạt | [MT-264-04.txt](MT-264-04.txt) |
| MT-264-05 | Đạt | [MT-264-05.txt](MT-264-05.txt) |
| MT-264-06 | Đạt | [MT-264-06.txt](MT-264-06.txt) |
| MT-264-07 | Đạt | [MT-264-07.txt](MT-264-07.txt) |
| MT-264-08 | Đạt | [MT-264-08.txt](MT-264-08.txt) |
| MT-264-09 | Đạt | [MT-264-09.txt](MT-264-09.txt) |
| MT-264-10 | Đạt | [MT-264-10.txt](MT-264-10.txt) |
| MT-264-11 | Đạt | [MT-264-11.txt](MT-264-11.txt) |
| MT-264-12 | Đạt | [MT-264-12.txt](MT-264-12.txt) |
| MT-264-13 | Trượt: `[]` trả đúng câu, nhưng `null` và `"abc"` chỉ trả 400 "Dữ liệu gửi lên không hợp lệ." không có `details` | [MT-264-13.txt](MT-264-13.txt) |
| MT-264-14 | Đạt | [MT-264-14.txt](MT-264-14.txt) |
| MT-264-15 | Đạt | [MT-264-15.txt](MT-264-15.txt) |
| MT-264-16 | Đạt | [MT-264-16.txt](MT-264-16.txt) |
| MT-264-17 | Đạt | [MT-264-17.txt](MT-264-17.txt) |
| MT-264-18 | Đạt | [MT-264-18.txt](MT-264-18.txt) |
| MT-264-19 | Đạt | [MT-264-19.txt](MT-264-19.txt) |
| MT-264-20 | Đạt | [MT-264-20.txt](MT-264-20.txt) |
| MT-264-21 | Đạt | [MT-264-21.txt](MT-264-21.txt) |
| MT-264-22 | Đạt | [MT-264-22.txt](MT-264-22.txt) |
| MT-264-23 | Đạt: 404, dấu băm bảng của B giữ nguyên (md5 `47c62880…`) | [MT-264-23.txt](MT-264-23.txt) |
| MT-264-24 | Đạt | [MT-264-24.txt](MT-264-24.txt) |
| MT-264-25 | Đạt | [MT-264-25.txt](MT-264-25.txt) |
| MT-264-26 | Đạt | [MT-264-26.txt](MT-264-26.txt) |
| MT-264-27 | Đạt: 404, dấu băm bảng của B không đổi | [MT-264-27.txt](MT-264-27.txt) |
| MT-264-28 | Đạt | [MT-264-28.txt](MT-264-28.txt) |
| MT-264-29 | Đạt: Admin nhận `{"results":[]}` | [MT-264-29.txt](MT-264-29.txt) |
| MT-264-30 | Đạt | [MT-264-30.txt](MT-264-30.txt) |
| MT-264-31 | Đạt | [MT-264-31.txt](MT-264-31.txt) |
| MT-264-32 | Đạt | [MT-264-32.txt](MT-264-32.txt) |
| MT-264-33 | Đạt | [MT-264-33.txt](MT-264-33.txt) |
| MT-264-34 | Đạt (dùng thành viên thử Đỗ Thị Xoá thay Lan để giữ Lan cho #266) | [MT-264-34.txt](MT-264-34.txt) |
| MT-264-35 | Đạt | [MT-264-35.txt](MT-264-35.txt), [../262/MT-262-25.txt](../262/MT-262-25.txt) |
| MT-264-36 | Đạt (14 bảng, tài liệu ghi 13 trước khi có #266) | [MT-264-36.txt](MT-264-36.txt) |
| MT-264-37 | Đạt: 170/170 đạt, 4 route lab-results và dòng DB `lab_results` ĐẠT | [MT-264-37.txt](MT-264-37.txt) |
| MT-264-38 | Đạt: dòng khớp duy nhất là chuỗi phiên bản gói `0.45.4` trong stack trace | [MT-264-38.txt](MT-264-38.txt) |
| MT-264-39 | Đạt | [MT-264-39.txt](MT-264-39.txt) |

Quan sát ngoài kỳ vọng: ở MT-264-02, dòng thứ 2 và 3 của cùng một lần gửi có `createdAt` muộn hơn `updatedAt` 1 đến
2 ms; có thể hai cột lấy giờ ở hai nơi khác nhau. Không ảnh hưởng ca nào.
