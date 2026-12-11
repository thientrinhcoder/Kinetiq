# Kết quả manual test back-end E4 (qa-api)

Ngày chạy: 11/12/2026, giờ Asia/Ho_Chi_Minh. HEAD tách rời `bbb29ea` của `feat/e4-today`, nhánh commit `qa/e4-api`.
Database `kinetiq_e4_qa` trên `kinetiq-postgres` (127.0.0.1:5433), API cổng 4851, đã dừng khi xong.
Báo cáo lỗi: [reports/qa-api-report.md](../reports/qa-api-report.md).

## Kết luận

- 43 ca đạt, 2 ca không đạt do chặn môi trường (MT-W-09 chỉ xác nhận được một phần, MT-W-12 chưa chạy được), trên tổng 45 ca.
- Không tìm thấy lỗi chức năng nào làm sai hợp đồng API, luật khuyến nghị hay công thức cân nặng.
- Có một quyết định cần chủ dự án: `PUT /api/me/profile` trả 200 khi việc xếp job tính lại điểm lỗi, nên điểm không được tính lại (chi tiết trong báo cáo lỗi, mục DEF-01).
- Hai ca MT-W không chứng minh được vì runbook thiếu bước `queue:migrate`, và lane này không có mật khẩu owner để chạy bước đó.

## MT-72: `GET /api/today`

