---
phase: 4
title: "Manual test và evidence"
status: completed
priority: P0
effort: "2 agent kiểm thử song song"
dependencies: [3]
---

# Phase 4: Manual test và evidence

Chạy trên đầu `feat/f1.3-admin-accounts` sau phase 3, mỗi agent một worktree HEAD tách rời trong
`.worktrees/` của phiên điều phối. Agent kiểm thử không sửa code; lỗi tìm thấy ghi vào báo cáo để
phase 5 sửa. Hai agent dùng hai database và hai bộ cổng riêng nên chạy song song được.

## Agent `qa-api` (worktree `.worktrees/qa-api`, database `kinetiq_f13_qa_api`, api 4341)

- [x] Xoá và tạo lại database (`DROP DATABASE … WITH (FORCE)`, `db:setup`, `migrate`), seed Admin.
- [x] Chạy mọi ca trong `manual-tests/27-be-admin-create-account.md` bằng `curl`, đổi tên database và
      cổng theo luồng này.
- [x] Mỗi ca lưu `evidence/27/MT-27-NN.json` gồm `request` (method, url, header đã che bí mật, body đã
      che mật khẩu) và `response` (status, header liên quan, body); ca SQL lưu `.txt`.
- [x] Báo cáo `evidence/api-results.md`: bảng `Mã ca | Tên | Kết quả | Ghi chú`, tổng Đạt/Không đạt,
      môi trường, chỗ kịch bản lệch thực tế.

## Agent `qa-ui` (worktree `.worktrees/qa-ui`, database `kinetiq_f13_qa_ui`, api 4351, web 4451)

- [x] Chạy mọi ca trong `manual-tests/28-fe-admin-page.md` ở chế độ **api thật** bằng Playwright, khung
      402×874 và 430×932, deviceScaleFactor 2.
- [x] Chụp lại trang thử `/thu-quan-tri` (#26) trên mã đã đồng bộ `main`, kiểm AC #26: không có lối
      đăng ký công khai.
- [x] Ảnh `evidence/28/MT-28-NN-<khung>.png`, `evidence/26/…`; với ca có gọi `/api/admin/users`, lưu
      request/response JSON. Báo cáo `evidence/ui-results.md`.

## Chung

- Quét evidence không còn mật khẩu, cookie, bearer, `set-auth-token`.
- Dừng đúng tiến trình api, web đã khởi động (ghi PID).

## Verification

Mọi ca có kết quả và evidence. Phiên điều phối đối chiếu AC của #26, #27, #28 với hai báo cáo.
