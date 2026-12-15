---
phase: 6
title: "Tổng kết tuần và cảnh báo chủ động"
status: completed
priority: P1
effort: "1,5 ngày"
dependencies: [1, 4]
---

# Phase 6: Tổng kết tuần (#162)

## Goal
Chủ nhật đúng `weekly_summary_time` (mặc định 21:00), worker lưu tổng kết tuần Thứ Hai–Chủ nhật vào `weekly_summaries`, kèm chữ
tin Telegram dựng sẵn. API đọc tổng kết tuần và cảnh báo chủ động.

## Files (chỉ phase này được sửa)
- Create: `packages/agent/src/weekly/build-weekly-summary.ts` + test:
  - hàm thuần từ điểm 14 ngày, tổng Strain, phút cường độ tuần, số ngày nhật ký, `habitImpacts` (chỉ `clear`, ≤ 2), cảnh báo §9;
  - cảnh báo §9 nhóm theo mã kèm danh sách ngày.
- Create: `packages/agent/src/messages/weekly-message.ts` + test: `renderWeeklySummary(summary)`, cùng định dạng số VN.
- Create: `apps/worker/src/schedule/weekly-slots.ts` + test:
  - từ nhịp tick mỗi phút đang có, chọn người dùng có `weekly_summary_time` trong phút hiện tại vào Chủ nhật, giờ VN;
  - bắt bù khi worker lỡ nhịp (`missed: 'once'` có sẵn): Chủ nhật sau giờ đặt mà chưa có dòng thì vẫn sinh.
- Create: `apps/worker/src/handlers/weekly-summary.ts` + test: upsert theo `(user_id, week_start)`.
- Modify: `apps/worker/src/schedule/fan-out.ts`, `apps/worker/src/queues.ts`, `apps/worker/src/handlers/index.ts`.
  `fan-out.ts` chỉ thêm nhánh tuần, không đổi nhánh sáng.
- Create: `apps/api/src/me/weekly-summaries.controller.ts`, `weekly-summaries.service.ts` + test:
  - `GET /api/me/weekly-summaries?limit=4` trả các tuần gần nhất;
  - `GET /api/me/proactive-alerts?from=&to=`.
- Modify: `apps/api/src/me/me.module.ts`, `apps/api/src/scripts/isolation-rules.ts`.
- Chủ phần ghi cột `weekly_summary_time`: đọc và ghi qua route cài đặt thông báo đang có, nếu có; không có thì thêm `PATCH
  /api/me/notification-prefs` với trường này trong service của phase này.

`packages/agent/src/messages/` dùng chung với phase 5: phase 5 sở hữu `morning-message.ts`, phase này sở hữu `weekly-message.ts`.
Hàm định dạng dùng chung lấy từ `@kinetiq/contracts`, không tạo file chung mới.

## Test case (`it.todo` trước)
- Thường: tuần 07/12–13/12/2026 có đủ điểm thì có trung bình ba chỉ số so với tuần trước.
- Biên:
  - Tuần đầu, chưa có tuần trước: `lastWeek = null`.
  - Chủ nhật 20:59 chưa sinh, 21:00 sinh.
  - Thứ Bảy không sinh.
  - Chạy hai lần không trùng.
  - Đổi giờ đặt thành 20:00 thì sinh lúc 20:00.
  - Worker tắt lúc 21:00 và bật lại 21:20 Chủ nhật thì vẫn sinh.
- Không có thói quen `clear` thì `habits = []`, tin không có mục thói quen.
- Riêng tư: mục riêng tư không xuất hiện trong tổng kết hay chữ tin.
- Tin: mọi số trong `messageText` có trong `summary`. Không có xét nghiệm hay ghi chú tự do (theo #130).
- Cách ly: người A không đọc được tổng kết của B.

## Steps
1. Viết `it.todo`.
2. Hiện thực.
3. Trên DB thử `kinetiq_e8_weekly`, chạy `isolation:check`.
4. Chạy `typecheck test lint`. Commit.

## Kịch bản manual test
| Mã | Ca | Mong đợi |
|---|---|---|
| MT-E8-API-30 | Chạy job tuần cho tuần 07/12–13/12/2026 trên dữ liệu thật | 1 dòng `weekly_summaries`, `messageText` khác rỗng |
| MT-E8-API-31 | Chạy lại | vẫn 1 dòng |
| MT-E8-API-32 | GET `/api/me/weekly-summaries?limit=4` | 200, tuần mới nhất ở đầu |
| MT-E8-API-33 | Hàm chọn người dùng (giờ giả Chủ nhật 21:00 và Thứ Bảy 21:00) | chỉ Chủ nhật có người |
| MT-E8-API-34 | GET proactive-alerts khoảng 30 ngày | 200, khớp cảnh báo §9 trong `scores` |
