# Kết quả E5 Chỉ số chi tiết và xu hướng: tiêu chí chấp nhận theo story

Nhánh tích hợp `feat/e5-metrics`, ngày 13/12/2026 (Asia/Ho_Chi_Minh). Chi tiết từng ca nằm trong
[results-api.md](results-api.md) (back-end) và [results-ui.md](results-ui.md) (giao diện). Lỗi và cách sửa nằm trong
[../reports/qa-api-report.md](../reports/qa-api-report.md), [../reports/qa-ui-report.md](../reports/qa-ui-report.md) và
[../reports/fe-qafix-report.md](../reports/fe-qafix-report.md). Số đo hiệu năng #108 nằm trong
[../reports/perf-report.md](../reports/perf-report.md). Việc theo dõi của phiên điều phối nằm trong
[../reports/coordinator-followups.md](../reports/coordinator-followups.md).

## Cách đọc bảng

- **Đạt**: mọi ca đã chạy cho story đều đạt và không còn việc mở đáng kể.
- **Đạt có điều kiện**: các ca đã chạy đều đạt hoặc đạt một phần; phần còn thiếu là ca chế độ API hoặc ca cần chủ dự án (VoiceOver, so với Garmin Connect, quyết định tham số), hoặc kết quả đạt nhưng chưa lưu tệp evidence.
- **Đạt một phần**: còn trên một nửa số ca chưa chạy, hoặc có chỉ tiêu chưa đạt ngưỡng.
- **Chưa kiểm**: chưa có ca nào chạy. Hiện không có story nào ở mức này.
- Kết quả dựa trên hai tệp kết quả và các báo cáo; ca đã đổi kết quả sau lượt sửa `fe-qafix` lấy theo bảng "Lượt sửa `fe-qafix`" cuối [results-ui.md](results-ui.md). Đường dẫn evidence là tương đối với thư mục `evidence/`; tôi đã liệt kê thư mục để kiểm các tệp được dẫn có thật.
- Các ca ghi "Chưa chạy" hoặc "Không chạy được" trong hai tệp kết quả là ca chưa có kết quả, không phải ca đỏ.

## Quy ước chủ dự án chốt ngày 13/12/2026

1. **#108 hiệu năng ghi "Đạt một phần".** Đạt: tương tác có khung hình dài nhất 16,8 ms (ngưỡng 50 ms) và API p95 tối đa 183,8 ms (ngưỡng 500 ms). Không đạt: tải tới khi sẵn sàng 2,05 đến 2,16 s trên mọi màn Chỉ số, vượt ngưỡng 2 s; riêng `/` có LCP 2052 ms, chậm hơn E4 (1884 ms). Việc tìm nguyên nhân và sửa để sau E5. Nguồn: [perf-report.md](../reports/perf-report.md), [../phase-04-performance.md](../phase-04-performance.md).
2. **Ca chưa chạy ghi "Chưa chạy — để sau E5".** Gồm 61 ca "Không chạy được" của QA giao diện (chủ yếu chế độ API) và các ca API chưa chạy (phần lớn MT-81, MT-224-03/07/08, MT-231S-05 đến 08, MT-232-01/02/04/05/06, cùng MT-231S-09 và MT-233-09). Lý do: phiên QA không được phép bật API, cơ sở dữ liệu và garmin-fake cục bộ cho agent (việc đọc `.env` bị từ chối), và hook `~/.claude/.ckignore` chặn lệnh có từ `build` hoặc `dist`. Nguồn: [qa-ui-report.md](../reports/qa-ui-report.md), [qa-api-report.md](../reports/qa-api-report.md), [coordinator-followups.md](../reports/coordinator-followups.md).

## Theo story

Epic #79 có 36 story (đối chiếu GitHub ngày 13/12/2026: sub-issue của 8 feature #80, #85, #88, #93, #98, #105, #221, #229). Bảng có 36 dòng story và một dòng cho trang `/chi-so`. Với story chỉ có kết quả chế độ mock, "ca" là mã `MT-<story>-NN` trong [results-ui.md](results-ui.md); số đếm "Đạt" đã tính cả ca đổi kết quả sau `fe-qafix`.

### Dữ liệu và API (F5.1)

| Story | Kết quả | Còn thiếu | Evidence chính |
|---|---|---|---|
| #81 Chuẩn hoá trường Garmin còn lại | Đạt một phần. 6 trong 23 ca đã có kết quả Đạt: số đếm bảng khớp tài liệu (MT-81-02), 0 khoá toạ độ (MT-81-06), `renormalize --compare` giống hệt 9 bảng (MT-81-07), không trùng dòng (MT-81-09), RLS cách ly người dùng (MT-81-11), `rls:check` 18 bảng (MT-81-14) | 17 ca chưa chạy — để sau E5: MT-81-01, 03 đến 05, 08, 10, 12, 13, 15 đến 23. Báo cáo luồng ghi MT-81-02 đến 05 đạt ở lượt dev nhưng QA chưa chạy lại 03 đến 05 và 08 | `81/MT-81-02-coverage-C.txt`, `81/MT-81-07-renormalize.txt`, `81/MT-81-09-verify-idempotent.txt`, `81/MT-81-11-rls-B-doc-C.txt`, `81/MT-81-14-rls-check.txt`, `89/MT-89-01-toa-do-api.txt` |
| #82 `metric_catalog` | Đạt có điều kiện. Script kiểm hợp đồng 51/51 và `contracts:probe` 65/65. Catalog phục vụ qua `GET /api/metrics/catalog` (53 chỉ số nhóm `activity`, đã chạy trong ca QA D1) | Chưa lưu tệp evidence: thư mục `evidence/82/` chưa tạo, kết quả chỉ có trong [results-api.md](results-api.md) và [fe-qafix-report.md](../reports/fe-qafix-report.md). `contracts:probe` 65/65 cũng ghi ở [be-today-spikes-report.md](../reports/be-today-spikes-report.md) | Không có tệp; dẫn [results-api.md](results-api.md) dòng MT-82, [../manual-tests/82-metric-catalog.md](../manual-tests/82-metric-catalog.md), [../reports/contracts-report.md](../reports/contracts-report.md) |
| #83 API theo màn và `getTrend` | Đạt. 23 ca đạt (21 trong dòng gộp, cộng MT-83-20 p95 và MT-83-21 EXPLAIN 0,634 ms), 19 ca là kiểm tra chéo người dùng; 4 ca ghi "Tài liệu ca sai" (MT-83-04, 05, 14, 26), sản phẩm không lỗi | Sửa 4 ca tài liệu (đầu vào cố định, từ vựng `learning/provisional/full`, trùng mã 83-22 và 83-23). Chưa thấy ghi đã sửa. p95 Hồi phục 187,1 ms ở QA, 183,8 ms ở perf, cùng dưới ngưỡng 500 ms | `83/MT-83-01.json` đến `83/MT-83-27.json` (25 tệp, không có tệp riêng cho MT-83-20 và 21), `108/metrics-screens.json`, `108/explain-analyze.txt` |
| #84 Từ điển tên chỉ số | Đạt có điều kiện. `metric-dictionary.mjs --check` báo `KHỚP 196 mã` (MT-84-01), phát hiện lệch khi sửa tay (MT-84-02), VO2 max hiện `Thiết bị không hỗ trợ` thay vì 0 (MT-84-09). 5 ca đạt, 3 đạt một phần | MT-84-07 (chế độ API) chưa chạy — để sau E5 | `84/MT-84-09-402x874.png`, `84/MT-84-09-430x932.png` |

