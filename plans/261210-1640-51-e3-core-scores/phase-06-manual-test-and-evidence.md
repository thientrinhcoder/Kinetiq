---
phase: 6
title: "Manual test và evidence"
status: in-progress
priority: P0
effort: "2 agent QA"
dependencies: [5]
---

# Phase 6: Manual test và evidence

## `qa-api`

Worktree ở HEAD tách rời của `feat/e3-core-scores`. Database `kinetiq_e3_qa` xoá và tạo lại
(`db:setup`, `migrate`, `queue:migrate`), api 4751, worker, máy chủ giả lập 4759. Chạy kịch bản #53/#54,
#55, #58, #61, #63, #64, #66, #67, #68 (đọc báo cáo, chạy lại script trên `kinetiq_e3_real` nếu còn),
hồ sơ, API điểm. Evidence `evidence/<story>/MT-<story>-NN.json|.txt`: API ghi đủ method, URL, header
đã che, body gửi, status, body nhận.

## `qa-ui`

Worktree riêng, `kinetiq_e3_qaui`, api 4752, web 4753. Chạy kịch bản #56, #59, #69 bằng Playwright
(Chromium có sẵn), ảnh `evidence/<story>/MT-<story>-NN-<402x874|430x932>.png`, kiểm tra không cuộn
ngang, vùng chạm ≥ 44×44, nhãn trình đọc màn hình, `prefers-reduced-motion`.

## Chung

Quét evidence không còn key, token, cookie, mật khẩu, `KINETIQ_ENCRYPTION_KEY`. Viết
`evidence/results.md`: bảng `Mã ca | Tên | Kết quả | Ghi chú`, tổng Đạt/Không đạt, môi trường, chỗ kịch
bản lệch thực tế, đối chiếu AC 13 story. Dừng đúng tiến trình đã khởi động. Không sửa code; lỗi giao
lại phiên điều phối.

- [ ] qa-api
- [ ] qa-ui
- [ ] results.md
