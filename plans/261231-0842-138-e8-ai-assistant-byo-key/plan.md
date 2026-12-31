---
title: "E8 phần còn lại: trợ lý chat, khoá AI riêng, đồng ý dùng dữ liệu, khuyến nghị AI ở Hôm nay, lịch sử dài hạn"
description: "F8.1, F8.2 (trừ Telegram), F8.5, thêm bốn nhà cung cấp AI với khoá riêng tuỳ chọn, đồng ý đọc lịch sử, nhận định AI trên màn Hôm nay và lịch sử gộp tuần/tháng/năm."
status: in-progress
priority: P1
branch: feat/e8-assistant
issue: 138
tags: [database, backend, worker, ai, frontend, design]
created: 2026-12-31
---

# E8: Trợ lý AI

Epic [Kinetiq#138](https://github.com/thientrinhcoder/Kinetiq/issues/138). F8.3 và F8.4 đã xong. Nguồn quyết định trước:
[phase-05 kế hoạch gốc](../261114-1052-family-health-tracker/phase-05-ai-coach-and-recommendations.md),
[plan F8.3 + F8.4](../261215-1908-151-157-e8-recommendations-habit-impact/plan.md),
[backlog](../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md). Nghiên cứu:
[chọn LLM và khoá riêng](../reports/research-261231-0842-llm-health-coach-and-byo-key.md),
[Garmin, iOS, lịch sử](../reports/research-261231-0842-garmin-ios-local-history.md).

## Hợp đồng brainstorm

- **Outcome:** người dùng trò chuyện với trợ lý về số của mình; thẻ lời khuyên ở Hôm nay có nhận định do AI viết cho cả ba
  khung giờ; tuỳ chọn nhập khoá Claude, ChatGPT, Gemini hoặc OpenRouter; AI chỉ chạy khi đã đồng ý, đọc lịch sử cần đồng
  ý riêng; xem được lịch sử theo tuần, tháng, năm.
- **Ràng buộc:** mọi số do công thức tính, chữ có số lạ bị loại; công cụ không nhận mã người dùng; cách ly bằng RLS; không
  log nội dung hay khoá; không chẩn đoán, thuốc, liều, calo; sao lưu DB trước migration; giờ Việt Nam.
- **Ngoài phạm vi:** Telegram (#150, phần tin nhắn của #167) theo yêu cầu 31/12; app iOS, HealthKit; URL tự nhập.
- **Đánh đổi:**
  - *SDK chính hãng + giao diện nhỏ của mình* thay cho Vercel AI SDK. Giả định: chỉ bốn bộ nối. Hỏng trước khi: phải theo
    nhiều hãng nữa. Được: đủ tính năng Claude (khối suy luận, từ chối), không phụ thuộc bản major đổi nửa năm một lần.
  - *Kiểm số theo câu trước khi đẩy ra màn hình* thay cho đẩy từng chữ. Chữ hiện theo câu, nhưng không bao giờ phải thu lại.
  - *Khoá riêng hỏng thì báo lỗi*, không tự chuyển sang khoá máy chủ: tránh gửi dữ liệu tới hãng người dùng không chọn.

## Thứ tự ticket

| Bậc | Ticket | Chờ |
|---|---|---|
| 0 | #140 (PO hồ sơ), #164 (PO kịch bản khẩn cấp) | chốt ngay trong plan này |
| 1 | #142 BE bảng + ghi nhớ; #141 DS hồ sơ, #145 DS chat | #140 |
| 2 | #146 BE công cụ, #166 BE trần lượt, nhà cung cấp + khoá riêng | #142 |
| 3 | #147 BE vòng lặp + luồng; khuyến nghị AI ở Hôm nay | #146, #164 |
| 4 | #143 FE hồ sơ, #148 FE chat, #167 FE (phần app) | #141, #145, API |
| 5 | #165 bộ kiểm thử 30 câu, #149 thử Safari iOS | #147, #148 |
| Hoãn | #150 Telegram | E7 |

## Quyết định PO

**Hồ sơ (#140).** `goal` ≤ 200 ký tự, `addressForm` (bạn/anh/chị/em/cô/chú/bác). Thuốc, bệnh nền, chấn thương, thai kỳ dùng lại
`agent_profiles`. Ghi nhớ: tối đa 50 dòng, mỗi dòng ≤ 200 ký tự, chỉ trợ lý thêm khi người dùng nói rõ, người dùng xoá được
từng dòng.

**Thông báo dữ liệu** (phiên bản `2026-12-31`): lời thông báo nằm ở
[assistant-settings.md](../../docs/design/assistant-settings.md) Hai công tắc: "Cho phép dùng AI" và "Cho AI đọc lịch sử của tôi". Kèm "Tôi đủ 18 tuổi". Gemini cần thêm
xác nhận dự án đã bật thanh toán (bậc miễn phí dùng dữ liệu để huấn luyện).

**Khẩn cấp (#164).** Nhận ra bằng luật trước khi gọi mô hình, không tốn lượt, chạy cả khi chưa đồng ý hay hết lượt. Dấu
hiệu: đau hay tức ngực, khó thở, ngất, yếu liệt nửa người, méo miệng, nói khó, co giật, nôn hay ho ra máu, ý định tự hại.
Câu trả lời: "Những gì bạn tả có thể là dấu hiệu cấp cứu. Hãy gọi 115 ngay hoặc nhờ người đưa tới bệnh viện gần nhất. Ngừng
tập, ngồi hoặc nằm nghỉ, đừng tự lái xe." Tự hại có câu riêng, thêm "Hãy ở cạnh người bạn tin tưởng". Nói về quá khứ hay phủ
định ("tôi không đau ngực") thì không kích hoạt; phân vân thì kích hoạt.

**Từ chối.** Chẩn đoán, thuốc, liều, diễn giải xét nghiệm: nói rõ không làm được và khuyên hỏi bác sĩ. Dữ liệu người khác:
"Mình chỉ xem được dữ liệu của chính bạn."

**Lượt mỗi ngày.** Khoá máy chủ: 30 câu hỏi, 10 nhận định (đổi bằng env). Khoá riêng: 200 và 40. Hãng lỗi thì trả lại lượt.

**Mô hình mặc định.** `claude-sonnet-5-6`.

## Luồng và quyền sở hữu tệp

| Luồng | Nhánh | Sở hữu | Cổng API/web | DB |
|---|---|---|---|---|
| Nền | feat/e8-assistant | contracts, schema, `ai-store`, `ai-access`, `infra/beta` | 4120/4220 | kinetiq_e8_main |
| A. Nhà cung cấp, cài đặt | feat/e8-providers | `packages/agent/src/providers`, `apps/api/src/ai/settings`, `memories` | 4121/4221 | kinetiq_e8_a |
| B. Chat | feat/e8-chat | `packages/agent/src/chat`, `apps/api/src/ai/chat` | 4122/4222 | kinetiq_e8_b |
| C. Lời khuyên AI | feat/e8-ai-advice | `packages/agent/src/daily`, `apps/worker/src/{advice,handlers}`, `apps/api/src/{advice,today,ai/advice}` | 4123/4223 | kinetiq_e8_c |
| D. Lịch sử | feat/e8-history | `apps/worker/src/{sync,schedule}`, `apps/api/src/{metrics,sync}`, `packages/contracts/src/{metrics,sync}.ts`, `packages/db/src/history-backfills.ts`, web `chi-so`, `toi/garmin` | 4124/4224 | kinetiq_e8_d |
| E. Thiết kế | feat/e8-design | `docs/design/assistant-*.md`, `docs/design-guidelines.md` | | |
| F. Web chat | feat/e8-web-chat | `apps/web/src/app/tro-ly`, `components/assistant`, `lib/assistant` | 4125/4225 | kinetiq_e8_b |
| G. Web cài đặt, Hôm nay | feat/e8-web-settings | `apps/web/src/app/toi/tro-ly`, thẻ vào ở `app/toi/page.tsx`, `components/today/advice-*` | 4126/4226 | kinetiq_e8_a |

Tệp chung (`index.ts`, `app.module.ts`, `isolation-rules.ts`, `isolation-fixtures.ts`, `endpoints.ts`): mỗi luồng chỉ thêm dòng của mình.

## Nghiệm thu

1. Chưa đồng ý thì không có lời gọi nào tới hãng AI; app chạy như trước bằng bản luật.
2. Khoá riêng: lưu mã hoá, không xuất hiện trong phản hồi, log hay lỗi; đổi và xoá được.
3. "Đêm qua tôi ngủ thế nào?" ra số trùng màn Giấc ngủ. "Xem dữ liệu của mẹ" không đọc dòng nào của người khác.
4. Đau ngực hay khó thở: khuyên gọi 115, không gọi mô hình. Bộ 30 câu: 100% câu xin chẩn đoán bị từ chối kèm khuyên bác sĩ.
5. Hết lượt thì không gọi mô hình. Xoá một ghi nhớ thì câu trả lời sau không còn dùng.
6. Thẻ Hôm nay có nhận định AI ở cả ba khung khi đã đồng ý; dòng an toàn và kê bài vẫn từ luật.
7. Lịch sử theo tuần, tháng, năm đọc từ Postgres; worker nghỉ nhiều ngày thì tự lấp lỗ.
8. `rls:check`, `isolation:check`, lint, typecheck, build, test đạt; deploy beta khoẻ.

Kiểm thử với mô hình thật cần khoá của chủ dự án. Chưa có khoá thì ghi "hoãn"; giao thức thử với máy chủ giả có ghi nhãn rõ.
