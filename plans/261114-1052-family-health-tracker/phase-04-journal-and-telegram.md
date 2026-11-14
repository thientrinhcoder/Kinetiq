---
title: "Phase 4: Nhật ký và Telegram"
status: todo
priority: P1
effort: "2w"
dependencies: [3]
---

# Phase 4: Nhật ký và Telegram

## Overview

Thêm phần người dùng tự nhập (nhật ký thói quen, cơ thể, dinh dưỡng) và bot Telegram gửi tin sáng,
nhắc đi ngủ, nhắc ghi nhật ký, cho phép ghi nhật ký bằng nút bấm ngay trong chat.

Liên kết: [báo cáo brainstorm](../reports/brainstorm-261114-1705-family-health-tracker.md) mục 4.2
(5, 8) và 4.6 (nguồn N).

## Requirements

- [ ] Tab Nhật ký: bật/tắt thói quen, thang 1–5 cho năng lượng, tâm trạng, đau cơ, ghi chú tự do; xong trong dưới 30 giây.
- [ ] Mỗi người tự chọn danh sách thói quen theo dõi từ bộ có sẵn (rượu bia, cà phê sau 14:00, ăn muộn sau 21:00, xông hơi, thiền, màn hình trước ngủ, thực phẩm bổ sung, ốm) và thêm mục riêng.
- [ ] Nhập tay: cân nặng, huyết áp, đường huyết, kết quả xét nghiệm, lượng nước, bữa ăn với calo và đạm, tinh bột, béo.
- [ ] Liên kết Telegram bằng mã dùng một lần; mỗi tài khoản gắn đúng một chat riêng.
- [ ] Tin sáng theo giờ từng người đặt (mặc định 06:30), nội dung khớp màn hình Hôm nay.
- [ ] Nhắc đi ngủ trước giờ ngủ khuyến nghị 30 phút; nhắc ghi nhật ký lúc 21:00 nếu chưa ghi.
- [ ] Ghi nhật ký bằng nút bấm inline trong Telegram.
- [ ] Mỗi loại thông báo bật/tắt và đổi giờ được trong Cài đặt.

## Architecture

- Bảng: `journal_items` (danh mục thói quen của từng người), `journal_entries`, `body_measurements`
  (mở rộng cho nhập tay), `lab_results`, `nutrition_entries`, `hydration_entries`,
  `telegram_links`, `notification_prefs` (mở rộng). Có `user_id` và RLS.
- Bot grammY chạy trong `apps/worker` bằng long polling, nên bản chạy tại nhà không cần địa chỉ
  công khai. Chuyển sang webhook ở giai đoạn 7.
- Liên kết: app sinh mã 6 ký tự hết hạn sau 10 phút; người dùng mở `t.me/<bot>?start=<mã>`; worker
  ghi `telegram_links(user_id, chat_id)`. Mọi tin đến được ánh xạ `chat_id` sang `user_id` rồi chạy
  trong `withUserContext`; chat không có liên kết chỉ nhận hướng dẫn liên kết.
- Tin sáng được dựng từ cùng một hàm tóm tắt ngày mà màn hình Hôm nay dùng, để hai nơi không lệch.
- Lịch thông báo là job pg-boss theo từng người; job tin sáng chạy sau job đồng bộ trước tin sáng và
  chờ tối đa 10 phút cho đồng bộ xong.

Ví dụ tin sáng:

```
Chào buổi sáng. Hồi phục 72% (xanh)
HRV 58 ms (+4 so với nền) · Nhịp nghỉ 51
Ngủ 7g12p / cần 7g45p (93%)
Hôm nay: chạy nhẹ 45 phút, strain mục tiêu 12–14
Lên giường trước 22:45
```

## Files to Create / Modify

- Modify: `packages/db/` (schema, migration, RLS cho bảng mới)
- Create: `apps/web/src/app/nhat-ky/` (ghi nhanh, lịch sử, nhập cơ thể, dinh dưỡng, xét nghiệm)
- Create: `apps/web/src/app/toi/thong-bao/`, `apps/web/src/app/toi/telegram/`
- Create: `packages/db/src/daily-summary.ts` (hàm tóm tắt ngày dùng chung)
- Create: `apps/worker/src/telegram/` (`bot.ts`, `link.ts`, `morning-brief.ts`, `reminders.ts`,
  `journal-keyboard.ts`)
- Modify: `apps/worker/src/schedule.ts` (job thông báo theo người)
- Modify: `.env.example` (`TELEGRAM_BOT_TOKEN`)

## Implementation Steps

1. Sao lưu cơ sở dữ liệu; viết migration và RLS cho bảng mới; mở rộng test cách ly.
2. Dựng màn ghi nhật ký nhanh và màn chọn thói quen; đo thời gian ghi bằng tay trên iPhone.
3. Dựng các biểu mẫu nhập cơ thể, xét nghiệm, dinh dưỡng, nước; nối vào các màn Chỉ số tương ứng.
4. Người dùng tạo bot qua @BotFather với tên hiển thị `Kinetiq`, tự chọn username còn trống, và
   đặt token vào `.env` (bước thủ công).
5. Viết luồng liên kết bằng mã và ánh xạ `chat_id` sang `user_id`; test rằng chat lạ không đọc được gì.
6. Tách `daily-summary.ts`, cho màn hình Hôm nay và `morning-brief.ts` cùng dùng.
7. Viết job tin sáng, nhắc ngủ, nhắc nhật ký; màn Cài đặt thông báo.
8. Viết bàn phím inline ghi nhật ký; ghi vào cùng bảng `journal_entries`.
9. Chạy thật 3 ngày với hai tài khoản, đối chiếu tin sáng với màn hình Hôm nay.

## Todo

- [ ] Migration và RLS
- [ ] Ghi nhật ký nhanh và chọn thói quen
- [ ] Nhập cơ thể, xét nghiệm, dinh dưỡng, nước
- [ ] Bot Telegram và liên kết tài khoản
- [ ] Hàm tóm tắt ngày dùng chung
- [ ] Tin sáng, nhắc ngủ, nhắc nhật ký
- [ ] Cài đặt thông báo
- [ ] Ghi nhật ký trong Telegram
- [ ] Chạy thật 3 ngày

## Success Criteria

- Ghi một ngày nhật ký đầy đủ trên iPhone mất dưới 30 giây.
- Tin sáng đến trong vòng 2 phút quanh giờ đã đặt và mọi con số khớp màn hình Hôm nay.
- Tin gửi từ một chat chưa liên kết không trả về dữ liệu của bất kỳ ai (có test).
- Tắt một loại thông báo trong Cài đặt thì hôm sau không còn nhận.

## Risk Assessment

- Đồng bộ trước tin sáng lỗi: tin vẫn gửi, ghi rõ "Chưa có dữ liệu đêm qua, bấm Đồng bộ ngay".
- Người dùng chặn bot: ghi nhận lỗi gửi, dừng gửi và hiện cảnh báo trong Cài đặt.

## Security Considerations

- Token bot chỉ nằm trong biến môi trường.
- Mã liên kết dùng một lần, hết hạn 10 phút, giới hạn số lần thử sai.
- Tin Telegram đi qua máy chủ Telegram: không gửi kết quả xét nghiệm hay ghi chú tự do qua tin tự
  động, chỉ gửi điểm số và khuyến nghị.
