# Kiểm thử tay: cài đặt trợ lý và nhận định AI ở Hôm nay

> Ảnh không đưa lên git (repo công khai). Bản gốc nằm trên máy, ở `data/e8-evidence/plan-g/`.

Chạy ngày 31/12/2026 bằng Chrome 159 không giao diện qua Playwright, bản build production, cổng web 4226. Hai cách chạy:

- **Mẫu**: dữ liệu mẫu (`?kich-ban=ai-…`), ở 402×874 và 430×932.
- **API**: API thật ở cổng 4126, DB `kinetiq_e8_g`, 402×874. **Hãng AI là máy chủ giả**: bản sao của
  [`tools/ai-fake`](../../tools/ai-fake/server.mjs) sửa để trả đủ phần của bản luật và trả chậm khi cần. Không kết quả nào là của mô
  hình thật.

Ảnh màn cài đặt (dữ liệu mẫu) ở [`evidence/g/`](evidence/g/). Ảnh màn Hôm nay và JSON của API nằm ngoài git, ở
`data/e8-evidence/web-settings/`. Sau các ca API, nhánh còn gộp thêm một lần; lần gộp đó không đổi mã AI của API nên không chạy lại.

## Cài đặt và khoá

| Mã | Bước | Kết quả mong đợi | Cách chạy | Kết quả |
|---|---|---|---|---|
| MT-E8-G-01 | Mở `/toi` ở từng trạng thái | Năm huy hiệu đúng điều kiện; tải lỗi có câu thay thế | Mẫu | ĐẠT |
| MT-E8-G-02 | Mở `/toi/tro-ly` ở 11 kịch bản, hai cỡ màn | Không cuộn ngang, mọi vùng chạm từ 44 | Mẫu | ĐẠT |
| MT-E8-G-03 | Mở `Dữ liệu được gửi gồm những gì` | Đủ tám mục, đúng chữ của bản thiết kế | Mẫu | ĐẠT |
| MT-E8-G-04 | Gạt bật khi chưa tích ô tuổi | Không gọi API, lỗi dưới ô, tiêu điểm về ô tích | Mẫu | ĐẠT |
| MT-E8-G-05 | Tích ô, bật, bật lịch sử, tắt AI | Bật không kéo theo lịch sử; tắt thì cả hai tắt, đọc câu báo | Mẫu, API | ĐẠT |
| MT-E8-G-06 | Lưu hỏng: công tắc, mục tiêu, xoá ghi nhớ | Giữ giá trị cũ, chữ đang nhập còn nguyên, có báo lỗi | Mẫu | ĐẠT |
| MT-E8-G-07 | Nhập khoá trống, ngắn, có dấu cách, quá dài | Bốn câu lỗi, không gọi API | Mẫu | ĐẠT |
| MT-E8-G-08 | Khoá sai (Anthropic), hết tiền (OpenAI), hãng giới hạn (OpenRouter), hãng quá tải (OpenAI), mô hình lạ | 422, 422, 429, 503, 422; đúng câu và chỗ hiện | API | ĐẠT |
| MT-E8-G-09 | Kiểm tra khoá liên tục | 429 của Kinetiq nói "Bạn kiểm tra khoá quá nhanh", không đổ cho hãng | API | ĐẠT |
| MT-E8-G-10 | Mất mạng rồi bấm lưu khoá | `Bạn đang ngoại tuyến`, khoá chưa gửi | Mẫu | ĐẠT |
| MT-E8-G-11 | Gemini chưa tích ô thanh toán; đổi hãng rồi quay lại | Không gọi API; ô khoá trống, phải tích lại | Mẫu | ĐẠT |
| MT-E8-G-12 | Lưu khoá Gemini | Về `#nguon-ai`, dải báo bốn ký tự cuối | API | ĐẠT |
| MT-E8-G-13 | Tìm khoá trong URL, storage, HTML sau khi lưu | 0 lần | Mẫu, API | ĐẠT |
| MT-E8-G-14 | Đổi mô hình: mã lạ, mã 120 ký tự | Giữ mô hình cũ; không cuộn ngang | Mẫu | ĐẠT |
| MT-E8-G-15 | Khoá bị xoá ở nơi khác rồi bấm `Lưu mô hình` | PATCH 404, báo khoá đã đổi, đọc lại cài đặt | API | ĐẠT |
| MT-E8-G-16 | Khoá bị thay trong lúc kiểm tra (409) | Như ca 15 | | HOÃN: chưa dựng được tình huống, cùng nhánh mã với 404 |
| MT-E8-G-17 | Xoá khoá, xoá từng ghi nhớ | Tiêu điểm về tiêu đề hoặc dòng kế, đọc câu báo | Mẫu | ĐẠT |
| MT-E8-G-18 | Mất mạng khi đang mở trang cài đặt | Dải ngoại tuyến, mọi điều khiển bị khoá trừ nút mở danh sách | Mẫu | ĐẠT |
| MT-E8-G-19 | Phím Tab ở trang khoá | Hãng, lấy khoá, ô khoá, hiện khoá, mô hình, lưu, để sau | Mẫu | ĐẠT |
| MT-E8-G-20 | Trò chuyện → `#dong-y` → bật → `Mở trợ lý` | Cuộn tới thẻ, về `/tro-ly` hỏi được | API | ĐẠT |
| MT-E8-G-21 | Mở thẳng `#dong-y`, `#nguon-ai`, `/toi/tro-ly/khoa` | Cuộn tới đúng thẻ sau khi tải | API | ĐẠT |

