---
phase: 4
title: "Manual test và evidence"
status: completed
priority: P0
effort: "2 luồng QA song song"
dependencies: [3]
---

# Phase 4: Manual test và evidence

Hai agent QA chạy kịch bản trên HEAD tách rời của `feat/e4-today` sau đợt 3, mỗi agent một database và
dải cổng riêng. Không sửa code sản phẩm; lỗi tìm thấy ghi vào `reports/qa-*-report.md` với mã ca, bước
tái hiện, evidence. Phiên điều phối giao sửa cho luồng sở hữu tệp, rồi QA chạy lại ca lỗi.

## `qa-api`

`manual-tests/72-today-api.md`, `73-recommendation-rules.md`, `weight-profile.md`. Database
`kinetiq_e4_qa`, API 4851. Evidence `evidence/72/`, `evidence/73/`, `evidence/weight/`: JSON
request/response (header cookie đã che), `.txt` SQL và log, `evidence/72/p95.txt` (500 request,
p50/p95/p99, cấu hình máy), `evidence/72/explain-*.txt`. Tổng hợp `evidence/results-api.md`.

- [x] Chạy đủ ca, tổng hợp

## `qa-ui`

`manual-tests/75-*.md` (không có bộ chọn cho `member`, người chưa có gia đình, Admin),
`76-today-design.md`, `77-date-and-rings.md`, `78-recommendation-metrics-activities.md`. Database
`kinetiq_e4_qaui`, API 4852, web 4853. Playwright Chromium, ảnh `MT-<story>-NN-<402x874|430x932>.png`;
kiểm không cuộn ngang, không bị Dynamic Island che, vùng chạm ≥ 44×44, `prefers-reduced-motion`, nhãn
trình đọc màn hình của vòng điểm; đo màn đầu (vị trí đáy đầu thẻ khuyến nghị so với đỉnh thanh điều
hướng) lưu `.json`; LCP lưu `evidence/78/lcp-qa.json`. Tổng hợp `evidence/results-ui.md`.

- [x] Chạy đủ ca, tổng hợp

## Đóng plan

- [x] Bốn lệnh kiểm tra xanh trên `feat/e4-today`
- [x] `evidence/results.md` tổng hợp AC từng story: đạt hay không, đường dẫn evidence
- [x] Đồng bộ checkbox mọi phase, `status: completed`
