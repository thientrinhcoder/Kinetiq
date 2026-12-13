# Báo cáo lỗi manual test UI (qa-ui), E5

Ngày: 12/12/2026. Nhánh `feat/e5-qa-ui` tại `64e44b8`. Bảng từng ca: `plans/261212-1556-79-e5-metrics/evidence/results-ui.md`.

## Kết luận

Trên chế độ mock, phần lớn ca trong phạm vi đạt: 116 ca đạt hẳn, 78 đạt một phần, 9 ca cần chủ dự án, 61 ca không chạy được. Có 4 lỗi sản phẩm (L-01 đến L-04), 5 chỗ tài liệu ca hoặc tài liệu đặc tả lệch với fixture (T-01 đến T-04 và một ghi chú về ca MT-227-09), và 3 câu hỏi cần chủ dự án quyết (Q1 đến Q3).

Chế độ api không chạy được. Lý do: `.env` của worktree chưa được đọc, vì lệnh đọc bị từ chối. API, DB `kinetiq_e5_qaui` và garmin-fake chưa dựng, nên mọi ca api (tài khoản A và C) chưa có kết quả. Đây là chặn lớn nhất của lượt.

## Lỗi sản phẩm

### L-01: Thẻ trống dùng câu chung, không dùng câu theo chỉ số (mức: trung bình)

- Ca: MT-90-17, MT-96-16. Hai màn: `/chi-so/strain` (thẻ Nhịp tim trong ngày) và `/chi-so/hoi-phuc` (thẻ HRV trong đêm và SpO2 theo giờ) khi ngày không có dữ liệu.
- Bước tái hiện: mở `/chi-so/strain?ngay=2026-12-01` với kịch bản không có nhịp tim trong ngày, rồi đọc chữ thẻ.
- Mong đợi (đặc tả `docs/design/metrics-strain.md` dòng 115 và `docs/design/metrics-recovery.md` dòng 149–150): `Chưa có dữ liệu nhịp tim ngày này`, và cho HRV `Chưa có HRV trong đêm`, cho SpO2 `Chưa có SpO2 theo giờ ngày này`.
- Thực tế: `Chưa có dữ liệu ngày 01/12` và `Đeo đồng hồ và đồng bộ Garmin để xem Nhịp tim trong ngày trong ngày.` Câu này lấy từ `apps/web/src/components/charts/day-curve-figure.tsx` dòng 253–255, dùng chung cho mọi biểu đồ theo ngày.
- Ảnh: `evidence/90/MT-90-17b-402x874.png`, `evidence/96/MT-96-16-402x874.png`.
- Nghi ngờ tệp: `apps/web/src/components/charts/day-curve-figure.tsx`. Cần truyền nhãn riêng cho từng biểu đồ thay vì dùng câu chung.

### L-02: Chữ lặp "trong ngày trong ngày" (mức: thấp)

- Ca: MT-90-17 và MT-96-16 (cùng nguyên nhân với L-01).
- Thực tế: `để xem Nhịp tim trong ngày trong ngày.` và `để xem HRV trong đêm trong ngày.`
- Nghi ngờ tệp: cùng dòng với L-01. Tiêu đề biểu đồ đã có chữ "trong ngày", câu hướng dẫn thêm lần nữa.

### L-03: Readout HRV và SpO2 hiện min–max, không hiện trung bình (mức: trung bình)

- Ca: MT-96-13.
- Mong đợi (đặc tả `docs/design/metrics-recovery.md` dòng 149–150): HRV `58 ms · Trung bình đêm 30/11 → 01/12`; SpO2 `96% · Trung bình ngày · thấp nhất 90%`.
- Thực tế: HRV `49–67 ms` với chú thích `Thấp nhất và cao nhất trong ngày`; SpO2 `thấp nhất 95, cao nhất 97`.
- Nghi ngờ: readout mặc định của biểu đồ Hồi phục đang lấy min/max. Cần chủ dự án xác nhận trước khi sửa, vì đặc tả và thiết kế hiện đang lệch nhau.

### L-04: Đáy biểu đồ HRV bị thanh điều hướng che ở 402×874 (mức: trung bình)

- Ca: MT-96-02.
- Thực tế: đáy khối HRV (trục ngày) nằm ở 798 px, mép trên thanh điều hướng `nav[aria-label="Điều hướng chính"]` ở 775 px. Ở 430×932 không lỗi (đáy 795, mép 833).
- Ảnh: `evidence/96/MT-96-02-402x874.png`.
- Nghi ngờ: khoảng đệm dưới của màn Hồi phục ở cỡ hẹp. Cần kiểm lại sau khi sửa.

## Tài liệu ca và lệch dữ liệu (không phải lỗi sản phẩm)

