# Kết quả manual test UI (qa-ui), E5

Lượt: 12/12/2026, nhánh `feat/e5-qa-ui` tại `64e44b8`. Chế độ: **mock** (bản build mặc định, không gọi API, không DB), web cổng 4964. Chế độ api chưa chạy được: xem Lỗi ngoài phạm vi ở báo cáo `reports/qa-ui-report.md`.

Cỡ: 402×874 và 430×932, Chromium `isMobile`, `hasTouch`, `vi-VN`, `Asia/Ho_Chi_Minh`, giờ cố định 12/12/2026 14:20, DPR 2 (ảnh người xem), safe-area như E4. Ảnh: `evidence/<story>/MT-<story>-NN-<cỡ>.png`. Số đo từng kịch bản: `evidence/<story>/mock-<kịch-bản>-<cỡ>.json`.

## Tổng hợp

Tổng 276 ca trong phạm vi. Đạt: 116, Đạt (một phần): 78, Lỗi: 4, Tài liệu ca sai: 5, Chưa xác nhận: 3, Chủ dự án: 9, Không chạy được: 61.

Ghi chú: "Đạt (một phần)" nghĩa là các điểm kiểm được đạt, phần còn lại của ca chưa làm trong lượt (ghi rõ trong cột ghi chú). "Đạt" không có nghĩa là toàn bộ ca đã kiểm trên thiết bị thật.

## Bảng từng ca