### Giấc ngủ (F5.2)

| Story | Kết quả | Còn thiếu | Evidence chính |
|---|---|---|---|
| #86 Thiết kế màn Giấc ngủ | Đạt có điều kiện. 11 ca đạt, 4 đạt một phần, 1 tài liệu ca sai (MT-86-12, T-01, đã sửa tài liệu). Đạt thứ tự khối, cột giai đoạn `Sâu · 1g05p`, đang học `5/14`, không cuộn ngang, vùng chạm, tương phản 135/135 | VoiceOver (MT-86-20, chủ dự án). Chưa chạy — để sau E5: MT-86-01 (đọc đặc tả), MT-86-09, 13, 14 (API), MT-86-19 (achromatopsia) | `86/MT-86-03-402x874.png`, `86/MT-86-11-402x874.png`, `86/MT-86-12-402x874.png`, `86/MT-86-21-402x874.png` |
| #87 Màn Giấc ngủ | Đạt có điều kiện. 2 ca đạt, 6 đạt một phần ở chế độ mock; cột giai đoạn, URL `?ngay=`/`?khoang=`, giảm chuyển động, 0 request ngoài. Lỗi chặn của review đợt 3 (ngủ trưa báo không có) đã sửa ở API và màn | MT-87-12 so với Garmin Connect 3 ngày (chủ dự án). Chưa chạy — để sau E5: MT-87-09, 10, 11 (API), MT-87-13 (cần fixture `nap.total` ok với `naps=[]`). Bản sửa ngủ trưa chưa được QA kiểm lại trên API | `86/MT-86-03-402x874.png`, `87/mock-sleep-learning-402x874.json`, `87/mock-sleep-range-and-date-402x874.json` |

### Strain và hoạt động (F5.3)

| Story | Kết quả | Còn thiếu | Evidence chính |
|---|---|---|---|
| #89 PO đường chạy GPS | Đạt có điều kiện. Không có toạ độ: 0 khoá vị trí trong bản thô, không cột vị trí, 0 khớp trong phản hồi API (MT-81-06 cũng là MT-89-01); `raw-payloads:scrub` dry-run báo 2 dòng, lần 1 đổi 2, lần 2 đổi 0. UI: ô `Chưa hỗ trợ bản đồ` (MT-90-12, MT-92-03, MT-107-16), 0 request có khoá toạ độ (MT-90-15) | Chạy `raw-payloads:scrub` trên beta trước khi deploy E5 (chủ dự án): bản thô cũ ở beta còn toạ độ tới khi dọn | `89/MT-89-01-toa-do-api.txt`, `89/MT-89-03-truoc-scrub.txt`, `89/MT-89-03-sau-scrub.txt`, `89/MT-89-04-scrub-dry-run.txt`, `89/MT-89-04-scrub-lan1.txt`, `89/MT-89-04-scrub-lan2.txt` |
| #90 Thiết kế màn Strain và chi tiết hoạt động | Đạt có điều kiện. 15 ca đạt (gồm MT-90-17 đạt sau `fe-qafix`), 4 đạt một phần, 1 tài liệu ca sai (MT-90-10, T-03, đã thêm hai mẫu nhịp tim vào fixture để khớp `48–171`; chưa chạy lại ca) | VoiceOver (MT-90-22, chủ dự án). Chưa chạy — để sau E5: MT-90-01 (đọc đặc tả), MT-90-04, 18 (API) | `90/MT-90-02-402x874.png`, `90/MT-90-08b-402x874.png`, `90/MT-90-11-402x874.png`, `90/MT-90-13-402x874.png`, `90/MT-90-17b-402x874-fixed.png` |
| #91 Màn Strain | Đạt có điều kiện. 6 ca đạt, 1 đạt một phần: vùng nhịp tim, `Tải 7 ngày`/`28 ngày`, ba dòng `Thiết bị không hỗ trợ`, đang học | MT-91-06 (tài khoản A 90 ngày) và MT-91-08 (tài khoản C) chưa chạy — để sau E5 | `91/mock-strain-activity-nav-402x874.json`, `91/mock-strain-no-data-402x874.json`, `90/MT-90-02-402x874.png` |
| #92 Chi tiết hoạt động | Đạt có điều kiện. 6 ca đạt, 3 đạt một phần: đoạn chạy, bài sức mạnh `Tải cơ bắp 3.300 kg`, đi bộ Cirqa, `Chưa hỗ trợ bản đồ`, không tìm thấy buổi. QA API ghi đường dẫn dùng mã hoạt động nguồn (D2, đúng thiết kế) | 5 ca API chưa chạy — để sau E5: MT-92-07, 10, 11, 13, 14 | `92/mock-activity-strength-402x874.json`, `92/mock-activity-not-found-402x874.json`, `90/MT-90-13-402x874.png`, `90/MT-90-16-402x874.png` |

### Hồi phục (F5.4)

