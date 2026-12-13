---
phase: 4
title: "API số đo tự nhập"
status: completed
priority: P1
effort: "4h"
dependencies: [1, 2]
---

# Phase 4: API số đo tự nhập

## Goal
Người dùng đọc, thêm hay sửa, và xoá lần khám của chính mình. Thay đổi có cân nặng thì xếp job tính lại điểm trong cùng giao dịch.

## Files to Create / Modify
Làm theo mẫu `lab-results.*`.

- Create: `apps/api/src/me/body-measurements.controller.ts`, `.service.ts` và `body-measurements-body.pipe.ts`, kèm test.
- Modify: `apps/api/src/me/me.module.ts`.
- Modify: `apps/api/src/me/profile.service.ts`. Bỏ `weightKg` khỏi `DEFAULT_PROFILE`, `columns` và `SCORE_INPUT_FIELDS`. Đưa `recentVietnamDays` và phần xếp job vào chỗ dùng chung.
- Modify: `apps/api/src/scripts/isolation-rules.ts` và `isolation-fixtures.ts` để phân loại route mới.

## Route
| Method | Đường dẫn | Ý nghĩa |
|---|---|---|
| `GET` | `/api/me/body-measurements` | Các lần khám `manual`, mới nhất trước |
| `PUT` | `/api/me/body-measurements/:date` | Thêm hoặc thay lần khám ngày `:date` (YYYY-MM-DD). Thân gồm các chỉ số; `null` hoặc bỏ trống là không có |
| `DELETE` | `/api/me/body-measurements/:date` | Xoá lần khám ngày đó; không có thì 404 |

Đổi ngày đo của một lần khám là xoá ngày cũ rồi `PUT` ngày mới. Giao diện làm hai bước này liền nhau.

## Tasks & Steps
1. Pipe kiểm tra theo `UpsertBodyMeasurementRequestSchema`. Lỗi trả 400 `VALIDATION_FAILED` cùng `details` theo trường.
2. Service ghi qua `UserContextService` (RLS), cố định `source = 'manual'` và `raw_payload_id = null`.
3. Khi cân nặng trước hoặc sau thay đổi khác nhau (thêm, sửa hay xoá) thì xếp `recompute-scores` cho 28 ngày gần nhất trước khi commit. Xếp job lỗi thì rollback và trả 503 với câu giống hồ sơ.
4. Test controller và service gồm: tự nhập không được ghi đè dòng Garmin cùng ngày, user khác không thấy dòng của mình, và ngày trong tương lai trả 400.

## Verification
- `pnpm --filter @kinetiq/api test -- body-measurements profile`.
- `pnpm --filter @kinetiq/api isolation-check` (hoặc script tương đương trong `package.json`).
