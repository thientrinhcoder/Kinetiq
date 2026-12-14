# Báo cáo QA giao diện E6 nhật ký: chạy lại trên HEAD a17816f

Ngày chạy 14/12/2026, khoảng 20:35–21:00, nhánh `feat/e6-daily-journal`, HEAD `a17816f`. Web `http://localhost:4211`
nối API `http://localhost:4111` trên DB `kinetiq`, tài khoản admin seed. Không khởi động hay dừng dịch vụ nào.

## Kết quả

Mười một trên mười hai ca đạt: MT-E6-UI-01, 02, 03, 04, 04b, 05, 06, 07, 08, 09 và 10. Ca MT-E6-UI-11 trượt ở một
chỗ cụ thể: hai ô nhập số của mục kiểu `quantity` (Nước, Bữa ăn) cao 42 px ở cả hai khổ 402 và 430, dưới ngưỡng 44 px.
Nguyên nhân nằm ở khung bọc có viền, cùng kiểu lỗi đã sửa ở ô giờ nhắc vòng trước. Không có ca nào chặn chức năng.

Mọi điểm sửa sau vòng trước đều đạt: nút "Dùng lại" ghi đúng số mục và không chép Ốm / mệt; tiêu đề thẻ điền bù và
khuyến nghị không còn "hôm nay"; ô giờ nhắc cao 44 px; thanh nút dính sát đáy khi danh mục có 14 mục bật (tấm cuộn);
khoá `localStorage` có user id và được dọn đúng.

Tổng cộng 117 kiểm tra từng bước, trong đó 6 trượt ở lần đo thô. Sau khi đối chiếu ảnh và số liệu, 2 trong 6 được xếp
đạt (xem mục "Ca đạt có ghi chú"), còn 4 trượt đều thuộc MT-11.

## Bảng ca

| Mã | Kết quả | Kiểm | Ảnh chính (`evidence/final/ui/`) |
|---|---|---|---|
| MT-E6-UI-01 | Đạt | 11 | `MT-E6-UI-01-catalog.png`, `MT-E6-UI-01-toi-entry.png` |
| MT-E6-UI-02 | Đạt | 6 | `MT-E6-UI-02-dose-sheet.png`, `MT-E6-UI-02-dose-invalid.png` |
| MT-E6-UI-03 | Đạt | 6 | `MT-E6-UI-03-add-sheet.png`, `MT-E6-UI-03-archive-confirm.png` |
| MT-E6-UI-04 | Đạt, có ghi chú điều kiện | 5 | `MT-E6-UI-04-evening-sheet.png` |
| MT-E6-UI-04b | Đạt (402 và 430) | 4 | `MT-E6-UI-04b-402-top.png`, `-402-end.png`, `MT-E6-UI-04b-430-end.png` |
| MT-E6-UI-05 | Đạt, 1,03 giây | 9 | `MT-E6-UI-05-filled-before-save.png`, `MT-E6-UI-05-saved-notice.png` |
| MT-E6-UI-06 | Đạt | 15 | `MT-E6-UI-06-backfill-sheet.png`, `MT-E6-UI-06-backfill-card-page.png` |
| MT-E6-UI-07 | Đạt | 10 | `MT-E6-UI-07-reuse-prefilled.png`, `MT-E6-UI-07-reuse-page.png` |
| MT-E6-UI-08 | Đạt | 3 | `MT-E6-UI-08-after-skip-reload.png` |
| MT-E6-UI-09 | Đạt | 7 | `MT-E6-UI-09-history.png`, `MT-E6-UI-09-history-full.png` |
| MT-E6-UI-10 | Đạt | 10 | `MT-E6-UI-10-form-12-sick.png`, `MT-E6-UI-10-today-12-recommendation.png`, `MT-E6-UI-10-explain-hoi-phuc.png` |
| MT-E6-UI-11 | **Trượt** | 20 | `MT-E6-UI-11-sheet-402-top.png`, `MT-E6-UI-11-page-form-402.png` |

Chi tiết từng bước, kỳ vọng, thực tế và kết quả nằm trong `evidence/final/ui/results.json`. Mỗi ca có danh sách bước
với trường `pass` (kết quả thô) và `verdict` (sau rà soát).

## Số liệu chính