| Mã ca | Story | Chế độ | Kết quả | Ghi chú (số đo, lý do) | Ảnh |
|---|---|---|---|---|---|
| MT-84-01 | 84 | tệp | Đạt | `metric-dictionary.mjs --check` thoát 0, dòng `KHỚP  196 mã`. | — |
| MT-84-02 | 84 | tệp | Đạt | Sửa tay `HRV đêm qua` → `HRV đêm`: `--check` thoát 1, báo `LỆCH`. Đã khôi phục tệp (`git checkout`), `--check` lại thoát 0. | — |
| MT-84-03 | 84 | tệp | Đạt | 196 mã, 0 thiếu trong `metric-dictionary.md`. | — |
| MT-84-04 | 84 | tệp | Đạt | Đủ các mẫu định dạng (`7g12p`, `8.432 bước`, `−3 nhịp/phút`, `48–60 ms`, `14/11/2026`, …) có trong từ điển. | — |
| MT-84-05 | 84 | tệp | Đạt (một phần) | Có mẫu `hrv.night_avg`, `activity_day.steps`, 15 dòng `Thiết bị không hỗ trợ`; chưa đọc từng dòng mẫu. | — |
| MT-84-06 | 84 | tệp | Đạt (một phần) | Có `Cân bằng`, `Nang noãn`, `Tempo`, `Chưa có bản dịch`; chưa đối chiếu từng nhãn với fixture. | — |
| MT-84-07 | 84 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-84-08 | 84 | mock | Đạt (một phần) | Trên `/chi-so/hoi-phuc` và `/chi-so/stress`: `HRV đêm qua`, `Nhịp tim nghỉ`, `Căng thẳng`, `Cân bằng` (không `BALANCED`). `Bước chân 8.432 bước` không hiện ở mock (xem Q1). Không lưu ảnh riêng. | — |
| MT-84-09 | 84 | mock | Đạt | VO2 max hiện `Thiết bị không hỗ trợ` (Cirqa), không hiện `0`; Endurance Score và Hill Score cũng `Thiết bị không hỗ trợ`. | 84/MT-84-09-402x874.png, 84/MT-84-09-430x932.png |
| MT-86-01 | 86 | tệp | Không chạy được | Đọc đặc tả `metrics-sleep.md` thủ công, ngoài lượt tự động. | — |
| MT-86-02 | 86 | mock | Đạt | Thứ tự khối đúng: back, title, summary, stages, tonight, naps, trends, details. Có thêm `date-stepper` và `range` (không có trong mô tả ca). | — |
| MT-86-03 | 86 | mock | Đạt | 402×874: đáy cột giai đoạn 750 ≤ mép trên thanh điều hướng 775; thẻ tóm tắt và tên cột thấy trọn. | 86/MT-86-03-402x874.png |
| MT-86-04 | 86 | mock | Đạt | 430×932: đáy 747 ≤ 833. | 86/MT-86-03-430x932.png |
| MT-86-05 | 86 | mock | Đạt | Chạm Sâu: `Sâu · 1g05p`, `aria-pressed=true`; chạm lại về `Ngủ 6g12p · Thức 28p`; REM `REM · 1g37p`; khung `23:30 → 06:10 · Trên giường 6g40p`. | — |
| MT-86-06 | 86 | mock | Đạt | Vòng 84, `Đủ`, `Cập nhật lúc 14:02`, `6g12p`, `−42p so với nền`, `7g30p`, `25p`, `93%`, các số cột, ghi chú Personal. | — |
| MT-86-07 | 86 | mock | Đạt | `Tối 01/12`, `22:30`, `Garmin gợi ý 22:00–23:00 · … 7g50p`, `Ngủ trưa 25p`, `12:40–13:05 · 25p`. | — |
| MT-86-08 | 86 | mock | Đạt (một phần) | Thẻ xu hướng `Chưa có dữ liệu trong 30 ngày` (mock không có fixture); `?khoang=90` qua radio giữ `ngay`; `‹` giữ `khoang`. Chưa đo bộ chọn dính và Quay lại. | — |
| MT-86-09 | 86 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-86-10 | 86 | mock | Đạt | Bốn nhóm đúng thứ tự; `Giai đoạn ngủ theo phút · Thiết bị không hỗ trợ`; `Khớp nhịp sinh học`, `23:40–07:00`; không chữ thô `NONE`, `ALIGNED`. | — |
| MT-86-11 | 86 | mock | Đạt | Đang học: `5/14`, chip `Đang học cơ thể bạn (5/14 ngày)`, `Tổng thời gian ngủ 6g05p`, `Cập nhật lúc 07:15`. | 86/MT-86-11-402x874.png, 86/MT-86-11-430x932.png |
| MT-86-12 | 86 | mock | Tài liệu ca sai | Đa số khớp. Ca yêu cầu `Không có giấc ngủ trưa trong ngày này.` ở ngày `no_data`; sản phẩm hiện `Không có dữ liệu`, khớp MT-87-06 và quyết định điều phối (câu chỉ hiện khi `ok` bằng 0). Xem T-01. | 86/MT-86-12-402x874.png, 86/MT-86-12-430x932.png |
| MT-86-13 | 86 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-86-14 | 86 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần throttle CPU 4× và mạng Slow 3G trên bản API. | — |
| MT-86-15 | 86 | mock | Đạt (một phần) | `?ngay=2099-01-01&khoang=7` → `/chi-so/giac-ngu?khoang=7`; `?ngay=abc` → về không ngày. Chưa thử `khoang=45` và nút `›` ở hôm nay. | — |
| MT-86-16 | 86 | mock | Đạt (một phần) | Không cuộn ngang ở 402 và 430; không vuốt ngang trong vùng vẽ. | — |
| MT-86-17 | 86 | mock | Đạt | Không có vùng chạm dưới 44×44 trong `main` (402). | — |
| MT-86-18 | 86 | tệp | Đạt | `contrast-check.mjs` thoát 0; `135 cặp, 135 đạt, 0 không đạt`. | — |
| MT-86-19 | 86 | mock | Không chạy được | Achromatopsia chưa mô phỏng trong lượt (cần DevTools hoặc CSS lọc xám). | — |
| MT-86-20 | 86 | mock | Chủ dự án | VoiceOver trên Safari macOS. Agent không điều khiển được. | — |
| MT-86-21 | 86 | mock | Đạt | Giảm chuyển động: không animation chuyển động trên màn (chỉ fade của SVG). | 86/MT-86-21-402x874.png |
| MT-86-22 | 86 | mock | Đạt (một phần) | Chữ đúng định dạng (`6g12p`, `1g05p`, `23:30`, `93%`, `−42p`, `14,2 nhịp thở/phút`, `+0,2`, `22:00–23:00`). Chưa kiểm cắt chữ ở ảnh phóng 200%. | — |
| MT-87-01 | 87 | mock | Đạt (một phần) | Cấu trúc khối đúng. Số liệu của tài khoản A (api) không đối chiếu được ở mock. | — |
| MT-87-02 | 87 | mock | Đạt | Đáy cột 750 ≤ 775 (402), 747 ≤ 833 (430). Chạm Sâu và chạm lại đúng (số của mock). | — |
| MT-87-03 | 87 | mock | Đạt (một phần) | `?khoang=90` và `?khoang=7` đổi URL. Chưa kiểm `replace` khi Quay lại. | — |
| MT-87-04 | 87 | mock | Đạt (một phần) | `‹` → `?ngay=2026-11-30&khoang=7`; `?ngay=2099-01-01&khoang=7` → `/chi-so/giac-ngu?khoang=7`. Chưa kiểm `›` ở hôm nay. | — |
| MT-87-05 | 87 | mock | Đạt (một phần) | `Giai đoạn ngủ theo phút`, `Sleep Score (Garmin)`… có `Thiết bị không hỗ trợ`; chưa kiểm ngày có mã thiếu thật. | — |
| MT-87-06 | 87 | mock | Đạt (một phần) | `12:40–13:05 · 25p`; ngày `no_data` hiện `Không có dữ liệu`. Ca `napTimeSeconds 0` chưa kiểm. | — |
| MT-87-07 | 87 | mock | Tài liệu ca sai | Đang học và chữ trống đạt, trừ một mục: `Không có giấc ngủ trưa trong ngày này.` (xem T-01). | 86/MT-86-12-402x874.png (cùng ca) |
| MT-87-08 | 87 | mock | Đạt | 402 và 430: không cuộn ngang; không vùng chạm dưới 44; không lỗi console; không request ra ngoài. | — |
| MT-87-09 | 87 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần dừng API và xoá cookie. | — |
| MT-87-10 | 87 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-87-11 | 87 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-87-12 | 87 | tệp | Chủ dự án | So với Garmin Connect cần người dùng mở app thật. | — |
| MT-87-13 | 87 | mock | Không chạy được | Kịch bản `nap.total` `ok` với `naps=[]` chưa có trong fixture mock; cần API hoặc fixture mới. | — |
| MT-87-14 | 87 | mock | Đạt (một phần) | Tiêu đề `Giấc ngủ` và `Thứ Ba, 01/12` một dòng. Vòng focus của `‹ Chỉ số` chưa kiểm. | — |
| MT-90-01 | 90 | tệp | Không chạy được | Đọc đặc tả `metrics-strain.md` thủ công. | — |
| MT-90-02 | 90 | mock | Đạt | 402: đáy 647 ≤ 775. Thứ tự khối có `details` đứng giữa `load` và `trends`, tài liệu không liệt kê (Q3). | 90/MT-90-02-402x874.png |
| MT-90-03 | 90 | mock | Đạt | 430: đáy 644 ≤ 833; hàng Vùng 1 thấy trọn. | 90/MT-90-02-430x932.png |
| MT-90-04 | 90 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng. Tương đương mock đạt (xem MT-90-05). | — |
| MT-90-05 | 90 | mock | Đạt | Strain: `Vùng 2 · 32p`, `Tổng 1g25p trong năm vùng`. Chi tiết buổi chạy: `Vùng 2 · 9p`, `129–146 nhịp/phút · Nền hiếu khí`. | — |
| MT-90-06 | 90 | mock | Đạt | `12,4`, `Vừa`, `+1,6 so với nền`, `Cập nhật lúc 14:02`, `Strain mục tiêu 11,1–14,1`, `Phút vận động mạnh 28p`, `vừa 34p`, `2g30p`. | 90/MT-90-02-402x874.png |
| MT-90-07 | 90 | mock | Đạt | Mở `/chi-so/hoat-dong/act-20261201-0612`; quay lại `/chi-so/strain?ngay=2026-12-01`. | — |
| MT-90-08 | 90 | mock | Đạt | Đủ: `Tải 7 ngày 86 TRIMP`, `Tải 28 ngày 79 TRIMP`, `Tỷ lệ tải 7/28 ngày 1,09`, `Tối ưu`. Đang học: không `Tải 28 ngày`, có `Hiện khi có đủ 28 ngày dữ liệu.` | 90/MT-90-08b-402x874.png, 90/MT-90-08b-430x932.png |
| MT-90-09 | 90 | mock | Đạt | `Training Status`, `Acute Load (Garmin)`, `Tỷ lệ tải (Garmin)` đều `Thiết bị không hỗ trợ`. | — |
| MT-90-10 | 90 | mock | Tài liệu ca sai | Tài liệu ghi `48–171 nhịp/phút`; fixture là `50–152` (khớp MT-107-13). Chạm 06:30 chưa kiểm. Xem T-03. | — |
| MT-90-11 | 90 | mock | Đạt | `Chạy bộ buổi sáng`, `Chạy bộ · Thứ Ba, 01/12 · 06:12`, chỉ số hàng đầu. 402: đáy 724 ≤ 775; 430: 721 ≤ 833. | 90/MT-90-11-402x874.png, 90/MT-90-11-430x932.png |
| MT-90-12 | 90 | mock | Đạt | `Chưa hỗ trợ bản đồ`, `Chạy · 8 đoạn`, `Thời gian tốt nhất`, `Bước 1 · Khởi động`; không mã thô `RWD_RUN`, `warmup`. | — |
| MT-90-13 | 90 | mock | Đạt | `Tập sức mạnh`, `Tải cơ bắp 3.300 kg` (chữ đọc `3.300 ki lô gam`), Squat `1.680 kg`, `Kéo xà 3 hiệp · 24 lần`; không `Vùng công suất`. | 90/MT-90-13-402x874.png, 90/MT-90-13-430x932.png |
| MT-90-14 | 90 | mock | Đạt | Đi bộ Cirqa: `Tốc độ trung bình 11:25/km`, `Hiệu quả tập hiếu khí —`, `Vùng 1 20p`, `Vùng 2 8p`, `Không có dữ liệu vùng công suất`. | 90/MT-90-14-402x874.png, 90/MT-90-14-430x932.png |
| MT-90-15 | 90 | mock | Đạt | Các trang chi tiết và Strain (402, 430): 0 request ra ngoài, 0 request có khoá toạ độ. | — |
| MT-90-16 | 90 | mock | Đạt | `Không tìm thấy buổi tập`, câu chuẩn, nút `Về Strain`. | 90/MT-90-16-402x874.png, 90/MT-90-16-430x932.png |
| MT-90-17 | 90 | mock | Lỗi | Chip đang học đạt. Trống: không hiện `Chưa có dữ liệu nhịp tim ngày này`; hiện chữ chung `Chưa có dữ liệu ngày 01/12` và câu `… để xem Nhịp tim trong ngày trong ngày.` (L-01, L-02). | 90/MT-90-17b-402x874.png, 90/MT-90-17b-430x932.png |
| MT-90-18 | 90 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần dừng API và throttle. | — |
| MT-90-19 | 90 | mock | Đạt | Hai màn, hai cỡ: không cuộn ngang. | — |
| MT-90-20 | 90 | mock | Đạt (một phần) | Không vùng chạm dưới 44 trong `main`; kích thước dòng hoạt động chưa đo. | — |
| MT-90-21 | 90 | tệp | Đạt (một phần) | Contrast-check thoát 0. Achromatopsia chưa chạy. | — |
| MT-90-22 | 90 | mock | Chủ dự án | VoiceOver trên Safari macOS. Agent không điều khiển được. | — |
| MT-90-23 | 90 | mock | Đạt (một phần) | Giảm chuyển động: chỉ fade 0,16 s của SVG, không trượt. Vòng ở giá trị cuối chưa đo bằng ảnh. | — |
| MT-90-24 | 90 | mock | Đạt (một phần) | Định dạng đúng (`12,4`, `11,1–14,1`, `+1,6`, `2g30p`, `86 TRIMP`, `1,09`, `7,4 km`, `5:42/km`, `3.300 kg`). Phóng 200% chưa làm. | — |
| MT-91-01 | 91 | mock | Đạt (một phần) | Cấu trúc khối và tên buổi đúng ở mock. Số liệu tài khoản A (`Đạp xe buổi sáng`) là api, chưa kiểm. | — |
| MT-91-02 | 91 | mock | Đạt | Bấm dòng mở `/chi-so/hoat-dong/act-20261201-0612`. Vị trí hai buổi đầu trên thanh đáy chưa đo. | — |
| MT-91-03 | 91 | mock | Đạt | Đang học: không `Tải 28 ngày`, có câu `Hiện khi có đủ 28 ngày dữ liệu.`; đủ: `Tải 7 ngày`/`Tải 28 ngày` TRIMP. | — |
| MT-91-04 | 91 | mock | Đạt | Ba dòng `Thiết bị không hỗ trợ`. | — |
| MT-91-05 | 91 | mock | Đạt | Chạm `Vùng 2` → `Vùng 2 · 32p`. | — |
| MT-91-06 | 91 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần tài khoản A 90 ngày. | — |
| MT-91-07 | 91 | mock | Đạt | `Chưa có hoạt động`, `Không có dữ liệu vùng nhịp tim`. | — |
| MT-91-08 | 91 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần tài khoản C. | — |
| MT-91-09 | 91 | mock | Đạt | Không cuộn ngang, không vùng chạm nhỏ, không lỗi console, không request ra ngoài. | — |
| MT-92-01 | 92 | mock | Đạt (một phần) | Khối, `h1`, dòng phụ đúng trên buổi chạy mock. Số liệu tài khoản C là api, chưa kiểm. | — |
| MT-92-02 | 92 | mock | Đạt (một phần) | Các đoạn `Chạy · 8 đoạn`, `Đi bộ · 7 đoạn`, `Đứng nghỉ · 3 đoạn` đúng mẫu mock. Số liệu của C chưa kiểm. | — |
| MT-92-03 | 92 | mock | Đạt | Ô `Chưa hỗ trợ bản đồ` trên buổi chạy, sức mạnh, đi bộ; không ảnh bản đồ. | — |
| MT-92-04 | 92 | mock | Đạt (một phần) | Không request có khoá toạ độ trên mock. Kiểm `GET /api/activities/:id` cần api. | — |
| MT-92-05 | 92 | mock | Đạt | `h1` đúng tên; buổi không tên dùng tên loại (`Tập sức mạnh`, `Đi bộ`). | — |
| MT-92-06 | 92 | mock | Đạt | Squat `4 hiệp · 32 lần · tối đa 60 kg` `1.680 kg`; Kéo xà không có khối lượng; `Tải cơ bắp 3.300 kg`. | 90/MT-90-13-402x874.png |
| MT-92-07 | 92 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; buổi `25003648031` của C. | — |
| MT-92-08 | 92 | mock | Đạt | Đi bộ: `Hiệu quả tập hiếu khí —`, `Không có dữ liệu vùng công suất`. | — |
| MT-92-09 | 92 | mock | Đạt | `Không tìm thấy buổi tập` và nút `Về Strain`. | 90/MT-90-16-402x874.png |
| MT-92-10 | 92 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-92-11 | 92 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần dừng API. | — |
| MT-92-12 | 92 | mock | Đạt | 402 và 430: không cuộn ngang, không lỗi console, không request ra ngoài. | — |
| MT-92-13 | 92 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-92-14 | 92 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-96-01 | 96 | tệp | Không chạy được | Đọc đặc tả `metrics-recovery.md` thủ công. | — |
| MT-96-02 | 96 | mock | Lỗi | 402: thứ tự khối đúng, không có `alerts`. Đáy 798 > mép trên thanh điều hướng 775: đáy biểu đồ HRV (trục ngày) nằm dưới thanh điều hướng; dải nền vẫn thấy (L-04). | 96/MT-96-02-402x874.png |
| MT-96-03 | 96 | mock | Đạt | 430: đáy 795 ≤ 833. | 96/MT-96-02-430x932.png |
| MT-96-04 | 96 | mock | Đạt (một phần) | `58 ms`, `Thứ Ba, 01/12 · +4 ms so với nền`, `Nền của bạn 49–60 ms`, `54 nhịp/phút`, `−2 nhịp/phút so với nền`. Chú giải `3 ngày không có dữ liệu` nằm ở chữ đọc. Chưa kiểm `7 ngày` và mock nhịp tim nghỉ. | — |
| MT-96-05 | 96 | mock | Không chạy được | Chưa chạm ngày 05/11 trong lượt. | — |
| MT-96-06 | 96 | mock | Đạt (một phần) | Bộ 1 (`?kich-ban=alert`) đạt: `HRV thấp hơn mức nền`, câu chữ PO, `53 → 51 → 49 ms · nền 58 ms`. Bộ 2–4 (nhịp tim nghỉ, nhịp thở, illness) cần API. | — |
| MT-96-07 | 96 | mock | Đạt | Không có `khám`, `bác sĩ`, `bệnh`, `ốm`, `sốt`, `cảm`, `nhiễm` trên màn Hồi phục. | — |
| MT-96-08 | 96 | mock | Chủ dự án | Cần VoiceOver và Achromatopsia; phần VoiceOver là chủ dự án. | — |
| MT-96-09 | 96 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-96-10 | 96 | mock | Không chạy được | Đoạn đo có thẻ cảnh báo chưa chạy. | — |
| MT-96-11 | 96 | mock | Đạt | Vòng 72, `Hồi phục tốt`, `HRV đêm qua 58 ms +4 ms so với nền`, `Nhịp tim nghỉ 54 nhịp/phút −2 nhịp/phút so với nền`, `Cập nhật lúc 14:02`. | — |
| MT-96-12 | 96 | mock | Đạt (một phần) | Sáu thẻ đúng thứ tự (HRV đêm qua, Nhịp tim nghỉ, Nhịp thở khi ngủ, Hồi phục, SpO2 trung bình ngày, Body Battery cao nhất). Chưa kiểm `replace` khi đổi khoảng. | — |
| MT-96-13 | 96 | mock | Lỗi | Readout mặc định của `HRV trong đêm` là `49–67 ms` (chú thích `Thấp nhất và cao nhất trong ngày`), không phải `58 ms · Trung bình đêm 30/11 → 01/12` theo đặc tả. `SpO2 theo giờ` là `thấp nhất 95, cao nhất 97`, không phải `96% · Trung bình ngày · thấp nhất 90%` (L-03). | — |
| MT-96-14 | 96 | mock | Đạt (một phần) | Năm nhóm; `HRV Status (Garmin) Cân bằng`; `Khoảng nền HRV (Garmin) 48–63 ms`; ba mã `Thiết bị không hỗ trợ`. Liên kết `Liên quan` chưa bấm. | — |
| MT-96-15 | 96 | mock | Đạt | Đang học: `5/14`, chip, `41 ms`, `63 nhịp/phút`, không thẻ cảnh báo. | 96/MT-96-15a-402x874.png, 96/MT-96-15a-430x932.png |
| MT-96-16 | 96 | mock | Lỗi | Không hiện `Chưa có HRV trong đêm` và `Chưa có SpO2 theo giờ ngày này`; hiện chữ chung `Chưa có dữ liệu ngày 01/12` và `… để xem HRV trong đêm trong ngày.` (L-01). `Chưa đặt ngưỡng nhịp tim cao trên Garmin.` đúng. | 96/MT-96-16-402x874.png, 96/MT-96-16-430x932.png |
| MT-96-17 | 96 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần dừng API và throttle. | — |
| MT-96-18 | 96 | mock | Đạt (một phần) | Không cuộn ngang; không vùng chạm dưới 44. Kích thước vùng vẽ chưa đo. | — |
| MT-96-19 | 96 | tệp | Đạt | `contrast-check.mjs` thoát 0; 135/135 cặp đạt. | — |
| MT-96-20 | 96 | mock | Chủ dự án | VoiceOver trên Safari macOS. Agent không điều khiển được. | — |
| MT-96-21 | 96 | mock | Đạt | Giảm chuyển động: chỉ fade 0,16 s của SVG; không trượt. | 96/MT-96-21-402x874.png |
| MT-96-22 | 96 | mock | Đạt (một phần) | `58 ms`, `+4 ms`, `−2 nhịp/phút`, `49–60 ms` đúng định dạng. `(09/12–11/12)` và `+n bpm` chỉ có ở thẻ cảnh báo api. | — |
| MT-97-01 | 97 | mock | Đạt | Khối đúng thứ tự, không `alerts`; vòng 72; `HRV đêm qua 58 ms +4 ms`; `Nhịp tim nghỉ 54 nhịp/phút −2`. | — |
| MT-97-02 | 97 | mock | Đạt | Thẻ `HRV thấp hơn mức nền`, câu `… 3 ngày liên tiếp (29/11–01/12).`, `53 → 51 → 49 ms · nền 58 ms`, `−9 ms so với nền`, `Hồi phục vừa`. Kịch bản `alert` đã nối. | 97/MT-97-02-402x874.png |
| MT-97-03 | 97 | mock | Đạt (một phần) | Màn Hồi phục không có từ chẩn đoán (kiểm ở kịch bản mặc định); chữ thẻ cảnh báo chưa quét riêng. | — |
| MT-97-04 | 97 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần SQL đặt `illness`. | — |
| MT-97-05 | 97 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; số của tài khoản A. | — |
| MT-97-06 | 97 | mock | Không chạy được | Chưa chạm ngày 05/11 trong lượt. | — |
| MT-97-07 | 97 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-97-08 | 97 | mock | Đạt (một phần) | Đang học: `5/14`, chip, `41 ms`, `63 nhịp/phút`. Chưa kiểm vắng thẻ cảnh báo. | 96/MT-96-15a-402x874.png (cùng kịch bản) |
| MT-97-09 | 97 | mock | Đạt | `Chưa đặt ngưỡng nhịp tim cao trên Garmin.`, ba `Thiết bị không hỗ trợ`, không số 0 thay thiếu. | — |
| MT-97-10 | 97 | mock | Đạt (một phần) | Năm nhóm; `HRV Status (Garmin) Cân bằng`; `Khoảng nền HRV (Garmin) 48–63 ms`. Liên kết `Liên quan` chưa bấm. | — |
| MT-97-11 | 97 | mock | Không chạy được | Phần dừng API chưa chạy (chặn); URL `?ngay=2026-12-20` và `khoang=14` chưa thử. | — |
| MT-97-12 | 97 | mock | Đạt | 402 và 430: không cuộn ngang, không lỗi console, không request ra ngoài. | — |
| MT-99-01 | 99 | tệp | Không chạy được | Lệnh shell của ca chưa chạy trong lượt. | — |
| MT-99-02 | 99 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-99-03 | 99 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-99-04 | 99 | mock | Đạt (một phần) | `Thiết bị không hỗ trợ` cho năm mã. Câu `Không có trong gói Garmin Personal` chưa kiểm chữ. | — |
| MT-99-05 | 99 | mock | Đạt (một phần) | Cirqa: VO2 max `Thiết bị không hỗ trợ`, `Tài khoản Garmin của bạn chưa từng có VO2 max.`; sinh hoạt `Tài khoản Garmin của bạn chưa từng có số cân`. | — |
| MT-99-06 | 99 | mock | Chưa xác nhận | Thẻ `Bước chân` không hiện số ngày dù payload có `activity_day.steps` 8432; xu hướng 30 ngày trống (Q1). | — |
| MT-99-07 | 99 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-99-08 | 99 | mock | Đạt (một phần) | `Giai đoạn chu kỳ ngày 01/12`, `Nang noãn` có; Cirqa không có khối chu kỳ. | — |
| MT-99-09 | 99 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; bộ chọn trên dữ liệu thật. | — |
| MT-99-10 | 99 | mock | Đạt (một phần) | Ba màn ở `no-data`: chữ trạng thái đúng. Chiều cao thẻ so với ca đầy đủ chưa đo. | — |
| MT-99-11 | 99 | mock | Đạt | Căng thẳng đang học: `Đang học cơ thể bạn (4/14 ngày)`. | — |
| MT-99-12 | 99 | mock | Không chạy được | Chặn mạng trễ 3 giây và 503 chưa dựng trong lượt. | — |
| MT-99-13 | 99 | mock | Đạt (một phần) | Không cuộn ngang và không vùng chạm dưới 44 trên mock; phần SVG ẩn chưa đo. | — |
| MT-99-14 | 99 | mock | Chủ dự án | VoiceOver trên Safari macOS. Agent không điều khiển được. | — |
| MT-99-15 | 99 | mock | Đạt (một phần) | Giảm chuyển động trên Giấc ngủ, Strain, Hồi phục, thư viện: không trượt, chỉ fade. Màn Căng thẳng chưa thử. | — |
| MT-99-16 | 99 | mock | Không chạy được | Achromatopsia chưa mô phỏng trong lượt. | — |
| MT-99-17 | 99 | mock | Đạt (một phần) | `+4 ms`, `−2 nhịp/phút`, `1g05p`, `12,4`, `2g22p/tuần` đúng. `8.432 bước` trên màn Sinh hoạt không hiện ở mock (Q1). | — |
| MT-100-01 | 100 | mock | Đạt | `h1` `Stress và năng lượng`; `h2` `Căng thẳng`, `Năng lượng`, `Xu hướng`. | 100/MT-100-01-402x874.png, 100/MT-100-01-430x932.png |
| MT-100-02 | 100 | mock | Đạt (một phần) | `Nghỉ 4g56p`, `Thấp 5g06p`, `Vừa 2g06p`, `Cao 56p`, `Vận động 2g16p`, `Không đo 1g00p`, `Ngủ`. Bây giờ ở ngày cũ chưa kiểm. | — |
| MT-100-03 | 100 | mock | Đạt | `Thiếu dữ liệu đeo`, `Độ phủ dữ liệu đeo 48%`, `Không đo từ 10:00 tới 18:30` (chữ đọc dùng `tới`; tài liệu ghi `10:00–18:30`). | — |
| MT-100-04 | 100 | mock | Đạt | `32`, `88`, `Cân bằng`. | — |
| MT-100-05 | 100 | mock | Đạt | `29 Đang cạn`, `Lúc dậy 94 · nạp 65 · tiêu 66`, `+62`, `−11`, `−8`, `Cuối ngày`. | — |
| MT-100-06 | 100 | mock | Đạt | `Đang học cơ thể bạn (4/14 ngày)`, `Đang hiệu chỉnh (2/3 ngày)`. | 100/MT-100-06-402x874.png, 100/MT-100-06-430x932.png |
| MT-100-07 | 100 | mock | Đạt | `Garmin chưa trả số stress cho ngày này.`, `không phải đo cảm xúc`. Số `0` đứng riêng là nhãn trục 0/25/50/75/100. | — |
| MT-100-08 | 100 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-100-09 | 100 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần dừng API. | — |
| MT-100-10 | 100 | mock | Đạt | 402 và 430: không cuộn ngang, không vùng chạm dưới 44, không lỗi console, không request ra ngoài. | — |
| MT-100-11 | 100 | mock | Đạt | `#nang-luong`: trang cuộn tới `Năng lượng`, tiêu đề cách đầu 130 px (lớn hơn safe-top 62). Giảm chuyển động chưa thử. | — |
| MT-100-12 | 100 | mock | Đạt | Nhãn gọn `T3, 01/12`, tiêu đề một dòng. | — |
| MT-100-13 | 100 | mock | Đạt | `38` `Thấp`; `Trung bình ngày 01/12 · cao nhất 93 · khi ngủ 12`. | — |
| MT-100-14 | 100 | mock | Đạt (một phần) | `Ước tính từ nhịp tim` hiện. Từng số của sáu thẻ chưa đối chiếu. | — |
| MT-101-01 | 101 | mock | Đạt | `Tuổi thể lực`, `BMI 22,4`, `54 nhịp/phút`, `3,1 ngày/tuần`, `2g22p/tuần`, `Theo ngưỡng lactate`, `184`, `Vùng 2 · Nền hiếu khí`, năm mã Garmin không hỗ trợ. | 101/MT-101-01-402x874.png, 101/MT-101-01-430x932.png |
| MT-101-02 | 101 | mock | Chưa xác nhận | VO2 max `Thiết bị không hỗ trợ` đúng. `Tuổi thể lực` không hiện `38 tuổi` ở mock Cirqa (cùng mẫu với Q1). | — |
| MT-101-03 | 101 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-101-04 | 101 | mock | Đạt | `Theo ngưỡng lactate`, `184`, `54`, `166 nhịp/phút`, `Vùng 2 · Nền hiếu khí` và `129 tới 146 nhịp mỗi phút`. | — |
| MT-101-05 | 101 | mock | Đạt | `Chưa có vùng nhịp tim`, câu `Đồng bộ Garmin để lấy vùng…`, khối không hỗ trợ. | — |
| MT-101-06 | 101 | mock | Đạt | `Endurance Score`, `Hill Score`, `Dự đoán thành tích`, `Thích nghi nhiệt`, `Thích nghi độ cao` đều `Thiết bị không hỗ trợ`. | — |
| MT-101-07 | 101 | mock | Đạt (một phần) | Một `h1` `Thể lực`; không cuộn ngang; không vùng chạm nhỏ. Lỗi API chưa chạy. | — |
| MT-102-01 | 102 | mock | Không chạy được | `8.432 bước` không hiện trên thẻ mock (Q1). Chưa kiểm ở api. | — |
| MT-102-02 | 102 | mock | Đạt (một phần) | Bảy thẻ có mặt. `Calo nghỉ 1.655 kcal` (fixture) khác `1.620 kcal` (tài liệu, T-04). Ảnh 102/MT-102-02. | 102/MT-102-02-402x874.png, 102/MT-102-02-430x932.png |
| MT-102-03 | 102 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần số cân thật. | — |
| MT-102-04 | 102 | mock | Đạt | `Tài khoản Garmin của bạn chưa từng có số cân`, `Thiết bị không hỗ trợ`; Sinh hoạt và Nước vẫn có. | — |
| MT-102-05 | 102 | mock | Đạt | `Nước đã uống`, `Mục tiêu 2.450 ml`. | — |
| MT-102-06 | 102 | mock | Đạt (một phần) | `Chưa có dữ liệu trong 30 ngày` ở mục xu hướng. Chiều cao thẻ chưa đo. | — |
| MT-102-07 | 102 | mock | Đạt | `Mẫu thiết bị`, `Pin thiết bị` kèm `Thiết bị không hỗ trợ`. | — |
| MT-102-08 | 102 | mock | Đạt | Một `h1`, không cuộn ngang, không lỗi console, không request ra ngoài. | — |
| MT-104-01 | 104 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần seed có chu kỳ. | — |
| MT-104-02 | 104 | mock | Đạt | `Giai đoạn chu kỳ ngày 01/12`, `Nang noãn`. | — |
| MT-104-03 | 104 | mock | Đạt | Cirqa: không khối giai đoạn chu kỳ, không `Chưa có bản dịch`. | — |
| MT-104-04 | 104 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần so `alerts`, `baseline` có và không có chu kỳ. | — |
| MT-104-05 | 104 | mock | Không chạy được | Cần fixture `cycle.phase` có giá trị lạ. | — |
| MT-106-01 | 106 | tệp | Đạt | `contrast-check.mjs` thoát 0; `135 cặp, 135 đạt, 0 không đạt`. Không chạy `--write`. | — |
| MT-106-02 | 106 | tệp | Đạt | Đúng 8 biến `stress-*`, `energy-*`; `--color-stress-medium` bằng `#ff9f5a`. | — |
| MT-106-03 | 106 | tệp | Không chạy được | Đọc đặc tả `charts.md` thủ công. | — |
| MT-106-04 | 106 | mock | Đạt (một phần) | `scrollWidth = clientWidth` ở 402 và 430; 36 `[data-chart]`. Kích thước từng biểu đồ chưa đo. | — |
| MT-106-05 | 106 | mock | Đạt (một phần) | `72` `Hồi phục tốt`, `Tạm tính`, `5/14` và chip đang học có mặt. Vòng 56×56 chưa đo. | — |
| MT-106-06 | 106 | mock | Đạt (một phần) | Radio `7 ngày`, `30 ngày`, `90 ngày`; chạm 7 ngày đổi `?khoang=7`. Bàn phím ← → chưa kiểm. | — |
| MT-106-07 | 106 | mock | Tài liệu ca sai | Đường HRV đúng, nhưng tài liệu ghi `Nền của bạn 48–60 ms`; fixture và MT-96-04/MT-107-06 đều `49–60 ms` (T-02). | — |
| MT-106-08 | 106 | mock | Không chạy được | Chưa chạm ngày 05/11 trong lượt. | — |
| MT-106-09 | 106 | mock | Không chạy được | Kích thước cột 90 ngày chưa đo. | — |
| MT-106-10 | 106 | mock | Đạt (một phần) | `Chưa có dữ liệu trong 7 ngày`, `Đồng bộ Garmin để xem xu hướng.`. Chiều cao so với ca đầy đủ chưa đo. | — |
| MT-106-11 | 106 | mock | Đạt | Chip `Đang học cơ thể bạn (5/14 ngày)`. | — |
| MT-106-12 | 106 | mock | Đạt | `Thiết bị không hỗ trợ`, `Gói Garmin Personal không trả chỉ số này.`; có `aria-busy`. | — |
| MT-106-13 | 106 | mock | Đạt (một phần) | Nhãn `Hành kinh`, `Nang noãn`, `Hoàng thể` có trong chữ. Chạm 19/11 và dải 12px chưa đo. | — |
| MT-106-14 | 106 | mock | Đạt (một phần) | Trục `00:00 06:00 12:00 18:00 24:00` và `Ngủ` trên màn Căng thẳng. Chạm 06:30 và 14:20 chưa làm. | — |
| MT-106-15 | 106 | mock | Đạt (một phần) | `Không đo` và khoảng 10:00–18:30 (chữ đọc). Kiểu gạch chéo chưa xem. | — |
| MT-106-16 | 106 | mock | Đạt (một phần) | Ngày cũ: `Chưa có dữ liệu ngày 01/12` (đúng đặc tả ngày cũ, không phải `hôm nay`). Đang học có chip. | — |
| MT-106-17 | 106 | mock | Đạt (một phần) | `29`, `Đang cạn` có mặt. Ảnh đường năng lượng chưa chụp riêng. | — |
| MT-106-18 | 106 | mock | Đạt | Chạm Sâu: `Sâu · 1g05p`; chạm lại về mặc định. | — |
| MT-106-19 | 106 | mock | Đạt | Chạm `Vùng 2` → `Vùng 2 · 32p`, dòng phụ `129–146 nhịp/phút · Nền hiếu khí`. | — |
| MT-106-20 | 106 | mock | Đạt (một phần) | Đi bộ Cirqa: `Không có dữ liệu vùng công suất`; 0 request ra ngoài, 0 request có toạ độ. Ô bản đồ đúng. | — |
| MT-106-21 | 106 | mock | Đạt (một phần) | `smallTargets` rỗng trên `/thu-bieu-do`. Kích thước vùng vẽ chưa đo. | — |
| MT-106-22 | 106 | mock | Không chạy được | Achromatopsia chưa mô phỏng trong lượt. | — |
| MT-106-23 | 106 | mock | Chủ dự án | VoiceOver trên Safari macOS. Agent không điều khiển được. | — |
| MT-106-24 | 106 | mock | Đạt (một phần) | Slider HRV: Home → `Thứ Hai, 02/11: 52 mili giây, giảm 2 so với nền`; End → `Thứ Ba, 01/12: 58 mili giây, tăng 4 so với nền`. Thứ tự Tab chưa kiểm. | — |
| MT-106-25 | 106 | mock | Không chạy được | Vuốt chạm bằng `touchscreen` chưa thực hiện. | — |
| MT-106-26 | 106 | mock | Đạt (một phần) | Giảm chuyển động: không cột mọc, chỉ fade. Vòng ở giá trị cuối chưa đo bằng ảnh. | — |
| MT-106-27 | 106 | mock | Tài liệu ca sai | Định dạng đúng, nhưng `48–60 ms` không khớp fixture (T-02). | — |
| MT-106-28 | 106 | mock | Không chạy được | Phóng 200% và chữ có dấu chưa làm. | — |
| MT-107-01 | 107 | tệp | Đạt | `pnpm lint`: 0 lỗi, 1 cảnh báo (`Unused eslint-disable directive`, apps/web). `pnpm typecheck`: thoát 0. `pnpm test`: thoát 0 (web 63 pass, 2572 todo; api 12 pass, 814 todo). `metric-dictionary --check`: KHỚP. | — |
| MT-107-02 | 107 | mock | Đạt | `noindex, nofollow`; một `h1` `Thư viện biểu đồ`; bảy `h2` đúng thứ tự; không request ra ngoài. | — |
| MT-107-03 | 107 | mock | Đạt | `scrollWidth = clientWidth` (402, 430); 36 `[data-chart]`. | — |
| MT-107-04 | 107 | mock | Đạt | Bảy thẻ: `72`, `84`, `5/14`, `—`, `29` Đang cạn, `49`, `38` Thấp đúng số và chip. | 107/MT-107-04-402x874.png, 107/MT-107-04-430x932.png |
| MT-107-05 | 107 | mock | Đạt | `?khoang=7` đổi qua radio; `?khoang=abc` về `30 ngày` được chọn. | — |
| MT-107-06 | 107 | mock | Đạt | `58 ms`, `Hôm nay · +4 ms so với nền`, `Nền của bạn 49–60 ms`, chú thích ngày thiếu. | — |
| MT-107-07 | 107 | mock | Đạt (một phần) | `8.432 bước`, `+182 bước so với nền`, nhãn tháng. Nhãn `T4`…`T3` chưa đối chiếu. | — |
| MT-107-08 | 107 | mock | Đạt | Đang học chip, `Chưa có dữ liệu trong 7 ngày`, `Thiết bị không hỗ trợ`, `aria-busy`. | — |
| MT-107-09 | 107 | mock | Đạt (một phần) | `Hôm nay · +4 ms so với nền · Hành kinh` có. Chạm 07/11–15/11 chưa làm. | — |
| MT-107-10 | 107 | mock | Đạt (một phần) | Trục `00:00 06:00 12:00 18:00 24:00` và `Ngủ` có. Chạm 06:30 và 10:00 chưa làm. | 107/MT-107-10-402x874.png, 107/MT-107-10-430x932.png |
| MT-107-11 | 107 | mock | Đạt | `Thiếu dữ liệu đeo`, `Garmin chưa trả số stress cho ngày này.`, chip đang học. | — |
| MT-107-12 | 107 | mock | Đạt (một phần) | Năng lượng `29` `Đang cạn` có. Chạm 14:20 chưa làm. | — |
| MT-107-13 | 107 | mock | Đạt (một phần) | `Nhịp tim trong ngày`, `thấp nhất 50, cao nhất 152 nhịp mỗi phút` (màn Strain), khớp MT-107-13. | — |
| MT-107-14 | 107 | mock | Đạt | `Sâu · 1g05p`, `Ngủ 6g12p · Thức 28p`, `18%`. | — |
| MT-107-15 | 107 | mock | Đạt | Chạm Vùng 3: `Vùng 3 · 22p`, `147–159 nhịp/phút · Tempo`. | — |
| MT-107-16 | 107 | mock | Đạt | `Chưa hỗ trợ bản đồ`, `Kinetiq không tải và không lưu toạ độ GPS của buổi tập.` | — |
| MT-107-17 | 107 | mock | Đạt (một phần) | `smallTargets` rỗng. `svgNotHidden` và `aria-labelledby` chưa đo. | — |
| MT-107-18 | 107 | mock | Đạt | Home và End đổi `aria-valuetext` đúng như ca (`52 mili giây, giảm 2`; `58 mili giây, tăng 4`). | — |
| MT-107-19 | 107 | mock | Đạt (một phần) | Giảm chuyển động: không trượt, chỉ fade. Vòng sm ở giá trị cuối chưa đo. | — |
| MT-107-20 | 107 | tệp | Đạt (một phần) | Từ điển khớp (`--check`). Tìm `412g00p` và `energy.vendor_events` chưa làm. | — |
| MT-107-21 | 107 | mock | Đạt (một phần) | `/` và `/?kich-ban=learning` mở được. Gọi hàm `getMetricsScreen` chưa làm. | — |
| MT-107-22 | 107 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng; cần cookie phiên. | — |
| MT-107-23 | 107 | mock | Không chạy được | Chân thẻ DayCurve cần đọc thị giác. | — |
| MT-107-24 | 107 | mock | Đạt (một phần) | `Ước tính từ nhịp tim` có trên thẻ Căng thẳng; vị trí bên phải tiêu đề chưa đo. | — |
| MT-107-25 | 107 | mock | Không chạy được | Dòng phụ MiniRing cần đọc thị giác. | — |
| MT-227-01 | 227 | mock | Đạt | Nhãn `Ước tính từ nhịp tim` cạnh `Căng thẳng`. | 227/MT-227-01-402x874.png, 227/MT-227-01-430x932.png |
| MT-227-02 | 227 | mock | Đạt | Câu `Căng thẳng ở đây là mức nhịp tim cao hơn nhịp nghỉ của bạn khi không tập luyện. Đây không phải đo cảm xúc.` nguyên văn. | — |
| MT-227-03 | 227 | mock | Đạt (một phần) | Bốn dải và Vận động, Không đo có số đúng. Phóng 200% chưa làm. | — |
| MT-227-04 | 227 | mock | Đạt (một phần) | `stress-low-wear`: `Thiếu dữ liệu đeo`, độ phủ 48%. `data-state=partial` chưa đo. | — |
| MT-227-05 | 227 | mock | Đạt | `Stress trung bình (Garmin) 32`. | — |
| MT-227-06 | 227 | mock | Không chạy được | Chạm các khối theo giờ chưa làm. | — |
| MT-227-07 | 227 | mock | Không chạy được | Đo đáy chú giải chưa làm. | — |
| MT-227-08 | 227 | mock | Đạt | Đang học: `Đang học cơ thể bạn (4/14 ngày)`. | — |
| MT-227-09 | 227 | mock | Đạt (một phần) | Ngày không có dữ liệu: `Chưa có dữ liệu ngày 01/12` và câu hướng dẫn. Ca yêu cầu `hôm nay` (giờ giả lập 01/12): Playwright không đổi được ngày phía server (giới hạn ca, xem Ghi chú báo cáo). | 227/MT-227-09-402x874.png |
| MT-227-10 | 227 | mock | Chủ dự án | VoiceOver trên Safari macOS. Agent không điều khiển được. | — |
| MT-227-11 | 227 | mock | Không chạy được | Achromatopsia chưa mô phỏng trong lượt. | — |
| MT-228-01 | 228 | mock | Đạt | Nhãn `Ước tính từ nhịp tim` có. | 228/MT-228-05-402x874.png (cùng màn) |
| MT-228-02 | 228 | mock | Đạt | `Nghỉ 4g56p`, `Thấp 5g06p`, `Vừa 2g06p`, `Cao 56p`, `Vận động 2g16p`, `Không đo 1g00p`. | — |
| MT-228-03 | 228 | mock | Đạt (một phần) | Có `Ngủ` trên trục. Khoảng 00:00–06:10 chưa đo bằng ảnh. | — |
| MT-228-04 | 228 | mock | Không chạy được | Chạm 15:30 và 13:30 chưa làm. | — |
| MT-228-05 | 228 | mock | Đạt | `Thiếu dữ liệu đeo` (`stress-low-wear`). | 228/MT-228-05-402x874.png, 228/MT-228-05-430x932.png |
| MT-228-06 | 228 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-228-07 | 228 | mock | Đạt | Câu giải thích nguyên văn. | — |
| MT-228-08 | 228 | mock | Đạt | 402 và 430: không cuộn ngang, không lỗi console. | — |
| MT-234-01 | 234 | mock | Đạt (một phần) | Năng lượng ở màn Căng thẳng (`Lúc dậy 94 · nạp 65 · tiêu 66`) và thẻ Hôm nay (`Lúc dậy 94`, `Nạp 64`, `Tiêu 36`). | — |
| MT-234-02 | 234 | mock | Đạt (một phần) | Thẻ đứng sau khuyến nghị. Chụp màn đầu đo được; kịch bản `alert` chỉ thấy `Năng lượng`. | — |
| MT-234-03 | 234 | mock | Đạt | Hôm nay đang học: `Đang hiệu chỉnh (1/3 ngày)`. | — |
| MT-234-04 | 234 | mock | Đạt | Thẻ là liên kết tới `/chi-so/stress#nang-luong`. | — |
| MT-234-05 | 234 | mock | Đạt | Khối Năng lượng: `Lúc dậy 94 · nạp 65 · tiêu 66`, `29 Đang cạn`, `+62`, `−11`, `−8`. | 234/MT-234-05-402x874.png, 234/MT-234-05-430x932.png |
| MT-234-06 | 234 | mock | Đạt (một phần) | Khối `energy-vendor` có mặt. Cấu trúc bảng hai cột chưa đọc DOM. | — |
| MT-234-07 | 234 | mock | Đạt (một phần) | `Đang hiệu chỉnh (1/3 ngày)` ở Hôm nay. `Cập nhật lúc 14:02` ở màn Căng thẳng chưa xác nhận. | — |
| MT-234-08 | 234 | mock | Đạt | `Ngủ, bắt đầu 23:00 ngày 30/11, 7 giờ 12 phút, tăng 62.`, `+62`, `−11`, `−8`. | — |
| MT-234-09 | 234 | mock | Đạt | `Chưa có Năng lượng`, `Kinetiq cần nhịp tim từ đồng hồ để tính Năng lượng. Đeo đồng hồ và đồng bộ Garmin.` | — |
| MT-234-10 | 234 | api | Không chạy được | Chặn: không đọc được `.env`, API và DB chưa dựng | — |
| MT-234-11 | 234 | mock | Chủ dự án | VoiceOver trên Safari macOS. Agent không điều khiển được. | — |
| MT-234-12 | 234 | mock | Đạt (một phần) | Giảm chuyển động: chỉ fade. Achromatopsia chưa chạy. | — |
| MT-235-01 | 235 | mock | Đạt | Thứ tự khối: khuyến nghị, `energy-card`, lưới chỉ số. | — |
| MT-235-02 | 235 | mock | Đạt | `58`, `Ổn`, `Lúc dậy 94`, `Nạp 64`, `Tiêu 36`, `Body Battery (Garmin) 61 · Cập nhật lúc 16:12`. | 235/MT-235-02-402x874.png, 235/MT-235-02-430x932.png |
| MT-235-03 | 235 | mock | Chưa xác nhận | Đang học: `Đang hiệu chỉnh (1/3 ngày)`, `Lúc dậy —`, `Nạp 0`, `Tiêu 0`, `Body Battery (Garmin) —`. `Nạp 0` và `Tiêu 0` trái quy tắc thiếu-không-là-0; cần chủ dự án xác nhận (Q2). | — |
| MT-235-04 | 235 | mock | Đạt | `Chưa có Năng lượng` và lời nhắc; vẫn là liên kết. | — |
| MT-235-05 | 235 | mock | Đạt (một phần) | Ngày cũ: `Số cuối ngày 01/12`. Bản api chưa kiểm. | — |
| MT-235-06 | 235 | mock | Đạt (một phần) | Liên kết tới `/chi-so/stress?ngay=2026-12-01#nang-luong`. Đối chiếu số với màn chi tiết cùng `updatedAt` chưa làm. | — |
| MT-235-07 | 235 | mock | Đạt | Nhãn: `Năng lượng 58 trên 100, mức Ổn. … Cập nhật lúc 16 giờ 12. Xem chi tiết Năng lượng.` | — |
| MT-235-08 | 235 | mock | Đạt (một phần) | Không cuộn ngang, không lỗi console. Chiều cao thẻ chưa đo. | — |
| MT-235-09 | 235 | mock | Đạt | `/?ngay=2026-12-01` → liên kết `/chi-so/stress?ngay=2026-12-01#nang-luong`. | — |
| MT-235-10 | 235 | mock | Không chạy được | Khung xương khi mạng chậm chưa dựng. | — |
| MT-IDX-01 | chi-so-index | mock | Đạt | Sáu liên kết đúng thứ tự, không `Sắp có`. | chi-so-index/MT-IDX-01-402x874.png, chi-so-index/MT-IDX-01-430x932.png |
| MT-IDX-02 | chi-so-index | mock | Đạt (một phần) | Các liên kết mang `?ngay=2026-12-01&khoang=7`. Quay về từ màn chi tiết chưa kiểm. | — |
| MT-IDX-03 | chi-so-index | mock | Đạt | `?ngay=abc&khoang=7` → `/chi-so?khoang=7`; `/chi-so/giac-ngu?ngay=2099-01-01&khoang=7` → `/chi-so/giac-ngu?khoang=7`. | — |
| MT-IDX-04 | chi-so-index | mock | Đạt | 402 và 430: không cuộn ngang, không vùng chạm dưới 44, không lỗi console. | chi-so-index/MT-IDX-01-402x874.png |
| MT-IDX-05 | chi-so-index | mock | Đạt | Nhãn vòng `Strain buổi tập 8,9 trên 21, mức Nhẹ.` | chi-so-index/MT-IDX-05-402x874.png, chi-so-index/MT-IDX-05-430x932.png |

