# Kết quả kiểm thử Epic E2 (#29): Kết nối và đồng bộ Garmin

Cập nhật 09/12/2026, nhánh `feat/e2-garmin-sync`. Ba lượt kiểm thử độc lập, mỗi lượt một database riêng
trên Postgres Docker `kinetiq-postgres` (cổng 5433):

| Lượt | Commit | Database | Phạm vi | Kết quả | Chi tiết |
|---|---|---|---|---|---|
| QA back-end | `ca35a18` | `kinetiq_e2_qa` | 129 ca, kịch bản #32–#49, máy chủ Garmin giả cổng 4659 | 127 đạt, 2 không đạt; sau sửa: **129/129** | [results-api.md](results-api.md), [isolation-retest.txt](isolation-retest.txt) |
| QA giao diện | `6eaaff0` | `kinetiq_e2_qaui` | 75 ca, kịch bản #31, #35, #48, #50; ảnh 402×874 và 430×932 | 71 đạt, 3 không đạt, 1 bỏ qua; sau sửa: **73 đạt, 1 không đạt, 1 bỏ qua** | [results-ui.md](results-ui.md), [35/MT-35-12-15-retest.txt](35/MT-35-12-15-retest.txt) |
| Key Garmin thật | `6eaaff0` | `kinetiq_e2_real` | Kết nối, kiểm tra, nạp 28 ngày, `POST /api/sync`, giãn cách, đồng bộ lại | **12/12 đạt** | [real-key/README.md](real-key/README.md) |

Mọi evidence đã quét: không có key Garmin, mật khẩu, cookie, token, `KINETIQ_ENCRYPTION_KEY`,
`KINETIQ_AUTH_SECRET`. Evidence từ key thật chỉ có phản hồi API đã che, số dòng và ngày.

## Đối chiếu tiêu chí chấp nhận của 18 story

| Story | Tiêu chí chấp nhận | Kết quả | Bằng chứng chính |
|---|---|---|---|
| #31 DS | Luồng 4 màn có trạng thái key sai và đang nạp lịch sử; mỗi lỗi có cách khắc phục | Đạt (16/17; MT-31-12 cần iPhone thật) | `31/` |
| #32 BE | Cột không chứa bản rõ; log không in key | Đạt | `32/`, `real-key/MT-REAL-01.txt` |
| #33 BE | Đổi adapter/nguồn không sửa code gọi; key hỏng trả lỗi tiếng Việt | Đạt (sau sửa fixture cách ly) | `33/`, `real-key/MT-REAL-03-check.json` |
| #34 BE | Không thử lại vô hạn; người dùng thấy cảnh báo | Đạt | `34/`, `35/` (MT-35-22) |
| #35 FE | Key sai hiện lỗi kèm hướng dẫn | Đạt (sau sửa focus và h1) | `35/` |
| #37 BE | Chuẩn hoá lại từ payload thô cho kết quả giống hệt | Đạt | `37/` |
| #38 BE | Chạy cùng cửa sổ hai lần, số dòng không đổi | Đạt (cả với key thật) | `38/`, `real-key/MT-REAL-12-idempotent.txt` |
| #39 BE | Ngắt giữa chừng rồi chạy lại không trùng dòng | Đạt; từ 10/12 nạp song song tối đa 3 người, không có 429 | `39/`, `39/MT-39-PAR.txt`, `real-key/MT-REAL-04-backfill.txt` |
| #40 PO | Quy định nguồn cho giấc ngủ, buổi tập, khoảng trùng | Đạt | `40/`, `docs` quy tắc đa thiết bị |
| #41 BE | Khoảng trùng không bị tính strain hai lần | Đạt | `41/` |
| #43 BE | Khởi động lại giữa giờ không sinh job trùng | Đạt | `43/` |
| #44 BE | Đủ 7 job mỗi người; tin 07:00 chạy 06:45 | Đạt; từ 10/12 mốc trước tin sáng trùng mốc cố định được gộp (tin 06:15 còn 6 job) theo quyết định của chủ dự án | `44/`, `44/MT-44-10.txt` |
| #45 BE | Tôn trọng `Retry-After`; một người lỗi không chặn người khác | Đạt | `45/` |
| #46 BE | Payload mới của ngày đã qua làm điểm ngày đó cập nhật | Đạt ở phần xếp job tính lại; cách tính điểm thuộc E3 | `46/` |
| #48 DS | Đủ bốn trạng thái nút | Đạt (11/12; MT-48-06 lệch kịch bản trên trang thử) | `48/` |
| #49 BE | Bấm lần hai trong 5 phút nhận 429 kèm số giây chờ | Đạt (cả với key thật) | `49/`, `real-key/MT-REAL-08-post-sync-cooldown.json` |
| #50 FE | Dữ liệu mới dưới 60 giây; bấm lại hiện "Thử lại sau mm:ss" | Đạt: 22–24 giây với máy chủ giả, 28 giây với key thật | `50/`, `real-key/MT-REAL-07-run-final.json` |

## Lỗi tìm thấy và cách xử lý

| Mã | Mức | Mô tả | Xử lý |
|---|---|---|---|
| MT-35-12 | Trung bình (trợ năng) | Sau lỗi máy chủ, focus về khung màn thay vì ô key | Đã sửa `d68d6fa`, chạy lại đạt |
| MT-35-15 | Trung bình (trợ năng) | Màn lỗi tải kết nối Garmin không có `h1` | Đã sửa `d68d6fa`, chạy lại đạt |
| L1 (MT-33A-11, MT-49-10) | Trung bình | `isolation:check` luôn đỏ vì fixture thiếu dòng `history_backfills` cho B (không có rò rỉ) | Đã sửa `23d3ec7`, 140/140 đạt |
| O1 (MT-34-05) | Thấp | Log worker ghi "lỗi hệ thống" khi key cần nhập lại | Đã sửa `23d3ec7`: log in lời lỗi thật |
| MT-48-06 | Thấp | Trang thử `/thu-dong-bo` sau lỗi không chạy lại ngay; màn thật đúng | Để nguyên, chỉ là trang thử |
| O2 (MT-43-05) | Thấp | Job `sync-user` của người đã xoá lỗi khoá ngoại, thử lại 3 lần | Chưa sửa |
| O3 (MT-39-06) | Thấp, cần quyết định | Hàng đợi nạp lịch sử chạy từng job một; người kết nối sau chờ ~3 phút mỗi người đứng trước | Chưa sửa |
| O4 (MT-49-07) | Thấp | Giới hạn 60 yêu cầu/phút mỗi IP mỗi route; cả nhà chung NAT dùng chung giới hạn | Chưa sửa (giao diện hỏi mỗi 2 giây nên chưa chạm) |
| Worker dừng giữa nạp lịch sử | Thấp | SIGTERM khi đang nạp thì job `active` tới 1 giờ | Chưa sửa |
