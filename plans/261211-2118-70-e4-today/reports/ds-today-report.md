# Báo cáo luồng `ds-today` (thiết kế màn Hôm nay)

Nhánh `feat/e4-ds-today`, chỉ tài liệu, không sửa code.

## Kết quả

- [`docs/design/today-screen.md`](../../../docs/design/today-screen.md): thứ tự bảy khối có `data-slot`,
  bảng chiều cao lấy từ code, phép tính màn đầu ở 402×874 và 430×932, giải phẫu thẻ khuyến nghị, chín
  trạng thái, bộ chọn ngày, ô chỉ số, dòng hoạt động, lời cho trình đọc màn hình, màu, vùng chạm, chuyển
  động.
- [`manual-tests/76-today-design.md`](../manual-tests/76-today-design.md): 26 ca `MT-76-01` tới
  `MT-76-26`, kèm đoạn JavaScript đo màn đầu và cách mô phỏng safe-area trong Playwright.

Phép tính màn đầu ở 402×874: đáy dòng đầu của thẻ khuyến nghị nằm ở 556 khi đủ dữ liệu và 768 ở ca xấu
nhất (hai cờ độ tin cậy thấp cộng khối cảnh báo), cả hai đều dưới đỉnh thanh đáy 776. Ở 430×932 hai số
tương ứng là 553 và 765, giới hạn là 834.

Không cần token hay thành phần cơ bản mới.

## Quyết định thiết kế cho luồng FE

| Quyết định | Lý do |
|---|---|
| `h1` là nhãn bộ chọn ngày; bỏ dòng tiêu đề `text-title-2` "Hôm nay" riêng | Tiết kiệm 44px để đầu thẻ khuyến nghị vẫn nằm trong màn đầu ở ca xấu nhất |
| Ba vòng đặt thẳng trên nền, không bọc `Card` | Nếu bọc `Card` thì ca xấu nhất tràn 24px |
| Mỗi vòng là liên kết tới `scoreExplainHref(date, kind)` | Màn giải thích E3 đã có; vùng chạm cả cột khoảng 115×154 |
| Khối cảnh báo §9 nằm trong thẻ, trên hàng badge, không có `role="alert"` | Đặt "trên đầu thẻ" đúng như phase 1 yêu cầu; nội dung có sẵn lúc mở màn, không phải sự kiện |
| Chip "Tạm tính" chỉ hiện dưới vòng, không lặp ở ô chỉ số | Tránh lặp 7 lần trên một màn |
| Không thêm nút "Về hôm nay"; về hôm nay bằng `›` hoặc tab Hôm nay | Giữ phép tính màn đầu |
| Ngày tương lai hoặc sai dạng chuyển hướng về `/` | Không cần màn lỗi riêng cho URL sửa tay |

## Ràng buộc gửi luồng khác

- **`be-recommend`:** headline tối đa 36 ký tự (một dòng), chữ của dòng `items` đầu tiên tối đa 70 ký
  tự. Phép tính màn đầu dựa vào hai giới hạn này.
- **Hợp đồng (đợt 0):** `Recommendation` không có trường lời cảnh báo. Đặc tả cho FE dựng câu cảnh báo
  từ `facts` theo mẫu cố định (§3.4 của đặc tả). Cách này chỉ chạy được nếu `facts` có mã cảnh báo, chuỗi
  số và nền (μ) của từng mã.
- **`fe-wire`, `qa-ui`:** gắn `data-slot` (§1) và `data-part="alert|header|headline|item"` lên thẻ để
  đoạn đo màn đầu chạy được.

## Câu hỏi còn mở

1. Ví dụ "Thứ Ba, 09/12" trong plan và phase 1 không khớp lịch: 09/12/2026 là Thứ Tư. Đặc tả và kịch bản
   test dùng thứ theo lịch thật. Test case `it.todo` của `fe-rings` nên sửa theo.
2. `facts` có chứa nền (μ) của HRV, nhịp nghỉ, nhịp thở để in "dưới nền 61 ms" không? Nếu không có, câu
   cảnh báo bỏ phần nền và chỉ còn chuỗi số.
3. Bốn biểu tượng lucide mới (`Dumbbell`, `BatteryCharging`, `BedDouble`, `Utensils`) và các biểu tượng
   theo loại hoạt động chưa được kiểm trong `lucide-react` 1.83.0, vì worktree này chưa cài dependency.
   FE cần xác nhận trước khi dùng.
