# Kiểm thử tay: nhận định AI cho lời khuyên màn Hôm nay

> Bằng chứng gốc có số sức khoẻ thật nên không đưa lên git (repo công khai). Bản gốc nằm ở máy chủ dự án: `data/e8-evidence/c/`.

Chạy ngày 31/12/2026 với API thật ở cổng 4123, DB `kinetiq_e8_c`, đăng nhập bằng tài khoản Admin thử, giờ đặt bằng
`KINETIQ_NOW` (ngày 15 và 16/12/2026). Bằng chứng ở `data/e8-evidence/c/` trên máy, không đưa vào git; số sức khoẻ thay bằng `•`.
Các ca 01–22 và 25–28 đã chạy lại sau khi sửa theo bản review; 24 giữ kết quả lần trước.

**Không kết quả nào là của mô hình thật.** Hãng AI là bộ nối giả tiêm vào API (chữ cố định theo tình huống); riêng
MT-E8-C-22 dùng bộ nối thật nối tới máy chủ giả [`tools/ai-fake`](../../tools/ai-fake/server.mjs).

## Đồng ý, ba khung và dữ liệu gửi đi

| Mã | Đầu vào | Kết quả mong đợi | Kết quả | Bằng chứng |
|---|---|---|---|---|
| MT-E8-C-01 | Khung sáng, chiều, tối khi chưa đồng ý | Bản luật, `consent_required`, 0 lời gọi | ĐẠT | `ba-khung-*.json` |
| MT-E8-C-02 | Đồng ý, không cho xem lịch sử | `available`; `POST` trả bản AI, `historyDays` 0, không có khoá `lichSu`, bản luật gửi đi không có nền, hôm qua, nợ ngủ, tuần, tải, thói quen | ĐẠT | `ba-khung-*.json` |
| MT-E8-C-03 | Cho xem lịch sử | Bản cũ hết hiệu lực; bản mới `historyDays` 32, có thêm `lichSu` | ĐẠT | `ba-khung-*.json` |
| MT-E8-C-04 | Tắt đồng ý mà dòng AI vẫn còn trong DB | `GET` trả bản luật | ĐẠT | `ba-khung-*.json` |
| MT-E8-C-05 | Tìm mã người dùng, email, tên trong dữ liệu đã gửi; buổi tập có tên riêng; mục tiêu có email, số điện thoại | Không có | ĐẠT | `do-tuoi-va-du-lieu-gui.json` |
| MT-E8-C-06 | Ngày đã qua, và 06:30 sáng hôm sau | Vẫn thấy nhận định tối đã lưu, không gọi AI | ĐẠT | `ngay-da-qua-*.json` |

## Chữ bị loại, bản lưu, lượt

| Mã | Đầu vào | Kết quả mong đợi | Kết quả | Bằng chứng |
|---|---|---|---|---|
| MT-E8-C-07 | AI viết số bịa; buổi nặng hơn; vùng khác; từ cấm; bỏ qua cảnh báo; thói quen gây ra kết quả; "cứ tập 90 phút"; nhắm Strain hôm qua; "đừng ngại", "không có lý do gì để tránh" tập nặng | Bản luật, `error`, viết lại tối đa một lần, tính 1 lượt | ĐẠT | `loai-force-cung-luc-luot.json` |
| MT-E8-C-08 | `POST` lần hai, dữ kiện như cũ | Trả bản đã lưu, 0 lời gọi, lượt không tăng | ĐẠT | `ba-khung-*.json` |
| MT-E8-C-09 | `force: true` | Viết lại, thêm 1 lượt | ĐẠT | `loai-force-cung-luc-luot.json` |
| MT-E8-C-10 | `force: true` nhưng chữ mới bị loại | `error`, giữ chữ cũ | ĐẠT | `do-tuoi-va-du-lieu-gui.json` |
| MT-E8-C-11 | Bốn `POST` cùng lúc | 1 lời gọi, 1 lượt, bốn phản hồi giống nhau | ĐẠT | `loai-force-cung-luc-luot.json` |
| MT-E8-C-12 | Strain nhích 0,4; đạt mục tiêu; có buổi tập mới; đổi mục tiêu người dùng ghi | Giữ; bỏ; bỏ; bỏ nhận định cũ | ĐẠT | `do-tuoi-va-du-lieu-gui.json` |
| MT-E8-C-13 | Giới hạn 3 lượt | Lượt thứ tư `quota`, 0 lời gọi, giữ bản đang có | ĐẠT | `loai-force-cung-luc-luot.json` |
| MT-E8-C-14 | Hãng lỗi, giới hạn tốc độ, từ chối | Bản luật; hai ca đầu trả lại lượt, từ chối vẫn tính | ĐẠT | `loai-force-cung-luc-luot.json` |
| MT-E8-C-15 | Ngày khác, khung khác, trường lạ | 400, nêu đúng trường | ĐẠT | `loai-force-cung-luc-luot.json` |

