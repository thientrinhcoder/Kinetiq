---
phase: 2
title: "Trang /quan-tri"
status: completed
priority: P0
effort: "1 agent"
dependencies: [1]
---

# Phase 2: Trang /quan-tri

## Luồng `fe-admin` (FE): #28

Sở hữu: `apps/web/**` trừ `apps/web/src/components/admin/**` (chỉ dùng, sửa nhỏ nếu cần ghi rõ),
`styles/tokens.css`, `styles/motion.css`.

- [x] Client admin trên lớp API sẵn có của web: `listMembers`, `createMember`, ánh xạ lỗi hợp đồng
      sang lời tiếng Việt; chế độ `mock` (`NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock`) có quy tắc như API
      (member nhận `FORBIDDEN`, email trùng `EMAIL_TAKEN`).
- [x] Trang `/quan-tri` nối thành phần #26: danh sách và form; tạo xong thêm người vào danh sách,
      xoá form, hiện thông báo thành công.
- [x] `member` vào `/quan-tri` thấy `AdminForbidden`, không gọi `GET /api/admin/users`; chưa đăng nhập
      thì chuyển `/dang-nhap?tiep=/quan-tri`; `mustChangePassword` thì về `/doi-mat-khau`.
- [x] Liên kết "Quản trị gia đình" trong `/toi`, chỉ Admin thấy.
- [x] Test case `it.todo` tiếng Việt.
- [x] Viết `manual-tests/28-fe-admin-page.md` (mã `MT-28-NN`, khung 402×874 và 430×932): Admin vào
      qua `/toi`; tạo thành công; email trùng; mật khẩu yếu; mất mạng khi gửi; member vào thấy trang
      không có quyền và không có liên kết ở `/toi`; chưa đăng nhập bị chuyển; người mới đăng nhập bị
      buộc đổi mật khẩu; không có lối đăng ký trên `/dang-nhap`.
- [x] Tự chạy với api 4331 + web 4431 (database `kinetiq_f13_fe_admin`). (Thay bằng lượt QA của phase 4 ở chế độ api thật.)

## Verification

Merge `fe-admin` vào `feat/f1.3-admin-accounts`; bốn lệnh xanh; đăng nhập Admin seed, tạo một thành
viên qua trình duyệt.
