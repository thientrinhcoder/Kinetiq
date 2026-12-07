---
phase: 4
title: "Manual test và evidence"
status: completed
priority: P0
effort: "1 agent QA"
dependencies: [3]
---

# Phase 4: Manual test và evidence

## Luồng `qa`

Worktree `.worktrees/qa` ở HEAD tách rời của `feat/f1.1-db-isolation`. Database `kinetiq_f11_qa`
được xoá và tạo lại trước khi chạy (`DROP DATABASE … WITH (FORCE)`, `db:setup`, `migrate`). API cổng
`4551`. Không sửa code; lỗi tìm thấy thì ghi lại, phiên điều phối giao luồng sửa.

1. Chạy lần lượt kịch bản trong `manual-tests/` của 5 story: #13, #14, #15, #16, #17.
2. Lưu evidence ở `evidence/<story>/`: `MT-<story>-NN.json` cho lượt gọi API (method, URL, header đã
   che, body gửi, status, body nhận), `MT-<story>-NN.txt` cho SQL (role đang dùng, câu lệnh, kết
   quả), đầu ra của `spike:rls-pool`, `rls:check`, `isolation:check`.
3. Quét evidence không còn mật khẩu, cookie, bearer, `set-auth-token`, khoá mã hoá.
4. Viết `evidence/results.md`: bảng `Mã ca | Tên | Kết quả | Ghi chú`, tổng Đạt/Không đạt, môi trường,
   mọi chỗ kịch bản lệch với thực tế.
5. Dừng đúng tiến trình API đã khởi động.

## Verification

- Mọi ca có evidence; ca không đạt có mô tả đủ để tái hiện.
- Phiên điều phối đối chiếu AC của 5 issue với `results.md` trước khi đánh dấu xong.
