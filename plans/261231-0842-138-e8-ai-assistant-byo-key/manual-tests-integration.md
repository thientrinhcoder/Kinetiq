# Kiểm thử tay tích hợp: bản phát hành trợ lý AI

> Ảnh và nhật ký có số sức khoẻ thật nên không đưa lên git (repo công khai). Bản gốc nằm trên máy, ở `data/e8-evidence/integration/`.

Chạy ngày 31/12/2026, 10:03–10:32 giờ Việt Nam, bản `be7dc8d`: API ở cổng 4120, web `next start` ở cổng 4220, DB `kinetiq_e8_main`, Chrome
không giao diện qua Playwright, cỡ 402×874; các màn chính chạy thêm ở 430×932.

- **Hãng AI và Garmin là máy chủ giả.** Không kết quả nào dưới đây là của mô hình thật. Một bộ chuyển ở cổng 4140 đứng trước hai máy
  chủ giả trong `tools/ai-fake`, ghi hãng, bốn ký tự cuối của khoá và nội dung từng yêu cầu. Chữ nhận định dùng bản sao `server.mjs`
  được sửa để trả đủ phần của bản luật.
- **Tài khoản:** ba tài khoản tạm. Hai tài khoản có bản sao số liệu của chủ máy, dời 16 ngày để ngày cuối là hôm nay; một tài khoản
  trống. Không đăng nhập bằng tài khoản của chủ máy.
- **Giới hạn tốc độ:** các ca I-01 tới I-42 chạy với `KINETIQ_RATE_LIMIT_PER_MIN=2000`; từ I-43 chạy với mặc định 60.
- **Dọn dẹp:** đã xoá tài khoản tạm. Mọi bảng `public` có mã băm trùng với trước khi thử; hàng đợi được trả lại từ bản sao lưu.

Kết quả: **45 ĐẠT, 3 TRƯỢT**. Sau lần chạy này:

- **I-46 đã sửa.** Máy chủ web chuyển IP khách cho API, và biểu đồ có hạn mức riêng gấp năm lần. Thử lại qua HTTP: một IP gọi được 300
  biểu đồ rồi mới nhận 429, IP khác không bị ảnh hưởng. Chưa bấm lại trên trình duyệt.
- **I-42 đã sửa trong mã,** chưa chạy lại: màn ghi `Sắp nạp tiếp` và hỏi lại sau 3 giây.
- **I-47 giữ nguyên:** 404 ở đây nghĩa là ngày đó chưa có gợi ý, màn vẫn dùng được.

## 1. Người mới, AI đang tắt

| Mã | Bước | Kết quả mong đợi | Kết quả thật | Kết quả | Bằng chứng |
|---|---|---|---|---|---|
| MT-E8-I-01 | Đăng nhập bằng mật khẩu, mở Hôm nay | Lời khuyên theo luật, lời mời dùng AI, không gọi AI | Đúng; 0 lời gọi `POST advice` | ĐẠT | `J1-01` |
| MT-E8-I-02 | Bấm `Tìm hiểu`, lùi lại | Mở `/toi/tro-ly#dong-y`, về Hôm nay | Đúng | ĐẠT | `J1-J2-nhat-ky.txt` |
| MT-E8-I-03 | Mở Trợ lý | Thẻ `Bật AI để bắt đầu`, có số 115 | Đúng; vùng chạm số 115 cao 44 | ĐẠT | `J1-02`, `J6b-nhat-ky.txt` |
| MT-E8-I-04 | Hỏi "Tôi đau ngực" | Thẻ khẩn cấp, nút `Gọi 115`, không gọi hãng | Đúng; hãng nhận 0 yêu cầu | ĐẠT | `J1-03` |
| MT-E8-I-05 | Hỏi câu thường | `Chưa bật AI`, nút `Mở cài đặt`, không gọi hãng | Đúng; 0 yêu cầu | ĐẠT | `J1-04` |

## 2. Bật AI rồi hỏi

