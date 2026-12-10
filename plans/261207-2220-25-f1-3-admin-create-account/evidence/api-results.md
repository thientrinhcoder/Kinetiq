# Kết quả manual test API story #27 (qa-api)

## Môi trường

- Commit: `df3d0b7` (`feat/f1.3-admin-accounts`, HEAD tách rời trong worktree `.worktrees/qa-api`), sạch, không có thay đổi mã.
- Database: `kinetiq_f13_qa_api` trên container `kinetiq-postgres`, cổng 5433. Database được tạo mới bằng `db:setup`, migrate thành công.
- API: cổng 4341, `KINETIQ_AUTH_URL=http://localhost:4341`. Tiến trình khởi động nền, đã dừng (node PID 60523, pnpm PID 60505). Cổng 4341 trống sau khi dừng.
- Ngày giờ chạy: 08/12/2026, 21:44 đến 21:46 (Asia/Saigon).
- Seed Admin: `admin@kinetiq.local` (id `wXqaSEKsnkmpaptq1EqSrfbV2BGwAyD6`), chạy trước khi ghi evidence; đầu ra in trong `evidence/27/MT-27-01.txt`.
- Công cụ: script Python chuẩn thư viện (`urllib`) gọi HTTP thật, ghi `evidence/27/MT-27-NN.json`; ca kiểm database chạy `psql` qua `docker exec` và ghi `MT-27-NN.txt`.

## Kết quả

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-27-01 | Seed Admin, danh sách ban đầu chỉ có Admin | Đạt | Seed chạy trước harness. `GET` trả 200 với một Admin, `mustChangePassword: false`. |
| MT-27-02 | Admin tạo thành viên Trần Thị Lan | Đạt | 201, `role: member`, `mustChangePassword: true`. |
| MT-27-03 | Chuẩn hoá họ tên và email | Đạt | Tên cắt khoảng trắng, email về chữ thường. |
| MT-27-04 | Danh sách: Admin trước, rồi theo thời điểm tạo | Đạt | Thứ tự Admin, Lan, Khôi. `createdAt` tăng dần. |
| MT-27-05 | Cờ và mật khẩu trong database | Đạt | `member\|t` cho hai thành viên, `admin\|f` cho Admin. Mỗi tài khoản có `credential` đã băm. |
| MT-27-06 | Email trùng khác hoa thường | Đạt | 409 `EMAIL_TAKEN`. Số tài khoản vẫn là 3. |
| MT-27-07 | Mật khẩu tạm yếu | Đạt | Ba mật khẩu đều 400 `WEAK_PASSWORD`. Không tạo `hung.pham`. |
| MT-27-08 | Gửi kèm `role` hoặc trường lạ | Đạt | 400 `VALIDATION_FAILED`, nêu đúng `role` và `mustChangePassword`. Không tạo tài khoản. |
| MT-27-09 | Thân không hợp lệ | Đạt | Nêu `name` và `email`, và `name` dài tối đa 80. Không tạo tài khoản. |
| MT-27-10 | Chưa đăng nhập | Đạt | `GET` và `POST` đều 401 `UNAUTHENTICATED`. |
| MT-27-11 | Người mới đăng nhập phải đổi mật khẩu | Đạt, lệch kịch bản | `GET /api/admin/users` trả 403 `PASSWORD_CHANGE_REQUIRED`. Xem mục lệch kịch bản về shape của `/api/me`. |
| MT-27-12 | `member` gọi API Admin nhận 403 | Đạt | Đổi mật khẩu 204. Sau đó `GET` và `POST` đều 403 `FORBIDDEN`. Database không có `hung.pham`. |
| MT-27-13 | Không có đăng ký công khai | Đạt | 400 `EMAIL_PASSWORD_SIGN_UP_DISABLED`. Không tạo tài khoản. |
| MT-27-14 | Đường plugin admin bị khép | Đạt | Cả năm lời gọi đều 404. Database vẫn 3 tài khoản, Lan vẫn `member`. |
| MT-27-15 | Admin vẫn đặt lại mật khẩu tạm (hồi quy F1.2) | Đạt | `POST /api/admin/users/reset-password` trả 204. |

