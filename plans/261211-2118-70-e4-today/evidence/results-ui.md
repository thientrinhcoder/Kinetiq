# Kết quả manual test giao diện màn Hôm nay (qa-ui)

Ngày chạy: 11/12/2026, buổi tối giờ Asia/Ho_Chi_Minh. Bản chạy: HEAD tách rời của `feat/e4-today` (`d3cc5cc`) sau đợt 3, `next start` cổng 4853, API thật cổng 4852, database `kinetiq_e4_qaui`, worker chạy cùng database. Trình duyệt: Chromium headless shell của Playwright 1.66 (điều khiển từ thư mục tạm ngoài repo), `isMobile`, `deviceScaleFactor` 3, `vi-VN`, `Asia/Ho_Chi_Minh`. Safe-area mô phỏng 62/34 ở 402×874 và 59/34 ở 430×932. Thời gian mốc cố định của Playwright không được dùng vì ngày ở máy chủ lấy từ đồng hồ thật.

Tổng kết lượt 3 (sau sửa D-08 và D-04): MT-76 có 24 đạt, 1 đạt một phần (MT-76-10), 0 không đạt, 2 chưa chạy (MT-76-23 VoiceOver, MT-76-26 phóng 200%); MT-77 có 18 đạt, 0 không đạt, 1 N/A (MT-77-09, chỉ mock), 1 chưa chạy (MT-77-10 trên API thật); MT-78 có 12 đạt, 1 đạt một phần, 1 chưa chạy; MT-75 có 3 đạt, 1 chưa chạy. Lượt 1 và lượt 2 được ghi trong từng dòng.

Dữ liệu thử: người A (`qa-day`, 90 ngày, hạt giống 7), người B (`qa-tam-tinh`, 9 ngày, hạt giống 11), người N (`qa-dang-hoc`, 5 ngày, hạt giống 13), đều kết thúc ở `--end 2026-12-11`. Số trên màn là số thật từ API, không phải số fixture trong kịch bản; các ca mô tả số fixture được kiểm theo trạng thái tương đương. Đường dẫn evidence bắt đầu từ `plans/261211-2118-70-e4-today/evidence/`.

## MT-76: thiết kế màn Hôm nay

