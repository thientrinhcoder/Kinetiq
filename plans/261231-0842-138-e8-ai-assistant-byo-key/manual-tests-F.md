# Kiểm thử tay: màn trò chuyện `/tro-ly`

> Ảnh không đưa lên git (repo công khai). Bản gốc nằm trên máy, ở `data/e8-evidence/plan-F/`.

Chạy ngày 31/12/2026, web ở cổng 4225, API ở 4125, DB `kinetiq_e8_f`, Chromium 148 qua Playwright, cỡ 402×874 và 430×932,
giờ Asia/Saigon. [`evidence/F/`](evidence/F/) chỉ có ảnh dữ liệu mẫu không chứa số sức khoẻ. Ảnh các lượt đầu cuối và ảnh
có số nằm ở `data/e8-evidence/web-chat/` trên máy, không đưa vào git.

**Hãng AI là máy chủ giả**: `tools/ai-fake/server.mjs` cho các ca lỗi (thêm một proxy giả để kéo dài luồng) và
`tools/ai-fake/chat-server.mjs` cho lượt chạy lại sau khi gộp API đầy đủ (F-30 tới F-34, F-38, F-43, F-44).
Không kết quả nào dưới đây là của mô hình thật.

## Trạng thái, dữ liệu mẫu (`?kich-ban=`), cả hai cỡ

| Mã | Đầu vào | Kết quả mong đợi | Kết quả |
|---|---|---|---|
| MT-E8-F-01 | `assistant-empty`, gửi câu đầu | Câu hỏi hiện ngay, dòng hoạt động, chữ chạy, thẻ dẫn chứng; địa chỉ có mã cuộc | ĐẠT |
| MT-E8-F-02 | Dừng khi đang viết | Giữ phần đã viết, "Bạn đã dừng câu trả lời.", nút Hỏi lại | ĐẠT |
| MT-E8-F-03 | Câu khẩn cấp, kể cả `assistant-no-consent` | Thẻ khẩn cấp; `tel:115` là nút chính duy nhất | ĐẠT |
| MT-E8-F-04 | `assistant-no-consent`, `-no-key`, `-key-invalid` | Thẻ thiết lập đúng câu và nút; một nút chính | ĐẠT |
| MT-E8-F-05 | `assistant-streaming`, `-cut` | "Trợ lý vẫn đang viết…", hỏi lại tới khi xong | ĐẠT |
| MT-E8-F-06 | 12 kịch bản `assistant-error-*` và `-not-sent` | Đúng câu, đúng nút; Gửi lại không thêm câu hỏi thứ hai | ĐẠT |
| MT-E8-F-07 | `assistant-load-failed`; mã cuộc không có; mất mạng | Thử lại; "Không tìm thấy cuộc trò chuyện này"; báo mất mạng | ĐẠT |
| MT-E8-F-08 | Danh sách: xem, xoá, xoá lỗi, trống | Hỏi lại trước khi xoá; tiêu điểm sang mục kế tiếp, hết thì về tiêu đề | ĐẠT |
| MT-E8-F-09 | `assistant-long` (60 tin), gửi thêm | Mở ở cuối, ô soạn đứng yên, không cuộn ngang; dịch chuyển mỗi lần ≤ 0,005 | ĐẠT |

## Bàn phím, trình đọc màn hình, chạm

Chạy với API giả dựng theo hợp đồng.

| Mã | Đầu vào | Kết quả mong đợi | Kết quả |
|---|---|---|---|
| MT-E8-F-10 | Bàn phím rời: Enter, Shift+Enter, Enter khi ghép dấu (`isComposing`, mã 229) | Gửi; xuống dòng; không gửi | ĐẠT |
| MT-E8-F-11 | Esc khi đang trả lời; Tab từ tiêu đề | Dừng; đi theo thứ tự đọc | ĐẠT |
| MT-E8-F-12 | Vùng `aria-live` | Đọc "Trợ lý đang trả lời.", "Đã dừng câu trả lời.", rồi tự xoá; danh sách không đọc từng mảnh | ĐẠT (đọc DOM, chưa nghe VoiceOver) |
| MT-E8-F-13 | Chạm: Return; chạm đúp nút gửi | Xuống dòng; không dừng nhầm | ĐẠT |
| MT-E8-F-14 | Vùng chạm trong màn | Mọi nút ≥ 44×44 | ĐẠT |
| MT-E8-F-15 | `visualViewport` thấp đi 336px (giả lập bàn phím) | Đáy ô soạn ở 538, tin cuối không bị che; đóng thì về 810 | ĐẠT (giả lập) |
| MT-E8-F-16 | Cuộn lên khi chữ đang chạy | Không bị kéo xuống; nút Xuống câu mới nhất đưa về cuối | ĐẠT |
| MT-E8-F-17 | 1.850 ký tự | Bộ đếm "1.850/2.000", ô soạn cao tối đa 136px rồi cuộn bên trong | ĐẠT |

## Luồng SSE

