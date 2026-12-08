---
phase: 5
title: "Manual test, evidence, chạy key thật"
status: completed
priority: P0
effort: "2 agent QA"
dependencies: [4]
---

# Phase 5: Manual test, evidence, chạy key thật

## `qa-api`

Worktree ở HEAD tách rời của `feat/e2-garmin-sync`. Database `kinetiq_e2_qa` xoá và tạo lại
(`db:setup`, `migrate`), api 4651, worker, máy chủ giả lập 4659. Chạy kịch bản BE: #32, #33, #34, #37,
#38, #39, #40, #41, #43, #44, #45, #46, #49. Evidence `evidence/<story>/MT-<story>-NN.json|.txt`.

**Chạy key thật** (yêu cầu của chủ dự án 08/12/2026): database `kinetiq_e2_real` trên
`kinetiq-postgres` (Docker local). Lệnh `sources:connect-from-env` với `GARMIN_PERSONAL_API_KEY_OWNER`
nạp từ `tools/garmin-spike/.env` của checkout chính bằng `set -a; source …` trong cùng lệnh, không in.
Chạy: kiểm tra kết nối, nạp lịch sử 28 ngày, một lần `POST /api/sync`. Evidence
`evidence/real-key/`: phản hồi API (đã che), số dòng mỗi bảng, `sync_runs`, xác nhận cột
`encrypted_key` không chứa bản rõ. Không chép số đo sức khoẻ vào evidence ngoài số đếm dòng và ngày.

## `qa-ui`

Worktree riêng, `kinetiq_e2_qaui`, api 4652, web 4653. Chạy kịch bản #31, #35, #48, #50 bằng Playwright
(Chromium có sẵn), ảnh 402×874 và 430×932 ở `evidence/<story>/MT-<story>-NN-<kích thước>.png`, kiểm tra
không cuộn ngang, vùng chạm ≥ 44×44, nhãn trình đọc màn hình.

## Chung

Quét evidence không còn key, token, cookie, mật khẩu, `KINETIQ_ENCRYPTION_KEY`. Viết
`evidence/results.md`: bảng `Mã ca | Tên | Kết quả | Ghi chú`, tổng Đạt/Không đạt, môi trường, chỗ kịch
bản lệch thực tế. Dừng đúng tiến trình đã khởi động. Không sửa code; lỗi giao lại phiên điều phối.

- [x] qa-api, chạy key thật
- [x] qa-ui
- [x] results.md, đối chiếu AC 18 story