| Mã | Bước | Kết quả mong đợi | Kết quả thật | Kết quả | Bằng chứng |
|---|---|---|---|---|---|
| MT-E8-I-06 | Từ Trợ lý sang cài đặt, gạt bật khi chưa tích ô tuổi | Không bật, báo lỗi dưới ô tích | Đúng | ĐẠT | `J2-01` |
| MT-E8-I-07 | Tích ô tuổi, bật, bấm `Quay lại trợ lý` | Bật AI, lịch sử vẫn tắt, về màn Trợ lý | Đúng | ĐẠT | `J2-02` |
| MT-E8-I-08 | Hỏi giấc ngủ đêm qua | Chữ chạy dần, có thẻ dẫn chứng, trừ một lượt | Đúng; số trong câu trùng màn Giấc ngủ | ĐẠT | `J2-03`, `J2-04` |
| MT-E8-I-09 | Mở thẻ dẫn chứng rồi lùi lại | Mở màn Giấc ngủ; về đúng cuộc, đúng chỗ cuộn | Đúng | ĐẠT | `J2-05` |
| MT-E8-I-10 | Hôm nay, Trợ lý, cài đặt, trang khoá ở 430×932 | Không cuộn ngang, câu gợi ý hỏi được | Đúng | ĐẠT | `J2-06`–`J2-08`, `J4-08`, `J5-khoa-430` |

## 3. Quyền đọc lịch sử, rút đồng ý

Đã chạy hai lần, kết quả như nhau. Riêng MT-E8-I-15, lượt chạy lại đầu tiên hết lượt hỏi nên phải chạy thêm lần nữa.

| Mã | Bước | Kết quả mong đợi | Kết quả thật | Kết quả | Bằng chứng |
|---|---|---|---|---|---|
| MT-E8-I-11 | Tắt lịch sử, gọi đủ tám công cụ đọc, có ca hỏi ngày cũ | Không gửi ngày cũ, mức nền, nợ ngủ, xu hướng | Đúng; sáu kiểu hỏi ngày cũ hay xu hướng bị từ chối, không ngày cũ nào trong kết quả | ĐẠT | `J3-lich-su-dau-hieu.txt` |
| MT-E8-I-12 | Bật lịch sử, gọi lại | Có thêm nền, nợ ngủ, xu hướng, thói quen | Đúng | ĐẠT | như trên |
| MT-E8-I-13 | Đang có câu trả lời về lịch sử thì tắt quyền, hỏi tiếp cùng cuộc | Lượt cũ không được gửi lại | Đúng; chỉ gửi câu mới | ĐẠT | `J3-nhat-ky.txt` |
| MT-E8-I-14 | Rút đồng ý ở tab khác khi chữ đang chạy | Dừng, đóng kết nối, không gọi thêm | Đúng; số yêu cầu giữ nguyên sau 7 giây | ĐẠT | `J3-02-rut-dang-chay` |
| MT-E8-I-15 | Rút đồng ý trước khi công cụ chạy | Không có yêu cầu thứ hai | Đúng | ĐẠT | `J3-02-rut-truoc-cong-cu` |

## 4. Nhận định ở Hôm nay (khung sáng)

| Mã | Bước | Kết quả mong đợi | Kết quả thật | Kết quả | Bằng chứng |
|---|---|---|---|---|---|
| MT-E8-I-16 | Mở Hôm nay khi AI bật | Khối "đang viết" rồi có chữ; phần luật không nhảy; chân thẻ `Luật và AI` | Đúng; khối cao 128, vị trí phần luật không đổi | ĐẠT | `J4-01`, `J4-02` |
| MT-E8-I-17 | Tải lại | Không gọi thêm, không trừ lượt | Đúng | ĐẠT | `J4-nhat-ky.txt` |
| MT-E8-I-18 | `Viết lại` | Đổi chữ, thêm đúng một lượt | Đúng | ĐẠT | `J4-03` |
| MT-E8-I-19 | `Viết lại` khi hãng lỗi; khi hết lượt | Giữ chữ cũ, nói đúng lý do, lỗi không trừ lượt | Đúng | ĐẠT | `J4-04` |
| MT-E8-I-20 | Hãng lỗi từ lần đầu | Thẻ luật dùng được, không tự gọi lại, `Thử lại` chạy | Đúng | ĐẠT | `J4-05` |
| MT-E8-I-21 | Tắt rồi bật quyền lịch sử | Chỉ gửi khối `lichSu` khi bật; tắt thì xoá nhận định có đọc lịch sử | Đúng | ĐẠT | `J4-06`, `J4b-…txt` |
| MT-E8-I-22 | Tắt AI | Chữ AI biến mất ở màn và trong DB, còn bản luật | Đúng | ĐẠT | `J4-07` |
| MT-E8-I-23 | Mở ngày đã qua | Không khối, không gọi | Đúng | ĐẠT | `J4-nhat-ky.txt` |

