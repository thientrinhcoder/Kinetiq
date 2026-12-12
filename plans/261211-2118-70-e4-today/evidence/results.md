# Kết quả E4 Màn hình Hôm nay: tiêu chí chấp nhận theo story

Nhánh tích hợp `feat/e4-today`, ngày 11/12/2026 (Asia/Ho_Chi_Minh). Chi tiết từng ca nằm trong
[results-api.md](results-api.md) (back-end) và [results-ui.md](results-ui.md) (giao diện). Lỗi và cách sửa nằm trong
[../reports/qa-api-report.md](../reports/qa-api-report.md) và [../reports/qa-ui-report.md](../reports/qa-ui-report.md).

## Theo story

| Story | Kết quả | Còn thiếu | Evidence chính |
|---|---|---|---|
| #72 `GET /api/today` | Đạt. Một request trả đủ ba điểm kèm cờ, khuyến nghị, bốn ô, hoạt động, `updatedAt`; khớp `TodayResponseSchema`; cách ly người dùng; 400/401/403 đúng; p95 16,6 ms với 90 ngày dữ liệu (ngưỡng 300 ms) | — | `72/MT-72-01.json`, `72/MT-72-11.txt`, `72/p95.txt` |
| #73 Luật khuyến nghị | Đạt. `recommend:demo` 58/58 ca; MT-73-01 đến 15 đạt; cùng dữ liệu cho cùng khuyến nghị | — | `73/recommend-demo.txt` |
| Cân nặng hồ sơ (phục vụ #73) | Đạt phần kiểm tra giá trị, lưu, dòng nước và xếp job tính lại (MT-W-09 chạy lại đạt) | MT-W-12 chưa chạy: không có dữ liệu bài tập dùng trọng lượng cơ thể | `weight/` |
| #75 Bộ chọn thành viên | Đạt cho member, người không có gia đình và Admin: không có bộ chọn | MT-75-01 (chủ gia đình có thành viên) thuộc E9 | `75/` |
| #76 Thiết kế màn | Đạt bố cục, màn đầu, không cuộn ngang, vùng chạm, tương phản, các trạng thái Đầy đủ, Tạm tính, Đang học, thiếu HRV, lỗi, đang tải | VoiceOver (MT-76-23), phóng 200% (MT-76-26) | `76/` |
| #77 Bộ chọn ngày, ba vòng | Đạt nhãn ngày, URL, biên điểm, API thật theo ngày, lỗi API, hết phiên | MT-77-10 trên API thật (đã kiểm bằng dữ liệu mẫu) | `77/` |
| #78 Khuyến nghị, chỉ số, hoạt động | Đạt luật hiển thị, cảnh báo, ô Đang học chỉ có thanh tiến độ, chip lý do theo cờ, hoạt động, LCP | VoiceOver (MT-78-11) | `78/`, `78/lcp-qa-rerun.json` (đo lại sau khi đổi sang tải theo ngày: trung vị 1884 ms, cao nhất 1948 ms, ngưỡng 2000 ms; màn đầu vẫn đạt ở hai cỡ) |

## Lỗi tìm thấy và đã xử lý

| Lỗi | Xử lý |
|---|---|
| D-02 "Thử lại" không khôi phục dữ liệu sau khi máy chủ lên lại | Đã sửa, kiểm lại đạt |
| D-04 Không có khung xương khi đổi ngày | Đã sửa (ranh giới Suspense theo ngày), kiểm lại đạt bằng khoá bảng phía server |
| D-08 Phiên mất khi đang xem thì màn treo (do bản sửa D-04) | Đã sửa (401 đi qua luồng kiểm phiên của E1), kiểm lại đạt |
| D-01, D-03, D-05 | Không phải lỗi: hành vi E1 và formula spec §2.2; đã sửa kịch bản |
| D-07 | Biểu tượng dải Strain theo thiết kế E3, không đổi |
| D-06 401 trong console ở `/thu-hom-nay` | Còn mở, mức thấp |
| DEF-01 `PUT /api/me/profile` trả 200 khi xếp job tính lại lỗi | Đã sửa theo quyết định của chủ dự án: huỷ lần ghi và trả 503 kèm thông báo tiếng Việt; kiểm lại đạt (MT-W-15) |
| DEF-02 Runbook thiếu `queue:migrate` | Đã sửa kịch bản |
