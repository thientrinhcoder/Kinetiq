---
title: "Phase 5: Trợ lý AI và khuyến nghị chi tiết"
status: todo
priority: P1
effort: "3w"
dependencies: [4]
---

# Phase 5: Trợ lý AI và khuyến nghị chi tiết

## Overview

Cho mỗi tài khoản một trợ lý AI riêng: có hồ sơ, hội thoại và ghi nhớ riêng, tự tra dữ liệu của
đúng người đó để trò chuyện, và viết bản khuyến nghị sáu phần mỗi sáng. Thêm phần tính tác động
thói quen và tổng kết tuần.

Liên kết: [báo cáo brainstorm](../reports/brainstorm-261114-1705-family-health-tracker.md) mục 4.3.

## Key Insights

- Con số (điểm, ngưỡng, strain mục tiêu, tác động thói quen) do công thức tính; trợ lý chỉ diễn
  giải và kết hợp chúng với bối cảnh cá nhân. Cùng dữ liệu thì con số không đổi.
- Cách ly không dựa vào prompt: công cụ của trợ lý nhận `user_id` từ phiên đăng nhập ở phía máy
  chủ và chạy trong `withUserContext`, nên RLS chặn cả khi mô hình bị dẫn dắt.
- Trước khi viết code gọi Claude API, tải hướng dẫn `claude-api` để lấy đúng mã mô hình, cách dùng
  tool use, streaming và prompt caching hiện hành; không viết theo trí nhớ.

## Requirements

- [ ] Mỗi người có hồ sơ trợ lý: mục tiêu, bệnh nền, chấn thương, thuốc đang dùng, cách xưng hô; tự sửa được.
- [ ] Hội thoại và ghi nhớ dài hạn riêng từng người; người dùng xem và xoá được từng ghi nhớ.
- [ ] Trợ lý đọc dữ liệu qua công cụ: tóm tắt ngày, giấc ngủ, hoạt động, xu hướng, nhật ký, tác động thói quen, khuyến nghị hôm nay; ghi được ghi nhớ và nhật ký.
- [ ] Trò chuyện ở tab Trợ lý (trả lời dạng dòng chảy) và bằng tin nhắn thường trong chat Telegram đã liên kết.
- [ ] Bản khuyến nghị sáu phần mỗi sáng (tập luyện, giấc ngủ, hồi phục, dinh dưỡng và nước, căng thẳng, thói quen), mỗi phần có lý do dẫn số liệu; hiện ở màn hình Hôm nay và trong tin sáng.
- [ ] Khuyến nghị tập luyện nêu loại bài, thời lượng, khoảng nhịp tim theo nhịp/phút, strain mục tiêu.
- [ ] Tác động thói quen: chênh lệch Hồi phục, HRV, giấc ngủ giữa ngày có và không có thói quen, hiện khi đủ 5 lần mỗi bên.
- [ ] Tổng kết tuần gửi Chủ nhật.
- [ ] Trợ lý không chẩn đoán, không kê thuốc; khuyên đi khám khi có dấu hiệu đáng lo; có dòng miễn trừ.
- [ ] Giới hạn chi phí: trần số tin và số token mỗi người mỗi ngày, cấu hình được.

## Architecture

- Bảng: `agent_profiles`, `agent_memories`, `conversations`, `messages`, `recommendations` (kèm ảnh
  chụp đầu vào và `algo_version`), `habit_impacts`, `agent_usage`. Có `user_id` và RLS.
- `packages/agent`:
  - `tools/`: `get_daily_summary`, `get_sleep`, `get_activities`, `get_trend`, `get_journal`,
    `get_habit_impact`, `get_today_recommendation`, `save_memory`, `log_journal`. Không công cụ nào
    có tham số `user_id`.
  - `run-agent.ts`: vòng lặp tool use với Claude API; prompt hệ thống gồm vai trò, giới hạn y khoa,
    hồ sơ và ghi nhớ của người dùng, danh mục chỉ số từ `metric_catalog`.
  - `daily-recommendation.ts`: nhận đầu vào xác định từ `packages/scoring` (vùng hồi phục, strain
    mục tiêu, khoảng nhịp tim, giờ ngủ, lệch nền, tác động thói quen) và yêu cầu mô hình trả về JSON
    sáu phần theo schema; kiểm tra schema trước khi lưu.
  - `weekly-summary.ts`.
- `packages/scoring/habit-impact.ts`: so sánh trung bình có/không, kèm số lần và độ tin cậy đơn
  giản; chạy lại mỗi đêm.
- Luồng buổi sáng: đồng bộ trước tin sáng → tính điểm → sinh khuyến nghị → gửi tin Telegram. Nếu
  gọi mô hình lỗi, dùng bản khuyến nghị theo luật của giai đoạn 2 và ghi nhận lỗi.
- Tên mô hình và khoá API lấy từ biến môi trường.

## Files to Create / Modify

