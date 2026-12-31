# Kiểm thử tay: nhà cung cấp, khoá riêng, cài đặt, ghi nhớ

Chạy ngày 31/12/2026 với API thật ở cổng 4121, DB `kinetiq_e8_a`, đăng nhập bằng tài khoản Admin thử. Bằng chứng ở
[`evidence/A/`](evidence/A/); khoá giả, bearer và email đã che.

**Hãng AI là máy chủ giả** [`tools/ai-fake`](../../tools/ai-fake/server.mjs) ở cổng 4139. Không kết quả nào dưới đây là của mô hình
thật.

## Giao thức bốn hãng

`node tools/ai-fake/server.mjs`, rồi `node tools/ai-fake/protocol-check.mjs`. Bằng chứng: `MT-E8-A-01-protocol.txt` (90 lượt, mọi lượt ĐẠT).

| Mã | Đầu vào (mỗi hãng) | Kết quả mong đợi | Kết quả |
|---|---|---|---|
| MT-E8-A-01 | Hỏi một câu, có luồng | Ba mảnh chữ đúng thứ tự, có số token | ĐẠT |
| MT-E8-A-02 | Có công cụ, rồi gửi kết quả công cụ | Lời gọi có tham số đúng; lượt sau gửi lại chữ ký suy luận | ĐẠT |
| MT-E8-A-03 | Xin JSON theo lược đồ | Đối tượng đủ trường | ĐẠT |
| MT-E8-A-04 | Khoá sai (401, Gemini 400), hết tiền, 429, quá tải | Đúng mã `AI_*`; lỗi không chứa khoá dù hãng lặp lại khoá | ĐẠT |
| MT-E8-A-05 | Từ chối; đứt luồng; lỗi giữa luồng; tham số công cụ hỏng (Gemini không có ca này) | `refusal`, `AI_REFUSED`, `AI_UNAVAILABLE` (OpenRouter 429 giữa luồng: `AI_RATE_LIMITED`), `input` undefined | ĐẠT |
| MT-E8-A-06 | Huỷ giữa luồng; quá hạn | `AbortError` và kết nối tới hãng đóng; `AI_UNAVAILABLE` | ĐẠT |
| MT-E8-A-07 | Đặt `AI_TEST_BASE_URL_*` ở production hoặc trỏ ra ngoài | Từ chối | ĐẠT |
| MT-E8-A-08 | Khoá thật của bốn hãng | Trả lời thật, đúng số token | HOÃN: chưa có khoá thật |
| MT-E8-A-09 | Claude từ chối và máy chủ hãng chuyển mô hình dự phòng | Trả lời tiếp, lượt sau gửi lại được | HOÃN: máy chủ giả không mô phỏng, cần khoá thật |

## Route `/api/me/ai/*`

| Mã | Đầu vào | Kết quả mong đợi | Kết quả |
|---|---|---|---|
| MT-E8-A-10 | `GET settings` khi chưa có gì; không phiên | `none`, `acceptedAt` null, 30 lượt; 401 | ĐẠT |
| MT-E8-A-11 | `PUT key` đúng, bốn hãng | 200, `own`, bốn ký tự cuối, 200 lượt | ĐẠT |
| MT-E8-A-12 | `PUT key` hỏng: bốn hãng × bốn lỗi, mô hình lạ | 422, 429, 503 với mã `AI_*`; khoá cũ còn nguyên | ĐẠT |
| MT-E8-A-13 | Gemini chưa xác nhận trả tiền, khoá sai dạng, gửi `baseUrl` | 400, hãng nhận 0 yêu cầu | ĐẠT |
| MT-E8-A-14 | `PATCH key`: đúng, mô hình lạ, khoá nay hỏng, nay hết tiền | Đổi mô hình; giữ mô hình cũ; `status` thành `invalid`, `no_credit` | ĐẠT |
| MT-E8-A-15 | `DELETE key` hai lần, rồi `PATCH` | 200, 200, 404 | ĐẠT |
| MT-E8-A-16 | `PUT consent` hợp lệ, sai; đồng ý bản thông báo cũ | 200, 400; hết hiệu lực nhưng `version`, `acceptedAt` trả đúng bản đã lưu | ĐẠT |
| MT-E8-A-17 | Rút đồng ý khi có nhận định AI đã lưu | Dòng `llm` 1 → 0, dòng `rules` không đổi | ĐẠT |
| MT-E8-A-18 | `GET`, `PUT profile` | Mặc định, lưu, đọc lại, 400 khi sai | ĐẠT |
| MT-E8-A-19 | `GET memories`, `DELETE` đúng, lặp lại, mã sai dạng | Mới nhất trước; 204, 404, 404 | ĐẠT |
| MT-E8-A-20 | 12 lần `PUT key` liền | 10 lần đầu qua, sau đó 429 `RATE_LIMITED` | ĐẠT |
| MT-E8-A-21 | Tìm khoá bản rõ trong DB, log API, mọi phản hồi, URL gửi hãng | 0 lần; DB quét 528 cột ở dạng chữ, hex, base64 | ĐẠT |
| MT-E8-A-22 | Máy chủ có khoá mặc định; thêm rồi xoá khoá riêng | `default` → `own` → `default`, không khởi động lại | ĐẠT |
| MT-E8-A-23 | `isolation:check` | 310/310 lượt; admin thấy 0 dòng của sáu bảng `ai_*` | ĐẠT |
| MT-E8-A-24 | `secrets:check` | 18/18 bước, có khoá AI | ĐẠT |
| MT-E8-A-25 | `rls:check` | 33 bảng cá nhân đủ RLS | ĐẠT |

Trong MT-E8-A-17 hai dòng `recommendations` được chèn thẳng vào DB của luồng để thử, vì phần viết nhận định AI thuộc luồng khác.
Trong MT-E8-A-14 và MT-E8-A-19 khoá hỏng và ghi nhớ cũng được ghi thẳng bằng hàm của `@kinetiq/db`.
