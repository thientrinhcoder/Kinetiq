# Kiểm thử tay luồng D: lịch sử theo ngày, tuần, tháng, năm

Môi trường: DB `kinetiq_e8_d`, API 4124, web 4224, máy chủ giả `tools/garmin-fake` 4639 có dữ liệu 04/08–31/12/2026, worker
đặt `KINETIQ_WORKER_DISABLE_SCHEDULE=1`. Ngày chạy 31/12/2026. Không gọi Garmin thật. Ba tài khoản tạm `lab-d-1`, `lab-d-2`,
`lab-d-perf` được xoá sau khi thử.

Bằng chứng trong `evidence/D/` đã thay mọi số sức khoẻ bằng `[đã che]`. Bản gốc và ảnh màn hình chỉ nằm trên máy, ở
`data/e8-evidence/history/` của worktree (thư mục bị git bỏ qua).

| Mã | Đầu vào | Kết quả mong đợi | Kết quả thật | Bằng chứng |
|---|---|---|---|---|
| MT-E8-D-01 | Code cũ: lần đồng bộ thành công gần nhất 18/12, `POST /api/sync` ngày 31/12 | Xem lỗ có thật không | Lỗ có thật: chỉ hỏi 29–31/12, thiếu 19–28/12; khoá `435d1c0e` 27 lời gọi | `01` |
| MT-E8-D-02 | Code mới, cùng tình huống | Hỏi từ 16/12 (18/12 − 2) | ĐẠT: 16 ngày 16–31/12, 92 lời gọi, cách nhau ít nhất 2001 ms, `daily_metrics` đủ 16 ngày | `02` |
| MT-E8-D-03 | Đồng bộ lại ngay sau đó (không có lỗ) | Vẫn 3 ngày, số lời gọi như cũ | ĐẠT: hỏi 29–31/12, 25 lời gọi (trước khi sửa: 27) | nhật ký máy chủ giả, không lưu tệp |
| MT-E8-D-04 | `POST …/history` với `5y`; tạm dừng khi chưa có lượt; `2y`; bấm lần hai | 400, 409, 202, 409, lời tiếng Việt | ĐẠT. Lần đầu lời lỗi của `5y` là tiếng Anh (có trong `03`); đã sửa và gọi lại, trả "Chỉ nhận 3m, 1y hoặc 2y." | `03` |
| MT-E8-D-05 | Tạm dừng giữa khúc, đợi, nạp tiếp, nạp tiếp lần hai | Khúc dở ghi xong (21 → 28 ngày), không có khúc mới; 200, 202, 409 | ĐẠT | `04` |
| MT-E8-D-06 | Garmin trả 429 giữa khúc, `Retry-After` 120 giây | Dừng ngay, giữ điểm dừng, hẹn trong khung đêm | ĐẠT: đúng một lời gọi 429, hẹn 23:40 giờ Việt Nam | `05` |
| MT-E8-D-07 | Đổi giờ hẹn của job bằng SQL, `kill -9` worker giữa khúc, bật lại | Khúc dở được chạy lại | ĐẠT: khoảng 2 phút sau tự chạy lại, `sync_runs` cũ thành `failed` kèm lời | `06` |
| MT-E8-D-08 | Nguồn hết dữ liệu trước 04/08 (con trỏ được đặt bằng SQL ở 17/08 để rút ngắn) | Dừng sau 28 ngày trống | ĐẠT: `done`, `sourceExhausted`, `loadedFrom` 04/08/2026 | `06`, ảnh `35` |
| MT-E8-D-09 | Tính lại sau phần nạp | Theo thứ tự ngày, từ ngày cũ nhất tới hôm nay | ĐẠT: 11 lô từ 04/08 tới 31/12, sau đó `recompute-derived` cùng khoảng | nhật ký worker, không lưu tệp |
| MT-E8-D-10 | Phần đầu 4 khúc xong bình thường khi còn dữ liệu | Tự hẹn phần kế vào đêm, không chạy tiếp ban ngày | ĐẠT: 7 → 35 ngày, phần kế (13 khúc) hẹn 23:41 giờ Việt Nam | `09` |
| MT-E8-D-11 | `GET /api/metrics/trend` 30, 365, all, all theo năm, 90 theo tuần, tham số sai | 30 ngày không có trường mới; khoảng dài có `bucket`, `avg`, `min`, `max`, `daysWithData`; bước chân có `sum`; sai trả 400 | ĐẠT; trung bình, thấp, cao, số ngày của hai tuần cuối khớp truy vấn SQL độc lập | `07` (đã che) |
| MT-E8-D-12 | p95 với 3 năm dữ liệu, 52 chỉ số × 10 lượt × 6 kiểu hỏi, đặt `KINETIQ_RATE_LIMIT_PER_MIN` cao khi đo | Dưới 300 ms | ĐẠT: p95 cao nhất 14,3 ms, chậm nhất 48,5 ms; 12 lời gọi song song p95 28,5 ms. Không thêm chỉ mục hay bảng tổng hợp | `08` |
| MT-E8-D-13 | Web 402 và 430: chọn Tất cả, Năm, Tháng, Tuần; phím mũi tên trên biểu đồ | Tự chọn kỳ, đổi được, không tràn ngang, câu đọc đúng kỳ | ĐẠT trên Chrome giả lập kích thước iPhone; chưa thử Safari hay máy thật | ảnh `20`–`23` |
| MT-E8-D-14 | Web `/toi/garmin`: nạp 1 năm, tạm dừng, huỷ | Nút đổi theo trạng thái, không tự bắt đầu | ĐẠT | ảnh `30`–`35` |
| MT-E8-D-15 | `rls:check` | Bảng mới có RLS | ĐẠT: đủ 34 bảng | |
| MT-E8-D-16 | `isolation:check` | Mọi route và bảng đạt | TRƯỢT 6/269: `ai_settings`, `ai_keys`, `ai_conversations`, `ai_messages`, `ai_memories`, `ai_usage` chưa có dữ liệu thử. Các lượt còn lại đạt, gồm route và bảng của luồng D | |
| MT-E8-D-17 | Garmin thật | | HOÃN: không gọi Garmin thật theo yêu cầu | |