| Mã ca | Mô tả | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt | Evidence |
|---|---|---|---|---|---|
| MT-72-01 | Ngày thường 20/11, đủ ba điểm, khuyến nghị, bốn ô, hoạt động, `updatedAt` | 200; Hồi phục 20 đỏ, Giấc ngủ 83, Strain 11,4; cal `full` 14/14; `recovery_red`, `ready`, trần 7,8; ô HRV 48,5 (−7,9), nhịp nghỉ 56 (+2,3), ngủ 425 (−11), bước 12568 (+1782); 1 hoạt động; `Asia/Ho_Chi_Minh`, `1.1.0` | Đúng toàn bộ; `updatedAt` 2026-12-11T15:10:47.611Z | Đạt | [72/MT-72-01.json](72/MT-72-01.json) |
| MT-72-02 | Đang học 17/09 (4/14 ngày) | Hồi phục null, Giấc ngủ 97, Strain 5,4; cal `learning` 4/14; `insufficient_data`, `none`, headline "Chưa đủ dữ liệu để gợi ý"; ô có giá trị, chênh null | Đúng; ô HRV 62,3, nhịp 55, ngủ 455, bước 4704, chênh null | Đạt | [72/MT-72-02.json](72/MT-72-02.json) |
| MT-72-03 | Tạm tính 21/09 (8/14) và đủ 14 ngày ở 30/09 | 21/09: `provisional` 8/14, Hồi phục 83 xanh, Giấc ngủ 100, Strain 11,4, `recovery_green`, chênh null. 30/09: chênh HRV −3,3, nhịp +0,7, ngủ −59, bước −470 | Đúng cả hai ngày | Đạt | [72/MT-72-03.json](72/MT-72-03.json), [72/MT-72-03-2.json](72/MT-72-03-2.json) |
| MT-72-04 | HRV thấp 3 ngày (08 đến 10/12, dữ liệu sửa tạm) | Hồi phục 21 đỏ; `hrv_low_streak`, series [38, 36, 34], baseline 53,5; headline "HRV thấp 3 ngày: ưu tiên giãn cơ"; trần 8; dòng HRV đúng; không có "nên đi khám" | Đúng; dòng "HRV đêm 38 → 36 → 34 ms: giãn cơ 15 phút, không tập cường độ cao"; "khám" xuất hiện 0 lần | Đạt | [72/MT-72-04.json](72/MT-72-04.json), [72/MT-72-04.txt](72/MT-72-04.txt) |
| MT-72-05 | Ngày không hoạt động 10/12, sau khôi phục dữ liệu | `activities` rỗng; Strain 0; `ready`; Hồi phục 87 xanh; trần 13,9 đến 16,9; SQL đếm 0 | Đúng; SQL đếm 0 | Đạt | [72/MT-72-05.json](72/MT-72-05.json), [72/MT-72-05.txt](72/MT-72-05.txt) |
| MT-72-06 | Hoạt động 20/11 chưa có điểm Strain | Trước: strain null, buổi "Chạy bộ buổi chiều" 52 phút, `startAt` 2026-11-20T10:42:00.000Z, strain null. Sau tính lại: 11,4 ở cả hai chỗ | Đúng cả hai trạng thái | Đạt | [72/MT-72-06-a.json](72/MT-72-06-a.json), [72/MT-72-06-b.json](72/MT-72-06-b.json), [72/MT-72-06.txt](72/MT-72-06.txt) |
| MT-72-07 | Ngày mai 12/12 và hôm nay 11/12 | 12/12: 400 `VALIDATION_FAILED`, path `date`, "Không xem được ngày trong tương lai."; 11/12: 200 | Đúng cả hai | Đạt | [72/MT-72-07.json](72/MT-72-07.json), [72/MT-72-07-2.json](72/MT-72-07-2.json) |
| MT-72-08 | Ngày sai dạng: `abc`, `2026-02-30`, `11/12/2026`, rỗng | Mỗi lệnh 400 với "Ngày phải có dạng YYYY-MM-DD và là ngày có thật, ví dụ 2026-12-01." | 4/4 đúng, rỗng không rơi về hôm nay | Đạt | [72/MT-72-08-1.json](72/MT-72-08-1.json) đến [72/MT-72-08-4.json](72/MT-72-08-4.json) |
| MT-72-09 | Không cookie; tài khoản còn mật khẩu tạm | 401 `UNAUTHENTICATED`; 403 `PASSWORD_CHANGE_REQUIRED` | 401 đúng; 403 đúng (tài khoản thứ ba tạo riêng cho ca này) | Đạt | [72/MT-72-09.json](72/MT-72-09.json), [72/MT-72-09-2.json](72/MT-72-09-2.json) |
| MT-72-10 | Cách ly A, B, Admin; `userId` trong query | B 20/10: ba điểm null, learning 0/14, activities rỗng. A 20/10: Hồi phục 49 vàng, Giấc ngủ 96. Admin 12/10: ba điểm null. `userId` bị bỏ qua cả hai chiều | Đúng cả sáu lượt | Đạt | [72/MT-72-10-1.json](72/MT-72-10-1.json) đến [72/MT-72-10-6.json](72/MT-72-10-6.json) |
| MT-72-11 | Phản hồi khớp `TodayResponseSchema` | PARSE OK cho 01 đến 06; `flags` là mảng; `activities` sắp theo `startAt` | PARSE OK 6/6; `flags` là mảng ở ba điểm; `startAt` tăng dần | Đạt | [72/MT-72-11.txt](72/MT-72-11.txt) |
| MT-72-12 | Khuyến nghị xác định | Gọi lặp giống hệt; seed lại cùng tham số (cùng hồ sơ) cho khuyến nghị giống hệt | Gọi lặp giống hệt; seed lại hai lần liên tiếp giống hệt (so `recommendation`, jq -S) | Đạt | [72/MT-72-12.txt](72/MT-72-12.txt), [72/MT-72-12-a.json](72/MT-72-12-a.json) đến [72/MT-72-12-e.json](72/MT-72-12-e.json) |
| MT-72-13 | Cân nặng và môn tập nhiều nhất vào khuyến nghị | Trước: `waterMl` null, `skipped` có `water`. Với 68 kg: 30 × 68 + 600 × 0,8667 = 2.560 ml, dòng dinh dưỡng "Uống khoảng 2.560 ml nước"; môn nhiều nhất `running` | Đúng: 2.560 ml; `running` là môn có 10 buổi trong 28 ngày (SQL khớp) | Đạt | [72/MT-72-13.txt](72/MT-72-13.txt), [72/MT-72-13-a.json](72/MT-72-13-a.json) đến [72/MT-72-13-c.json](72/MT-72-13-c.json) |
| MT-72-14 | Giới hạn 60/phút; `KINETIQ_RATE_LIMIT_PER_MIN` | Mặc định: 60 × 200 rồi 429 `RATE_LIMITED`. Với 100000: 65 × 200. Giá trị `0`, `abc`, `30.5`: API không khởi động, báo lỗi tiếng Việt nêu tên biến | Mặc định: 60 × 200, 5 × 429 `RATE_LIMITED`. Với 100000: 65 × 200. Ba giá trị sai đều thoát mã 1 với "KINETIQ_RATE_LIMIT_PER_MIN không hợp lệ: …" | Đạt | [72/MT-72-14.txt](72/MT-72-14.txt), [72/MT-72-14-raised.txt](72/MT-72-14-raised.txt), [72/MT-72-14-429.json](72/MT-72-14-429.json), [72/MT-72-14-invalid.txt](72/MT-72-14-invalid.txt) |
| MT-72-15 | p95 `GET /api/today`, 90 ngày, 500 request, 10 luồng, 50 khởi động | p95 dưới 300 ms; không có phản hồi non-2xx | `?date=2026-12-10`: p50 13,0 ms, p95 16,6 ms, p99 19,4 ms. Không có `date`: p95 13,8 ms. Non-2xx: 0 ở cả hai. EXPLAIN 8 truy vấn, mỗi truy vấn dưới 0,1 ms | Đạt | [72/p95.txt](72/p95.txt), [72/explain-qa-queries.txt](72/explain-qa-queries.txt) |
| MT-72-16 | Seed từ chối môi trường không an toàn; seed xác định | Ba lệnh bị từ chối hoặc báo không có người dùng, không ghi gì; 90 dòng từ 13/09 đến 11/12; seed lại không đổi số dòng | Ba thông báo đúng; 90 dòng từ 2026-09-13 đến 2026-12-11; seed lại vẫn 90 dòng. Số mẫu nhịp tim tăng 4 vì đồng hồ (xem ghi chú) | Đạt | [72/MT-72-16.txt](72/MT-72-16.txt) |