| Story | Kết quả | Còn thiếu | Evidence chính |
|---|---|---|---|
| #94 PO lời văn cảnh báo | Đạt có điều kiện. Bốn mẫu câu và câu chung chốt trong [po-decisions.md](../reports/po-decisions.md). Hiển thị đúng mẫu `HRV thấp hơn mức nền` ở mock (MT-97-02, MT-96-06 bộ 1); không có từ chẩn đoán (MT-96-07) | Ba bộ còn lại (nhịp tim nghỉ, nhịp thở, `illness`) cần API, chưa chạy — để sau E5 (MT-96-06 bộ 2 đến 4, MT-97-04) | `97/MT-97-02-402x874.png`, `97/mock-recovery-alert-mock-402x874.json`, [../reports/po-decisions.md](../reports/po-decisions.md) |
| #95 Phát hiện lệch nền | Đạt. MT-95-01 đến 08 đạt 8/8; phần tính 95-calc phủ bởi demo. MT-95-04 đổi sang Đạt sau khi điều phối kiểm lại: `alerts` và `alertHistory.events` đều có `series [35, 35, 35]`, nền 54,3 ms (D4 đóng) | Không có | `95/MT-95-01.json` đến `95/MT-95-08.json` |
| #96 Thiết kế màn Hồi phục | Đạt có điều kiện. 8 ca đạt (gồm MT-96-13, MT-96-16 đạt sau `fe-qafix`), 6 đạt một phần, MT-96-02 không tái hiện lỗi che đáy (L-04) | VoiceOver (MT-96-08 cũng cần achromatopsia, MT-96-20; chủ dự án). Chưa chạy — để sau E5: MT-96-01, 05, 09, 10, 17 | `96/MT-96-02-402x874-fixed.png`, `96/MT-96-13-402x874-fixed.png`, `96/MT-96-15a-402x874.png`, `96/MT-96-16-402x874-fixed.png`, `96/MT-96-21-402x874.png` |
| #97 Màn Hồi phục | Đạt có điều kiện. 4 ca đạt, 3 đạt một phần: vòng 72, HRV đêm qua `58 ms +4 ms`, thẻ cảnh báo kịch bản `alert`, đang học, `Chưa đặt ngưỡng nhịp tim cao trên Garmin.` | Chưa chạy — để sau E5: MT-97-04, 05, 07 (API), MT-97-06 (ngày 05/11), MT-97-11 | `97/MT-97-02-402x874.png`, `97/mock-recovery-learning-402x874.json`, `97/mock-recovery-no-data-402x874.json` |

### Stress, thể lực, cơ thể (F5.5)

| Story | Kết quả | Còn thiếu | Evidence chính |
|---|---|---|---|
| #99 Thiết kế Stress, Thể lực, Sinh hoạt và cơ thể | Đạt một phần. 1 ca đạt, 7 đạt một phần, 1 chưa xác nhận (MT-99-06 thẻ Bước chân; nguyên nhân Q1 đã sửa, MT-101-02 kiểm lại đạt nhưng MT-99-06 chưa chạy lại) | VoiceOver (MT-99-14, chủ dự án). Chưa chạy — để sau E5: MT-99-01 và 12 (kịch bản mạng), MT-99-02, 03, 07, 09 (API), MT-99-16 (achromatopsia). Không có thư mục evidence riêng, dẫn bằng chứng của #100, #101, #102 | `100/MT-100-01-402x874.png`, `101/MT-101-01-402x874.png`, `102/MT-102-02-402x874.png` |
| #100 Màn Stress và năng lượng | Đạt có điều kiện. 10 ca đạt, 2 đạt một phần: `Thiếu dữ liệu đeo` ở độ phủ 48%, ba ngày hiệu chỉnh, `29 Đang cạn`, cuộn tới `#nang-luong` | MT-100-08, 09 (API) chưa chạy — để sau E5 | `100/MT-100-01-402x874.png`, `100/MT-100-06-402x874.png`, `100/mock-stress-full-402x874.json`, `100/mock-stress-learning-nodata-402x874.json` |
| #101 Màn Thể lực | Đạt có điều kiện. 5 ca đạt (gồm MT-101-02 đạt sau `fe-qafix`: thẻ Bước chân hiện `8.432`), 1 đạt một phần; Endurance Score, Hill Score và các mã Garmin không hỗ trợ hiện `Thiết bị không hỗ trợ` | MT-101-03 (API) chưa chạy — để sau E5 | `101/MT-101-01-402x874.png`, `101/MT-101-02-402x874-fixed.png`, `101/mock-fitness-cirqa-only-402x874.json` |
| #102 Màn Sinh hoạt và cơ thể | Đạt có điều kiện. 4 ca đạt, 2 đạt một phần: bảy thẻ, `Tài khoản Garmin của bạn chưa từng có số cân`, `Nước đã uống` | MT-102-01 (không hiện số bước ở mock; nguyên nhân thiếu fixture đã sửa, chưa chạy lại) và MT-102-03 (API) chưa chạy — để sau E5 | `102/MT-102-02-402x874.png`, `102/mock-lifestyle-cirqa-402x874.json`, `102/mock-lifestyle-no-data-402x874.json` |
| #103 PO chu kỳ và thai kỳ | Đạt có điều kiện. Quyết định ghi trong [po-decisions.md](../reports/po-decisions.md): chỉ hiển thị lớp giai đoạn chu kỳ; quy tắc tắt cảnh báo và Strain mục tiêu chờ người có chuyên môn y tế (làm cùng F6.3). Kiểm hiển thị qua #104 | MT-104-04 (so `alerts`, `baseline` có và không có chu kỳ, API) chưa chạy — để sau E5 | [../reports/po-decisions.md](../reports/po-decisions.md), `104/mock-lifestyle-cirqa-no-cycle-402x874.json` |
| #104 Lớp giai đoạn chu kỳ | Đạt một phần. 2 ca đạt ở mock: `Giai đoạn chu kỳ ngày 01/12`, `Nang noãn`; tài khoản Cirqa không có khối chu kỳ | Chưa chạy — để sau E5: MT-104-01, 04 (API, cần seed có chu kỳ), MT-104-05 (cần fixture `cycle.phase` có giá trị lạ). Tài khoản Garmin hiện tại trả 204 cho `menstrual-summary` | `104/mock-lifestyle-cirqa-no-cycle-402x874.json` |