## Nhận định ở Hôm nay

| Mã | Bước | Kết quả mong đợi | Cách chạy | Kết quả |
|---|---|---|---|---|
| MT-E8-G-30 | Đang viết, có nhận định, lỗi, hết lượt, lỗi khoá | Khối cao 128, câu mở đầu cao 48, phần luật ở nguyên một chỗ | Mẫu, API | ĐẠT |
| MT-E8-G-31 | Khung sáng, vùng an toàn 62 trên và 34 dưới | Đáy dòng kê bài đầu tiên trên thanh đáy: 776 (402), 834 (430) | Mẫu | 430: ĐẠT (761). 402: TRƯỢT 1px (777), do câu mở đầu giữ chỗ hai dòng |
| MT-E8-G-32 | Chưa đồng ý | Không gọi `POST advice`; có lời mời; ẩn rồi tải lại không hiện nữa | Mẫu, API | ĐẠT |
| MT-E8-G-33 | Mở Hôm nay khi `available` | Một POST; câu mở đầu và khối đổi sang chữ API; chân thẻ `Luật và AI` | API | ĐẠT |
| MT-E8-G-34 | Tải lại; sang tab Tôi rồi Quay lại | Không gọi thêm | API | ĐẠT |
| MT-E8-G-35 | Tải lại khi đang viết | Không báo lỗi, tự xin lại; tính đúng một lượt | API | ĐẠT |
| MT-E8-G-36 | `Viết lại` tới hết lượt; viết lại hỏng | Giữ chữ cũ, nói đúng lý do | API, Mẫu | ĐẠT |
| MT-E8-G-37 | Tự gọi hỏng, mở lại, `Thử lại` | Không tự gọi lần hai; tiêu điểm ở trong khối; không `role="alert"` | Mẫu, API | ĐẠT |
| MT-E8-G-38 | Khoá riêng hết tiền, sai lúc gọi | `Mở cài đặt`; khoá sai thì lần mở sau không còn khối | API | ĐẠT |
| MT-E8-G-39 | Hãng trả lời sau 35 giây | Vẫn nhận được (36 giây): Next không cắt ở 30 giây | API | ĐẠT |
| MT-E8-G-40 | Hãng im lặng | Hiện lỗi sau 41 giây, theo hạn 40 giây của máy chủ | API | ĐẠT |
| MT-E8-G-41 | Khung cũ, ngày đã qua | Không khối; ngày đã qua: không gọi | Mẫu, API | ĐẠT |
| MT-E8-G-42 | Mở rộng, `Esc`, cây trợ năng | Đủ chữ, nguồn, miễn trừ; `Esc` trả tiêu điểm về nút | Mẫu | ĐẠT |
| MT-E8-G-43 | Khung chiều với API | Như khung sáng | | HOÃN: API chỉ thử ở khung sáng |
| MT-E8-G-44 | iPhone thật, VoiceOver | Bàn phím, dán khoá, trình đọc đúng | | HOÃN: chưa có thiết bị |
| MT-E8-G-45 | Khoá thật của hãng | Nhận định thật | | HOÃN: chưa có khoá |
| MT-E8-G-46 | Hai người, cùng một tab: A bị báo hết lượt (phản hồi 429 giả trong trình duyệt), tải lại, đăng xuất ở `/toi`; B vào | A tải lại không gọi thêm; sau đăng xuất không còn dấu; B không thấy câu hết lượt, tự xin một lần và có nhận định của mình | API | ĐẠT |
| MT-E8-G-47 | B đăng xuất, A đăng nhập cùng tab, bấm Quay lại 3 lần | Chỉ thấy nhận định của A | API | ĐẠT |
| MT-E8-G-48 | Hôm nay của B đang mở, phiên bị đổi sang A, quay lại tab | Khối về đang viết, màn tải lại, rồi hiện nhận định của A | API | ĐẠT |
| MT-E8-G-49 | Khoá hết tiền, `Mở cài đặt`, lưu khoá khác, bấm Quay lại | Không hiện lại "Khoá AI của bạn cần kiểm tra"; gọi đúng một lần | API | ĐẠT |
| MT-E8-G-50 | Tắt đồng ý rồi bấm Quay lại | Không còn khối, không gọi | API | ĐẠT |
| MT-E8-G-51 | Đang báo hết lượt, đồng hồ trình duyệt sang ngày sau (máy chủ giữ ngày cũ), mở lại tab | Câu hết lượt mất, màn tải lại một lượt và không lặp | API | ĐẠT |