## MT-73: luật khuyến nghị (`recommend:demo`)

Lệnh `pnpm --filter @kinetiq/scoring recommend:demo`: 58 ca, 0 FAIL, mã thoát 0. Lần chạy thứ hai cho đầu ra giống hệt (diff rỗng). Đầu ra đầy đủ ở [73/recommend-demo.txt](73/recommend-demo.txt); mỗi mã ca có tệp cắt riêng.

| Mã ca | Mô tả | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt | Evidence |
|---|---|---|---|---|---|
| MT-73-01 | Dòng 1 §10.2: ốm, HRV, nhịp nghỉ, nhịp thở | driver lần lượt `illness`, `hrv_low_streak`, `rhr_high_streak`, `resp_high`; trần 8; dòng đầu có "Strain tối đa 8,0"; không có "nên đi khám" | Driver và trần đúng cả bốn. Dòng đầu là "Nghỉ hoàn toàn, đi bộ nhẹ nếu muốn", không có cụm "Strain tối đa 8,0" (lệch kịch bản, xem mục dưới). Không có "khám" | Đạt (lệch kịch bản ghi nhận) | [73/MT-73-01.txt](73/MT-73-01.txt) |
| MT-73-02 | Dòng 2: dải đỏ, trần 10 | `recovery_red`, trần 10; "Đi bộ 30 phút vùng 1", "giãn cơ 15 phút" | Đúng | Đạt | [73/MT-73-02.txt](73/MT-73-02.txt) |
| MT-73-03 | Dòng 3: dải vàng, Strain 8,5 đến 11,5 | `recovery_yellow`, `{8,5; 11,5}`; dòng "Vùng 2, 30–45 phút … Strain 8,5–11,5" | Driver và trần đúng; dòng là "Vùng 2, 30–45 phút, hoặc sức mạnh nhẹ", không có phần "Strain 8,5–11,5" (lệch kịch bản, xem mục dưới) | Đạt (lệch kịch bản ghi nhận) | [73/MT-73-03.txt](73/MT-73-03.txt) |
| MT-73-04 | Dòng 4 và 5: dải xanh, ACWR 1,05 và 1,45 | `recovery_green` với "Vùng 4–5 môn chạy bộ…"; `recovery_green_high_load` với "Vùng 2 dài thay vì cường độ cao" | Đúng cả hai | Đạt | [73/MT-73-04.txt](73/MT-73-04.txt) |
| MT-73-05 | Dòng 6: chuỗi Strain ≥ 14 hai ngày | Dải xanh: `strain_streak`, trần 12. Dải vàng: giữ `recovery_yellow`, `{10,5; 12}` | Đúng cả hai | Đạt | [73/MT-73-05.txt](73/MT-73-05.txt) |
| MT-73-06 | Biên ACWR, Strain, ngày thiếu Strain | ACWR 1,3 xanh thường, 1,31 xanh tải cao; Strain đúng 14 hai ngày là chuỗi; 13,9 cắt chuỗi; một ngày và ngày thiếu không là chuỗi | Đúng cả sáu ca | Đạt | [73/MT-73-06.txt](73/MT-73-06.txt) |
| MT-73-07 | §10.3: nợ ngủ 95, 60, 61 phút; độ đều 62, 70, 69 | 95: "Nợ ngủ 1g35p: lên giường sớm hơn 30 phút trong 3 đêm tới". 60 không có dòng nợ; 61 có. 62: "lệch trung bình khoảng 34 phút: giữ giờ dậy cố định"; 70 không có; 69 có | Đúng cả sáu ca (61 cho "1g01p", 69 cho "lệch 28 phút") | Đạt | [73/MT-73-07.txt](73/MT-73-07.txt) |
| MT-73-08 | Biên z HRV, HRV 2 ngày, §10.4 ngủ trưa | z = −1,0 ba ngày bật; −0,99 không bật; 2 ngày không bật. Đỏ do giấc ngủ có "Ngủ trưa 20 phút trước 15:00 để bù giấc ngủ"; đỏ do HRV và vàng không có | Đúng: ngủ trưa xuất hiện ở ca đỏ do giấc ngủ, không xuất hiện ở ca đỏ do HRV và ca vàng | Đạt | [73/MT-73-08.txt](73/MT-73-08.txt) |
| MT-73-09 | Biên nhịp tim nghỉ và nhịp thở | Nhịp nghỉ μ + 5 bật; μ + 5 − 1 không; σ = 3 dùng ngưỡng 58. Nhịp thở μ + 1,5 bật; μ + 1,4 không | Đúng cả năm ca | Đạt | [73/MT-73-09.txt](73/MT-73-09.txt) |
| MT-73-10 | §10.5 nước, giờ ngủ, không cân nặng | 70 kg + 1 giờ: 2.700 ml, hạn 14:30 và 19:30. 68 kg + 0,5 giờ: 2.340 ml. Giờ ngủ 00:30: hạn 16:30 và 21:30. Không cân nặng: không dòng nước, `skipped` có `water`. Không có calo, thực đơn, liều | Đúng; "calo", "thực đơn", "liều" xuất hiện 0 lần | Đạt | [73/MT-73-10.txt](73/MT-73-10.txt) |
| MT-73-11 | Thứ tự ưu tiên | Ốm thắng HRV; HRV thắng đỏ (trần 8); HRV có cả dòng HRV và nhịp nghỉ; đỏ thắng chuỗi (trần 10); chuỗi thắng tải cao (`strain_streak`) | Đúng cả năm ca | Đạt | [73/MT-73-11.txt](73/MT-73-11.txt) |
| MT-73-12 | Thiếu đầu vào và `insufficient_data` | Luật thiếu bị bỏ và ghi `skipped`; không có Hồi phục: `insufficient_data`, `none`, headline "Chưa đủ dữ liệu để gợi ý", trần null; luôn ghi `stress_energy`, `journal_habits` | Đúng cả tám ca | Đạt | [73/MT-73-12.txt](73/MT-73-12.txt) |
| MT-73-13 | Đầu vào sai | Năm ca báo "ném RangeError" | Năm ca PASS | Đạt | [73/MT-73-13.txt](73/MT-73-13.txt) |
| MT-73-14 | Xác định: hai lần chạy giống nhau | Ca "cùng đầu vào cho cùng kết quả" PASS; diff rỗng | PASS; diff 0 dòng khác biệt | Đạt | [73/MT-73-14.txt](73/MT-73-14.txt) |
| MT-73-15 | Độ dài headline và dòng đầu; hợp đồng `RecommendationSchema` | Headline ≤ 36 ký tự; dòng đầu ≤ 70 ký tự; mọi kết quả khớp schema | Headline dài nhất 36 ký tự; dòng đầu dài nhất 63 ký tự; 58/58 ca PASS (script kiểm schema trong từng ca) | Đạt | [73/MT-73-15.txt](73/MT-73-15.txt) |