### Biểu đồ dùng chung (F5.6)

| Story | Kết quả | Còn thiếu | Evidence chính |
|---|---|---|---|
| #106 Thiết kế biểu đồ | Đạt có điều kiện. 6 ca đạt (tương phản 135/135, tám biến màu `stress-*`, `energy-*`), 13 đạt một phần, 2 tài liệu ca sai (MT-106-07, 27, T-02, nền HRV `49–60 ms` đã sửa tài liệu) | VoiceOver (MT-106-23, chủ dự án). Chưa chạy — để sau E5: MT-106-03, 08, 09, 22, 25, 28 | `106/mock-recovery-learning-no-band-402x874.json`, `107/MT-107-04-402x874.png` |
| #107 Thư viện biểu đồ SVG | Đạt có điều kiện. 12 ca đạt, 10 đạt một phần. Bốn lệnh `lint`, `typecheck`, `test`, `build` xanh (lint 0 lỗi, 1 cảnh báo có sẵn; web 63 đạt, api 12 đạt), `/thu-bieu-do` mở được, 36 `[data-chart]`, không cuộn ngang | Chưa chạy — để sau E5: MT-107-22 (API), MT-107-23, 25 (đọc thị giác) | `107/MT-107-04-402x874.png`, `107/MT-107-10-402x874.png`, `107/mock-chart-library-402x874.json`, `107/mock-thu-bieu-do-slider-keys-402x874.json` |
| #108 Hiệu năng iPhone (spike) | Đạt một phần (quy ước 13/12). Đạt: khung hình dài nhất 16,8 ms (ngưỡng 50), API p95 tối đa 183,8 ms (ngưỡng 500), `EXPLAIN ANALYZE` mọi truy vấn dưới 1 ms. Không đạt: tải tới khi sẵn sàng 2050 đến 2159 ms, vượt ngưỡng 2000 ms trên mọi màn Chỉ số và `/` (LCP 2052 ms so với E4 1884 ms); đổi 7 sang 90 ngày màn Căng thẳng 597 ms | Tìm nguyên nhân (bundle, hydrat hoá hay dữ liệu) và sửa để sau E5. MT-108-06 trên iPhone thật do chủ dự án. Đo bằng Chromium, không có WebKit; chưa đo kích thước phản hồi `GET /api/today` (khoảng 700 KB theo review đợt 3) | `108/metrics-screens.json`, `108/explain-analyze.txt`, `108/chi_so_giac_ngu.png`, `108/today.png` |

### Căng thẳng tự tính (F5.7)

| Story | Kết quả | Còn thiếu | Evidence chính |
|---|---|---|---|
| #222 PO công thức Căng thẳng | Đạt có điều kiện. Duyệt Spec §16 tham số v1.1.0; nhãn `Ước tính từ nhịp tim` và câu "không phải đo cảm xúc" hiện đúng nguyên văn (MT-227-01, 02, MT-228-07) | Tham số chờ chủ dự án sau spike: Căng thẳng của Kinetiq cao hơn Garmin 9,4 điểm (41,4 so với 32,0) | `227/MT-227-01-402x874.png`, [../reports/po-decisions.md](../reports/po-decisions.md), [../../../docs/spikes/stress-energy-calibration-30d.md](../../../docs/spikes/stress-energy-calibration-30d.md) |
| #223 Công thức Căng thẳng (hàm thuần) | Đạt có điều kiện. `stress-energy:demo` 94/94 đạt (tài liệu ca 223 đã sửa từ 93/93 thành 94/94, D5) | Chưa lưu tệp evidence: thư mục `evidence/223/` chưa tạo, kết quả chỉ ghi trong [results-api.md](results-api.md) | Không có tệp; dẫn [results-api.md](results-api.md) dòng MT-223, [../reports/be-formulas-report.md](../reports/be-formulas-report.md) |
| #224 Lưu Căng thẳng theo ngày | Đạt một phần. MT-224-05 đạt: dữ liệu nhịp tim về muộn ngày 05/11 đổi 11 dòng (10 Năng lượng, 1 Căng thẳng), 0 dòng trước 05/11; cần chạy `scores:recompute` trước `derived:recompute` | MT-224-03, 07, 08 chưa chạy — để sau E5. [coordinator-followups.md](../reports/coordinator-followups.md) ghi MT-224-08 "Đã đạt" ở lượt dev; QA chưa chạy lại | `224/MT-224-05-ket-luan.txt`, `224/MT-224-05-before-md5.txt`, `224/MT-224-05-late-md5.txt`, `224/MT-224-05-scores-then-derived-md5.txt` |
| #225 Luật gợi ý thở | Đạt có điều kiện. `recommend:demo` 78/78 đạt | Chưa lưu tệp evidence: thư mục `evidence/225/` chưa tạo. Sàn σ của luật chờ PO xác nhận (xem "Việc của chủ dự án") | Không có tệp; dẫn [results-api.md](results-api.md) dòng MT-225, [../manual-tests/225-breathing-rule.md](../manual-tests/225-breathing-rule.md) |
| #226 Spike Căng thẳng trên dữ liệu thật | Đạt có điều kiện. MT-226-01 đến 07 đạt 7/7. Spearman Căng thẳng với `stress.avg` của Garmin 0,73 (84 ngày) và 0,76 (30 ngày), ngưỡng 0,60; chênh dải Cao +6,8 và +7,0 điểm phần trăm, ngưỡng 10 | Chưa lưu tệp evidence: thư mục `evidence/226/` chưa tạo (kết quả nằm ở báo cáo spike). Tham số chờ chủ dự án quyết, không đổi ở E5 | Không có tệp; dẫn [../../../docs/spikes/stress-energy-calibration-30d.md](../../../docs/spikes/stress-energy-calibration-30d.md), [../reports/be-today-spikes-report.md](../reports/be-today-spikes-report.md) |
| #227 Thiết kế đường cong Căng thẳng | Đạt có điều kiện. 4 ca đạt, 3 đạt một phần: nhãn, câu giải thích nguyên văn, `Stress trung bình (Garmin) 32`, đang học `4/14` | VoiceOver (MT-227-10, chủ dự án). Chưa chạy — để sau E5: MT-227-06, 07, 11. MT-227-09 chỉ kiểm được nhánh ngày cũ, nhánh `hôm nay` cần API hoặc fixture có ngày hiện tại | `227/MT-227-01-402x874.png`, `227/MT-227-09-402x874.png`, `227/mock-stress-design-caption-402x874.json` |
| #228 Đường cong Căng thẳng (FE) | Đạt có điều kiện. 5 ca đạt, 1 đạt một phần: sáu dải thời lượng (`Nghỉ 4g56p` đến `Không đo 1g00p`), `Thiếu dữ liệu đeo`, câu giải thích | MT-228-06 (API) và MT-228-04 (chạm theo giờ) chưa chạy — để sau E5 | `228/MT-228-05-402x874.png`, `228/mock-stress-bands-duration-402x874.json`, `228/mock-stress-low-wear-402x874.json` |

