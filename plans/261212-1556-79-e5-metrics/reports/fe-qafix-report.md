# Báo cáo sửa lỗi QA giao diện (`fe-qafix`)

Bốn lỗi giao diện và hai câu hỏi mở từ lượt QA mock đã được xử lý; ba lỗi được sửa, một lỗi không tái hiện. Mọi cổng kiểm xanh và ảnh chụp sau sửa nằm trong `evidence/`.

## Thay đổi

- `apps/web/src/components/charts/day-curve.tsx`: bảng câu thẻ trống theo từng chỉ số (nhịp tim, HRV, SpO2, Năng lượng, Căng thẳng), prop `emptyMessage` để nơi gọi ghi đè, prop `readoutStats` cho dòng đọc số; bỏ chữ lặp.
- `apps/web/src/components/charts/day-curve-figure.tsx`: HRV trong đêm và SpO2 theo giờ hiện trung bình theo `metrics-recovery.md`; nhịp tim vẫn hiện thấp nhất và cao nhất.
- `apps/web/src/components/metrics/recovery/recovery-night.tsx`: truyền `hrv.night_avg`, `spo2.day_avg`, `spo2.day_min` để dòng số và câu trình đọc màn hình dùng cùng số.
- `packages/contracts/src/fixtures/metrics.ts`: thêm fixture xu hướng bước chân 7 và 30 ngày (cắt từ chuỗi 90 ngày); thêm hai mẫu nhịp tim để khoảng trong ngày khớp `48–171` của thiết kế.
- Tài liệu: `docs/design/metrics-strain.md` (khối `details` nằm trong `load`), `docs/design/charts.md`, `contrast-report.md`, `contrast-check.mjs` (nền HRV `49–60`), các ca MT-86-12, MT-87-07, MT-102-02, MT-106-07, MT-106-27.

## Nguyên nhân đã xác minh

- L-01, L-02: câu thẻ trống dùng chung cho mọi biểu đồ theo ngày và ghép thêm chữ "trong ngày" sau tiêu đề.
- L-03: dòng đọc số mặc định lấy thấp nhất và cao nhất của chuỗi thay vì số tổng hợp của màn.
- L-04: không phải lỗi. Khung chính đã đệm đáy bằng chiều cao thanh điều hướng cộng safe-area; số đo cũ lấy khi trang chưa cuộn hết.
- Q1: màn Sinh hoạt hỏi xu hướng 30 ngày nhưng mock chỉ có fixture 90 ngày nên trả `no_data`.
- Q2: `Nạp 0`, `Tiêu 0` là giá trị thật ở ngày đầu có mẫu (Năng lượng khởi tạo 50).

## Kiểm

`pnpm build`, `pnpm typecheck`, `pnpm lint` (0 lỗi, 1 cảnh báo có sẵn), `pnpm test` (web 63 đạt, api 12, scoring 66), `contracts:probe` 65/65, `metric-dictionary --check` khớp 196 mã, `contrast-check` 135/135. Kiểm trên trình duyệt: bảng "Lượt sửa fe-qafix" trong `evidence/results-ui.md`.

## Còn mở

- 61 ca chế độ API của lượt QA giao diện vẫn chưa chạy (chờ chủ dự án cho phép bật API cục bộ).