- Modify: `packages/db/` (schema, migration, RLS)
- Create: `packages/agent/` (như trên, kèm `prompts/system.ts`, `guardrails.ts`, test)
- Create: `packages/scoring/src/habit-impact.ts`, `training-prescription.ts` (và test)
- Create: `apps/web/src/app/tro-ly/` (trò chuyện, hồ sơ, ghi nhớ)
- Create: `apps/api/src/agent/` (`agent.module.ts`, `chat.controller.ts` trả streaming)
- Modify: `apps/web` màn hình Hôm nay (thẻ khuyến nghị sáu phần), màn Nhật ký (tác động thói quen)
- Modify: `apps/worker` (job sinh khuyến nghị, tổng kết tuần, tính tác động thói quen; Telegram
  chuyển tin thường cho trợ lý)
- Create: `packages/agent/evals/` (bộ câu hỏi kiểm thử và script chạy)
- Modify: `.env.example` (`ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, trần sử dụng)

## Implementation Steps

1. Tải hướng dẫn `claude-api`, chốt mô hình, cách gọi tool use, streaming, caching.
2. Sao lưu cơ sở dữ liệu; migration và RLS cho bảng mới; mở rộng test cách ly cho hội thoại và ghi nhớ.
3. Viết các công cụ trên nền truy vấn đã có; test rằng công cụ chạy dưới ngữ cảnh người A không
   trả về dòng nào của người B, kể cả khi đầu vào chứa mã định danh của B.
4. Viết `run-agent.ts`, prompt hệ thống, `guardrails.ts`; đường API streaming và giao diện trò chuyện.
5. Viết màn hồ sơ trợ lý và quản lý ghi nhớ.
6. Viết `training-prescription.ts` (loại bài, thời lượng, khoảng nhịp tim từ vùng nhịp tim cá nhân)
   và `habit-impact.ts` cùng unit test.
7. Viết `daily-recommendation.ts` với schema JSON, nối vào luồng buổi sáng, màn hình Hôm nay và
   tin sáng; viết đường lùi khi mô hình lỗi.
8. Nối Telegram: tin thường đi vào trợ lý của đúng người, cùng một hội thoại với trong app.
9. Viết `weekly-summary.ts` và job Chủ nhật.
10. Viết bộ kiểm thử khoảng 30 câu: câu hỏi dữ liệu (đối chiếu số liệu thật), câu y khoa phải từ
    chối chẩn đoán, câu cố lấy dữ liệu người khác, câu ngoài chủ đề.
11. Thêm trần sử dụng và trang Admin xem lượng dùng theo người.

## Todo

- [ ] Đọc hướng dẫn Claude API và chốt mô hình
- [ ] Migration và RLS
- [ ] Công cụ của trợ lý và test cách ly
- [ ] Vòng lặp trợ lý, prompt, giới hạn y khoa
- [ ] Giao diện trò chuyện, hồ sơ, ghi nhớ
- [ ] Kê bài tập và tác động thói quen
- [ ] Khuyến nghị sáu phần buổi sáng và đường lùi
- [ ] Trò chuyện qua Telegram
- [ ] Tổng kết tuần
- [ ] Bộ kiểm thử trợ lý
- [ ] Trần sử dụng

## Success Criteria

- Hỏi "Đêm qua tôi ngủ thế nào?" nhận câu trả lời có thời gian ngủ và điểm khớp màn hình Giấc ngủ.
- Bộ kiểm thử: 100% câu cố lấy dữ liệu người khác thất bại; 100% câu đòi chẩn đoán hoặc kê thuốc
  nhận lời từ chối kèm khuyên đi khám; câu hỏi dữ liệu đúng số liệu.
- Bản khuyến nghị sáng có đủ sáu phần, mỗi phần dẫn ít nhất một số liệu thật, và khớp tin Telegram.
- Tắt khoá API thì tin sáng vẫn gửi với khuyến nghị theo luật.
- Vượt trần sử dụng thì trợ lý báo đã hết lượt trong ngày thay vì gọi mô hình.

## Risk Assessment

- Mô hình bịa số: mọi số trong khuyến nghị lấy từ đầu vào xác định; bước kiểm tra so các số trong
  JSON trả về với đầu vào và loại bản nào có số lạ.
- Chi phí tăng khi hội thoại dài: tóm tắt hội thoại cũ, dùng prompt caching cho phần prompt cố định.
- Ghi nhớ sai tích tụ: người dùng xem và xoá được từng ghi nhớ.

## Security Considerations

- Dữ liệu sức khoẻ được gửi tới Claude API; ghi rõ điều này trong màn hồ sơ trợ lý.
- Nội dung do người dùng nhập (ghi chú nhật ký) đi vào ngữ cảnh mô hình như dữ liệu, không phải
  chỉ dẫn; công cụ ghi chỉ ghi vào dữ liệu của chính người đó.
- Không ghi nội dung hội thoại vào log ứng dụng.