### Năng lượng tự tính (F5.8)

| Story | Kết quả | Còn thiếu | Evidence chính |
|---|---|---|---|
| #230 PO công thức Năng lượng | Đạt có điều kiện. Duyệt Spec §17; tên `Năng lượng`, bốn dải, `Đang hiệu chỉnh` ba ngày đầu hiện đúng (MT-100-06, MT-234-03) | Tham số chờ chủ dự án sau spike (xem #232) | `100/MT-100-06-402x874.png`, `234/mock-energy-learning-design-402x874.json`, [../reports/po-decisions.md](../reports/po-decisions.md) |
| #231 Công thức và lưu Năng lượng | Đạt một phần. Demo tổng hợp 94/94 (test vector §17.3); MT-231S-03 đạt: worker chạy lại Năng lượng từ 05/11 đến 14/11 | MT-231S-05 đến 08 chưa chạy — để sau E5 ([coordinator-followups.md](../reports/coordinator-followups.md) ghi MT-231S-08 "đạt" ở lượt dev). MT-231S-09 không chạy được: cần phiên bản thật `ALGO_VERSION`, QA chưa xác minh nhãn dev | `231/MT-231S-03-ket-luan.txt`, `231/MT-231S-03-worker-late-md5.txt`, `231/MT-231S-03-worker-normal-md5.txt` |
| #232 Spike Năng lượng trên dữ liệu thật | Đạt một phần. Spearman Năng lượng lúc dậy với Body Battery cao nhất 0,68 (84 ngày) và 0,71 (30 ngày), ngưỡng 0,60, đạt. Năng lượng lúc đi ngủ với Body Battery thấp nhất 0,4999 (84 ngày) và 0,37 (30 ngày), ngưỡng 0,50, không đạt (MT-232-03, chủ dự án quyết) | MT-232-01, 02, 04, 05, 06 QA chưa chạy — để sau E5 (bảng "Lần chạy 12/12/2026" trong manual test ghi kết quả của luồng dev). Chưa có lần kéo thật `daily-stress`, `body-battery` | Không có tệp evidence; dẫn [../../../docs/spikes/stress-energy-calibration-30d.md](../../../docs/spikes/stress-energy-calibration-30d.md), [../manual-tests/232-energy-spike.md](../manual-tests/232-energy-spike.md) |
| #233 `GET /api/today` mở rộng | Đạt có điều kiện. Kết quả ghi 12 ca đạt (MT-233-01 đến 08, 10 đến 13) và `isolation:check` 180/180 | MT-233-09 (công cụ `getStressEnergy`) không chạy được: hook chặn lệnh có từ `build` hoặc `dist` — để sau E5. Chỉ có tệp cho 9 ca (01 đến 08, 10); MT-233-11 đến 13 và `isolation:check` chưa có tệp | `233/MT-233-01.json` đến `233/MT-233-08.json`, `233/MT-233-10.json` |
| #234 Thiết kế thẻ Năng lượng | Đạt có điều kiện. 5 ca đạt, 5 đạt một phần: khối Năng lượng `Lúc dậy 94 · nạp 65 · tiêu 66`, `29 Đang cạn`, nhãn đọc màn hình, `Chưa có Năng lượng` khi thiếu nhịp tim | VoiceOver (MT-234-11, chủ dự án). MT-234-10 (API) chưa chạy — để sau E5 | `234/MT-234-05-402x874.png`, `234/mock-energy-design-stress-402x874.json`, `234/mock-energy-no-data-today-402x874.json` |
| #235 Thẻ Năng lượng trên Hôm nay | Đạt có điều kiện. 6 ca đạt (gồm MT-235-03: `Nạp 0`, `Tiêu 0` là giá trị thật ở ngày đầu có mẫu, giữ nguyên), 3 đạt một phần. Thẻ đứng sau khuyến nghị, liên kết giữ `?ngay=` | MT-235-10 (khung xương khi mạng chậm) chưa chạy — để sau E5. Bản API chưa kiểm cho ngày cũ | `235/MT-235-02-402x874.png`, `235/mock-today-energy-card-402x874.json`, `235/mock-today-energy-link-with-day-402x874.json` |

### Trang Chỉ số (không có số issue riêng)

| Hạng mục | Kết quả | Còn thiếu | Evidence chính |
|---|---|---|---|
| Trang `/chi-so` (MT-IDX) | Đạt có điều kiện. 4 ca đạt, 1 đạt một phần: sáu liên kết đúng thứ tự, không còn `Sắp có`, tham số lạ được chuẩn hoá | Chưa kiểm quay về từ màn chi tiết (MT-IDX-02) | `chi-so-index/MT-IDX-01-402x874.png`, `chi-so-index/MT-IDX-05-402x874.png` |

### Số story theo mức kết quả

| Mức | Số story | Story |
|---|---|---|
| Đạt | 2 | #83, #95 |
| Đạt có điều kiện | 27 | #82, #84, #86, #87, #89, #90, #91, #92, #94, #96, #97, #100, #101, #102, #103, #106, #107, #222, #223, #225, #226, #227, #228, #230, #233, #234, #235 |
| Đạt một phần | 7 | #81, #99, #104, #108, #224, #231, #232 |
| Chưa kiểm | 0 | — |
| Tổng | 36 | |

## Lỗi tìm thấy và đã xử lý

### Review đợt 2 ([review-wave2.md](../reports/review-wave2.md))

