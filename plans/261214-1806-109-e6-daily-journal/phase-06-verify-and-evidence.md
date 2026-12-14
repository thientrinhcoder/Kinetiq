---
phase: 6
title: "Hợp nhất, manual test, evidence, tài liệu, rà soát"
status: completed
priority: P1
effort: "1 ngày"
dependencies: [2, 3, 5]
---

# Phase 6: Hợp nhất và kiểm thử

## Steps
1. Gộp `feat/e6-journal-api`, `feat/e6-sick-scoring`, `feat/e6-journal-design`, `feat/e6-journal-web` vào `feat/e6-daily-journal`; chạy `pnpm -r typecheck test lint`.
2. Sao lưu DB `kinetiq`, chạy migration 0022 trên DB thật local, khởi động API và web từ worktree này với env của checkout chính.
3. Agent QA API chạy kịch bản bên dưới với tài khoản admin có dữ liệu thật; mỗi ca lưu `evidence/api/MT-E6-API-xx.json`
   gồm `request` (method, path, body; cookie thay bằng `[redacted]`), `response` (status, body), `expected`, `result`.
4. Agent QA UI chạy Playwright ở 402×874, `deviceScaleFactor: 2`, giả giờ bằng `page.clock`; ảnh `evidence/ui/MT-E6-UI-xx.png`.
5. Báo cáo `plans/reports/qa-api-261214-e6-journal-manual-test.md`, `qa-ui-261214-e6-journal-manual-test.md`; rà soát code bằng `code-reviewer`.
6. Đánh dấu plan, cập nhật issue và đóng ticket đã đạt.

## Kịch bản API
| Mã | Ca | Mong đợi |
|---|---|---|
| MT-E6-API-01 | GET items lần đầu | 21 mục có sẵn, 4 mục bật |
| 02 | PATCH Kẽm bật, liều 25 mg | 200, `defaultAmount = 25` |
| 03 | POST mục riêng "Collagen" 5 g | 201 |
| 04 | POST tên 41 ký tự | 400 câu tiếng Việt |
| 05 | DELETE mục có sẵn | 409 |
| 06 | PUT order | thứ tự mới |
| 07 | PUT day hôm nay 8 entry | 200 `filled` |
| 08 | PUT day ngày mai | 400 |
| 09 | PUT `scale` value 6 | 400 |
| 10 | POST skip ngày đã điền | 409 |
| 11 | GET suggestion | entry ngày gần nhất kèm liều |
| 12 | GET prompt | khớp giờ thật, ghi giờ server |
| 13 | PUT có `sick` hôm qua | 200, job recompute được xếp, điểm hôm qua có `cap_journal_sick` sau khi worker chạy |
| 14 | isolation check | không đọc được nhật ký người khác |

## Kịch bản UI
| Mã | Ca |
|---|---|
| MT-E6-UI-01 | `/toi/nhat-ky` danh mục ba nhóm |
| 02 | Sửa liều Kẽm 25 mg trong sheet |
| 03 | Thêm mục riêng |
| 04 | 22:10 mở app → form tự hiện |
| 05 | Ghi 8 mục và lưu, đo thời gian < 30 giây |
| 06 | 07:00 hôm sau chưa ghi → thẻ điền bù ba nút |
| 07 | Dùng lại → form điền sẵn |
| 08 | Bỏ qua → tải lại không hỏi |
| 09 | Lịch sử 14 ngày |
| 10 | Hôm nay sau khi ghi Ốm: trần và lý do hiện ở Hồi phục, Strain mục tiêu |
| 11 | Nền tối và vùng chạm ≥ 44 trên form |