## Khoá, rút quyền giữa chừng, job sáng

| Mã | Đầu vào | Kết quả mong đợi | Kết quả | Bằng chứng |
|---|---|---|---|---|
| MT-E8-C-16 | Không có khoá nào | `not_configured`, 0 lời gọi | ĐẠT | `khoa-rieng.json` |
| MT-E8-C-17 | Khoá riêng hết tiền, rồi nạp; khoá riêng bị từ chối | `no_credit` rồi `active`; `invalid` và không gọi nữa | ĐẠT | `khoa-rieng.json` |
| MT-E8-C-18 | Như trên khi máy chủ có khoá | Báo lỗi, chỉ gọi bằng khoá riêng, không dùng khoá máy chủ | ĐẠT | `khoa-rieng-co-khoa-may-chu.json` |
| MT-E8-C-19 | Rút đồng ý, rút riêng lịch sử, đổi khoá và mô hình khi AI đang viết | Không lưu dòng AI; khoá mới vẫn `active` | ĐẠT | `rut-quyen-doi-khoa-giua-chung.json` |
| MT-E8-C-20 | 25 lần `POST` xen `PUT consent` ở các thời điểm khác nhau | 0 dòng AI sót lại | ĐẠT | `rut-quyen-doi-khoa-giua-chung.json` |
| MT-E8-C-21 | Job sáng: chưa đồng ý, thiếu khoá, đồng ý, chữ bị loại, hãng lỗi, hết lượt, hồ sơ an toàn đổi giữa chừng, rút đồng ý giữa chừng, chạy lại khi đã `ready` | Bản luật hoặc AI đúng ca; hồ sơ đổi thì không ghi; `ready` không sinh lại; không giữ transaction khi chờ AI | ĐẠT | `job-ban-sang.json` |
| MT-E8-C-26 | Chữ lượt đầu bị loại, trong lúc chờ: không đổi gì; rút đồng ý; tắt quyền lịch sử | Gửi dữ liệu 2; 1; 1 lần; không dòng AI | ĐẠT | `rut-quyen-truoc-lan-viet-lai.json` |
| MT-E8-C-27 | `kill -9` API khi đang chờ AI, bật lại, gọi lại | 0 lượt sau khi tắt; gọi lại tính đúng 1 lượt | ĐẠT | `tat-tien-trinh-giua-chung.json` |
| MT-E8-C-28 | Bốn hãng qua máy chủ giả: từ chối | Tính 1 lượt; khoá sai, hết tiền, 429 thì 0 lượt | ĐẠT | `bo-noi-that-may-chu-gia.json` |
| MT-E8-C-22 | Bộ nối thật của bốn hãng với máy chủ giả: ok, khoá sai, hết tiền, 429, từ chối, đứt luồng | Bản AI hoặc bản luật, trạng thái khoá và lượt đúng | ĐẠT; đứt luồng ở Gemini, OpenRouter: HOÃN, máy chủ giả chưa cắt thật ở chế độ JSON (vẫn gửi dấu kết thúc) | `bo-noi-that-may-chu-gia.json` |
| MT-E8-C-23 | Mô hình thật viết nhận định | Chữ tiếng Việt đọc được, qua bộ kiểm | HOÃN: chưa có khoá thật | |

## Độ trễ và tách dữ liệu

| Mã | Đầu vào | Kết quả mong đợi | Kết quả | Bằng chứng |
|---|---|---|---|---|
| MT-E8-C-24 | `GET /api/today` trước và sau, ba khung | Không gọi AI, vẫn nhanh | ĐẠT, có chậm hơn: p50 24–30 ms thành 26–34 ms, p95 31–40 ms thành 40–69 ms; máy đang tải việc khác | `do-tre-today.txt` |
| MT-E8-C-25 | `isolation:check`, `rls:check` | Không trượt | ĐẠT | `isolation-rls.txt` |
