---
title: "F1.3 Admin tạo tài khoản: tích hợp và QA"
date: 2026-12-08
summary: "Tích hợp F1.3 với main, sửa lỗi isolation check của F1.1 do route bị tắt, và hoàn tất QA trên Postgres."
---

# F1.3 Admin tạo tài khoản: tích hợp và QA

## What happened
- Ba story F1.3 (#26 DS, #27 BE, #28 FE, đều P0, thuộc feature #25) đã được code ở phiên trước trên `feat/f1.3-admin-accounts`, cắt từ `feat/f1.2-auth` trước khi F1.1 và CI vào main. Phiên đó dừng trước QA.
- Phiên này merge `origin/main` vào nhánh (`abe9258`, không xung đột), rồi khai báo GET/POST `/api/admin/users` trong ROUTE_RULES (`df3d0b7`).
- Lỗi tích hợp: F1.3 tắt 11 đường ghi của plugin admin Better Auth bằng `disabledPaths`. `isolation:check` của F1.1 vẫn tạo fixture qua `/api/auth/admin/create-user` và kỳ vọng các đường đã tắt trả 401/403, nhưng nhận `404`.
- Sửa ở `4d982c0`: fixture chuyển sang `POST /api/admin/users` kèm đổi mật khẩu tạm; thêm loại `disabled` đòi đúng 404. Kết quả: 131/131 đạt trên 61 route.
- QA song song hai agent trên Postgres thật. API: 15/15 Đạt. Một kịch bản (MT-27-11) mô tả sai shape của `/api/me`, đã sửa kịch bản. UI: 13 ca × 2 khung (402×874, 430×932) và trang thử #26 đều Đạt. Evidence: `plans/261207-2220-25-f1-3-admin-create-account/evidence/`, plan commit `560dbfb`.

## Decision
- Tắt đường ghi của plugin thay vì giữ nguyên và chặn ở middleware: admin chỉ tạo tài khoản qua endpoint của F1.3.
- Không nới lỏng isolation check. Thêm trạng thái `disabled` riêng, chỉ đạt khi trả đúng 404. Nới thành "401/403 hoặc 404" sẽ che lỗi thật khi route bị mở lại.

## Lesson
- Khi một feature tắt route, công cụ kiểm của feature khác vẫn liệt kê route đó từ router và chấm sai. Mỗi lần thêm `disabledPaths`, phải rà các công cụ kiểm (isolation, route manifest) xem còn gọi route đã tắt không.
- Phân loại route cần trạng thái "đã tắt" tường minh. Đừng dùng chung 401/403 cho cả "bị chặn" lẫn "không tồn tại".

## Limits
- Chưa kiểm trên iPhone thật. Dynamic Island chỉ kiểm tĩnh qua ảnh chụp và CSS.
- axe chỉ phủ rule color-contrast, chưa phải kiểm accessibility đầy đủ.

## Next steps
- Chưa push, chưa mở PR. Người mở PR và người review chưa được gán trong phiên này; cần chốt trước khi push.
- Trước PR: chạy lại `isolation:check` và bộ test trên Postgres từ nhánh sạch sau merge.
- Trước khi coi F1.3 xong: kiểm trên một iPhone thật ở hai khung đã nêu, và bổ sung axe cho các rule ngoài color-contrast.

> Historical work record — not durable authority. Prefer docs/specs/ADRs for current decisions.