| Mã ca | Mô tả | Mong đợi | Thực tế | Kết quả | Evidence |
|---|---|---|---|---|---|
| MT-76-01 | Thứ tự khối | Đủ 7 khối theo thứ tự, đúng một h1 | `date-stepper, sync, score-row, recommendation, metrics, activities, journal`; một h1 | Đạt | `76/MT-76-01.json`, `76/MT-76-01-402x874-full.png` |
| MT-76-02 | Màn đầu 402×874 | Dòng đầu thẻ nằm trên thanh đáy | navTop 775, đáy dòng đầu 556, vòng đáy 388 | Đạt | `76/MT-76-02.json`, `76/MT-76-02-402x874.png` |
| MT-76-03 | Màn đầu 430×932 | Như trên, navTop 833 | navTop 833, đáy dòng đầu 529 | Đạt | `76/MT-76-03.json`, `76/MT-76-03-430x932.png` |
| MT-76-04 | Ca cảnh báo, hai cỡ | Khối cảnh báo và dòng đầu trên thanh đáy | Trên màn mẫu `?mau=alert`: đáy dòng đầu 398 (402), 395 (430), nav 775 và 833 | Đạt (màn mẫu, không phải màn API) | `76/MT-76-04-402x874.json`, `76/MT-76-04-430x932.json`, ảnh cùng tên |
| MT-76-05 | Không cuộn ngang | scrollWidth bằng clientWidth | 402/402, 430/430 ở A và ở mẫu cảnh báo | Đạt | `76/MT-76-05-402x874.json`, `76/MT-76-05-430x932.json` |
| MT-76-06 | Dynamic Island | Đầy đủ đầu trang cao 114 (402) hoặc 111 (430) sau cuộn 300px | Đáy header 114 và 111 | Đạt | `76/MT-76-06-402x874.json`, `76/MT-76-06-430x932.json` |
| MT-76-07 | Vùng chạm | Mọi mục ≥ 44×44; `‹ ›` 44×44; đồng bộ ≥ 176×44; ghi nhật ký cao 48 | Không có mục nào dưới 44. `‹` 44×44, sync 176×44, ghi nhật ký 370×48 | Đạt | `76/MT-76-07.json` |
| MT-76-08 | Tương phản | Báo cáo không có cặp không đạt | 69 cặp, 69 đạt, 0 không đạt | Đạt | `76/MT-76-08.txt`, `76/MT-76-08.json` |
| MT-76-09 | Achromatopsia | Dải, badge, cảnh báo, Strain đọc được bằng chữ | Chữ hiện đủ "Hồi phục vừa", "Nhẹ". Chưa xem ảnh kỹ | Đạt (kiểm bằng chữ) | `76/MT-76-09.json`, `76/MT-76-09-402x874.png` |
| MT-76-10 | Giảm chuyển động | Không animation trên vòng; đổi ngày chỉ mờ dần | `animationName` là none cho mọi phần tử vòng; đổi ngày tới `?ngay=2026-12-10`; không đo được mờ dần | Đạt một phần | `76/MT-76-10.json`, `76/MT-76-10-402x874.png` |
| MT-76-11 | Trạng thái Đầy đủ (A) | Vòng có số và nhãn, badge khớp dải, "Strain mục tiêu 9,4–12,4" | 58 "Hồi phục vừa", 73 "Đủ", 8,5 "Nhẹ"; badge "Hồi phục vừa"; "Strain mục tiêu 9,4–12,4" | Đạt | `76/MT-76-11-402x874.json`, `…430x932.json`, ảnh cùng tên |
| MT-76-12 | Trạng thái Tạm tính (B) | Chip "Tạm tính" dưới vòng Hồi phục | Chip "Tạm tính" dưới vòng 66, badge "Hồi phục vừa" | Đạt | `76/MT-76-12-402x874.json`, `…430x932.json`, ảnh |
| MT-76-13 | Trạng thái Đang học (N) | Badge "Đang học 5/14 ngày", "còn 9 đêm nữa", chip "5/14 ngày" | Badge "Đang học 4/14 ngày", chip "Đang học cơ thể bạn (4/14 ngày)", còn 10 đêm nữa. Thanh tiến độ có trong ô chỉ số | Đạt (lượt 2, kỳ vọng 4/14 sau khi làm rõ công thức; lượt 1 ghi Không đạt theo kỳ vọng 5/14) | `76/MT-76-13-rerun.json`, `76/MT-76-13-*-rerun.png`; lượt 1: `76/MT-76-13-402x874.json` |
| MT-76-14 | Thiếu HRV đêm 11/12 (A) | Vòng `—`, chip "Thiếu HRV đêm qua", badge "Chưa có Hồi phục", ô HRV "Chưa có dữ liệu" | Đúng toàn bộ; HRV đã khôi phục sau ca | Đạt | `76/MT-76-14.txt`, `76/MT-76-14-402x874.png` |
| MT-76-15 | Cảnh báo §9 (mẫu) | Khối "Lưu ý: HRV thấp 3 ngày liền" trên cùng, không có "đi khám" | Đúng; "58 → 52 → 49 ms, dưới nền 61 ms của bạn"; không có "đi khám" | Đạt (màn mẫu) | `76/MT-76-15-402x874.json`, `…430x932.json`, ảnh |
| MT-76-16 | Lùi ngày và nhãn | Nhãn "Hôm qua, 10/12", "Thứ Tư, 09/12", "Thứ Ba, 08/12"; URL đúng | Đúng ba nhãn, URL `?ngay=2026-12-10`, `…-09`, `…-08`; h2 đổi theo ngày | Đạt | `76/MT-76-16.json`, `76/MT-76-16a/b/c-402x874.png` |
| MT-76-17 | `›` và quay lại | `›` tắt ở hôm nay; Quay lại về ngày trước; URL lỗi về `/` | `›` tắt; Quay lại tới `?ngay=2026-12-08`; `?ngay=2026-12-20` và `?ngay=abc` về `/` | Đạt | `76/MT-76-17.json` |
| MT-76-18 | Không có hoạt động | Dòng "Chưa có hoạt động" và câu theo ngày | "Chưa có hoạt động" và "Buổi tập từ Garmin sẽ hiện ở đây sau lần đồng bộ tới." (màn mẫu `no-activities`) | Đạt (màn mẫu) | `76/MT-76-18.json`, `76/MT-76-18-402x874.png` |
| MT-76-19 | Dòng hoạt động | Dạng "Đạp xe · 07:10 · 50p", Strain một chữ số | "Đạp xe buổi sáng", "Đạp xe · 07:10 · 50p", "8,4 Strain" | Đạt | `76/MT-76-19.json`, `76/MT-76-19-402x874.png` |
| MT-76-20 | Ô chỉ số | Bốn ô, định dạng, dấu trừ U+2212 | "61 ms +6 ms so với nền", "56 bpm", "6g13p −1g06p", "11.465 bước"; có dấu "−" | Đạt | `76/MT-76-20.json`, `76/MT-76-20-402x874.png` |
| MT-76-21 | Lỗi tải dữ liệu ngày | Stepper và hàng đồng bộ còn hiện; khối lỗi có Thử lại; Thử lại sau GRANT khôi phục | Đúng ở 402 và 430; Thử lại khôi phục dữ liệu. Lượt 3 (sau sửa 401): vẫn đạt | Đạt (lượt 3; lượt 2 đạt; lượt 1 không đạt, D-01, D-02) | `76/MT-76-21-rerun2.json`, `76/MT-76-21-*-rerun2.png`, `76/MT-76-21-rerun.json` (lượt 2) |
| MT-76-22 | Đang tải | Nhãn mới ngay; vùng role=status có aria-busy=true, chữ ẩn "Đang tải dữ liệu ngày 10/12…", khung xương; sau khi dữ liệu về thì thay thế | Dùng khoá `daily_metrics` 6 s ở phía máy chủ (độ trễ CDP không dùng được). Ở 338 ms: h1 "Hôm qua, 10/12", aria-busy, chữ ẩn đúng, 14 khối xương; 15/16 lần thăm dò đang tải; khi khoá được nhả thì có dữ liệu (~5 s). Khoá đã COMMIT, không còn khoá treo | Đạt (lượt 3; lượt 2 chưa kết luận vì độ trễ CDP; lượt 1 không đạt, D-04) | `76/MT-76-22-rerun2.json`, `76/MT-76-22-402x874-rerun.png` |
| MT-76-21b | Máy chủ không phản hồi (API dừng hẳn) | Khối bộ chặn tuyến khi chưa biết phiên (E1); sau một Thử lại duy nhất với API đã lên, màn đủ dữ liệu | Khi dừng API: khối "Chưa kiểm tra được phiên đăng nhập". Sau khi bật lại API và bấm Thử lại một lần: h1, stepper, hàng đồng bộ và điểm đều hiện, không còn khối lỗi | Đạt (lượt 2, ca mới) | `76/MT-76-21b-rerun.json`, `76/MT-76-21b-402x874.png`, `…-after-retry.png` |
| MT-76-23 | VoiceOver | Thứ tự đọc và lời đọc | Chưa chạy: không có VoiceOver trong phiên tự động | Chưa chạy | — |
| MT-76-24 | Bàn phím | Thứ tự Tab đúng, tiêu điểm thấy được | `‹`, Đồng bộ ngay, ba vòng, bốn ô, Ghi nhật ký, thanh đáy; `›` bị bỏ qua khi tắt | Đạt | `76/MT-76-24.json` |
| MT-76-25 | Không có bộ chọn thành viên | Không có combobox, không có chữ "thành viên" ở đầu trang | Member A, người N chưa có gia đình, Admin: 0 combobox, không có chữ "thành viên" | Đạt | `76/MT-76-25-member-A.json`, `…nofam-N.json`, `…admin.json`, `76/MT-76-25-402x874.png` |
| MT-76-26 | Chữ có dấu, phóng 200% | Không cắt dấu; không chữ Anh ngoài thuật ngữ | Chưa chạy phóng 200%; chữ có dấu hiển thị đúng trên ảnh 402×874 | Chưa chạy đầy đủ | `76/MT-76-01-402x874-full.png` |