| Lỗi | Xử lý |
|---|---|
| Năng lượng tính tiếp từ số dư của ngày chưa đóng (`atBed` null), lệch 12 điểm trong kịch bản tháo đồng hồ đêm | Đã sửa: `readCarryBefore` chỉ nhận dòng đã đóng; review đợt 3 xác nhận; [coordinator-followups.md](../reports/coordinator-followups.md) ghi MT-231S-08 đạt (QA chưa chạy lại) |
| Đổi `ALGO_VERSION` không xếp `recompute-derived` cho lịch sử | Đã sửa: lô cuối của `recompute-history` luôn xếp tính lại; review đợt 3 xác nhận. MT-231S-09 chưa chạy được |
| Lượt tính đầu đọc toàn bộ nhịp tim vào bộ nhớ, hạn 600 giây | Còn mở (ghi nhận); chưa có số đo ở perf |
| Ngày có mẫu nhưng không chọn được nhịp nghỉ hoặc HRmax không cộng khoảng thiếu; tra hoạt động không lọc `source` | Ghi nhận, hiếm gặp hoặc chỉ một nguồn Garmin; sửa khi thêm nguồn |

### Review đợt 3 ([review-wave3.md](../reports/review-wave3.md))

| Lỗi | Xử lý |
|---|---|
| Chặn: màn Giấc ngủ báo không có ngủ trưa dù dữ liệu đã lưu (API luôn trả `naps: []`, `nap.total` đọc sai cột, màn ẩn tổng) | Đã sửa: API do `be-fix-w3`, màn do `fe-polish`. QA chưa kiểm lại trên API (MT-87-13 không chạy được) |
| Ba buổi tập lỗi liền nhau làm cả lần đồng bộ thất bại | Đã sửa (`be-fix-w3`): chạm ngưỡng chỉ ngừng kéo chi tiết, giữ payload khác; lỗi 4xx từng buổi không tính |
| Thẻ Năng lượng không mang `?ngay=` | Đã sửa (`fe-polish`); MT-235-09 đạt |
| Hai bộ đọc `MetricValue` trùng việc; liên kết `‹ Chỉ số` thiếu `focusRing` | Đã sửa (`fe-polish`) |
| `GET /api/today` kéo chuỗi 36 ngày, khoảng 700 KB | Còn mở; perf chưa đo kích thước phản hồi |

### QA API ([qa-api-report.md](../reports/qa-api-report.md), mục "Điều phối xử lý")

| Lỗi | Xử lý |
|---|---|
| D1 Catalog liệt kê nhóm `activity` nhưng `GET /api/metrics/activity` trả 400 | Không phải lỗi: `activity` là nhóm chỉ số từng buổi tập, phục vụ qua `/api/activities/:id`; route màn ngày chỉ nhận sáu màn |
| D2 `GET /api/activities/<uuid nội bộ>` trả 404 | Đúng thiết kế: đường dẫn dùng mã hoạt động của nguồn |
| D3 `rls:check` cần `KINETIQ_DATABASE_URL` | Ghi nhận vận hành: ở worktree trỏ biến này tới DB kiểm |
| D4 Sự kiện cảnh báo thiếu `series` | Không phải lỗi: `evidence/95/MT-95-04.json` có `series [35, 35, 35]`; MT-95-04 đổi thành Đạt |
| D5 Số đếm demo lệch (94/94 so với 93/93 trong tài liệu) | Đã sửa tài liệu ca 223 và 231 thành 94/94 |
| Bốn ca tài liệu sai MT-83-04, 05, 14, 26; trùng mã 83-22, 83-23 | Đề xuất sửa tài liệu; chưa thấy ghi đã sửa |

### QA giao diện ([qa-ui-report.md](../reports/qa-ui-report.md), [fe-qafix-report.md](../reports/fe-qafix-report.md))

| Lỗi | Xử lý |
|---|---|
| L-01 Thẻ trống dùng câu chung thay vì câu theo chỉ số (MT-90-17, MT-96-16) | Đã sửa (`day-curve.tsx`: bảng câu theo từng chỉ số); kiểm lại đạt |
| L-02 Chữ lặp `trong ngày trong ngày` | Đã sửa cùng L-01; kiểm lại đạt |
| L-03 Readout HRV và SpO2 hiện thấp nhất và cao nhất thay vì trung bình (MT-96-13) | Đã sửa theo `metrics-recovery.md`; kiểm lại đạt |
| L-04 Đáy biểu đồ HRV bị thanh điều hướng che ở 402×874 | Không tái hiện: số đo cũ lấy khi chưa cuộn hết trang; không sửa mã. Bảng [coordinator-followups.md](../reports/coordinator-followups.md) vẫn ghi "Mở" |
| Q1 Thẻ Bước chân trống ở mock | Đã sửa: thêm fixture xu hướng bước chân 7 và 30 ngày; MT-101-02 đạt sau sửa |
| Q2 `Nạp 0`, `Tiêu 0` ở ngày đang học | Giá trị thật (Năng lượng khởi tạo 50, chưa nạp chưa tiêu); giữ nguyên |
| Q3 Khối `details` ở màn Strain ngoài tài liệu | Giữ khối, đã cập nhật `docs/design/metrics-strain.md` |
| T-01 đến T-04 Tài liệu ca lệch fixture (câu ngủ trưa, nền HRV `48–60` so với `49–60`, khoảng nhịp tim, calo nghỉ) | Đã sửa tài liệu ca, đặc tả hoặc fixture; các ca MT-86-12, 87-07, 90-10, 102-02, 106-07, 106-27 chưa chạy lại |

## Việc của chủ dự án