- Thời gian ghi 8 mục (MT-05): 1,03 giây từ khi mở tấm đến thông báo "Đã lưu nhật ký 14/12/2026", đã trừ thời gian chụp
  ảnh. Số đo này do script chạm nhanh, không phản ánh tốc độ người dùng thật. Ước lượng cũ cho người dùng thật là khoảng
  15–20 giây với khoảng 13 lần chạm, vẫn dưới 30 giây.
- Tấm form tối có 14 mục bật (đã tăng từ 11 do agent API bật thêm mục trong lúc chạy). Ở 402×874, `scrollHeight` 1080 so với
  `clientHeight` 742. Ở 430×932, con số là 1080 so với 791.
- Khoảng hở giữa thanh nút và đáy tấm (402): đầu, giữa, cuối cuộn đều 0 px. (430): 0 / 0 / 0,2 px.
- Vùng chạm đo theo hộp bao của phần tử bấm được (ô tích và radio đo theo nhãn bọc ngoài):
  - Danh mục (402 và 430): 96 phần tử, không phần tử nào dưới 44 px. Ô giờ nhắc 96×44.
  - Form trong trang (402 và 430): 44 phần tử, 2 phần tử dưới 44 px (xem MT-11).
  - Tấm form (402 và 430): 31 phần tử, 2 phần tử dưới 44 px (xem MT-11).
- Không cuộn ngang ở 402 và 430 trên năm đường dẫn: `/`, `/toi`, `/toi/nhat-ky`, `/nhat-ky`, `/nhat-ky?ngay=2026-12-12`.
  Nền là `rgb(10, 12, 15)` ở mọi màn.

## Chi tiết ca trượt

### MT-E6-UI-11: hai ô số dưới 44 px

Ô nhập số của mục `quantity` đo được 76×42 (ô Bữa ăn, đang trống) và 86×42 (ô Nước, 1.500 ml trong trang, 1.800 ml trong tấm).
Cùng lỗi ở khổ 402 và 430, ở cả tấm và form trong trang.

Nghi vấn nguyên nhân, theo mã:

- `apps/web/src/components/journal/journal-amount-input.tsx:47` đặt `h-11 ... border` lên khung bọc, nên khung ngoài 44 px.
- `apps/web/src/components/journal/journal-amount-input.tsx:65` đặt `h-full` cho `<input>`. Trừ viền 1 px mỗi bên, ô nhập chỉ còn 42 px.

Vùng 1 px viền không nhận chạm để mở ô nhập. Người dùng vẫn chạm được vào nhãn "Nước" (label `htmlFor`) hoặc vào phần ruột ô,
nên hệ quả nhỏ. Hướng sửa giống ô giờ nhắc: chuyển `h-11`, `border` và nền sang chính `<input>`, bỏ khung bọc. Việc sửa
thuộc phạm vi FE, tôi không sửa code theo yêu cầu.

Ảnh `MT-E6-UI-04b-402-end.png` cho thấy hàng Bữa ăn và Nước ở cuối tấm. Ảnh `MT-E6-UI-11-sheet-402-top.png` chỉ thấy mép trên của hàng Bữa ăn, nên hai ảnh này chỉ để đối chiếu vị trí. Kích thước lấy từ DOM.

## Ca đạt có ghi chú

