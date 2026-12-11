# Kết quả kiểm thử thủ công qa-api, E3 điểm số

Ngày chạy: 11/12/2026, giờ Asia/Saigon. Worktree `.worktrees/qa-api`, nhánh `feat/e3-qa-api`, HEAD gốc `7a3aa57` (feat/e3-core-scores).

## Tổng kết

- Ca thuộc qa-api: 131 Đạt, 2 Không đạt, 1 chưa chạy (68-07).
- Ca chuyển sang qa-ui (trình duyệt, không tính ở đây): MT-69API-09, MT-70-06. Ca UI của #56, #59 và #69-score-explain cũng thuộc qa-ui.
- Đạt/Không đạt bên dưới là kết quả của các ca trong phạm vi qa-api. Các ca 53 đến 64 được xác nhận bằng cách quét bằng chứng (có kết quả, không có dấu lỗi, vitest pass). Chưa đối chiếu từng dòng đặc tả trong phiên này, xem mục Chưa giải quyết.

## Môi trường

- Node v22.20.0, pnpm, vitest. Postgres Docker `kinetiq-postgres` tại 127.0.0.1:5433.
- Cơ sở dữ liệu `kinetiq_e3_qa`, xoá và tạo lại, `db:setup`, `migrate`, `queue:migrate` (ở `apps/worker`). Vai trò mật khẩu không đặt lại.
- API cổng 4751 (đã dừng sau bước cô lập), worker chạy theo từng kịch bản rồi dừng, máy chủ giả Garmin cổng 4759 (đã dừng).
- Khoá mã hoá và key Garmin giả chỉ nằm trong tệp quyền 600 ngoài repo. Không in ra và không có trong bằng chứng.

