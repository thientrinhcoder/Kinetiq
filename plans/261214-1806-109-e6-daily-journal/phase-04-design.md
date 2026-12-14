---
phase: 4
title: "Thiết kế màn nhật ký"
status: completed
priority: P1
effort: "1 ngày"
dependencies: [1]
---

# Phase 4: Thiết kế (#112, #279)

## Goal
Đặc tả dựng được ngay cho ba bề mặt, đúng `docs/design-guidelines.md` và tiêu chí chung DS/FE (402×874, vùng chạm ≥ 44, tương phản, nền tối).

## Files (chỉ phase này được sửa)
- Create: `docs/design/journal-screen.md` (đặc tả), `plans/261214-1806-109-e6-daily-journal/design/` (mockup HTML tĩnh + ảnh PNG 402×874).
- Modify: `docs/design-guidelines.md` (mục ví dụ "Nhật ký" ~dòng 445), `docs/design/app-frame.md` nếu thêm lối vào.

## Nội dung đặc tả
1. **`/toi/nhat-ky` Danh mục nhật ký:** ba nhóm có tiêu đề; mỗi dòng: công tắc, tên, liều mặc định (chạm để sửa bằng bottom sheet: số + chọn đơn vị),
   biểu tượng khoá nếu riêng tư; nút "Thêm mục"; sắp xếp bằng nút lên/xuống (không kéo thả, cho dễ dùng một tay); mục riêng có "Lưu trữ".
   Cuối màn: "Giờ nhắc nhật ký" (chọn giờ) và công tắc "Tự hiện nhật ký buổi tối".
2. **Form nhật ký** (bottom sheet khi tự hiện, trang `/nhat-ky` khi mở bằng tay): tiêu đề "Nhật ký tối nay · 14/12/2026"; nhóm theo thứ tự
   Thực phẩm chức năng, Hành động, Theo dõi thêm; dòng `dose` có chip liều "15 mg" chạm để sửa; `quantity` ô số; `scale` năm nút 1–5; `note` ô chữ;
   nút "Bỏ qua" và "Lưu"; trạng thái đang lưu, lỗi, ngoại tuyến.
3. **Thẻ điền bù:** "Bạn chưa ghi nhật ký ngày 13/12" + ba nút "Điền ngay", "Dùng lại như ngày 12/12", "Bỏ qua ngày này"; không có ngày đã điền thì ẩn nút giữa.
4. **Lịch sử** dưới form ở `/nhat-ky`: 14 ngày gần nhất, mỗi ngày một dòng (ngày, số mục, "Đã bỏ qua"/"Chưa ghi"), chạm để mở ngày đó.
5. Trạng thái rỗng: chỉ có mục mặc định thì form có dòng "Chọn thêm mục cần theo dõi" dẫn tới `/toi/nhat-ky`.

## Test case trước
- Checklist kiểm thiết kế: 8 mục bật vừa một lần cuộn ở 402×874; mọi chữ tiếng Việt thật; định dạng `1.000 mg`, `14/12/2026`, `22:00`.

## Verification
- Ảnh mockup trong `design/` và đặc tả được phase 5 dùng làm nguồn duy nhất.
