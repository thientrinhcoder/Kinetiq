---
phase: 7
title: "Thẻ khuyến nghị theo khung giờ trên Hôm nay và mục Giới hạn khi tập ở /toi"
status: completed
priority: P1
effort: "2 ngày"
dependencies: [2, 5]
---

# Phase 7: Web Hôm nay (#156)

## Goal
Dựng thẻ khuyến nghị theo `docs/design/advice-card.md` và `evening-summary.md`, đọc `advice` của `GET /api/today`. Thêm mục
"Giới hạn khi tập" vào thẻ Hồ sơ sức khoẻ theo `safety-profile.md`.

## Files (chỉ phase này được sửa)
- Create: `apps/web/src/components/today/advice-card.tsx`, `advice-window-switch.tsx`, `advice-section.tsx`,
  `training-prescription.tsx`, `evening-summary.tsx`, `advice-logic.ts` + `advice-logic.test.ts`.
  `advice-logic.ts` gồm khung theo giờ máy, khoá khung chưa tới, định dạng số.
- Modify: `apps/web/src/app/(today)/page.tsx`. Thẻ mới thay `recommendation-card.tsx` khi có `advice`, còn `recommendation-card.tsx`
  giữ làm đường lùi khi API cũ chưa có `advice`. Modify thêm `apps/web/src/app/thu-hom-nay/page.tsx` nếu trang thử cần.
- Modify: lớp gọi API có kiểu của Today (thêm tham số `window`).
- Create: `apps/web/src/app/toi/safety-profile-section.tsx`, `safety-profile-form.ts` + test.
  Modify: `apps/web/src/app/toi/health-profile-card.tsx` để chèn mục này.

## Test case (`it.todo` trước)
- 07:30 mặc định là Sáng. Khung Tối bị khoá và có `aria-disabled`.
- 16:30 mặc định là Chiều, xem lại được Sáng.
- 06:00 hiện "Tổng kết ngày 14/12/2026".
- Mỗi phần có nút "Vì sao" mở lý do kèm số. Đóng và mở bằng bàn phím được.
- `intensity.mode = rpe` hiện `Gắng sức 3–4/10`, không có chữ "nhịp".
- Có `safety` thì hiện dải "Đã điều chỉnh theo hồ sơ".
- Có cảnh báo chủ động thì hiện ở đầu thẻ, kèm chữ, không chỉ màu.
- Bản lùi "Chưa có dữ liệu đêm qua".
- Form an toàn:
  - giới tính nam thì ẩn ô thai kỳ;
  - ghi chú chấn thương 80 ký tự thì có thông báo;
  - lưu xong thì Today tải lại thấy RPE.
- Không cuộn ngang ở 402×874 và 430×932. Vùng chạm ≥ 44.

## Steps
1. Viết `it.todo`.
2. Dựng component theo thiết kế và nối API thật (không mock, `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api`).
3. Chạy `pnpm --filter @kinetiq/web typecheck test lint build`. Commit.

Cổng thử: web 5312 nối API 5212 của nhánh tích hợp đã gộp phase 5.

## Kịch bản manual test (QA chạy ở phase 9, giả giờ bằng `page.clock`)
| Mã | Ca |
|---|---|
| MT-E8-UI-01 | 07:30 thẻ Sáng sáu phần, Hoạt động và Dinh dưỡng ở đầu, mở "Vì sao" |
| MT-E8-UI-02 | 16:30 thẻ Chiều chỉ có bài tập và Strain đã đạt |
| MT-E8-UI-03 | 21:30 Tổng kết ngày |
| MT-E8-UI-04 | 06:00 Tổng kết hôm qua |
| MT-E8-UI-05 | Đặt `beta_blocker` ở `/toi` rồi Hôm nay hiện "Gắng sức" |
| MT-E8-UI-06 | Đầu gối chấn thương thì môn đổi và có dải an toàn |
| MT-E8-UI-07 | 430×932 không cuộn ngang |
| MT-E8-UI-08 | Số trên thẻ khớp chữ tin sáng dựng từ API |

## Kết quả (15/12/2026)
Xong. Chi tiết, cách QA mở từng khung và các điểm lệch ở
[báo cáo](../reports/fullstack-dev-261215-e8-phase-07.md). Mục "Giới hạn khi tập" sửa ngay trong thẻ `/toi` (không
tạo trang `/toi/gioi-han-khi-tap`) để giữ trong danh sách tệp của phase.