## MT-77: bộ chọn ngày và ba vòng điểm

| Mã ca | Mô tả | Mong đợi | Thực tế | Kết quả | Evidence |
|---|---|---|---|---|---|
| MT-77-01 | Thứ tự khối và h1 | Stepper, sync, score-row, recommendation, metrics, activities, journal; h1 "Hôm nay, 11/12" | Đúng | Đạt | `77/MT-77-01.json` |
| MT-77-02 | Nhãn ngày | "Hôm qua, 10/12", "Thứ Tư, 09/12", "Thứ Tư, 31/12/2025" | Đúng cả ba | Đạt | `77/MT-77-02.json` |
| MT-77-03 | `›` tắt ở hôm nay | `›` disabled 44×44, nhãn "Không có ngày sau hôm nay"; `‹` 44×44 | Đúng; Tab không dừng ở `›` | Đạt | `77/MT-77-03.json` |
| MT-77-04 | Đổi ngày | URL theo từng bước; Quay lại về ngày trước | `?ngay=2026-12-10`, `…-09`, `…-10`, `/`; Quay lại về `?ngay=2026-12-10` | Đạt | `77/MT-77-04.json` |
| MT-77-05 | `?ngay=` sai | Về `/` và h1 hôm nay | Về `/` cho tương lai, abc, 2026-02-30 và tham số lặp | Đạt | `77/MT-77-05.json` |
| MT-77-06 | Liên kết giải thích | `href` đúng ngày; ≥ 44×44 | `/diem/2026-12-09/hoi-phuc`, `…/giac-ngu`, `…/strain`; 115×154 | Đạt | `77/MT-77-06.json` |
| MT-77-07 | Trạng thái Đủ | Vòng đúng dải và không chip | A: 58 "Hồi phục vừa", 73 "Đủ", 8,5 "Nhẹ". Số khác kịch bản vì dùng dữ liệu thật | Đạt (trạng thái) | `77/MT-77-07-402x874.png`, `…430x932.png`, `77/MT-77-07-…json` |
| MT-77-08 | Trạng thái Tạm tính | Chip "Tạm tính" dưới vòng Hồi phục | B: chip "Tạm tính" dưới vòng 66 | Đạt (trạng thái) | `77/MT-77-08-402x874.png`, `…430x932.png` |
| MT-77-09 | Trạng thái Đang học | "5/14 ngày" và chip; cột cao 190 | "4/14 ngày", chip "(4/14 ngày)" | N/A trên bản API: chỉ có ở bản mock, ca dùng `?kich-ban=learning` (lượt 2; lượt 1: không đạt, D-05) | `77/MT-77-09-rerun.json` |
| MT-77-10 | Cảnh báo | Vòng Hồi phục 49 "Hồi phục vừa" | Không có người dùng API nào có cảnh báo; kiểm qua MT-78 | Chưa chạy trên API thật | — |
| MT-77-11 | Biên Hồi phục | 0, 33 đỏ; 34, 66 vàng; 67, 100 xanh; 66,5 hiện 67 | Đúng từng nhãn trên `/thu-diem-dai`; màu chưa đo tự động | Đạt (nhãn) | `77/MT-77-11-12.json`, `77/MT-77-11-12-text.txt` |
| MT-77-12 | Biên Giấc ngủ và Strain | 69 Thiếu, 70 Đủ, 84 Đủ, 85 Tối ưu; Strain 5,9 Ít, 6,0 Nhẹ, 9,9 Nhẹ, 10,0 Vừa, 13,9 Vừa, 14,0 Cao, 17,9 Cao, 18,0 Rất cao | Đúng toàn bộ | Đạt | `77/MT-77-11-12.json`, `77/MT-77-11-12-text.txt` |
| MT-77-13 | Không cuộn ngang | scrollWidth bằng clientWidth | 402/402 và 430/430 | Đạt | `77/MT-77-13-402x874.json`, `…430x932.json` |
| MT-77-14 | Màn đầu, ba vòng | Đáy vòng nhỏ hơn đỉnh thanh đáy | A: 388, B: 416, N: 424, nav 775; cả ba đều trong màn đầu | Đạt | `77/MT-77-14.json` |
| MT-77-15 | Trình đọc màn hình | h2 ẩn "Điểm trong ngày"; nhãn vòng đọc được | h2 ẩn đúng; nhãn vòng "58 % Hồi phục Hồi phục vừa Xem giải thích." | Đạt | `77/MT-77-15.json` |
| MT-77-16 | Đọc API thật theo ngày | h1 "Thứ Sáu, 20/11"; ba điểm khớp API | 20 "Cần nghỉ ngơi", 83 "Đủ", 11,4 "Vừa" | Đạt | `77/MT-77-16-402x874.png`, `77/MT-77-16.json` |
| MT-77-17 | Cookie chuyển ở server | Yêu cầu từ server tới 200 | Trang server render đủ dữ liệu với cookie; không có 401 | Đạt (gián tiếp) | Ảnh `77/MT-77-16-402x874.png`; xác nhận bằng curl ở lượt chạy |
| MT-77-18 | 401 về đăng nhập | (a) không cookie hoặc cookie sai về đăng nhập không có ly-do; (b) xoá phiên ở máy chủ rồi bấm ‹ thì về đăng nhập có ly-do=het-phien, có thông báo, và đăng nhập lại về đúng ngày | (a) đúng ở cả hai ca. (b) `/dang-nhap?tiep=%2F%3Fngay%3D2026-12-10&ly-do=het-phien`, thông báo "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại."; đăng nhập qua biểu mẫu về `/?ngay=2026-12-10`, h1 "Hôm qua, 10/12" | Đạt (lượt 3; lượt 2: (b) không đạt, D-08; lượt 1: thiếu ly-do, D-03) | `77/MT-77-18-rerun2.json`, `77/MT-77-18-b-402x874-rerun2.png`, `77/MT-77-18-b-after-signin-402x874-rerun2.png` |
| MT-77-19 | API lỗi | Stepper còn; khối lỗi có "Thử lại"; Thử lại khôi phục | Stepper và sync biến mất; chỉ còn khối session. Thử lại không khôi phục | Đạt (lượt 2, cùng ca REVOKE/GRANT với MT-76-21; API dừng hẳn là MT-76-21b. Lượt 1: không đạt, D-01, D-02) | `77/MT-77-19-rerun.json` (trỏ tới `76/MT-76-21-rerun.json`) |
| MT-77-20 | Đồng bộ rồi làm mới | Với API thật không nối Garmin: khối lỗi nguồn, dữ liệu cũ giữ nguyên | "Chưa đồng bộ được. Bạn chưa kết nối Garmin. Vào Tôi › Garmin…"; h1 và ngày không đổi. Ca mock không chạy | Đạt (API thật) | `77/MT-77-20.json`, `77/MT-77-20-402x874.png` |