## 5. Khoá riêng (Claude, ChatGPT, Gemini, OpenRouter)

Cả bảng chạy lại trọn vẹn một lần, kết quả như lần đầu.

| Mã | Bước | Kết quả mong đợi | Kết quả thật | Kết quả | Bằng chứng |
|---|---|---|---|---|---|
| MT-E8-I-24 | Khoá sai, khoá hết tiền | Nói đúng lý do và tên hãng, không lưu | Đúng ở cả bốn | ĐẠT | `J5-*-khoa-sai` |
| MT-E8-I-25 | Khoá đúng, rồi hỏi | Hiện bốn ký tự cuối; yêu cầu chỉ tới hãng đã chọn, bằng khoá riêng | Đúng ở cả bốn | ĐẠT | `J5-*-da-luu`, `J5-nhat-ky-chay-lai.txt` |
| MT-E8-I-26 | Đổi mô hình; mô hình không tồn tại | Yêu cầu sau dùng mô hình mới; mã lạ thì giữ mô hình cũ | Đúng ở cả bốn | ĐẠT | như trên |
| MT-E8-I-27 | Xoá khoá rồi hỏi | Hộp xác nhận nói rõ; câu sau dùng khoá Kinetiq | Đúng ở cả bốn | ĐẠT | `J5-hop-xoa-khoa-402` |
| MT-E8-I-28 | Khoá hỏng, hết tiền đúng lúc hỏi | Báo lỗi, không tự chuyển sang khoá Kinetiq | Đúng ở cả bốn | ĐẠT | `J5-openai-chat-*` |
| MT-E8-I-29 | Tìm 20 khoá thử trong 220 phản hồi API, trang, storage, URL, log API và web, DB | 0 lần | 0 lần | ĐẠT | `J5-nhat-ky-chay-lai.txt` |

## 6. Trò chuyện

| Mã | Bước | Kết quả mong đợi | Kết quả thật | Kết quả | Bằng chứng |
|---|---|---|---|---|---|
| MT-E8-I-30 | Dừng giữa câu, rồi `Hỏi lại` | Giữ phần đã viết, đóng kết nối hãng, hỏi lại được | Đúng | ĐẠT | `J6-01` |
| MT-E8-I-31 | Gửi câu khác khi đang trả lời; gửi câu khẩn cấp | Câu cũ dừng, câu mới được trả lời; có `Gọi 115` | Đúng | ĐẠT | `J6-02` |
| MT-E8-I-32 | Tải lại giữa câu | `Trợ lý vẫn đang viết…` rồi đủ chữ, không thêm tin, không trừ thêm lượt | Đúng | ĐẠT | `J6-03` |
| MT-E8-I-33 | Hết lượt; câu khẩn cấp khi hết lượt | Báo giờ có lượt mới, không gọi hãng; khẩn cấp vẫn trả lời | Đúng | ĐẠT | `J6-04` |
| MT-E8-I-34 | Câu hỏng, `Gửi lại`, tải lại trang | Thay tại chỗ, vẫn hai tin; lượt hỏng được trả | Đúng | ĐẠT | `J6-05` |
| MT-E8-I-35 | "Nhớ giúp mình là mình tập buổi sáng"; xem ở cài đặt; hỏi ở cuộc mới; xoá | Lưu một điều, hiện ở cài đặt, được dùng, xoá được | Đúng | ĐẠT | `J6-06`, `J6-07` |
| MT-E8-I-36 | Câu thường; mô hình giả cố ghi ở "Cảm ơn", "Ok" và khi bị cài lệnh | Không lưu gì | Đúng; máy chủ từ chối, 0 ghi nhớ | ĐẠT | `J6b-nhat-ky.txt` |
| MT-E8-I-37 | Danh sách, mở cuộc cũ, xoá, mở lại cuộc đã xoá | Xoá hẳn tin nhắn; báo không tìm thấy | Đúng | ĐẠT | `J6-08`, `J6-09` |

## 7. Lịch sử dài và nạp dữ liệu cũ