## Bảng kết quả

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-53-01..06 | Đặc tả 53, cấu hình và hằng số (6 ca) | Đạt | Quét bằng chứng, chưa đối chiếu từng dòng |
| MT-54-01..10 | Đặc tả 54, công thức (10 ca) | Đạt | Quét bằng chứng, chưa đối chiếu từng dòng |
| MT-55-01..13 | Ngày nền, kiểm tra hợp lệ (13 ca) | Đạt | Có ca con 06a/b/c và 07a/b, đều có bằng chứng |
| MT-58-01..13 | Hồi phục (13 ca) | Đạt | Có vitest MT-58-03 và kết quả gộp 03/04 |
| MT-61-01..11 | Giấc ngủ (11 ca) | Đạt | Có vitest MT-61-01 và MT-61-07 |
| MT-63-01..11 | Căng thẳng (11 ca) | Đạt | Đặc tả 63 có 3 tiêu đề, bằng chứng đánh số 01 đến 11 |
| MT-64-01..14, demo | Tải, mục tiêu, vùng (14 ca và demo) | Đạt | Demo ghi ở MT-64-demo-qa.txt |
| MT-66-01 | Backfill 28 ngày | Đạt | 28/28 ngày, lần này 4 khúc |
| MT-66-02 | Tính lại 28 ngày | Đạt | 71 dòng ghi, 0 xoá |
| MT-66-03 | Hợp đồng dữ liệu scores:show | Đạt | Chạy xác nhận từ `apps/api` (xem Lệch kịch bản) |
| MT-66-04 | Tính lại hai lần cho cùng bảng | Đạt | Bảng không đổi |
| MT-66-05 | Tính riêng 10/11 | Đạt | Không đổi bảng |
| MT-66-06 | Đổi dữ liệu rồi khôi phục | Đạt | Ngày thiếu HRV giữ dòng `recovery` null có cờ, đúng quy tắc 0011 |
| MT-66-07 | Worker thật ghi cùng nội dung | Đạt | Băm trong cửa sổ 18/10 đến 14/11 bằng lệnh dev. Worker còn ghi dòng từ 15/11 (ngoài cửa sổ) |
| MT-66-08 | Hồ sơ nhịp tim đổi | Đạt | Sync khôi phục 190 từ nguồn, xếp job 28 ngày, completed |
| MT-66-09 | RLS giữa A và B | Đạt | A không đọc, sửa, xoá, chèn dữ liệu của B |
| MT-67-01 | Lượt tính lại lịch sử, 3 lô | Đạt | 6 job completed, 0 lỗi |
| MT-67-02 | Đổi phiên bản bằng biến dev | Đạt | Từ chối production và sai dạng với đúng thông báo. Mẫu tiến trình không bắt được (xem Lệch) |
| MT-67-03 | Kill -9 giữa lô, tiếp tục | Đạt | Lô 2 retry 1 rồi completed, 0 dòng trùng khoá |
| MT-67-04 | --force và tính lại lặp | Đạt | Băm A1=A2=A3, B1=B2 |
| MT-67-05 | scores:recompute-all, bỏ qua và phiên bản khác | Đạt | Bỏ qua đúng người, job 1.1.4 bị worker bỏ qua, 0 dòng 1.1.4 |
| MT-67-06 | RLS và B không đổi A | Đạt | A không đọc, sửa, xoá, chèn dữ liệu của B |
| MT-68-01..06 | Spike calibration (6 ca) | Đạt | Quét bằng chứng, chưa đối chiếu từng dòng |
| MT-68-07 | Quét rò rỉ bằng key spike | Chưa chạy | Cần quyết định về key spike (xem Chưa giải quyết) |
| MT-69API-01..03 | Điểm API, đọc và xác thực | Đạt | Bằng chứng JSON và txt |
| MT-69API-04 | Ngày sai dạng | Đạt | 6 ngày sai đều 400 |
| MT-69API-05 | Đọc điểm | Đạt | Bằng chứng JSON |
| MT-69API-06 | Cô lập A và B (isolation:check) | Đạt | 152/152 lượt đạt, 70 route, cổng 4751 |
| MT-69API-07..08 | Admin, phiên, 401 | Đạt | Bằng chứng JSON |
| MT-PROFILE-01..13 | Hồ sơ /api/me/profile (13 ca) | Đạt | Các 400 có chủ đích là ca kiểm tra đầu vào sai |
| MT-HRZ-01..06 | Đồng bộ vùng nhịp tim | Đạt | HRZ-03 chạy lại không đổi dữ liệu, HRZ-05 và 06 RLS đạt |
| MT-70-01..04 | Migration 0010 và 0011, backfill, tính lại | Đạt | Bằng chứng trước và sau |
| MT-70-05 | GET /api/scores/:date | Không đạt | Ngày 22/10 trả object `recovery` (value null, flags rỗng), đặc tả là không có dòng |
| MT-70-07 | PUT profile xếp job 28 ngày | Đạt | Một job, 28 ngày kết thúc hôm nay, 400 không xếp job |
| MT-70-08 | Chạy lại cho cùng kết quả | Không đạt | Băm trước lần 1 khác (98 dòng, sau đó 70). Lần 2 và ngày riêng khớp nhau |
| MT-69API-09 | Trình duyệt 402x874 | Chuyển qa-ui | Bằng chứng có sẵn dùng cổng 4761 và 4765, chưa kiểm lại |
| MT-70-06 | Trình duyệt 402x874 | Chuyển qa-ui | Cùng lý do |

Tổng trong phạm vi qa-api: 131 Đạt, 2 Không đạt, 1 chưa chạy.

## Chỗ kịch bản lệch thực tế

- MT-66-03: lần chạy đầu từ `apps/worker` lỗi `Cannot find module '@kinetiq/contracts'`, do phụ thuộc nằm ở `apps/api`. Chạy lại từ `apps/api`, kết quả đạt. Đây là lỗi môi trường của script kiểm tra, không phải của sản phẩm.
- MT-67: script dùng cửa sổ 30 ngày (16/10 đến 14/11) thay vì 28 ngày, nên số dòng là 77 thay vì 71. Các khẳng định tương đối (băm bằng nhau, không trùng khoá, bỏ qua đúng) vẫn được kiểm. Mẫu tiến trình trong MT-67-02 chụp sau khi các lô đã xong, nên cả mẫu đều là 77 | 77 và không chứng minh được tiến trình.
- MT-67: lần chạy đầu bị treo do `$(start_worker ...)` giữ đường ống. Đã dừng, xoá dữ liệu `mt67-*` và chạy lại từ đầu. Lỗi nằm ở script, không ở sản phẩm.
- MT-66: phần 2 cũng treo cùng nguyên nhân và được thay bằng `run-66-tail.sh` (đã chạy xong, MT-66-07 đối chiếu theo cửa sổ 28 ngày, MT-66-08 chạy lại sạch).
- MT-70-05 và MT-70-08: bản sao thành viên được tạo bằng SQL từ `mt70-a` (98 dòng điểm, 22 sleep, 28 daily_metrics, `raw_payload_id` đặt null). Bản sao không phải trạng thái đã tính toán với đầu vào của nó, xem Lỗi bên dưới.
- MT-69API-09 và MT-70-06 là ca trình duyệt, không chạy ở qa-api.
- Phiên bản commit: đặc tả yêu cầu `Co-Authored-By: Claude Opus 5.5`, nhưng chỉ dẫn hệ thống mới nhất yêu cầu `Claude Haiku 5.5`. Commit dùng dòng Haiku 5.5.