| Mã | Đầu vào | Kết quả mong đợi | Kết quả |
|---|---|---|---|
| MT-E8-F-20 | 20.000 lần cắt byte ngẫu nhiên, ba kiểu xuống dòng, chữ có dấu và emoji | Cùng danh sách sự kiện, không có ký tự thay thế | ĐẠT |
| MT-E8-F-21 | API thật qua `next start` và `next dev`, mẩu chữ cách nhau 250 ms | Trình duyệt nhận từng mẩu cách khoảng 250 ms, không nén | ĐẠT cả hai |
| MT-E8-F-22 | Kết nối bị cắt giữa luồng (API giả) | Hỏi lại tới khi xong, không gửi lệnh dừng | ĐẠT |
| MT-E8-F-23 | Qua Caddy của beta | Chữ chạy từng mẩu | HOÃN: chưa triển khai |

## Đầu cuối: web, API thật, máy chủ giả của hãng

| Mã | Đầu vào | Kết quả mong đợi | Kết quả |
|---|---|---|---|
| MT-E8-F-30 | Chưa đồng ý, câu khẩn cấp | Thẻ thiết lập; câu khẩn cấp vẫn trả lời và được lưu | ĐẠT |
| MT-E8-F-31 | Hỏi "Tóm tắt hôm nay" | Trả lời; dẫn chứng mở `/?ngay=2026-12-15`; lùi lại còn đủ tin | ĐẠT |
| MT-E8-F-32 | Dừng giữa chừng | Máy chủ lưu `stopped` cùng phần đã viết | ĐẠT |
| MT-E8-F-33 | Tải lại trang giữa chừng | `streaming` thành `complete`, không thêm tin | ĐẠT |
| MT-E8-F-34 | Hỏi khi máy khác đang hỏi | `AI_BUSY`; Gửi lại xong thì chỉ có một câu hỏi | ĐẠT |
| MT-E8-F-35 | Khoá giả: sai, hết tiền, 429, từ chối, quá tải, đứt luồng, lỗi giữa luồng | Đúng câu và nút của từng mã | ĐẠT |
| MT-E8-F-36 | Câu hỏng, tải lại trang, Gửi lại | Thay tại chỗ, vẫn hai tin | ĐẠT (lần đầu TRƯỢT: thành bốn tin; đã sửa) |
| MT-E8-F-37 | Máy chủ không có khoá nào | "Chưa có khoá AI", nút Thêm khoá của tôi | ĐẠT |
| MT-E8-F-38 | Xoá cuộc; mở lại `/tro-ly` | API còn ít đi một cuộc; mở đúng cuộc mới nhất | ĐẠT |
| MT-E8-F-39 | Bật chế độ mất mạng của trình duyệt giữa luồng | Câu trả lời vẫn xong | ĐẠT (không chắc trình duyệt đã cắt luồng đang mở; ca cắt thật là F-22) |

| MT-E8-F-43 | Câu khẩn cấp khi máy khác đang hỏi | Trả lời ngay, có nút Gọi 115 | ĐẠT |
| MT-E8-F-44 | Câu có `get_sleep` ngày 15/12 | Thẻ mở `/chi-so/giac-ngu?ngay=2026-12-15`, lùi lại còn đủ tin | ĐẠT |

## Gửi khi đang trả lời, gửi lại từ máy khác

API thật với `tools/ai-fake/chat-server.mjs`; lệnh dừng hỏng được giả lập ở trình duyệt.

| Mã | Đầu vào | Kết quả mong đợi | Kết quả |
|---|---|---|---|
| MT-E8-F-50 | Đang trả lời: ô trống, gõ chữ, xoá chữ | Dừng trả lời, Gửi câu hỏi, Dừng trả lời | ĐẠT |
| MT-E8-F-51 | Enter gửi câu khẩn cấp khi đang trả lời | Lệnh dừng (204) xong mới gửi; câu cũ `stopped`, có nút Gọi 115 | ĐẠT, 79 ms |
| MT-E8-F-52 | Bấm nút gửi câu thường khi đang trả lời | Như trên, câu mới `complete`, ô chữ trống | ĐẠT |
| MT-E8-F-53 | Lệnh dừng trả 500, gửi câu khẩn cấp | Vẫn gửi và được trả lời; câu cũ viết xong hiện đủ chữ | ĐẠT |
| MT-E8-F-54 | Lệnh dừng không phản hồi, gửi câu khẩn cấp | Gửi sau tối đa 3 giây | ĐẠT, 3,3 giây tới khi có nút Gọi 115 |
| MT-E8-F-55 | Lệnh dừng trả 500, gửi câu thường | `AI_BUSY`: chữ về ô soạn, báo chưa dừng được, câu cũ chạy tới hết | ĐẠT |
| MT-E8-F-56 | Gửi câu khẩn cấp khi câu cũ vừa gửi, chưa có `start` | Chờ có mã rồi dừng; hai câu cùng một cuộc | ĐẠT |
| MT-E8-F-57 | Câu hỏng, mở ở trình duyệt khác, Gửi lại | Thay tại chỗ, vẫn hai tin, không dùng `localStorage` | ĐẠT |

## Chưa kiểm được

| Mã | Đầu vào | Kết quả |
|---|---|---|
| MT-E8-F-40 | WebKit | HOÃN: máy không có WebKit của Playwright hay Simulator |
| MT-E8-F-41 | iPhone thật: bàn phím, vùng an toàn, PWA mở lại từ nền, VoiceOver | HOÃN: cần máy thật |
| MT-E8-F-42 | Mô hình thật | HOÃN: chưa có khoá |
