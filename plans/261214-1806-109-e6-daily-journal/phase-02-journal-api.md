---
phase: 2
title: "API danh mục và nhật ký ngày"
status: completed
priority: P1
effort: "1,5 ngày"
dependencies: [1]
---

# Phase 2: API danh mục và nhật ký ngày (#113, #280)

## Goal
Route dưới `/api/me/journal`, ghi qua `UserContextService` (RLS), làm theo mẫu `body-measurements.*`.

## Files (chỉ phase này được sửa)
- Create: `apps/api/src/me/journal-items.controller.ts`, `journal-items.service.ts`, `journal-days.controller.ts`, `journal-days.service.ts`,
  `journal-body.pipe.ts`, `journal-prompt.ts` (hàm thuần tính lời nhắc), mỗi file có `*.test.ts`.
- Modify: `apps/api/src/me/me.module.ts`, `apps/api/src/me/notification-prefs*` nếu đã có service đọc `notification_prefs` (nếu chưa thì để `journal-days.service.ts` đọc/ghi).
- Modify: `apps/api/src/scripts/isolation-rules.ts`, `isolation-fixtures.ts`.

## Route
| Method | Đường dẫn | Ý nghĩa |
|---|---|---|
| GET | `/me/journal/items` | Gọi `ensureJournalPresets` rồi trả mục chưa lưu trữ theo `sort_order` |
| POST | `/me/journal/items` | Thêm mục riêng; quá 60 mục trả 409 |
| PATCH | `/me/journal/items/:id` | Đổi tên (mục riêng), nhóm/kiểu chỉ khi chưa có entry, liều, đơn vị, bật/tắt, riêng tư |
| PUT | `/me/journal/items/order` | Sắp xếp lại theo danh sách id |
| DELETE | `/me/journal/items/:id` | Lưu trữ mục riêng; mục có sẵn trả 409 |
| GET | `/me/journal/settings`, PUT cùng đường | `reminderTime`, `autoPrompt` |
| GET | `/me/journal/days?from&to` | Lịch sử (tối đa 62 ngày), ngày không có dòng trả `empty` |
| GET | `/me/journal/days/:date` | Một ngày |
| PUT | `/me/journal/days/:date` | Ghi cả ngày trong một giao dịch (xoá entry cũ, ghi mới, `status = filled`) |
| POST | `/me/journal/days/:date/skip` | Bỏ qua; ngày đã điền trả 409 |
| GET | `/me/journal/days/:date/suggestion` | Entry của ngày gần nhất trước `:date` đã điền, chỉ giữ mục đang bật; không có trả 404 |
| GET | `/me/journal/prompt` | Lời nhắc theo giờ server (Asia/Ho_Chi_Minh), quy tắc plan.md mục 6–7 |

## Quy tắc kiểm tra
- Ngày trong tương lai (theo quy tắc ngày nhật ký) hoặc lùi quá 60 ngày: 400 `VALIDATION_FAILED`, câu tiếng Việt.
- Entry khớp kiểu mục: `check` không có giá trị; `dose` có thể có `amount`/`unit` (bỏ trống thì lấy mặc định); `quantity` bắt buộc `amount`; `scale` bắt buộc `value`; `note` bắt buộc `text`. Mục đã lưu trữ hoặc của người khác: 400.
- Khi trạng thái mục `sick` của ngày trong 28 ngày gần nhất đổi (ghi, bỏ qua, sửa): xếp `recompute-scores` qua `RecomputeScoresQueueService` trong cùng giao dịch; lỗi xếp job thì rollback, trả 503.

## Test case trước (it.todo + manual)
- `journal-prompt.test.ts`: 22:10 hôm nay trống → evening hôm nay; 01:30 → evening hôm qua; 07:00 hôm qua trống → backfill hôm qua; 07:00 hôm qua skipped → null; `autoPrompt` tắt → null; giờ nhắc 21:30 → 21:31 evening.
- Service: một request ghi đủ ngày; ghi lại thay hết entry cũ; skip ngày đã điền 409; suggestion chép liều; sửa liều mặc định không đổi entry cũ.
- Manual (phase 6 chạy): MT-E6-API-01 … 14 theo bảng route.

## Verification
- `pnpm --filter @kinetiq/api test typecheck lint`, `pnpm --filter @kinetiq/api isolation:check` trên DB thử.

## Trạng thái hiện thực (14/12/2026)
- [x] Route, quy tắc kiểm tra và tính lại điểm khi đổi mục Ốm (nhánh `feat/e6-journal-api`).
- [x] Test case trước: `it.todo` và unit test thuần trong `apps/api/src/me/journal-*.test.ts`.
- [x] `isolation:check` trên DB thử `kinetiq_e6_journal`: 233/233 đạt.
- Báo cáo: [fullstack-dev-261214-e6-phase-02](../reports/fullstack-dev-261214-e6-phase-02.md).