## Sửa sau rà soát trước phát hành

Chạy lại 31/12/2026 với máy chủ giả ở cổng 4649 (4639 đang do luồng khác dùng). Hai tài khoản tạm đã xoá. Quan sát bằng
truy vấn DB và nhật ký máy chủ giả, không lưu tệp riêng.

| Mã | Đầu vào | Kết quả mong đợi | Kết quả thật |
|---|---|---|---|
| MT-E8-D-18 | Tạm dừng khi khúc cuối đang chạy, đợi xong, bấm nạp tiếp | Lượt `done`, không 500 | ĐẠT: `done` 48/48 ngày; nạp tiếp trả 202 `done` |
| MT-E8-D-19 | Đặt bằng SQL dòng kẹt sẵn `paused`, không còn điểm dừng, bấm nạp tiếp | Tự sửa thành `done` | ĐẠT: 202 `done` |
| MT-E8-D-20 | Kết thúc phần nạp | Job tính lại nằm cùng transaction | ĐẠT: `created_on` của job trùng `updated_at` của tiến độ tới micro giây |
| MT-E8-D-21 | Xong 7 ngày, tạm dừng, `kill -9` worker giữa khúc kế, bật lại | Không gọi Garmin thêm, phần đã nạp vẫn được tính lại | ĐẠT: job thử lại xếp tính lại từ 13/11; dòng `sync_runs` dở thành `failed` |
| MT-E8-D-22 | Lỗ 16 ngày; `kill -9` sau khúc đầu 25–31/12 (lùi mốc bắt đầu của job bằng SQL để khỏi chờ hạn 15 phút) | Khúc đầu còn, lần sau không kéo lại cả cửa sổ | ĐẠT: lần sau hỏi 29–31/12 rồi 18–24/12, không hỏi lại 25–28/12 |
| MT-E8-D-23 | Tiếp đó Garmin trả 429 giữa khúc 18–24/12, `Retry-After` 20 giây | Dòng về `queued`, thử lại chỉ phần còn thiếu | ĐẠT: một lời gọi 429, sau đó đủ 16 ngày 16–31/12, `succeeded`; mỗi khúc tính lại điểm từ ngày đổi tới 31/12 |
| MT-E8-D-24 | Đồng bộ thường ngay sau đó | Một lần chạy, 3 ngày, số lời gọi như cũ | ĐẠT: 25 lời gọi, 29–31/12 |
| MT-E8-D-25 | `?khoang=tat-ca&ky=ngay` với hai năm dữ liệu | Bỏ kỳ ngày, dùng kỳ tự chọn | ĐẠT ở kiểm thử tự động; chưa mở lại trên trình duyệt |