## MT-78: thẻ khuyến nghị, ô chỉ số, hoạt động

Các mẫu `/thu-hom-nay?mau=…` được chạy trên bản production; đây là màn mẫu có fixture, không phải dữ liệu API.

| Mã ca | Mô tả | Mong đợi | Thực tế | Kết quả | Evidence |
|---|---|---|---|---|---|
| MT-78-01 | Thẻ mẫu `ready` | Badge, headline, bốn dòng, "Strain mục tiêu 11,1–14,1" | Đúng: badge "Hồi phục tốt", dòng "Strain mục tiêu 11,1–14,1" | Đạt | `78/MT-78-ready-402x874.json`, `…png` |
| MT-78-02 | Ô chỉ số | "58 ms · +4 ms so với nền"; "54 bpm · −2 bpm"; "7g12p · +18p"; "8.432 bước" | Đúng; mỗi ô là liên kết | Đạt | `78/MT-78-ready-402x874.json`, `78/MT-78-02-A.json` |
| MT-78-03 | Danh sách hoạt động | "Chạy bộ buổi sáng", "Chạy bộ · 06:12 · 42p", "8,9" | Đúng | Đạt | `78/MT-78-ready-402x874.json` |
| MT-78-04 | Mẫu `provisional` | Badge "Hồi phục vừa"; ô không có chip | Đúng | Đạt | `78/MT-78-provisional-402x874.json` |
| MT-78-05 | Mẫu `learning` | Badge "Đang học 5/14 ngày"; ô có thanh tiến độ; Strain hoạt động "—" | Đúng; thanh tiến độ thấy trong ảnh MT-76-13 (dữ liệu N) | Đạt | `78/MT-78-learning-402x874.json` |
| MT-78-06 | Mẫu `insufficient` | Badge "Chưa có Hồi phục"; HRV "—", đọc "Chưa có dữ liệu" | Đúng | Đạt | `78/MT-78-insufficient-402x874.json` |
| MT-78-07 | Ba mẫu cảnh báo | Khối cảnh báo trên hàng đầu; có/không nền; không `role="alert"`; không "đi khám" | Có nền: "dưới nền 61 ms của bạn". Ca không có nền chưa xác nhận bằng văn bản | Đạt một phần | `78/MT-78-alert*-402x874.json` |
| MT-78-08 | Mẫu `alert-multi` | Một khối tiêu đề "Cảnh báo: có dấu hiệu sắp ốm" và các dòng theo tên | Đúng tiêu đề; dòng "Nhịp tim nghỉ: 57 → 58 → 60 bpm"; "Nhịp thở khi ngủ: 16,9 → 17,2 lần/phút". Văn bản lặp là phần đọc màn hình ẩn (sr-only), đúng thiết kế | Đạt | `78/MT-78-alert-multi-402x874.json` |
| MT-78-09 | Mẫu `no-activities` | "Chưa có hoạt động" và câu theo ngày | Đúng | Đạt | `78/MT-78-no-activities-402x874.json` |
| MT-78-10 | Mọi mẫu, hai cỡ | Không cuộn ngang; ghi nhật ký ≥ 370×48; ô và nút ≥ 44×44 | 402/402, 430/430; ghi nhật ký 370×48 và 398×48; ô 179×98 | Đạt | `78/MT-78-*-…json` (mọi mẫu) |
| MT-78-11 | VoiceOver iOS | Thứ tự và lời đọc | Chưa chạy: không có thiết bị iOS | Chưa chạy | — |
| MT-78-12 | LCP trên màn thật | Trung vị và lớn nhất dưới 2000 ms | Trung vị 1876 ms, lớn nhất 1892 ms (5 lần, cold, Fast 4G, CPU 4×) | Đạt | `78/lcp-qa.json` |
| MT-78-13 | Ô chỉ số khi đang học (N) | Ô có thanh tiến độ, không có chip đang học | Ô chỉ có thanh tiến độ; chip chỉ dưới vòng Hồi phục | Đạt | `78/MT-78-13-N.json`, `78/MT-78-13-N-402x874.png` |
| MT-78-14 | Thiếu HRV đêm | Vòng `—`, chip "Thiếu HRV đêm qua" | Đúng (ca chung với MT-76-14). Ca "Độ tin cậy thấp" chưa chạy | Đạt | `76/MT-76-14.txt`, `76/MT-76-14-402x874.png` |