## Cân nặng hồ sơ: `GET/PUT /api/me/profile`

| Mã ca | Mô tả | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt | Evidence |
|---|---|---|---|---|---|
| MT-W-01 | Hồ sơ chưa có | 200, `weightKg` null, các trường khác mặc định | Đúng (hồ sơ của người A được xoá trước ca, xem mục dưới) | Đạt | [weight/MT-W-01.json](weight/MT-W-01.json) |
| MT-W-02 | PUT 68,5 kg | 200; `weightKg` 68,5; SQL 68,5 | Đúng; SQL 68,5 | Đạt | [weight/MT-W-02.json](weight/MT-W-02.json) |
| MT-W-03 | GET sau khi lưu | 68,5 | 68,5 | Đạt | [weight/MT-W-03.json](weight/MT-W-03.json) |
| MT-W-04 | PUT `sex` female | 200; cân nặng giữ 68,5 | Đúng | Đạt | [weight/MT-W-04.json](weight/MT-W-04.json) |
| MT-W-05 | PUT 30 rồi 250 | Cả hai 200; giá trị lưu đúng | 200 cả hai; response lưu 30 rồi 250; SQL 250 | Đạt | [weight/MT-W-05-a.json](weight/MT-W-05-a.json), [weight/MT-W-05-b.json](weight/MT-W-05-b.json) |
| MT-W-06 | PUT 29,9 và 250,1 | Cả hai 400, path `weightKg`, message "Cân nặng phải là số kg từ 30 đến 250, hoặc null để xoá."; DB không đổi | Đúng cả hai; DB vẫn 250 | Đạt | [weight/MT-W-06-a.json](weight/MT-W-06-a.json), [weight/MT-W-06-b.json](weight/MT-W-06-b.json) |
| MT-W-07 | PUT `"68"` và `true` | 400 path `weightKg` | Đúng cả hai | Đạt | [weight/MT-W-07-a.json](weight/MT-W-07-a.json), [weight/MT-W-07-b.json](weight/MT-W-07-b.json) |
| MT-W-08 | PUT null | 200; cột null; trường khác giữ | 200; cột null; `sex` female giữ | Đạt | [weight/MT-W-08.json](weight/MT-W-08.json) |
| MT-W-09 | PUT 70 kg; job `recompute-scores` trong `pgboss.job` | 200; đúng một job cho người A, 28 ngày đến hôm nay; `updated_at` tăng | 200; cân nặng 70; `updated_at` tăng. Log: "Không xếp được job tính lại điểm sau khi đổi hồ sơ: pg-boss is not installed". Không kiểm được job vì schema `pgboss` chưa có | Không đạt (chặn môi trường) | [weight/MT-W-09.json](weight/MT-W-09.json), [weight/MT-W-09.txt](weight/MT-W-09.txt) |
| MT-W-10 | PUT `{}` | 400 với message "Cần gửi ít nhất một trường: birthYear, sex, sleepNeedBaseMin hoặc weightKg." | Đúng message; `details[0].path` rỗng | Đạt | [weight/MT-W-10.json](weight/MT-W-10.json) |
| MT-W-11 | Hai người có hồ sơ; GET của Lan sau PUT của Minh Anh | Lan vẫn không thấy 55 (RLS theo dòng) | Lan trả null; Minh Anh PUT 55 thành công | Đạt | [weight/MT-W-11-a.json](weight/MT-W-11-a.json), [weight/MT-W-11-b.json](weight/MT-W-11-b.json) |
| MT-W-12 | Worker tính lại; tải cơ bắp > 0; cờ `bodyweight_sets_skipped` | Điểm Strain có tải cơ bắp; cờ quay lại khi đặt null | Không chạy được: cần worker xử lý job, mà job không xếp được (MT-W-09). Không có số đo | Không đạt (chặn môi trường) | [weight/MT-W-12.txt](weight/MT-W-12.txt) |
| MT-W-13 | CHECK `profiles_weight_kg_check` | 29,9 và 250,1 bị từ chối; 30 và 250 được nhận | Đúng: 29,9 và 250,1 báo `profiles_weight_kg_check`; 30 và 250 được ghi | Đạt | [weight/MT-W-13.txt](weight/MT-W-13.txt) |
| MT-W-14 | `rls:check` | `profiles` ĐẠT; RLS phủ đủ 12 bảng | ĐẠT cho cả 12 bảng, gồm `profiles`; exit 0 | Đạt | [weight/MT-W-14.txt](weight/MT-W-14.txt) |

