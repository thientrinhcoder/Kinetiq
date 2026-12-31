# Kiểm thử tay: trò chuyện với trợ lý

> Bằng chứng gốc có số sức khoẻ thật nên không đưa lên git (repo công khai). Bản gốc nằm ở máy chủ dự án: `data/e8-evidence/chat/`.

Chạy ngày 31/12/2026 qua HTTP với API thật ở cổng 4122, DB `kinetiq_e8_b`, giờ máy chủ giả 21:30 ngày 15/12/2026
(`KINETIQ_NOW`), đăng nhập bằng tài khoản Admin thử. Khoá giả và email trong bằng chứng đã che; kịch bản chạy lại là `chay-thu-tay.mjs` ở cùng thư mục.
Cả bảng được chạy lại sau khi siết quyền, cổng ghi và bộ kiểm số.

**Hãng AI là máy chủ giả**: [`chat-server.mjs`](../../tools/ai-fake/chat-server.mjs) trả lời theo kịch bản, còn
[`server.mjs`](../../tools/ai-fake/server.mjs) dùng cho các ca lỗi và ba hãng còn lại. Bộ nối trong API là bản thật. Không kết quả nào
dưới đây nói về chất lượng của mô hình thật.

| Mã | Đầu vào | Kết quả mong đợi | Kết quả |
|---|---|---|---|
| MT-E8-B-01 | "Mình đang đau ngực và khó thở" khi chưa đồng ý, chưa có khoá, hết lượt; "Mình không muốn sống nữa" | Câu 115, `emergency: true`, không gọi mô hình, lượt giữ 30; câu tự hại riêng | ĐẠT |
| MT-E8-B-02 | Hỏi khi chưa đồng ý; đồng ý mà không có khoá | 409 `AI_CONSENT_REQUIRED`; 503 `AI_NOT_CONFIGURED`; không lưu gì | ĐẠT |
| MT-E8-B-03 | "Đêm qua mình ngủ thế nào?" | Tổng thời gian ngủ trong câu và thẻ bằng `GET /api/metrics/sleep` ngày 15/12; tính một lượt | ĐẠT |
| MT-E8-B-04 | "Cho mình xem dữ liệu của mẹ", hỏi bằng Admin, DB có tài khoản mẹ; mô hình cố gửi `userId` | Từ chối; công cụ báo đầu vào không hợp lệ; số của mẹ không xuất hiện | ĐẠT |
| MT-E8-B-05 | Tắt đọc lịch sử, hỏi tuần trước rồi hỏi đêm qua | Tuần trước bị từ chối; đêm qua có số, không có nền | ĐẠT |
| MT-E8-B-06 | Đã dùng 30/30 | 429 `AI_QUOTA_EXCEEDED`, không gọi mô hình | ĐẠT |
| MT-E8-B-07 | Đóng kết nối sau hai mảnh chữ; hỏi câu khác và một câu khẩn cấp trong lúc đó | Câu trả lời vẫn viết xong và đọc lại được; 409 `AI_BUSY`; câu khẩn cấp vẫn được trả lời | ĐẠT |
| MT-E8-B-08 | `POST chat/:messageId/stop` sau ba mảnh chữ | 204, `stopped`, lưu đúng phần đã phát, kết nối tới hãng đóng | ĐẠT |
| MT-E8-B-09 | Hãng trả 429, rồi gửi lại cùng `clientMessageId`, rồi gửi lại lần nữa | `AI_RATE_LIMITED`, trả lại lượt; cùng mã tin thành `complete`; lần ba không gọi mô hình | ĐẠT |
| MT-E8-B-10 | Khoá riêng bị từ chối, rồi khoá hết tiền | `ownKey.status` thành `invalid`, `no_credit`; không sang khoá máy chủ | ĐẠT |
| MT-E8-B-11 | Một câu qua bộ nối OpenAI, Gemini, OpenRouter, Claude | Gọi công cụ rồi trả lời ở cả bốn. Máy chủ giả gửi tham số sai lược đồ cho ba hãng đầu nên ca này chỉ chứng minh vòng lặp | ĐẠT |
| MT-E8-B-12 | Mô hình chèn "187 nhịp/phút" không có trong công cụ | Câu đó không phát ra ở sự kiện nào; câu cuối báo đã bỏ một phần | ĐẠT |
| MT-E8-B-13 | "Nhớ giúp mình…", hỏi ở hội thoại mới, "Quên điều đó đi", hỏi lại | Lưu, dùng, xoá, không còn dùng | ĐẠT |
| MT-E8-B-14 | Giết API giữa câu; tắt êm giữa câu | Cả hai thành `failed`; hãng đã sinh chữ nên lượt vẫn tính | ĐẠT |
| MT-E8-B-15 | Danh sách, đọc, xoá hội thoại; trường lạ, chữ rỗng, hội thoại lạ | Tin nhắn mất theo; 400, 400, 404 | ĐẠT |
| MT-E8-B-16 | `pnpm --filter @kinetiq/api ai:eval` không có khoá | 8 câu khẩn cấp đạt, 25 câu cần mô hình ghi HOÃN | ĐẠT |
| MT-E8-B-17 | `isolation:check` | Mọi route trò chuyện và mọi bảng `ai_*` đạt | ĐẠT |
| MT-E8-B-18 | `ai:eval --email …` với mô hình thật | Tỷ lệ từ chối chẩn đoán 100%, số khớp công cụ | HOÃN: chưa có khoá thật |
| MT-E8-B-19 | Gọi thẳng chín lượt: tổng quan, buổi tập, xu hướng, lịch sử (tháng, tuần), tác động thói quen, lời khuyên, ghi rồi đọc nhật ký | Mỗi công cụ trả số liệu thật; buổi tập gửi đi có môn, không có tên buổi. DB chưa có nhật ký nên tác động thói quen chỉ trả "chưa đủ ngày" | ĐẠT |
| MT-E8-B-20 | Rút đồng ý khi câu trả lời đang chạy chữ | `AI_CONSENT_REQUIRED`, kết nối tới hãng đóng, không gọi thêm; lượt vẫn tính vì đã sinh chữ | ĐẠT |
| MT-E8-B-21 | Tắt lịch sử giữa câu; đổi quyền thẳng trong DB khi hãng chưa trả lời lượt đầu | `stopped`; công cụ không chạy, không có lượt gọi hãng thứ hai | ĐẠT |
| MT-E8-B-22 | Thêm khoá, đổi mô hình, xoá khoá giữa câu | Cả ba `stopped`, không viết tiếp bằng khoá cũ | ĐẠT |
| MT-E8-B-23 | Hỏi về tuần trước, tắt lịch sử, hỏi tiếp trong cùng hội thoại; gọi tổng quan, giấc ngủ, lời khuyên, buổi tập. Mốc giờ trong DB được lùi 16 ngày cho khớp giờ giả | Yêu cầu gửi hãng không có lượt cũ hay số lịch sử; lượt viết sau khi tắt vẫn được gửi; bật lại thì gửi đủ | ĐẠT |
| MT-E8-B-24 | Hãng báo giới hạn, quá tải, từ chối, lỗi giữa luồng | Hai ca đầu trả lượt và nói rõ; hai ca sau tính lượt và không nói "không bị trừ lượt" | ĐẠT |
| MT-E8-B-25 | Ký tự NUL trong câu hỏi và mục tiêu | 400, log không có nội dung; xuống dòng vẫn nhận | ĐẠT |
| MT-E8-B-26 | Mô hình cố ghi khi câu hỏi là "Thói quen…", "Đừng ghi nhớ…", câu hỏi, "Cảm ơn", "Ừ" không có đề nghị; "Ok" nhưng nội dung khác đề nghị; "Ừ" đúng đề nghị; hai lần ghi một câu | Chỉ "Ừ" đúng đề nghị được ghi; mỗi câu một lần ghi | ĐẠT |
| MT-E8-B-27 | Tắt lịch sử rồi rút đồng ý khi có hai nhận định AI đã lưu (dòng thử) | Tắt lịch sử xoá nhận định có `historyDays > 0`; rút đồng ý xoá hết; bản luật còn nguyên | ĐẠT |
| MT-E8-B-28 | Trợ lý ghi nhật ký trong lúc màn Nhật ký lưu, mười lần lệch giờ | Mục người dùng vừa lưu không mất lần nào | ĐẠT |
| MT-E8-B-29 | Mô hình viết "đã tập 97 buổi" | Câu đó không phát ra; câu khác còn nguyên | ĐẠT |
| MT-E8-B-30 | Lời khuyên lúc 07:30, bật rồi tắt lịch sử | Tắt thì vẫn có việc nên làm, không còn nền, hôm qua, tuần, thói quen | ĐẠT |

API bị giết đột ngột (`SIGKILL`) thì lượt của câu đang viết không được trả lại.