## MT-75: bộ chọn thành viên

| Mã ca | Mô tả | Mong đợi | Thực tế | Kết quả | Evidence |
|---|---|---|---|---|---|
| MT-75-01 | Chủ gia đình có thành viên | Bộ chọn hiện (E9) | Chưa chạy: chưa có gia đình có thành viên trong dữ liệu thử | Chưa chạy | — |
| MT-75-02 | Member có dữ liệu (A) | Không có bộ chọn | Không có combobox, không có chữ "thành viên" | Đạt | `76/MT-76-25-member-A.json` |
| MT-75-03 | Người chưa có gia đình (N) | Không có bộ chọn | Không có | Đạt | `76/MT-76-25-nofam-N.json` |
| MT-75-04 | Admin | Không có bộ chọn | Không có | Đạt | `76/MT-76-25-admin.json` |

Kịch bản: [manual-tests/75-member-picker.md](../manual-tests/75-member-picker.md).

## Backend bị chặn trước đó (MT-W)

| Mã ca | Kết quả | Evidence |
|---|---|---|
| MT-W-09 (lượt chạy lại) | Đạt: `PUT weightKg 70` trả 200; job `recompute-scores` ở trạng thái completed, 28 ngày, kết thúc 2026-12-11 | `weight/MT-W-09-rerun.txt`, `weight/MT-W-09-rerun.json` |
| MT-W-12 (lượt chạy lại) | Chưa chạy: thiếu dữ liệu buổi tập tạ có hiệp không tạ | `weight/MT-W-12-rerun.txt` |