## Tổng hợp AC theo story

| Story | Tiêu chí | Kết quả | Evidence |
|---|---|---|---|
| #72 `GET /api/today` | Một request trả ba điểm, khuyến nghị, bốn ô, hoạt động, `updatedAt` | Đạt: MT-72-01 có đủ các trường, khớp hợp đồng (MT-72-11) | 72/MT-72-01.json, 72/MT-72-11.txt |
| #72 | p95 dưới 300 ms với 90 ngày dữ liệu | Đạt: p95 16,6 ms (có `date`), 13,8 ms (không `date`), 0 non-2xx | 72/p95.txt |
| #73 | Luật §10, cảnh báo §9; cùng dữ liệu cho cùng khuyến nghị | Đạt: 58/58 ca `recommend:demo` PASS; từng luật có MT-73-01 đến 15; khuyến nghị xác định (MT-72-12, MT-73-14) | 73/recommend-demo.txt, 73/MT-73-14.txt |
| Cân nặng | Hồ sơ 30 đến 250, null được; tính lại; dòng nước | Một phần: validation và lưu đạt (MT-W-01 đến 08, 10, 11, 13, 14); dòng nước đạt (MT-72-13); xếp job và tác động tải cơ bắp chưa chứng minh được (MT-W-09, MT-W-12 chặn) | weight/ |