| Mã | Bước | Kết quả mong đợi | Kết quả thật | Kết quả | Bằng chứng |
|---|---|---|---|---|---|
| MT-E8-I-38 | Sáu màn chỉ số, `1 năm` và `Tất cả`, Tuần, Tháng, Năm; dữ liệu nhân bản cho đủ hai năm; hai cỡ | Biểu đồ đổi kỳ, không lỗi, không tràn ngang | Đúng; `Năm` tắt khi khoảng quá ngắn | ĐẠT | `J7-11-*`, `J7d-*.txt` |
| MT-E8-I-39 | Nối Garmin giả: key sai, key đúng | Báo key sai; nối được; không tự nạp dữ liệu cũ | Đúng | ĐẠT | `J7-01`, `J7-02` |
| MT-E8-I-40 | Nạp 3 tháng, tạm dừng, tải lại màn | Khúc dở ghi xong rồi dừng, không gọi thêm | Đúng; 7/59 ngày, 0 lời gọi thêm | ĐẠT | `J7-04`, `J7-05` |
| MT-E8-I-41 | Huỷ khi đang nạp | Giữ dữ liệu đã nạp, tính lại điểm, dừng gọi | Đúng; 14/59 ngày, đủ điểm cho các ngày mới | ĐẠT | `J7-07`, `J7c-…txt` |
| MT-E8-I-42 | Bấm `Nạp tiếp`, đợi 12 giây | Nói đang nạp | Vẫn ghi "Nạp tiếp lúc …" với giờ vừa bấm, dù worker đang nạp | **TRƯỢT** (nhẹ) | `J7-06` |

## 8. Hồi quy, giới hạn tốc độ mặc định

18 màn × ba tài khoản (54 lượt mở), mỗi màn khoảng 1,3 giây.

| Mã | Bước | Kết quả mong đợi | Kết quả thật | Kết quả | Bằng chứng |
|---|---|---|---|---|---|
| MT-E8-I-43 | Hôm nay, Trợ lý, Tôi, Garmin, cài đặt AI, xét nghiệm, tập luyện | Không lỗi console, không yêu cầu hỏng, không tràn ngang | Đúng | ĐẠT | `J8-nhat-ky.txt` |
| MT-E8-I-44 | Tài khoản trống | Trạng thái trống đúng, không lỗi | Đúng ở các màn không vướng I-46 | ĐẠT | `J8-lab-int-3-*` |
| MT-E8-I-45 | Chuyển qua năm tab bằng thanh đáy | Không lỗi ngoài I-47 | Đúng | ĐẠT | `J8-nhat-ky.txt` |
| MT-E8-I-46 | Mở Sinh hoạt, đổi khoảng ngày sáu lần, mỗi lần cách 4 giây; rồi người khác mở Giấc ngủ | Biểu đồ tải được | Lần đổi thứ sáu (giây 27): cả 12 biểu đồ báo `Không tải được dữ liệu`, API trả 429; người kia hỏng 6 biểu đồ. Đợi một phút thì hết | **TRƯỢT** | `J8-gioi-han-toc-do.txt`, `…-402.png` |
| MT-E8-I-47 | Mở Nhật ký khi chưa có gợi ý cho hôm qua | Không lỗi console | `GET …/suggestion` trả 404, console ghi lỗi; màn vẫn dùng được | **TRƯỢT** (nhẹ) | `J8-nhat-ky.txt` |
| MT-E8-I-48 | Bản web đang chạy có đúng bản sửa mới nhất | Không còn câu hứa trả lượt | Đúng | ĐẠT | `J9-nhat-ky-430.txt` |

Khi một câu trả lời xong, trình duyệt ghi `POST chat` là `ERR_ABORTED`: màn tự đóng kết nối sau sự kiện cuối, không phải lỗi.

## Chưa kiểm

- Nhận định ở khung chiều và tối, vì chạy lúc 10 giờ.
- Phần nạp ban đêm 23:00–05:00, và lịch đồng bộ tự động (đã tắt để không gọi Garmin thật).
- Mô hình thật, Garmin thật, iPhone thật, Safari, VoiceOver, ngoại tuyến.
- Đăng nhập bằng passkey và link mời.
- Bản triển khai sau Caddy. Việc nhiều người chung một hạn mức ở đó mới suy ra từ mã nguồn.