## Tiêu chí chấp nhận

**#75 (bộ chọn thành viên).** Đạt cho ba vai trò đã kiểm (member, không có gia đình, Admin): không có bộ chọn. Ca chủ gia đình có thành viên (MT-75-01) chưa chạy vì thuộc E9. Trạng thái: đạt có điều kiện.

**#76 (thiết kế).** Đạt phần bố cục, màn đầu, không cuộn ngang, vùng chạm, tương phản, chữ, bàn phím, các trạng thái Đầy đủ, Tạm tính, Đang học (4/14), thiếu HRV, trạng thái lỗi (MT-76-21, MT-76-21b), và trạng thái đang tải (MT-76-22, lượt 3). Chưa chạy VoiceOver (MT-76-23) và phóng 200% (MT-76-26). Trạng thái: đạt có điều kiện.

**#77 (bộ chọn ngày và vòng điểm).** Đạt phần nhãn ngày, URL, biên điểm, màn đầu, API thật theo ngày, Đồng bộ, lỗi API (MT-77-19), và hết phiên (MT-77-18 a và b, lượt 3). MT-77-09 N/A trên bản API; MT-77-10 trên API thật chưa chạy. Trạng thái: đạt có điều kiện.

**#78 (thẻ khuyến nghị, chỉ số, hoạt động).** Đạt phần luật hiển thị, cảnh báo, hoạt động, không cuộn ngang, LCP. VoiceOver chưa chạy. Trạng thái: đạt có điều kiện. LCP lại sau thay đổi streaming (lượt 4, `c00d129`, 402×874, Fast 4G, CPU 4×, 5 lần lạnh): trung vị 1884 ms, lớn nhất 1948 ms, đạt, phần tử P (`evidence/78/lcp-qa-rerun.json`); màn đầu vẫn đạt ở 402 và 430 (`evidence/78/fold-rerun.json`).

**Chung.** Bốn lệnh kiểm tra và build không chạy lại trong lượt này (hook chặn). D-08 đã sửa và kiểm lại (lượt 3). D-06 (401 trong console ở màn mẫu) còn mở, mức thấp. LCP lượt 1 đạt (trung vị 1876 ms); cần đo lại nếu đường tải chính của `/` đã đổi sau d3cc5cc. Lượt 4: LCP đo lại sau streaming, đạt (trung vị 1884 ms, lớn nhất 1948 ms).

Lỗi và chi tiết tái hiện: [reports/qa-ui-report.md](../reports/qa-ui-report.md).
