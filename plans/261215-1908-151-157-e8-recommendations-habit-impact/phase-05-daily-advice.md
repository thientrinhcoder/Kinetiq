---
phase: 5
title: "Khuyến nghị theo khung giờ, sinh buổi sáng, lớp lọc an toàn, API hồ sơ an toàn"
status: completed
priority: P1
effort: "2,5 ngày"
dependencies: [1, 3, 4]
---

# Phase 5: Khuyến nghị theo khung giờ (#155)

## Goal
Dựng `DayAdvice` cho ba khung giờ từ `recommend()` đang có, kê bài (phase 3) và tác động thói quen (phase 4). Worker sinh và lưu
bản sáng; nếu có khoá thì Claude viết lời, có bước kiểm số. Today trả trường `advice`.

## Files (chỉ phase này được sửa)
- Create: `packages/scoring/src/recommend/advice.ts` + test:
  - `buildAdvice({ window, recommendation, input, prescription, safety, habits, eveningData })` trả `DayAdvice` bản luật;
  - sáu phần lấy từ `recommendation.items` cộng phần Căng thẳng (§10.6) và Thói quen (≤ 2 thói quen `clear`);
  - mỗi phần có `reason.figures` lấy từ `facts`;
  - dinh dưỡng theo mục C.
- Modify: `packages/scoring/src/recommend/recommend.ts`, `alerts.ts`: thêm `rhr_very_high`, `spo2_low` theo §9. Có sẵn cột
  `spo2_sleep_avg_pct`. `temp_high` chỉ làm khi có cột, nếu không thì ghi `skipped`.
- Create: `packages/agent/src/daily/write-advice.ts`:
  - gọi Claude bằng `@anthropic-ai/sdk`;
  - mô hình lấy từ `ADVICE_MODEL`;
  - structured output theo schema các phần;
  - prompt cấm thêm số.
  - Trước khi viết phải đọc skill `claude-api`.
- Create: `packages/agent/src/daily/number-guard.ts`: rút mọi số trong chữ (kể cả `7g12p`, `12,4`, `8.432`), so với `figures` và
  `facts`. Có số lạ thì loại bản LLM và dùng bản luật.
- Create: `packages/agent/src/messages/morning-message.ts`: `renderMorningMessage(advice)` trả chữ thường cho Telegram, dùng
  cùng `figures`.
- Create: `apps/api/src/advice/advice-window.ts`:
  - `resolveWindow(now, date)` theo mục C;
  - `window` tuỳ chọn: khung chưa tới thì 400, ngày cũ chỉ có `evening`.
- Create: `apps/api/src/advice/advice.service.ts`:
  - đọc `recommendations` khi khung là `morning`; chưa có thì dựng bằng luật;
  - `training` và `evening` dựng khi đọc;
  - đọc `agent_profiles`.
- Modify: `apps/api/src/today/build-today-summary.ts`, `today.controller.ts`, `today-date.pipe.ts` (tham số `window`), `today.module.ts`.
- Create: `apps/api/src/me/agent-profile.controller.ts`, `agent-profile.service.ts`, `agent-profile-body.pipe.ts` + test:
  - `GET` và `PUT /api/me/agent-profile`;
  - `pregnant` khi giới tính là nam thì 400.
- Modify: `apps/api/src/me/me.module.ts`, `apps/api/src/scripts/isolation-rules.ts`.
- Create: `apps/worker/src/handlers/generate-advice.ts` + test.
- Modify: `apps/worker/src/handlers/index.ts`, `apps/worker/src/queues.ts`, và điểm nối sau `recompute-scores` của lần đồng bộ buổi
  sáng (`trigger = 'morning'`):
  - sinh bản sáng, upsert `recommendations`;
  - có mã khuyên đi khám hoặc dấu hiệu ốm thì upsert `proactive_alerts` kèm `message_text`.

## Test case (`it.todo` trước)
- Khung giờ:
  - 06:59 là `evening` của hôm qua; 07:00 là `morning`; 15:59 là `morning`; 16:00 là `training`; 20:59 là `training`; 21:00 là `evening`.
  - Ngày cũ chỉ có `evening`.
  - `window=evening` lúc 08:00 thì 400.
- Sáu phần: đủ, đúng thứ tự, mỗi phần có ít nhất một `figure`, mọi `figure.value` có trong `facts` hoặc đầu vào.
- Dinh dưỡng: không có "kcal", "calo". Thiếu cân nặng thì không có dòng nước.
- Khung training: `strainSoFar` lấy từ Strain hiện tại của ngày.
- Khung evening: bước, phút cường độ, Căng thẳng trung bình, trạng thái nhật ký, giờ nên ngủ.
- Number guard:
  - Chữ có "Strain 14" khi `facts` chỉ có 12 thì loại.
  - `7g12p` khớp 432 phút.
  - Không khoá thì `source = 'rules'`.
  - Claude lỗi hoặc hết thời gian thì dùng bản luật và ghi log không kèm nội dung.
- Worker: chạy hai lần cùng ngày thì một dòng `recommendations`, một dòng `proactive_alerts` cho mỗi mã.
- Tin Telegram: mọi số trong `renderMorningMessage` có trong `advice.figures`. Thẻ và tin cùng ngày cho cùng số.
- Hồ sơ an toàn: PUT rồi GET thì khớp. `note` 81 ký tự thì 400. Người A không đọc được hồ sơ B.

## Steps
1. Viết `it.todo`. Đọc skill `claude-api`.
2. Hiện thực `advice.ts`, guard, writer, service, route, worker.
3. Trên DB thử `kinetiq_e8_advice`, chạy migration rồi `isolation:check`.
4. Chạy `pnpm -r typecheck test lint`. Commit.

Cổng thử: API 5211, web 5311.

## Kịch bản manual test
| Mã | Ca | Mong đợi |
|---|---|---|
| MT-E8-API-01 | GET `/api/today?date=<hôm nay>` lúc 07:30 (giờ server) | `advice.window = morning`, 6 phần đúng thứ tự, mỗi phần có `figures` |
| MT-E8-API-02 | `window=training` sau 16:00 | 1 phần `training`, `prescription.strainSoFar` khớp Strain hiện tại |
| MT-E8-API-03 | `window=evening` sau 21:00 | `summary` đủ trường, `sections = []` |
| MT-E8-API-04 | `window=evening` lúc 08:00 | 400 câu tiếng Việt |
| MT-E8-API-05 | Ngày hôm qua | chỉ có `evening` |
| MT-E8-API-06 | Chạy job sinh sáng hai lần | 1 dòng `recommendations`, `source = rules` khi không có khoá |
| MT-E8-API-07 | So `renderMorningMessage` với `advice` cùng ngày | mọi số khớp |
| MT-E8-API-08 | Gọi guard với chữ có số lạ | bị loại, dùng bản luật |
| MT-E8-API-09 | Gọi Claude thật | hoãn khi chưa có khoá |
| MT-E8-API-16 | GET/PUT `/api/me/agent-profile` | 200; nam + `pregnant` thì 400 |