## Lỗi (có lệnh tái hiện)

1. Job tính lại điểm cho người đã bị xoá bị retry mãi.
   - Quan sát: `pgboss.job` có job `recompute-scores` của người không còn trong bảng `user`, trạng thái `retry`. Worker log `scores_user_id_user_id_fk` (SQLSTATE 23503).
   - Tái hiện: xoá một thành viên khi còn job `recompute-scores` đang chờ, rồi chạy worker.
   - Kỳ vọng: job bị loại bỏ hoặc bỏ qua, không retry. Hiện tại job retry và lỗi lặp lại, không chặn job của người khác.
   - Mức: trung bình, không chặn luồng chính.
2. MT-70-05, ngày 22/10 trả object `recovery` với value null và flags rỗng.
   - Lệnh: `GET /api/scores/2026-10-22` với bản sao thành viên. Bằng chứng ở `70-nullable/MT-70-05-qa.json`.
   - Kỳ vọng theo đặc tả: không có dòng `recovery`.
   - Nguồn gốc chưa xác định: `mt70-a` hiện không còn dòng recovery cho 22/10. Cần xác định xem dòng đó có trong bản sao lúc đó hay không.
3. MT-70-08, băm ban đầu khác băm sau lần 1.
   - Bản sao có 98 dòng (71 trong cửa sổ, 27 ngoài). Lần tính đầu xoá 28 dòng trong cửa sổ, còn 70.
   - Từ lần 2 trở đi băm khớp, `dong_xoa 0`. Tính ổn định đạt, khác biệt do điểm xuất phát của bản sao.

## Mã hoá và rò rỉ

- Quét toàn bộ `evidence/` với các giá trị bí mật của phiên (mật khẩu, mật khẩu tạm, cookie, key Garmin giả, khoá mã hoá, secret xác thực): không còn kết quả nào sau khi che.
- Còn lại: URL cấu hình, RP ID passkey và nhãn thành viên thử (`mt66-a`, `mthrz-a`, ...), không phải thông tin nhạy cảm.
- Đã che: user id dạng 32 ký tự trong các tệp JSON setup và trong `MT-67-06-qa.txt`, `MT-PROFILE-08-qa.json`, `MT-53-03-qa.txt`, `MT-69API-06-qa.json`. Email thử `@kinetiq.test` và `@kinetiq.local` cũng đã che.
- `68-spike/MT-68-01-connect.txt` là tệp đã commit trên nhánh spike, đã che một email thử. Thay đổi này nằm trong diff.

## Chưa giải quyết

1. Ca 53 đến 64 và 68-01..06 được xác nhận bằng quét bằng chứng, chưa đối chiếu từng dòng đặc tả. Có cần chạy đối chiếu đầy đủ không?
2. MT-68-07 (quét rò rỉ bằng key spike): cần quyết định có đọc giá trị key spike để so khớp hay không.
3. Nguồn gốc dòng recovery null của 22/10 trong bản sao (MT-70-05).
4. Có sửa lỗi job retry cho người đã xoá (mục Lỗi 1) trước khi merge không.
5. MT-69API-09 và MT-70-06: bằng chứng hiện có dùng cổng 4761 và 4765, không phải cổng qa-api. Qa-ui cần chạy lại trên `kinetiq_e3_qaui`.
6. Thay đổi che email trong `68-spike/MT-68-01-connect.txt` có nên commit trên nhánh này không.
