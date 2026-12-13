---
phase: 5
title: "Manual test và evidence"
status: in-progress
priority: P1
effort: "2 luồng QA song song"
dependencies: [4]
---

# Phase 5: Manual test và evidence

Hai agent `tester` chạy kịch bản trên HEAD tách rời của `feat/e5-metrics`, mỗi agent một database và
dải cổng riêng. Không sửa code sản phẩm; lỗi ghi vào `reports/qa-*-report.md` với mã ca, bước tái hiện,
evidence. Điều phối giao sửa cho luồng sở hữu tệp, rồi QA chạy lại ca lỗi.

## `qa-api`

`manual-tests/81-*`, `82-*`, `83-*`, `95-*`, `223-*`, `224-*`, `225-*`, `226-*`, `231-*`, `232-*`,
`233-*`, các quyết định PO kiểm được bằng dữ liệu (#89 không có toạ độ trong database và phản hồi).
Database `kinetiq_e5_qa`, API 4953, `garmin-fake`. Evidence `evidence/<story>/MT-<story>-NN.json`
(method, URL, header đã che cookie, body gửi, status, body nhận), `.txt` cho SQL, log, demo công thức.
Tổng hợp `evidence/results-api.md`.

- [ ] Chạy đủ ca, tổng hợp (đã chạy và tổng hợp phần được phép; ca chế độ API chưa chạy, để sau E5)

## `qa-ui`

`manual-tests/84-*`, `86-*`, `87-*`, `90-*`, `91-*`, `92-*`, `96-*`, `97-*`, `99-*` đến `102-*`, `104-*`,
`106-*`, `107-*`, `227-*`, `228-*`, `234-*`, `235-*`. Database `kinetiq_e5_qaui`, API 4954, web 4955,
chế độ `api`. Playwright Chromium theo cách chụp của E4 (isMobile, hasTouch, `vi-VN`,
`Asia/Ho_Chi_Minh`, giờ cố định, safe-area). Ảnh `evidence/<story>/MT-<story>-NN-<402x874|430x932>.png`;
kiểm không cuộn ngang, không bị Dynamic Island che, vùng chạm ≥ 44×44, `prefers-reduced-motion`, nhãn
trình đọc màn hình, định dạng tiếng Việt, mạng không có request chứa toạ độ. Tổng hợp
`evidence/results-ui.md`.

- [ ] Chạy đủ ca, tổng hợp (đã chạy và tổng hợp phần được phép; ca chế độ API chưa chạy, để sau E5)

## Kết thúc

- [ ] `evidence/results.md`: bảng 36 story, AC, ca, kết quả, đường dẫn evidence; ca để chủ dự án tự làm
      (#87 Garmin Connect, #108 iPhone thật)
- [ ] Sync-back plan, báo cáo PM, đề xuất bình luận và đóng issue (chờ chủ dự án cho phép)
