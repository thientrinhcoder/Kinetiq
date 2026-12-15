---
phase: 2
title: "Thiết kế thẻ khuyến nghị theo khung giờ, hồ sơ an toàn, tác động thói quen, tổng kết tuần"
status: completed
priority: P1
effort: "1,5 ngày"
dependencies: [1]
---

# Phase 2: Thiết kế (#153, #160)

## Goal
Bàn giao đặc tả thiết kế để FE dựng được màn mà không phải hỏi lại. Đặc tả dùng token đang có (`docs/design-guidelines.md`,
`docs/design/today-screen.md`, `journal-screen.md`, `score-states.md`), nền tối, tiếng Việt, kèm mockup HTML tĩnh và ảnh mockup.

## Files (chỉ phase này được sửa)
- Create: `docs/design/advice-card.md`:
  - thẻ khuyến nghị ba khung;
  - bộ chọn khung `Sáng · Chiều · Tối` (khung chưa tới bị khoá);
  - sáu phần, mỗi phần có dòng lời khuyên và khối "Vì sao" kèm số liệu;
  - khối kê bài (loại, thời lượng, `Nhịp 128–140` hoặc `Gắng sức 3–4/10`, Strain mục tiêu);
  - dải an toàn `Đã điều chỉnh theo hồ sơ: đầu gối phải`;
  - bản lùi khi chưa có dữ liệu đêm qua;
  - cảnh báo chủ động ở đầu thẻ;
  - nhãn nguồn (`Viết theo luật` / `Viết bởi trợ lý`).
- Create: `docs/design/evening-summary.md` (tổng kết ngày).
- Create: `docs/design/safety-profile.md` (mục "Giới hạn khi tập" trong thẻ Hồ sơ sức khoẻ ở `/toi`: thuốc ảnh hưởng nhịp tim,
  bệnh nền, chấn thương theo vùng kèm ghi chú, thai kỳ; câu thông báo dữ liệu này chỉ dùng để điều chỉnh khuyến nghị).
- Create: `docs/design/habit-impact.md`:
  - danh sách thói quen, mỗi dòng có `Có 7 lần · Không 21 lần`;
  - ba trạng thái: `3/5 lần` kèm thanh tiến độ, `Chưa thấy liên quan rõ`, rõ kèm Δ và câu "liên quan tới";
  - trạng thái trống khi chưa có nhật ký.
- Create: `docs/design/weekly-summary.md` (thẻ trong app và mẫu tin Telegram dạng chữ thường, cùng số và định dạng).
- Create: `plans/261215-1908-151-157-e8-recommendations-habit-impact/design/*.html` (mockup tĩnh) và `design/*.png` (ảnh
  402×874 và 430×932, `deviceScaleFactor: 2`).
- Modify: `docs/design/today-screen.md`, `docs/design/journal-screen.md` (vị trí thẻ mới).

## Yêu cầu
- Ví dụ dùng số tiếng Việt thật lấy từ DB `kinetiq` của admin (vd. `Hồi phục 72%`, `HRV 58 ms`, `Ngủ 7g12p`, `Strain 12,4`, `8.432 bước`).
- Đạt tiêu chí chung của backlog:
  - không cuộn ngang ở 402×874 và 430×932;
  - vùng chạm ≥ 44 pt;
  - tương phản chữ ≥ 4,5:1, chữ lớn và nét biểu đồ ≥ 3:1;
  - màu không là tín hiệu duy nhất;
  - tôn trọng `prefers-reduced-motion`.
- Mọi câu tác động thói quen dùng "liên quan tới", không dùng "gây ra".
- Không có số calo ở bất cứ chỗ nào.

## Steps
1. Viết checklist duyệt thiết kế, đóng vai test case:
   - mỗi phần có chỗ cho lý do kèm số liệu;
   - có trạng thái `3/5 lần`;
   - tin Telegram cùng số với thẻ.
2. Viết md và mockup HTML, chụp ảnh bằng Playwright, chạy `docs/design/contrast-check.mjs` cho cặp màu mới.
3. Commit.

## Kịch bản manual test
| Mã | Ca |
|---|---|
| MT-E8-DS-01 | Mockup sáu phần ở 402×874 không cuộn ngang |
| MT-E8-DS-02 | Mockup thẻ thói quen trạng thái `3/5 lần` |
| MT-E8-DS-03 | Báo cáo tương phản cho cặp màu mới đạt ngưỡng |