- T-01: MT-86-12 và MT-87-07 yêu cầu câu `Không có giấc ngủ trưa trong ngày này.` cho ngày `no_data`. Sản phẩm hiện `Không có dữ liệu`, khớp MT-87-06. `apps/web/src/components/metrics/sleep/sleep-naps.tsx` dòng 46 chỉ hiện câu đó khi `ok` bằng 0, và đặc tả `docs/design/metrics-sleep.md` dòng 248 cũng nói vậy. Sửa tài liệu ca.
- T-02: đường HRV nền ghi `48–60 ms` trong `docs/design/charts.md` (MT-106-07, MT-106-27), trong khi fixture và MT-96-04, MT-107-06 đều là `49–60 ms`. Chủ dự án xác nhận nền nào đúng, rồi sửa tài liệu hoặc fixture.
- T-03: MT-90-10 ghi khoảng nhịp tim `48–171 nhịp/phút`, fixture là `50–152` (MT-107-13). Sửa tài liệu ca hoặc fixture.
- T-04: MT-102-02 ghi `Calo nghỉ 1.620 kcal`, fixture là `1.655 kcal`. Sửa tài liệu ca hoặc fixture.
- Ghi chú về MT-227-09: ca yêu cầu thẻ Căng thẳng hiện chữ `hôm nay`. Mock không đổi được ngày phía server bằng giờ trình duyệt, nên chỉ kiểm được nhánh `ngày cũ`. Đây là giới hạn của ca trong lượt này, không phải lỗi sản phẩm. Ca `hôm nay` cần chạy trên API hoặc fixture có ngày hiện tại.

## Câu hỏi cần chủ dự án quyết

- Q1: Thẻ `Bước chân` (màn Sinh hoạt, Thể lực, Thư viện) không hiện số ở mock, dù fixture `activity_day.steps` là 8432 (`packages/contracts/src/fixtures/metrics.ts`). Xu hướng 30 ngày cũng trống. Đây là thiếu fixture hay lỗi nối dữ liệu? Ảnh hưởng MT-84-08, MT-99-06, MT-101-02, MT-102-01.
- Q2: Ở ngày đang học, màn Năng lượng hiện `Nạp 0` và `Tiêu 0` (MT-235-03). Quy tắc thiếu-không-là-0 trong thiết kế nói dữ liệu thiếu không được hiện là 0. Đây là giá trị thật hay lỗi hiển thị?
- Q3: Màn Strain (MT-90-02) có khối `details` đứng giữa `load` và `trends`, còn tài liệu không liệt kê khối này. Giữ thứ tự hiện tại hay cập nhật tài liệu?

## Ca không chạy được hoặc chờ chủ dự án

- 61 ca không chạy được: toàn bộ ca api, ca cần tài khoản A/C hoặc cần SQL, ca cần chặn mạng, ca cần throttle CPU, và ca đọc đặc tả thủ công chưa làm.
- 9 ca cần chủ dự án: VoiceOver trên Safari macOS, và So với Garmin Connect (MT-86-20, MT-87-12, MT-90-22, MT-96-08, MT-96-20, MT-99-14, MT-106-23, MT-227-10, MT-234-11).

## Tài liệu và tệp đã sinh

- Bảng kết quả: `plans/261212-1556-79-e5-metrics/evidence/results-ui.md`.
- Số đo từng kịch bản: `plans/261212-1556-79-e5-metrics/evidence/<story>/mock-*.json` (83 tệp).
- Ảnh: `plans/261212-1556-79-e5-metrics/evidence/<mã ca>/` (cặp 402×874 và 430×932).
- Kiểm tra cổng: `pnpm lint` có 0 lỗi và 1 cảnh báo (`Unused eslint-disable directive`, `apps/web`). `pnpm typecheck` thoát 0. `pnpm test` thoát 0 (web: 63 pass, 2.572 todo; api: 12 pass, 814 todo). `docs/design/metric-dictionary.mjs --check` báo KHỚP 196 mã. `docs/design/contrast-check.mjs` báo 135/135 cặp đạt.
- Ảnh không chứa email hay thông tin thật: không có ký tự `@` trong chữ trang hay JSON của lượt.

## Dọn dẹp

- Web mock trên cổng 4964 đã dừng (PID 54094, tiến trình cha 54092). Cổng 4964 trống sau khi dừng.
- Không có API, DB hay garmin-fake nào được khởi động trong lượt.
- Không tệp nào của sản phẩm bị sửa. Lần sửa tay duy nhất (MT-84-02) đã được khôi phục bằng `git checkout`.

## Trạng thái sau lượt sửa

- L-01, L-02, L-03: đã sửa và kiểm lại ở chế độ mock, đạt.
- L-04: không tái hiện khi cuộn tới đáy trang; không sửa mã.
- Q1: đã sửa (thêm fixture xu hướng bước chân 7 và 30 ngày). Q2: 0 là giá trị thật, giữ nguyên. Q3: giữ khối `details` (nằm trong khối `load`), đã cập nhật `docs/design/metrics-strain.md`.
- T-01 đến T-04: đã sửa tài liệu ca, đặc tả hoặc fixture cho khớp.
- Chi tiết: `reports/fe-qafix-report.md`, bảng cuối `evidence/results-ui.md`.