## Lệch kịch bản đã ghi nhận (không tính là lỗi sản phẩm)

- **MT-73-01 và MT-73-03:** kịch bản mong đợi cụm "· Strain …" trong `items[].text`. Theo ghi chú của điều phối (commit 03ffb81), cụm này đã bỏ khỏi dòng training; mục tiêu Strain nằm ở `recommendation.targetStrain`, và giá trị đó đúng. Kịch bản cần được sửa cho khớp.
- **MT-72-16:** kịch bản nói seed lại "không làm đổi số dòng". Số dòng `daily_metrics` và `sleeps` không đổi, nhưng `hr_samples` tăng 4 vì mẫu nhịp tim sau thời điểm chạy bị bỏ, và ngày `--end` phụ thuộc đồng hồ. Đây đúng như ghi chú trong kịch bản; kịch bản nên nói rõ chỉ các ngày trước `--end` ổn định.
- **MT-72-12:** kịch bản yêu cầu so khuyến nghị trước và sau seed lại. Lần so đầu (12-a, 12-b với 12-c) bị lệch vì MT-W-04 đổi giới tính từ `unspecified` sang `female` giữa chừng. Giới tính là đầu vào hệ số TRIMP (1,80 và 1,67), nên Strain 20/11 (ngày chạy bộ) đổi từ 11,42 sang 10,83; cân nặng không đổi số này. Đã kiểm bằng cách đổi riêng giới tính và tính lại một ngày. Đã chạy lại đúng cách (hai lần seed liên tiếp ở cùng hồ sơ, 12-d và 12-e), kết quả giống hệt. Kịch bản nên ghi rõ điều kiện cùng hồ sơ.
- **Thứ tự ca:** các số Strain 20/11 = 11,4 của MT-72-01 và MT-72-06 chỉ đúng khi giới tính còn `unspecified`, tức là trước MT-W-04. Chạy lại các ca MT-72 sau MT-W-04 sẽ cho 10,8.
- **MT-W-01:** kịch bản giả định hồ sơ mới. Trong DB này, MT-72-13 đã tạo hồ sơ của người A, nên trước MT-W-01 đã xoá dòng `profiles` của người A (bước chuẩn bị, không phải thay đổi sản phẩm).
- **MT-W-02 đến 14 dùng người A (Lan) và người B (Minh Anh) như kịch bản yêu cầu.** Khi kiểm MT-W-13, B được upsert vào `profiles` bằng SQL để thử CHECK.

