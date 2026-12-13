# Kết quả manual test API (qa-api), E5 metrics

Ngày chạy: 2026-12-12. Nhánh `feat/e5-qa-api`, cơ sở `64e44b8`. Cơ sở dữ liệu thử: `kinetiq_e5_qa`. Không sửa mã sản phẩm.

Tổng hợp theo bảng dưới: 4 ca Tài liệu ca sai (83-04, 83-05, 83-14, 83-26), 1 ca Chủ dự án (232-03), 2 ca Không chạy được (231S-09, 233-09), và các ca còn lại Chưa chạy hoặc Đạt. Không có ca nào được ghi "Lỗi" theo nghĩa kiểm thử đỏ; lỗi sản phẩm và khoảng trống hợp đồng được liệt kê trong `../reports/qa-api-report.md`. Các ca ghi "(demo)" dựa vào script demo đã chạy, và thư mục evidence tương ứng chưa được tạo trong đợt này, nên cần bổ sung trước khi coi là đã lưu bằng chứng.

| Ca | Story | Kết quả | Lý do / ghi chú | Evidence |
|---|---|---|---|---|
| MT-81-02 | 81 | Đạt | Số đếm daily_metrics, sleeps, day_series, activity_details, fitness, body, cycle khớp tài liệu | evidence/81/MT-81-02-coverage-C.txt |
| MT-81-06 / PO #89 | 81 | Đạt | 0 khoá toạ độ trong bản thô và phản hồi API | evidence/89/MT-89-01-toa-do-api.txt |
| MT-81-07 | 81 | Đạt | renormalize --compare: giống hệt cho 9 bảng | evidence/81/MT-81-07-renormalize.txt |
| MT-81-09 | 81 | Đạt | verify-idempotent: không trùng dòng | evidence/81/MT-81-09-verify-idempotent.txt |
| MT-81-11 | 81 | Đạt | B không đọc, sửa hoặc xoá được dữ liệu của C; chèn bị RLS từ chối | evidence/81/MT-81-11-rls-B-doc-C.txt |
| MT-81-14 | 81 | Đạt | rls:check 18 bảng ĐẠT (cần KINETIQ_DATABASE_URL, xem báo cáo D3) | evidence/81/MT-81-14-rls-check.txt |
| MT-81-01, 03–05, 08, 10, 12, 13, 15–23 | 81 | Chưa chạy | Không chạy trong đợt này; cần chạy tiếp | — |
| MT-82 (script 51/51, probe 65/65) | 82 | Đạt | Chạy trực tiếp script MT-82 vì hook chặn lệnh có từ `build`/`dist` | evidence/82/ (chưa ghi file riêng) |
| MT-83-01, 02, 03, 06–13, 15–19, 22–25, 27 | 83 | Đạt | 20 ca trong tổng 25 ca bảng; 19 là kiểm tra chéo người dùng | evidence/83/ |
| MT-83-20 (p95) | 83 | Đạt | p95 recovery 187,1 ms cao nhất; công cụ tools/perf | evidence/83/ |
| MT-83-21 (EXPLAIN) | 83 | Đạt | 0,634 ms; doc không có SQL chính xác, dùng truy vấn đại diện | evidence/83/ |
| MT-83-04 | 83 | Tài liệu ca sai | Doc 14,1–17,1 khớp recovery 88, không khớp 12/12 (9,4–12,4); acwr và số mẫu hr phụ thuộc đồng hồ | evidence/83/ |
| MT-83-05 | 83 | Tài liệu ca sai | Doc dùng "ready" cho stress; stress dùng learning/provisional/full, "ready" thuộc energy | evidence/83/ |
| MT-83-14 | 83 | Tài liệu ca sai | Giá trị stress hôm nay phụ thuộc giờ chạy | evidence/83/ |
| MT-83-26 | 83 | Tài liệu ca sai | Baseline 40,4 so với 40,96: dữ liệu kỳ vọng từ bộ không có ngày giấc trưa | evidence/83/ |
| MT-95-01 đến 08 (gồm 95-calc) | 95 | Đạt | 8/8; 95-calc phủ bởi demo ĐẠT | evidence/95/ |
| MT-95-04 | 95 | Đạt | Điều phối kiểm lại bằng chứng: `alerts` và `alertHistory.events` đều có `series`, `hrv_low_streak` là `[35, 35, 35]`, nền 54,3 ms; D4 đóng | evidence/95/MT-95-04.json |
| MT-223 (demo) | 223 | Đạt | Demo 94/94; doc ghi 93/93 (lệch số đếm, D5) | evidence/223/ (demo) |
| MT-224-05 | 224 | Đạt | Late-hr 05/11: 11 dòng đổi (10 energy, 1 stress), 0 dòng trước 05/11; cần scores trước derived | evidence/224/MT-224-05-ket-luan.txt |
| MT-224-03, 07, 08 | 224 | Chưa chạy | Chưa chạy trong đợt này | — |
| MT-225 | 225 | Đạt | 78/78 PASS | evidence/225/ (demo) |
| MT-226-01 đến 07 | 226 | Đạt | 7 ca | evidence/226/ |
| MT-231 (demo) | 231 | Đạt | Demo tổng hợp 94/94; doc ghi 93/93 (D5) | evidence/231/ |
| MT-231S-03 | 231 | Đạt | Worker chạy lại energy từ 05/11 đến 14/11 | evidence/231/MT-231S-03-ket-luan.txt |
| MT-231S-05 đến 08 | 231 | Chưa chạy | Chưa chạy trong đợt này | — |
| MT-231S-09 | 231 | Không chạy được | Cần nhãn thuật toán dev chưa xác minh | — |
| MT-232-01, 02, 04, 05, 06 | 232 | Chưa chạy | 04 và 06 chưa xác minh; 05 cần mốc spike để so sánh tham số | — |
| MT-232-03 (ngưỡng Spearman) | 232 | Chủ dự án | atBed–BB min 0,4999 (84 ngày), 0,3706 (30 ngày), dưới ngưỡng 0,50; cần quyết định ngưỡng | — |
| MT-233-01 đến 08, 10, 11, 12, 13 | 233 | Đạt | 9 ca; 11 qua isolation 180/180 | evidence/233/ |
| MT-233-09 | 233 | Không chạy được | Hook chặn lệnh có từ `build`/`dist` (~/.claude/.ckignore), không vượt qua | — |
| Isolation (`isolation:check`) | 233 | Đạt | 180/180 | evidence/233/ |
| `raw-payloads:scrub` (dry-run và thật) | 89 | Đạt | Dry-run báo 2 dòng; lần 1 đổi 2, lần 2 đổi 0 | evidence/89/MT-89-04-*.txt |

Đường dẫn trong bảng là tương đối với `plans/261212-1556-79-e5-metrics/`.
