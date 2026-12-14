# Thiết kế màn Nhật ký E6 (phase 4)

Ngày 14/12/2026, nhánh `feat/e6-journal-design` (từ `d20cde9`).

## Tệp

- `docs/design/journal-screen.md`: đặc tả dựng được cho `/toi/nhat-ky`, form nhật ký (tấm và trang), thẻ điền bù,
  lịch sử 14 ngày, thành phần mới, trình đọc màn hình, tương phản, chiều cao đo được, lời văn, checklist.
- `plans/261214-1806-109-e6-daily-journal/design/`: năm mockup HTML tự chứa và năm ảnh PNG 402×874 @2x
  (`journal-catalog`, `journal-dose-sheet`, `journal-form-evening`, `journal-backfill-card`, `journal-history`),
  `render-screenshots.cjs` để chụp lại, `measurements.json` là số đo.
- `docs/design-guidelines.md`: thay ví dụ "màn Nhật ký" cũ (thẻ hồi phục theo ngày, không còn đúng) bằng ví dụ theo
  thiết kế mới; thêm dòng trỏ tới `journal-screen.md` ở bảng nguồn.
- `docs/design/app-frame.md`: thêm mục 4 về tấm lời nhắc toàn app và lối vào `/toi/nhat-ky` từ màn Tôi.

## Quyết định chính

1. Thêm thành phần trong `components/journal/` (công tắc, ô tích, thang 1–5, ô số gọn, thông báo đã lưu), không sửa
   `components/ui/`, vì phase 5 chỉ được sửa thư mục journal. Thanh nút dính của tấm dùng lề âm để không phải
   sửa `BottomSheet`.
2. Tấm form tự hiện có thanh **Bỏ qua** và **Lưu nhật ký** dính đáy. Tám mục mẫu vừa tấm mà không cần cuộn (cao 737,
   trần `85dvh` là 743). Trang `/nhat-ky` cần một lần cuộn, nhưng nút Lưu dính trên thanh đáy nên lúc nào cũng thấy.
3. Dòng mục trong form cao 52, thấp hơn `ListRow` (56), để tám mục vừa tấm. Vùng chạm vẫn đủ 44.
4. × hoặc vuốt đóng chỉ ghi khoá `localStorage` (sáng hôm sau vẫn có điền bù). **Bỏ qua** gọi `skip` ở máy chủ.
5. Điền bù hiện thành tấm trượt trên mọi màn trừ `/nhat-ky`. Trong `/nhat-ky` nó là thẻ trong trang, có ba nút phụ
   để giữ quy tắc mỗi màn một nút `primary`. Không đặt ở màn Hôm nay để không phá phép tính màn đầu.
6. Danh mục dùng một tấm "sửa mục" cho liều mặc định, đơn vị, riêng tư, tên mục riêng và lưu trữ. Sắp xếp bằng
   mũi tên 44×44 và có `aria-live`. Bật, tắt, sắp xếp và giờ nhắc lưu ngay, lỗi thì trả lại trạng thái cũ.
7. Sửa chip liều trong form chỉ đổi liều của ngày đó và tự tích mục. Liều mặc định vẫn giữ nguyên.
8. Không thêm cặp màu mới: trạng thái chọn dùng `action`/`on-action`, như nút chính.

## Kiểm tra

Playwright (`playwright-core` có sẵn ngoài repo, Chromium headless shell trong cache, không cài gì mới) ở 402×874
@2x: cả năm mockup không cuộn ngang và không có phần tử bấm được nào dưới 44×44. Chưa đo trên mockup ở 430×932
(khung mockup cố định 402).

## Câu hỏi còn mở

- Giờ nhắc có cần giới hạn khoảng không (ví dụ 18:00–23:30)? Plan chưa chốt. Đặt 02:00 sẽ làm câu gợi ý
  "từ giờ này tới 03:59" khó hiểu.
- Lưu một ngày không tích mục nào có nên được tính là `filled` không? Đặc tả đang cho phép.
