# E4 Màn hình Hôm nay: số story, ưu tiên, phụ thuộc, thứ tự implement

Ngày: 11/12/2026 · Epic: [#70](https://github.com/thientrinhcoder/Kinetiq/issues/70) · Milestone M2 · P0

## Kết quả

Epic có 2 Feature (#71 F4.1 Tóm tắt ngày, #74 F4.2 Giao diện Hôm nay) và 6 story. Cả 6 story đều P0
và đang mở. Việc implement đang chờ E3 (#51 Điểm số cốt lõi), vì chủ dự án đang làm E3 và sẽ báo khi
xong.

| Story | Team · Cỡ | Chặn bởi |
|---|---|---|
| #75 Chốt bộ chọn thành viên | PO · XS | — (chặn #76, #77, #78) |
| #76 Màn Hôm nay và thẻ khuyến nghị | DS · M | #75 |
| #72 Hàm tóm tắt ngày và `GET /api/today` | BE · M | E3 (F3.x → F4.1), #73 |
| #73 Khuyến nghị bản luật cố định (Spec §10) | BE · M | E3 |
| #77 Bộ chọn ngày và ba vòng điểm | FE · M | #76; chạy bằng dữ liệu mẫu |
| #78 Thẻ khuyến nghị, bốn ô chỉ số, hoạt động, nút Ghi nhật ký | FE · M | #76, #77 |

Thứ tự đề xuất: #75 → #76 → (#77 song song #73) → (#78 song song #72) → ghép, test thủ công và
lưu evidence.

## Ghi chú

- #75 ghi "Admin" theo bản cũ. Quyết định ngày 06/12/2026 đã chuyển bộ chọn sang chủ gia đình, và
  Admin hệ thống không đọc dữ liệu sức khoẻ. #75 sẽ được chốt theo quyết định mới, bộ chọn thuộc E9.
- `packages/contracts/src/today.ts` đã có `TodayResponseSchema` nhưng chưa có khuyến nghị và hoạt
  động. #72 phải mở rộng hợp đồng này.
- `packages/scoring/src/recompute-scores.ts` mới chỉ ghi log `scoring: "pending"`. E3 sẽ thay phần
  này.

## Câu hỏi còn mở

- Sau khi E3 vào `main`, cần kiểm tra lại API của `packages/scoring` (dải Hồi phục, ACWR, Strain mục
  tiêu, nợ ngủ, giờ nên đi ngủ) trước khi lập kế hoạch #72 và #73.
