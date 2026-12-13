# Evidence #266: đọc phiếu khám bằng Claude (`/api/me/lab-results/extract`)

Chạy ngày 13/12/2026 (giờ Asia/Saigon), HEAD `6826e36`, database `kinetiq_f14_qaapi`, API cổng 4953. Người thử và
cách dựng như [../262/README.md](../262/README.md).

**Không có khoá Claude API và không có phiếu thật.** API chạy ở hai chế độ:

- **Không khoá** (`apps/api/.env` không có `ANTHROPIC_API_KEY`): MT-266-01..03, 22..26, 31, 32, 34, 36, 37. Kiểm tệp và
  đồng ý chạy trước kiểm tính năng, nên tệp hợp lệ nhận 503 `FEATURE_DISABLED` (đã qua kiểm tệp), tệp sai nhận 400.
- **Khoá giả** (`ANTHROPIC_API_KEY=sai`, `LAB_EXTRACT_DAILY_LIMIT=3`, đặt qua biến môi trường của tiến trình, không sửa
  `.env`): MT-266-04, 14..17, 19, 30, 35. Chuỗi `sai` là giá trị sai do chính tài liệu MT-266-19 quy định, không phải
  khoá. Yêu cầu qua được bước tính lượt sẽ gọi Claude, nhận 401 và trả 503 kèm hoàn lượt; bộ đếm được đặt sẵn bằng SQL
  trong `lab_extract_usage` để kiểm 429.

Tệp thử sinh bằng script trong scratchpad (không commit): ảnh nhiễu JPEG 1,4 MB, ảnh đúng 5 MB và 5 MB + 1 byte (đệm sau
JPEG), PDF 10 và 11 trang, PDF 10 MB + 1 byte, PDF 3 trang nén trong `/ObjStm`, GIF, HEIC, tệp rỗng, tệp văn bản
`note.jpg`.

| Mã | Kết quả | Evidence |
|---|---|---|
| MT-266-01 | Đạt | [MT-266-01.txt](MT-266-01.txt) |
| MT-266-02 | Đạt | [MT-266-02.txt](MT-266-02.txt) |
| MT-266-03 | Đạt | [MT-266-03.txt](MT-266-03.txt) |
| MT-266-04 | Đạt (khoá giả; `dailyLimit` 3 do cấu hình thử, gọi ba lần không đổi số lượt) | [MT-266-04.txt](MT-266-04.txt) |
| MT-266-05 | Hoãn: chưa có khoá | |
| MT-266-06 | Hoãn: chưa có khoá | |
| MT-266-07 | Hoãn: chưa có khoá | |
| MT-266-08 | Hoãn: chưa có khoá | |
| MT-266-09 | Hoãn: chưa có khoá | |
| MT-266-10 | Hoãn: chưa có khoá | |
| MT-266-11 | Hoãn: chưa có khoá | |
| MT-266-12 | Hoãn: chưa có khoá | |
| MT-266-13 | Hoãn: chưa có khoá (cần ba lượt đọc thành công) | |
| MT-266-14 | Đạt: đặt sẵn `count = 3`, lần thứ 4 trả 429 "Bạn đã dùng hết 3 lượt…", `count` giữ 3, log không có dòng gọi Claude | [MT-266-14.txt](MT-266-14.txt) |
| MT-266-15 | Đạt (biến thể khoá giả): `count = 2`, 6 yêu cầu song song cho đúng 1 yêu cầu qua bước tính lượt (503, lượt được hoàn) và 5 yêu cầu 429 | [MT-266-15.txt](MT-266-15.txt) |
| MT-266-16 | Đạt (biến thể khoá giả): Lan hết lượt, Minh Anh vẫn qua bước tính lượt, `remainingToday` của Minh Anh là 3 | [MT-266-16.txt](MT-266-16.txt) |
| MT-266-17 | Đạt (biến thể khoá giả): dòng chuyển sang 2026-12-12 thì hôm nay còn đủ 3 lượt và tạo dòng mới; biên 17:00 UTC chỉ kiểm bằng đọc `todayInVietnam` | [MT-266-17.txt](MT-266-17.txt) |
| MT-266-18 | Hoãn: chưa có khoá (cần lượt gọi Claude đủ lâu để ngắt giữa chừng) | |
| MT-266-19 | Đạt: 503 `SERVICE_UNAVAILABLE` "…Lượt này không bị trừ…", `count` giữ 1, log `kind=unavailable upstream=401`, không in khoá | [MT-266-19.txt](MT-266-19.txt) |
| MT-266-20 | Hoãn: chưa có khoá | |
| MT-266-21 | Hoãn: chưa có khoá | |
| MT-266-22 | Đạt | [MT-266-22.txt](MT-266-22.txt) |
| MT-266-23 | Đạt | [MT-266-23.txt](MT-266-23.txt) |
| MT-266-24 | Đạt | [MT-266-24.txt](MT-266-24.txt) |
| MT-266-25 | Đạt | [MT-266-25.txt](MT-266-25.txt) |
| MT-266-26 | Đạt | [MT-266-26.txt](MT-266-26.txt) |
| MT-266-27 | Hoãn: chưa có khoá. Phần kiểm được với các lượt đã gửi: log không chứa tên tệp, giá trị hay khoá, không có tệp ảnh/PDF mở trên đĩa | [MT-266-27.txt](MT-266-27.txt) |
| MT-266-28 | Hoãn: chưa có khoá | |
| MT-266-29 | Hoãn: chưa có khoá. Phần kiểm được: dòng `value: null` gửi vào `POST /api/me/lab-results` trả 400 | [MT-266-29.txt](MT-266-29.txt) |
| MT-266-30 | Đạt (biến thể khoá giả): A gửi kèm `userId` của B, dòng của B không đổi, chỉ dòng của A được cập nhật | [MT-266-30.txt](MT-266-30.txt) |
| MT-266-31 | Đạt | [MT-266-31.txt](MT-266-31.txt) |
| MT-266-32 | Đạt | [MT-266-32.txt](MT-266-32.txt) |
| MT-266-33 | Đạt: 170/170 đạt, hai route extract ĐẠT cho A và khách | [MT-266-33.txt](MT-266-33.txt) |
| MT-266-34 | Đạt | [MT-266-34.txt](MT-266-34.txt) |
| MT-266-35 | Đạt: trên API vừa khởi động, yêu cầu 1–60 trả 400, 61–62 trả 429 `RATE_LIMITED`; lượt đọc phiếu không bị tính | [MT-266-35.txt](MT-266-35.txt) |
| MT-266-36 | Đạt | [MT-266-36.txt](MT-266-36.txt) |
| MT-266-37 | Đạt | [MT-266-37.txt](MT-266-37.txt) |
| MT-266-38 | Hoãn: chưa có khoá, cần VPS Beta | |

Năm lệnh kiểm tra: [../checks/](../checks/) (`lint.txt`, `typecheck.txt`, `test.txt`, `build.txt`,
`isolation-check.txt`), cả năm `exit=0`.