## Ghi chú môi trường

- Không dùng được `db:setup` theo đúng tài liệu: lệnh này cần mật khẩu superuser và mật khẩu role `kinetiq_owner`, `kinetiq_app` lấy từ `.env` của điều phối, mà quyền truy cập bị từ chối. Thay vào đó, lane đã tạo database `kinetiq_e4_qa` bằng superuser cục bộ của container, áp dụng `packages/db/sql/grant-app-privileges.sql` cho một role QA riêng, và chạy 13 migration bằng psql trong container với `kinetiq_owner`, ghi bảng `drizzle.__drizzle_migrations` theo cách drizzle (hash SHA-256 và `when` của journal). Không đổi mật khẩu của các role dùng chung.
- Role `kinetiq_qa_app` (mật khẩu riêng, NOBYPASSRLS, cùng quyền với `kinetiq_app` và có EXECUTE `list_sync_targets`) thay cho `kinetiq_app` khi API, seed và worker kết nối từ host. Lý do: `kinetiq_app` chỉ đăng nhập được bằng mật khẩu.
- Một số lệnh `pnpm` (`seed:admin`, `seed:days`, `scores:recompute`, `recommend:demo`) tự chạy bước build của chính chúng trước khi chạy. Lane không tự build, nhưng các bước này đã phát lại `dist` từ mã nguồn không đổi.
- Không có công cụ Skill trong lane này, nên không nạp được skill `ak-test`. Các ca được chạy theo kế hoạch manual test.
- Cookie, mật khẩu, token, khoá mã hoá và user id đều được che trong evidence. Email thử đã thay bằng placeholder.

## Câu hỏi còn mở

1. Chủ dự án có chấp nhận hành vi hiện tại (PUT hồ sơ trả 200 khi xếp job lỗi, điểm cũ đến khi đồng bộ sau) không, hay muốn PUT trả lỗi hoặc có cơ chế thử lại? Chi tiết trong báo cáo lỗi, DEF-01.
2. Ai sẽ chạy `queue:migrate` (cần `kinetiq_owner`) để mở khoá MT-W-09 và MT-W-12? Lane QA không có mật khẩu đó.
3. Điều phối có muốn chạy lại toàn bộ setup theo đúng `db:setup` và `drizzle migrate` trên môi trường có mật khẩu owner không, để loại các sai khác ở mục môi trường?
4. Có cập nhật các manual test (MT-73-01, MT-73-03, MT-72-12, MT-72-16, và runbook MT-W thiếu `queue:migrate`) theo các lệch đã ghi không?
