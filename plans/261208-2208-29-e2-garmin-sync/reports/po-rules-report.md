# Báo cáo PO #40: quy tắc nhiều thiết bị

Ngày 08/12/2026 · nhánh `feat/e2-po-multi-device` · story [#40](https://github.com/thientrinhcoder/Kinetiq/issues/40)

## Đã giao

| Tệp | Nội dung |
|---|---|
| [docs/garmin-multi-device-rules.md](../../../docs/garmin-multi-device-rules.md) | 6 nguyên tắc chung; bảng nguồn cho 8 nhóm dữ liệu (+ nhịp nghỉ, Strain); quy tắc chi tiết kèm ví dụ giờ Việt Nam; quy tắc Strain một lần; định nghĩa "đổi thiết bị" khác "đeo song song"; 10 ca test bắt buộc cho #41; bằng chứng spike; 6 câu hỏi mở |
| [manual-tests/40-multi-device-rules.md](../manual-tests/40-multi-device-rules.md) | MT-40-01…12 đối chiếu quy tắc với JSON spike bằng `jq` (đã chạy, đầu ra khớp kết quả mong đợi); MT-40-13, 14 chạy sau #41 (không trùng dòng, Strain không đổi khi thêm buổi trùng) |

## Quyết định chính cho #41

- Garmin đã gộp theo tài khoản: giấc ngủ chính, HRV, chuỗi nhịp tim, nhịp nghỉ, bước chân, Body Battery
  lấy nguyên bản, không cộng, không chọn thiết bị. Không thêm cột thiết bị; `deviceId` chỉ ở bản thô.
- Trùng khoá thì payload `fetched_at` mới nhất thắng; mẫu nhịp `null` bỏ.
- Ngủ trưa: dùng `napTimeSeconds`; nếu tự tính thì lấy hợp các khoảng.
- Buổi tập: lưu mọi `activityId`; giao ≥ 50% buổi ngắn hơn là trùng, chọn bản ghi chính (có quãng
  đường > có giây theo vùng > dài hơn > `activityId` nhỏ hơn) lúc đọc.
- Strain ngày chỉ từ `hr_samples` khi ngày có mẫu; giây theo vùng của buổi tập chỉ là dự phòng khi
  ngày không có mẫu nào, không trộn hai cách.

## Bằng chứng then chốt (không chép số đo)

- 2 `deviceId` trong 30 ngày; thêm 2 id khác ở các mốc lịch sử (đã đổi thiết bị ưu tiên hai lần).
- `deviceId` chỉ có ở `sleep-daily`/`sleep-summaries` (nhu cầu ngủ, độ khớp, ngủ trưa) và sự kiện
  Body Battery; không có ở nhịp tim, HRV, buổi tập, bước chân, vùng nhịp tim.
- Giấc ngủ chính: 20 đêm thiết bị ưu tiên, 4 đêm thiết bị kia, không đêm nào hai bản; HRV có ở cả 24.
- 0 `ts` nhịp tim trùng; 17/18 buổi tập đã có ≥ 80% mẫu trong chuỗi ngày (lý do cấm cộng vùng).
- 0 cặp chồng nhau ở ngủ trưa, buổi tập, sự kiện Body Battery.

## Câu hỏi mở cần người quyết

- **Q2** (ảnh hưởng E3): 2/10 ngày có ngủ trưa mà không có giấc ngủ chính, lược đồ `sleeps` không lưu
  được. Cần chọn giữa thêm `nap_seconds` vào `daily_metrics` hay bảng ngủ trưa riêng.
- Q1, Q3, Q4, Q5, Q6 có quyết định tạm, chờ dữ liệu thật (xem mục 10 tài liệu quy tắc).
