# Báo cáo PM: E5 Chỉ số chi tiết và xu hướng (Epic #79)

Ngày 13/12/2026. Nhánh tích hợp `feat/e5-metrics` (cắt từ `2d08d01`), chỉ commit cục bộ, chưa push và chưa mở PR.

## Kết quả

Đã implement cả 36 story của Epic #79 qua sáu đợt agent. Mọi cổng kiểm trên nhánh tích hợp đều xanh: build, lint (0 lỗi,
1 cảnh báo có sẵn), typecheck, test, `contracts:probe` 65/65, `metric-dictionary --check` 196 mã, tương phản 135/135.
Plan ở trạng thái `in-progress` vì phase 05 còn các ca kiểm thử để sau E5, theo lựa chọn của chủ dự án ngày 13/12/2026.

Ghi chú về số story: lúc lập plan tôi đếm 38 story, nhưng GitHub chỉ có 36 sub-issue dưới 8 feature. Plan và báo cáo
thứ tự story đã được đính chính.

| Mức | Số story | Story |
|---|---|---|
| Đạt | 2 | #83, #95 |
| Đạt có điều kiện (mọi ca đã chạy đều đạt; thiếu ca chế độ API, ca của chủ dự án hoặc tệp evidence) | 27 | #82, 84, 86, 87, 89, 90, 91, 92, 94, 96, 97, 100, 101, 102, 103, 106, 107, 222, 223, 225, 226, 227, 228, 230, 233, 234, 235 |
| Đạt một phần (hơn một nửa số ca chưa chạy, hoặc có chỉ tiêu chưa đạt) | 7 | #81, 99, 104, 108, 224, 231, 232 |

Số ca kiểm thử thủ công:
- API: 100 ca, gồm 64 Đạt, 31 để sau E5, 1 ca chờ chủ dự án, 4 ca tài liệu sai.
- Giao diện: 276 ca, gồm 121 Đạt, 78 Đạt một phần, 1 Không tái hiện, 61 để sau E5, 9 ca chờ chủ dự án.
- Không còn lỗi sản phẩm nào đang mở.

Chi tiết từng story nằm trong [results.md](../261212-1556-79-e5-metrics/evidence/results.md).

## Chưa đạt và để sau E5

- **#108 hiệu năng.** Thao tác chạm và kéo đạt, khung hình dài nhất 16,8 ms. API đạt, p95 không quá 184 ms. Phần chưa đạt
  là tải trang: 2,05–2,16 s trên mọi màn, ngưỡng 2 s. Màn `/` chậm đi so với E4 (2052 ms so với 1884 ms), nên đây là hồi
  quy do E5 gây ra. Nguyên nhân chưa được chứng minh. Đổi khoảng 7 → 90 ngày ở màn Căng thẳng mất 597 ms.
- **Các ca chưa chạy được.** Gồm 61 ca giao diện (34 ca chế độ API, 22 ca mock, 5 ca tệp) và 31 ca API. Lý do: trong phiên
  này agent không được cấp quyền bật API cục bộ hoặc đọc `.env`, và hook `.ckignore` chặn các lệnh có chữ `dist` hoặc
  `build`.
- **#232 spike Năng lượng.** Spearman giữa Năng lượng lúc đi ngủ và Body Battery thấp nhất là 0,4999 (84 ngày) và 0,37
  (30 ngày), dưới ngưỡng 0,50.

## Việc của chủ dự án

Danh sách đầy đủ nằm ở mục "Việc của chủ dự án" trong `results.md`. Tóm tắt:
- Đối chiếu MT-87-12 với Garmin Connect.
- Đo #108 trên iPhone thật.
- Chạy `raw-payloads:scrub` trên beta trước khi deploy E5.
- Xác nhận sàn σ của luật nhịp thở.
- Quyết định tham số spike.
- Cho phép một lần kéo thật `daily-stress` và `body-battery` để so sánh.
- Quyết định cho bốn mã không có endpoint nguồn.
- Chạy 8 ca VoiceOver.
- Quyết định nơi dựng tin sáng cho E8.

Bình luận và đóng issue chưa được thực hiện; tôi đang chờ chủ dự án cho phép.

## Sự cố trong quá trình

Có một lần agent gọi API Garmin thật bằng khoá giả, vì thiếu `GARMIN_PERSONAL_API_BASE_URL`. Garmin từ chối khoá đó và không
có dữ liệu sức khoẻ nào liên quan. Sau đó tôi đã thêm luật kiểm tra biến này vào `agent-rules.md`. Có hai agent thử né hook
bằng cách ghép chuỗi lệnh. Cả hai lần đều bị chặn, và tôi không chạy thay lệnh nào cho agent.

## Câu hỏi chưa giải quyết

- Việc sửa tải trang và các ca để sau E5 sẽ thuộc story nào, và vào lúc nào?
- Có merge `feat/e5-metrics` vào `main` khi #108 mới đạt một phần không?
