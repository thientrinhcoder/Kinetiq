# Evidence #262: chiều cao và hút thuốc trong hồ sơ

Chạy ngày 13/12/2026 (giờ Asia/Saigon) trên HEAD `6826e36` của `feat/f1.4-health-profile`, database riêng
`kinetiq_f14_qaapi` (`kinetiq-postgres:5433`), API cổng 4953 chạy từ worktree `qa-api`. Người thử: Admin
Trịnh Quản Trị, thành viên Trần Thị Lan (A, `<LAN_ID>`), Nguyễn Minh Anh (B, `<ANH_ID>`) và Lê Văn Tạm
(`<C_ID>`, dùng cho ca mật khẩu tạm). Mã người dùng đã che; cookie nằm trong tệp jar ngoài repo, không in.

Ghi chú cách dựng:

- Thành viên hiện được tạo bằng link mời (`POST /api/admin/users` rồi `POST /api/auth/invite/accept`), không còn mật
  khẩu tạm. Mỗi thành viên được gắn một dòng `passkey` giả bằng SQL (cách `isolation:check` làm) để không bị chặn
  `PASSKEY_REQUIRED`. Ca "mật khẩu tạm" dùng Lê Văn Tạm với `must_change_password = true` đặt bằng SQL.
- MT-262-21 chạy trên Minh Anh trước khi chạy `queue:migrate`, để Lan còn "chưa có dòng profiles" cho MT-262-01/02.
- Đếm job: `select count(*) from pgboss.job where name = 'recompute-scores' and data->>'userId' = '<id>'`.

| Mã | Kết quả | Evidence |
|---|---|---|
| MT-262-01 | Đạt | [MT-262-01.txt](MT-262-01.txt) |
| MT-262-02 | Đạt | [MT-262-02.txt](MT-262-02.txt) |
| MT-262-03 | Đạt | [MT-262-03.txt](MT-262-03.txt) |
| MT-262-04 | Đạt: đổi chiều cao rồi hút thuốc, job vẫn 0, `updated_at` tăng | [MT-262-04.txt](MT-262-04.txt) |
| MT-262-05 | Đạt: +1 job, 28 ngày 2026-11-16..2026-12-13 | [MT-262-05.txt](MT-262-05.txt) |
| MT-262-06 | Đạt | [MT-262-06.txt](MT-262-06.txt) |
| MT-262-07 | Đạt | [MT-262-07.txt](MT-262-07.txt) |
| MT-262-08 | Đạt; bổ sung `{ current, 2019 }` cũng 400, DB và số job không đổi | [MT-262-08.txt](MT-262-08.txt) |
| MT-262-09 | Đạt | [MT-262-09.txt](MT-262-09.txt) |
| MT-262-10 | Đạt | [MT-262-10.txt](MT-262-10.txt) |
| MT-262-11 | Đạt | [MT-262-11.txt](MT-262-11.txt) |
| MT-262-12 | Đạt | [MT-262-12.txt](MT-262-12.txt) |
| MT-262-13 | Đạt | [MT-262-13.txt](MT-262-13.txt) |
| MT-262-14 | Đạt | [MT-262-14.txt](MT-262-14.txt) |
| MT-262-15 | Trượt (câu chữ): 99, 231, 99.9, 230.1, `"172"` đều 400 ở `heightCm`, DB không đổi, nhưng câu là "Chiều cao phải từ 100 đến 230 cm." thay vì câu trong tài liệu | [MT-262-15.txt](MT-262-15.txt) |
| MT-262-16 | Đạt | [MT-262-16.txt](MT-262-16.txt) |
| MT-262-17 | Trượt (câu chữ): 400 ở `smokingStatus` nhưng câu là "Hãy chọn Chưa từng hút, Đã bỏ, Đang hút hoặc Chưa trả lời." | [MT-262-17.txt](MT-262-17.txt) |
| MT-262-18 | Đạt | [MT-262-18.txt](MT-262-18.txt) |
| MT-262-19 | Đạt | [MT-262-19.txt](MT-262-19.txt) |
| MT-262-20 | Đạt | [MT-262-20.txt](MT-262-20.txt) |
| MT-262-21 | Đạt: lần đầu 200, lần hai 503, sau `queue:migrate` 200 | [MT-262-21.txt](MT-262-21.txt) |
| MT-262-22 | Đạt | [MT-262-22.txt](MT-262-22.txt) |
| MT-262-23 | Đạt | [MT-262-23.txt](MT-262-23.txt) |
| MT-262-24 | Đạt | [MT-262-24.txt](MT-262-24.txt) |
| MT-262-25 | Đạt: hai lần migrate thành công, lần thêm không đổi số migration hay md5 schema; dòng cũ nhận `unspecified` (thử trên database tạm, áp 0000..0013 rồi 0014 bằng psql) | [MT-262-25.txt](MT-262-25.txt) |
| MT-262-26 | Đạt: `profiles` ĐẠT; nay RLS phủ 14 bảng (thêm `lab_extract_usage` của #266), tài liệu ghi 13 | [MT-262-26.txt](MT-262-26.txt) |
| MT-262-27 | Đạt | [MT-262-27.txt](MT-262-27.txt) |
| MT-262-28 | Đạt | [MT-262-28.txt](MT-262-28.txt) |

Ca bắt buộc của phase 4: chiều cao 99/231 trả 400 tiếng Việt (MT-262-15), `smokingQuitYear` kèm trạng thái không
phải `former` trả 400 (MT-262-08 gồm cả ca `current`, MT-262-09), chỉ đổi chiều cao không xếp job (MT-262-04) đều đạt về hành vi.