## Ký hiệu và đường dẫn

- Mã lỗi trong báo cáo: L-01…L-04 (sản phẩm), T-01…T-05 (tài liệu ca), Q1…Q3 (câu hỏi) ở `reports/qa-ui-report.md`.
- Chế độ `api` không chạy được trong lượt: `.env` của worktree chưa được đọc (quyền bị từ chối), nên API, DB `kinetiq_e5_qaui` và garmin-fake chưa dựng. Các ca `api` và ca cần số liệu tài khoản A/C đều ở trạng thái `Không chạy được`.
- Dừng tiến trình: web mock (PID 54094, tiến trình lắng nghe; PID 54092 là lớp pnpm) đã dừng; không còn tiến trình nền do lượt này khởi động.

## Lượt sửa `fe-qafix` (mock, 402×874 và 430×932)

Kiểm bằng Chromium headless trên bản build mock của nhánh sửa. Không có lỗi console, không cuộn ngang ở mọi ca dưới đây.

| Ca | Kết quả | Ghi chú | Evidence |
|---|---|---|---|
| MT-90-17 (L-01, L-02) | Đạt sau sửa (fe-qafix) | Thẻ trống hiện `Chưa có dữ liệu nhịp tim ngày này`; không còn chữ lặp `trong ngày trong ngày` | `90/MT-90-17b-402x874-fixed.png`, `90/MT-90-17b-430x932-fixed.png` |
| MT-96-16 (L-01) | Đạt sau sửa (fe-qafix) | Hiện `Chưa có HRV trong đêm` và `Chưa có SpO2 theo giờ ngày này` | `96/MT-96-16-402x874-fixed.png`, `96/MT-96-16-430x932-fixed.png` |
| MT-96-13 (L-03) | Đạt sau sửa (fe-qafix) | HRV `Trung bình đêm 30/11 → 01/12`; SpO2 `Trung bình ngày · thấp nhất 90%`; câu trình đọc màn hình dùng cùng số của màn | `96/MT-96-13-402x874-fixed.png`, `96/MT-96-13-430x932-fixed.png` |
| MT-96-02 (L-04) | Không tái hiện | Cuộn tới đáy: khối cuối kết thúc ở 760 px, mép thanh điều hướng 775 px (430×932: 818 so với 833). Số 798/775 của lượt trước đo khi chưa cuộn hết trang | `96/MT-96-02-402x874-fixed.png`, `96/MT-96-02-430x932-fixed.png` |
| MT-101-02 (Q1) | Đạt sau sửa (fe-qafix) | Thẻ Bước chân hiện `8.432`; nguyên nhân là mock thiếu fixture xu hướng bước chân 7 và 30 ngày | `101/MT-101-02-402x874-fixed.png`, `101/MT-101-02-430x932-fixed.png` |
| MT-235-03 (Q2) | Đạt, giữ nguyên | `Nạp 0`, `Tiêu 0` nằm ở thẻ Năng lượng màn Hôm nay ngày đầu có mẫu: Năng lượng khởi tạo 50, chưa nạp chưa tiêu, nên 0 là giá trị thật; hợp đồng không cho null ở hai trường này | — |