Tổng: 15 ca, 15 Đạt, 0 Không đạt, 0 bỏ qua.

Đối chiếu AC #27 "`member` gọi nhận 403": được xác nhận ở cả hai trạng thái của Lan. Trước khi đổi mật khẩu, `GET` trả 403 `PASSWORD_CHANGE_REQUIRED` (MT-27-11). Sau khi đổi, `GET` và `POST` trả 403 `FORBIDDEN` (MT-27-12).

## Chỗ kịch bản lệch thực tế

1. **MT-27-11, shape của `GET /api/me`.** Kịch bản mong đợi `"role":"member","mustChangePassword":true` ở mức cao nhất. Thực tế trả `{"user": {id, email, name, role: "member", mustChangePassword: true, hasPasskey: false}}`, khớp `MeResponseSchema` trong `packages/contracts/src/auth.ts`. Đây là lệch của kịch bản, không phải lỗi API. Nên sửa mô tả ca MT-27-11 trong `manual-tests/27-be-admin-create-account.md` cho đúng shape này. Tôi không sửa kịch bản vì không thuộc phạm vi của agent kiểm thử.
2. **Seed không nằm trong harness HTTP.** Kịch bản đặt seed ở MT-27-01 cùng lượt chạy. Tôi chạy seed một lần bằng lệnh `pnpm --filter @kinetiq/api seed:admin` trước, rồi ghi harness. Đầu ra seed khớp kịch bản.
3. **Mô tả `set-auth-token` và cookie trong kịch bản.** Đăng nhập lấy bearer từ header `set-auth-token` như kịch bản mô tả, nên không có cookie nào được gửi trong evidence.
4. **`db:setup` ghi lại mật khẩu role.** Script in "Đã cập nhật role kinetiq_owner" và "kinetiq_app". Mật khẩu lấy từ `.env` của `f13-int`, giống giá trị hiện có nên không đổi gì trên các database khác. Kịch bản cảnh báo đổi mật khẩu role làm hỏng luồng khác, nên cần kiểm lại nếu `.env` của các worktree khác lệch nhau.

## Quét bí mật

- Không tìm thấy giá trị mật khẩu Admin, mật khẩu tạm, mật khẩu mới hoặc các mật khẩu literal của kịch bản trong `evidence/27/`.
- Không có bearer, cookie hoặc `set-auth-token` chưa che. Mọi header nhạy cảm đều là `"<đã che>"`.
- Mọi file `MT-27-*.json` là JSON hợp lệ.
- Tệp `evidence/27/isolation-check-output.txt` không do lượt này tạo ra. Nó chứa ID người dùng thử của một lượt kiểm tách biệt dữ liệu và không chứa mật khẩu hay token. Giữ nguyên, không xoá.

## Evidence

- `evidence/27/MT-27-01.json` đến `MT-27-15.json`: request và response. Ca 01 đến 15 đều có JSON.
- `evidence/27/MT-27-01.txt`, `MT-27-05.txt`, `MT-27-06.txt`, `MT-27-07.txt`, `MT-27-08.txt`, `MT-27-09.txt`, `MT-27-11.txt`, `MT-27-12.txt`, `MT-27-13.txt`, `MT-27-14.txt`: kết quả SQL và đầu ra seed.

## Ca Không đạt

Không có.

## Tồn đọng

- Database `kinetiq_f13_qa_api` và worktree `.worktrees/qa-api` được giữ lại để chạy lại. Thư mục `dist/` và `node_modules/` đã được tạo, đều nằm trong `.gitignore`.
- File `.env` và `apps/api/.env` trong worktree `qa-api` được chép từ `f13-int` và đã đổi tên database và cổng. Chúng nằm trong `.gitignore`.
- Chưa có câu hỏi mở về kết quả. Cần quyết định sửa mô tả MT-27-11 trong kịch bản (mục lệch 1).