| Việc | Chi tiết và nguồn |
|---|---|
| Đối chiếu màn Giấc ngủ với Garmin Connect (MT-87-12) | Cần mở app thật, 3 ngày. Nguồn: [results-ui.md](results-ui.md), [plan.md](../plan.md) |
| Đo #108 trên iPhone thật (MT-108-06) | Bảng ghi số đo nằm ở [../manual-tests/108-chart-performance.md](../manual-tests/108-chart-performance.md); ngưỡng 2 giây |
| Chạy `raw-payloads:scrub` trên beta trước khi deploy E5 | Bản thô hoạt động lưu trước E5 còn toạ độ và địa danh tới khi dọn. Trên `kinetiq_e5_qa` dry-run báo 2 dòng, lần 1 đổi 2, lần 2 đổi 0 (`89/MT-89-04-*.txt`). Nguồn: [coordinator-followups.md](../reports/coordinator-followups.md), [review-wave1.md](../reports/review-wave1.md) |
| Xác nhận sàn σ của luật nhịp thở (§10.6) | Spec không có sàn; code thêm 2 điểm cho trung bình và 1 điểm phần trăm cho thời gian dải Cao, vì không có sàn thì nền phẳng bật luật với mọi dao động. Nguồn: [be-derived-report.md](../reports/be-derived-report.md) |
| Quyết định tham số sau spike (MT-232-03, #226) | Năng lượng lúc đi ngủ với Body Battery thấp nhất: Spearman 0,4999 (84 ngày), 0,37 (30 ngày), dưới ngưỡng 0,50. Căng thẳng Kinetiq 41,4 so với Garmin 32,0 (+9,4 điểm), dải Cao 11,7% so với 5,0%. Ba hướng QA nêu: giữ ngưỡng 0,50, hạ ngưỡng theo dữ liệu có ghi lý do, hoặc mở rộng cửa sổ quan sát. Nguồn: [spike](../../../docs/spikes/stress-energy-calibration-30d.md), [qa-api-report.md](../reports/qa-api-report.md) |
| Cho phép một lần kéo thật `daily-stress` và `body-battery` | Để so Năng lượng với Body Battery lúc đi ngủ (đề xuất 3 của báo cáo spike); cần phép vì gọi Garmin thật. Nguồn: [be-today-spikes-report.md](../reports/be-today-spikes-report.md) |
| Quyết định cho bốn mã không có endpoint nguồn | `sleep.breathing_disruption`, `nap.sessions`, `body.weight_goal`, `workout.plan_steps` hiện trả `Thiết bị không hỗ trợ` hoặc `no_data`; đề xuất story sau kéo `sleep-summaries`, `weight-goals`, `activity-workouts`. Cần xác nhận `nap.sessions` còn thiếu không, vì ngủ trưa đã được lưu từ `sleep-summaries` sau `be-ingest-fix`. Nguồn: [coordinator-followups.md](../reports/coordinator-followups.md) |
| Kiểm tay 9 ca "Chủ dự án" của giao diện | 8 ca VoiceOver trên Safari macOS: MT-86-20, 90-22, 96-08 (kèm achromatopsia), 96-20, 99-14, 106-23, 227-10, 234-11. Một ca so với Garmin Connect: MT-87-12. Nguồn: [results-ui.md](results-ui.md); khớp danh sách ở [qa-ui-report.md](../reports/qa-ui-report.md) |
| Cho phép bật API cục bộ để chạy các ca "để sau E5" | 34 ca chế độ API của giao diện và các ca API chưa chạy. Nguồn: [coordinator-followups.md](../reports/coordinator-followups.md) |
| Cho phép đăng bình luận lên issue và đóng story | Chưa thực hiện, chờ phép. Nguồn: [po-decisions.md](../reports/po-decisions.md), [phase-05](../phase-05-manual-test-and-evidence.md) |
| Đối chiếu payload `weight`, `menstrual-summary` với tài khoản thật có cân và theo dõi chu kỳ | Tài khoản hiện tại trả 204 cho chu kỳ. Nguồn: [coordinator-followups.md](../reports/coordinator-followups.md) |
| Ghi nhận cho E8 | Tên buổi tập giữ nguyên văn Garmin, có thể chứa địa danh: E8 không gửi tên buổi tập cho trợ lý khi chưa bỏ địa danh. Tin sáng chưa có chỗ dựng; E8 quyết dùng `getStressEnergy` hay thêm route. Nguồn: [plan.md](../plan.md), [be-today-spikes-report.md](../reports/be-today-spikes-report.md) |

## Tổng kết số ca

### API ([results-api.md](results-api.md))

Cách đếm: mỗi mã ca `MT-<story>-NN` trong bảng là một ca; dòng gộp theo dải (ví dụ "MT-83-06–13") được khai triển thành từng ca; dòng gộp theo kịch bản không có mã từng ca (MT-82 script và probe, demo 223, MT-225, demo 231, `isolation:check`, `raw-payloads:scrub`) tính là một đơn vị mỗi dòng. MT-81-06 đã gộp với PO #89, tính một lần.

| Kết quả | Số ca | Ghi chú |
|---|---|---|
| Đạt | 64 | MT-81: 6; MT-82: 1; MT-83: 23; MT-95: 8; demo 223: 1; MT-224-05: 1; MT-225: 1; MT-226: 7; demo 231: 1; MT-231S-03: 1; MT-233: 12; `isolation:check`: 1; `raw-payloads:scrub`: 1 |
| Chưa chạy — để sau E5 | 29 | MT-81: 17; MT-224: 3; MT-231S-05 đến 08: 4; MT-232: 5 |
| Không chạy được — để sau E5 | 2 | MT-231S-09, MT-233-09 |
| Chủ dự án | 1 | MT-232-03 |
| Tài liệu ca sai | 4 | MT-83-04, 05, 14, 26 |
| Lỗi | 0 | |
| Tổng | 100 | |

### Giao diện ([results-ui.md](results-ui.md))

Cách đếm: đếm theo cột "Kết quả" trên 276 dòng `MT-...` (mỗi dòng một ca, không trùng mã). Cột "Theo bảng gốc" là số trong bảng chính (khớp mục "Tổng hợp" của tệp). Cột "Sau `fe-qafix`" thay kết quả của sáu ca trong bảng "Lượt sửa `fe-qafix`": MT-90-17, MT-96-13, MT-96-16 từ Lỗi thành Đạt; MT-96-02 từ Lỗi thành "Không tái hiện"; MT-101-02 và MT-235-03 từ Chưa xác nhận thành Đạt.

| Kết quả | Theo bảng gốc | Sau `fe-qafix` |
|---|---|---|
| Đạt | 116 | 121 |
| Đạt (một phần) | 78 | 78 |
| Lỗi | 4 | 0 |
| Không tái hiện lỗi (MT-96-02) | 0 | 1 |
| Chưa xác nhận | 3 | 1 (MT-99-06) |
| Tài liệu ca sai | 5 | 5 |
| Chủ dự án | 9 | 9 |
| Không chạy được — để sau E5 | 61 | 61 |
| Tổng | 276 | 276 |

Theo chế độ của dòng gốc: 61 ca "Không chạy được" gồm 34 ca chế độ `api`, 22 ca `mock` và 5 ca `tệp`; các ca `mock` và `tệp` không chạy vì lý do riêng (đọc đặc tả thủ công, achromatopsia, throttle mạng hoặc CPU, thiếu fixture, đọc thị giác). 276 ca gồm 34 `api`, 223 `mock` (trong đó 107 Đạt, 74 Đạt một phần) và 19 `tệp`.

## Mâu thuẫn giữa các nguồn

| Nội dung | Nguồn A | Nguồn B | Cách ghi ở tệp này |
|---|---|---|---|
| 61 ca "chế độ API" của QA giao diện | [qa-ui-report.md](../reports/qa-ui-report.md), [fe-qafix-report.md](../reports/fe-qafix-report.md), [coordinator-followups.md](../reports/coordinator-followups.md): 61 ca chế độ API chưa chạy | [results-ui.md](results-ui.md): 61 ca "Không chạy được", trong đó 34 chế độ `api`, 22 `mock`, 5 `tệp` | Ghi cả hai; áp quy ước "để sau E5" cho cả 61 |
| Số ca MT-83 | Dòng gộp ghi "20 ca trong tổng 25 ca bảng"; [qa-api-report.md](../reports/qa-api-report.md) ghi "21/21 không khớp 25 ca" | Khai triển dòng "01, 02, 03, 06–13, 15–19, 22–25, 27" cho 21 ca, cộng MT-83-20 và 21 là 23, cộng 4 ca tài liệu sai là 27 mã | Đếm 23 Đạt và 4 tài liệu sai (27 mã) |
| Số ca MT-233 đạt | [results-api.md](results-api.md): "9 ca" và liệt kê 12 mã (01 đến 08, 10 đến 13) | [be-today-spikes-report.md](../reports/be-today-spikes-report.md): 13 ca, 13/13 đạt ở lượt dev; `evidence/233/` chỉ có 9 tệp | Đếm 12 Đạt theo danh sách mã; ghi thiếu tệp cho MT-233-11 đến 13 |
| Evidence được dẫn nhưng không có | [results-api.md](results-api.md) dẫn `evidence/226/`, `evidence/83/` cho MT-83-20 và 21, `evidence/82/`, `evidence/223/`, `evidence/225/` | Liệt kê thư mục: không có `evidence/82`, `223`, `225`, `226`; `evidence/83` chỉ có 25 tệp, không có MT-83-20, 21; không có tệp `isolation:check` | Ghi trong cột "Còn thiếu"; các story đó ở mức "Đạt có điều kiện" |
| Ca dev đã đạt nhưng QA chưa chạy | [coordinator-followups.md](../reports/coordinator-followups.md): MT-224-08, MT-231S-07 "Đã đạt", MT-231S-08 đạt | [results-api.md](results-api.md): MT-224-08, MT-231S-07, 08 "Chưa chạy" | Ghi QA chưa chạy; nêu kết quả dev trong cột "Còn thiếu" |
| Ca spike MT-232 | [../manual-tests/232-energy-spike.md](../manual-tests/232-energy-spike.md): MT-232-01, 02, 04, 05, 06 có kết quả "Lần chạy 12/12/2026" | [results-api.md](results-api.md): "Chưa chạy" | Ghi QA chưa chạy; kết quả dev dẫn ở #232 |
| p95 màn Hồi phục | [results-api.md](results-api.md) (`kinetiq_e5_qa`): 187,1 ms | [perf-report.md](../reports/perf-report.md) (`kinetiq_e5_perf`): 183,8 ms; [coordinator-followups.md](../reports/coordinator-followups.md): 178,8 ms | Quy ước dùng 183,8 ms của perf; mọi số đều dưới ngưỡng 500 ms |
| Số ca demo công thức | [be-formulas-report.md](../reports/be-formulas-report.md), [review-wave2.md](../reports/review-wave2.md): 93/93 | Demo hiện tại 94/94 ([results-api.md](results-api.md), [be-today-spikes-report.md](../reports/be-today-spikes-report.md)) | Dùng 94/94 (D5 đã sửa tài liệu ca) |
| Số mã tài liệu ca sai của giao diện | [results-ui.md](results-ui.md) nhắc T-01 đến T-05 | [qa-ui-report.md](../reports/qa-ui-report.md): T-01 đến T-04 và một ghi chú riêng về MT-227-09 | Đếm 5 ca "Tài liệu ca sai" theo cột kết quả |
| Trạng thái L-04 | [fe-qafix-report.md](../reports/fe-qafix-report.md): không tái hiện, không sửa mã | [coordinator-followups.md](../reports/coordinator-followups.md): hàng QA giao diện còn ghi "Mở" | Ghi "không tái hiện"; bảng theo dõi của điều phối chưa cập nhật |
| Số bảng `rls:check` | [be-ingest-report.md](../reports/be-ingest-report.md): 17 bảng | [results-api.md](results-api.md), [review-wave3.md](../reports/review-wave3.md): 18 bảng | Dùng 18 bảng (sau migration `derived_days`) |

## Kiểm lại

- Lệnh cổng (nguồn: [fe-qafix-report.md](../reports/fe-qafix-report.md), lượt sửa mới nhất): `pnpm build`, `pnpm typecheck`, `pnpm lint` (0 lỗi, 1 cảnh báo có sẵn), `pnpm test` (web 63 đạt, api 12, scoring 66), `contracts:probe` 65/65, `metric-dictionary --check` khớp 196 mã, `contrast-check` 135/135. Tệp này không chạy lại các lệnh đó.
- Tiêu chí hoàn thành của [plan.md](../plan.md) chưa đủ: `rls:check` đạt 18 bảng, nhưng ngưỡng tải dưới 2 giây ở #108 không đạt (đã được chủ dự án chấp nhận ghi "Đạt một phần"), và các ca chế độ API chưa chạy.