- **MT-E6-UI-04 (điều kiện thật không đạt).** Lúc 20:35, 14/12 đã `filled` với 5 mục trước khi ca này chạy, nên máy chủ
  không gửi lời nhắc tối (`GET /api/me/journal/prompt` trả `null`). Tôi mở tấm tối bằng cách chặn `GET` (chỉ đọc) và trả
  về prompt `evening` cùng ngày 14/12 trống, như vòng trước. Các kiểm tra giao diện của tấm (tiêu đề "Nhật ký tối nay ·
  14/12/2026", 14 mục, nút × "Để sau") đạt. Phần "tự hiện đúng theo máy chủ" chưa được kiểm trên dữ liệu thật trong lần này.
- **MT-E6-UI-04b, khổ 430.** Khoảng hở cuối cuộn là 0,2 px, do làm tròn subpixel. Theo dung sai 0,5 px, đây là đạt.
  Kiểm tra gốc đặt ngưỡng chính xác là 0 nên ghi trượt ở lần đo thô. Vòng trước cũng xếp cùng kết quả.
- **MT-E6-UI-06, kiểm tra mô tả thẻ.** Kiểm tra trượt do lỗi trong script: điều kiện tìm "Hôm nay" viết hoa và cắt
  sai vùng, nên bỏ qua thẻ đúng. `MT-E6-UI-06-backfill-card-page.png` cho thấy đúng "Ngày gần nhất đã ghi: Thứ Bảy, 12/12."
  và nút "Dùng lại như ngày 12/12 (5 mục)". Kiểm tra này được xếp đạt theo ảnh.

## Dữ liệu đã tạo (để controller dọn)

Các thay đổi trên DB do ca này làm, kể cả thay đổi do lỗi, đều được liệt kê dưới đây. Không có dữ liệu nào bị xoá.

1. **Mục (items), tài khoản admin:**
   - Kẽm: bật, liều mặc định đổi từ 15 mg sang 25 mg (MT-02). Trước ca là tắt.
   - Omega-3, Năng lượng, Tâm trạng, Nước, Thiền, Bữa ăn: bật qua API (trước ca là tắt).
   - Vitamin C: tạo mục riêng (supplement, 500 mg) rồi lưu trữ. Mục này vẫn còn trong DB dưới dạng đã lưu trữ, không xoá được qua giao diện.
   - Cà phê, Rượu bia, Giãn cơ, Ốm / mệt: giữ nguyên, đã bật từ trước.
2. **Ngày nhật ký:**
   - 12/12: `filled`, 6 mục: Ốm / mệt, Cà phê 1 tách, Rượu bia, Giãn cơ, Năng lượng 3, Nước 1.500 ml. Ngày này là nguồn "Dùng lại" và ngày ốm cho MT-10.
   - 13/12: `skipped` (MT-08, bấm Bỏ qua).
   - 14/12: `filled`, 8 mục: Kẽm 25 mg, Omega-3 1.000 mg, Cà phê 2 tách, Rượu bia, Giãn cơ, Năng lượng 4, Tâm trạng 4, Nước 1.800 ml. Lần lưu của ca 05 đã thay toàn bộ ngày đang có 5 mục (xem câu hỏi mở số 1).
3. **Cài đặt nhắc:** giờ nhắc được đổi 22:00 → 18:00 → 23:30, rồi trả về 22:00. Công tắc tự hiện được tắt rồi bật lại, hiện là `true`.
4. **Ngoài DB:** khoá `localStorage` trong profile trình duyệt tạm của Playwright (gồm khoá của tài khoản và khoá giả
   `usr_qa_other`). Profile đã đóng nên không còn lưu trên máy.

Dữ liệu do agent API ghi, không do ca này tạo, và cần tính đến khi dọn:

- Magie đang bật ở 300 mg. Ca này không chạm vào Magie.
- Hai mục "QA Collagen thuỷ phân" (10 g) và "QA Viên uống bổ sung sắt và axit folic c" (1 viên) đang bật.
- Số mục bật đã đổi từ 11 sang 14 trong lúc chạy.

## Giới hạn của lần chạy

- Đồng hồ máy chủ là thật, khoảng 20:35 ngày 14/12. `page.clock` chỉ đổi đồng hồ trình duyệt, không đổi đồng hồ máy chủ,
  nên không tái hiện được đúng 22:10 và 07:00 hôm sau.
  - Ca tối: giờ nhắc đặt 18:00 để lời nhắc tối khớp giờ máy chủ, trình duyệt giả 22:10 ngày 14/12 (múi giờ +07:00).
  - Ca điền bù: chạy với giờ thật, giờ nhắc 23:30. Lúc này máy chủ trả điền bù cho 13/12, đúng khung 04:00–21:59 "ngày hôm qua".
- Để mở tấm tối khi 14/12 đã có dữ liệu và để mở tấm form của ngày 14/12 khi kiểm thang, tôi chặn `GET` (chỉ đọc).
  Mọi `PUT` thật đều đi thẳng tới máy chủ, trừ thí nghiệm riêng ở dưới.
- Nút "N" của Next dev nằm ở góc dưới bên trái, che một phần nút "Bỏ qua" trong vài ảnh (ví dụ `MT-E6-UI-04b-402-end.png`).
  Đây là chỉ báo chỉ có ở `next dev`, không phải lỗi sản phẩm.

## Thí nghiệm bổ sung: có PUT sớm từ tấm tối không

Trước khi chạy ca 05, 14/12 đã có 5 mục không do tôi lưu. Các mục này trùng với thao tác của lần chạy đầu tiên (đã dừng
trước bước Lưu). Để kiểm, tôi chạy thí nghiệm chỉ đọc (`f02b`): chặn `GET`, và chặn `PUT` trả giả, không tới máy chủ.
Trong thí nghiệm: tích Kẽm, mở liều Cà phê, nhập 2, bấm "Dùng liều này". Số `PUT` phát ra ở mọi bước là 0, đúng thiết kế
mục 4.4 (không gọi API cho tới khi bấm Lưu). Thí nghiệm không tái hiện được việc ghi sớm. Tôi không khẳng định được nguồn ghi.

## Câu hỏi còn mở

1. **Ai đã ghi 14/12 với 5 mục trước ca 05?** Agent API đang chạy đồng thời và đã ghi evidence lúc 20:43, nhưng evidence
   của nó chưa có ca PUT ngày 14/12 nào. Cần controller hỏi agent API. Nếu nguồn là luồng giao diện, đó là lỗi cần điều tra;
   thí nghiệm hiện tại không tìm thấy lỗi đó.
2. **Ô số của mục `quantity` có sửa ngay không?** Đề xuất: chuyển `h-11`, viền và nền sang `<input>` (như đã làm với ô giờ nhắc),
   rồi chạy lại MT-11. Nếu cần, tôi có thể đo lại sau khi FE sửa.
3. **Dung sai 0,5 px cho thanh nút ở 430** có được chấp nhận không? Nếu PO yêu cầu đúng 0, cần sửa thêm phần làm tròn subpixel.
4. **Số mục trên nút "Dùng lại" (5) và trên lịch sử (6)** vẫn lệch cho ngày 12/12. Đây là câu hỏi mở số 1 của vòng trước
   và chưa được quyết định. Lịch sử đếm cả Ốm / mệt, còn nút chỉ đếm các mục sẽ được chép.
5. **Đổi chữ theo ngày đang xem** (câu hỏi số 3 vòng trước): khi xem 12/12 từ 14/12, khuyến nghị và lý do trần không còn chữ
   "hôm nay" (đã đo ở MT-E6-UI-10). Phần còn lại là có cần câu chữ riêng cho ngày quá khứ hay không; việc này thuộc E8.
6. **Ca 22:10 và 07:00 thật** có cần chạy lại vào đúng giờ hay chấp nhận cách giả lập ở trên không?

## Sau vòng chạy (controller)

- **MT-E6-UI-11 đã sửa.** Ô số của mục kiểu số lượng giờ cao 44 px: `input` trong `apps/web/src/components/journal/journal-amount-input.tsx` dùng `h-11` thay cho `h-full`, nên nó phủ cả viền 1 px của khung bọc. Nền ô trong suốt nên viền vẫn hiện như cũ. Đo lại trên trình duyệt thật: Bữa ăn và Nước đều 44 px ở 402 và 430. Ảnh: `evidence/final/ui/MT-E6-UI-11-fix-quantity-input-402.png`. Web typecheck, 495 test và lint (0 lỗi) đều đạt.
- **Nguồn dữ liệu 14/12 trước ca 05.** Ngày này được tạo lúc 20:40:09 với Kẽm 25 mg, Omega-3 và Cà phê 2 tách, khớp với script danh mục của chính luồng UI chạy lúc 20:39–20:40. Luồng API chỉ đọc ngày này (ca 08, GET). Đây không phải lỗi sản phẩm: tick ô và "Dùng liều này" không gửi PUT.
- **Dọn dữ liệu.** Đã sao lưu `kinetiq-261214-final-qa-pre-cleanup.dump`, xoá toàn bộ dữ liệu nhật ký và cài đặt nhắc do QA tạo, rồi tính lại số liệu dẫn xuất và điểm admin từ 15/11 đến 14/12. Không còn ngày nào mang cờ `cap_journal_sick`.
- **Câu hỏi mở 2:** dung sai 0,5 px cho thanh nút ở 430 được chấp nhận vì đó là làm tròn subpixel.
