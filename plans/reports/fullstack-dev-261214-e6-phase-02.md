# Báo cáo: API danh mục và nhật ký ngày

Ngày 14/12/2026, nhánh `feat/e6-journal-api` (tách từ `0854b46` của `feat/e6-daily-journal`). Trạng thái: xong, còn
vài điểm cần PO hoặc phase sau xử lý (cuối báo cáo).

## Đã làm

- `apps/api/src/me/journal-items.controller.ts`, `journal-items.service.ts`: danh mục mục nhật ký.
- `apps/api/src/me/journal-days.controller.ts`, `journal-days.service.ts`: ngày nhật ký, cài đặt nhắc, lời nhắc.
- `apps/api/src/me/journal-body.pipe.ts`: kiểm thân, tham số, query; câu lỗi tiếng Việt.
- `apps/api/src/me/journal-prompt.ts`: hàm thuần cho ngày nhật ký (mốc 04:00), khoảng ngày ghi được và lời nhắc.
- `apps/api/src/me/me.module.ts`: đăng ký hai controller, hai service.
- `apps/api/src/scripts/isolation-rules.ts`, `isolation-fixtures.ts`: 13 quy tắc mới; B có mục riêng, ngày đã ghi
  và ghi chú mang dấu lượt chạy ở ngày `2026-12-06` (trùng ngày lần khám tự nhập để dùng lại target
  `bodyMeasurementDate`), giờ nhắc `21:47`.
- Test: `journal-prompt.test.ts` (12), `journal-body.pipe.test.ts` (6), `journal-items.service.test.ts` (10 + 5 todo),
  `journal-days.service.test.ts` (12 + 6 todo), hai file controller chỉ có `it.todo`.

Không có service đọc `notification_prefs` sẵn trong `apps/api`, nên `JournalDaysService` đọc và ghi hai cột nhật ký.

## Route cho FE

Mọi route cần phiên, chỉ chạm dữ liệu của người gọi, bị chặn khi đang dùng mật khẩu tạm (403
`PASSWORD_CHANGE_REQUIRED`). Lỗi theo `ApiErrorSchema`: `{ error: { code, message, details?: [{ path, message }] } }`.
Kiểu lấy từ `@kinetiq/contracts`.

| Method, đường dẫn | Thân gửi | Trả về | Lỗi |
|---|---|---|---|
| `GET /api/me/journal/items` | | 200 `JournalItemListResponse` `{ items }`, chỉ mục chưa lưu trữ, theo `sortOrder`. Lần đầu tạo 21 mục có sẵn | |
| `POST /api/me/journal/items` | `CreateJournalItemRequest` | 201 `JournalItem` (`key: null`, nằm cuối danh mục, `enabled` mặc định `true`) | 400; 409 `CONFLICT` khi đủ 60 mục (tính cả mục đã lưu trữ và mục có sẵn) |
| `PATCH /api/me/journal/items/:id` | `UpdateJournalItemRequest` (ít nhất một trường) | 200 `JournalItem` | 404 mục không có, đã lưu trữ hoặc của người khác; 400 đổi tên mục có sẵn, đổi nhóm/kiểu mục có sẵn, liều/đơn vị không khớp kiểu sau khi gộp; 409 `CONFLICT` đổi nhóm/kiểu mục riêng đã có entry |
| `PUT /api/me/journal/items/order` | `ReorderJournalItemsRequest` `{ ids }` | 200 `JournalItemListResponse` theo thứ tự mới | 400 khi `ids` không đúng bằng tập mục chưa lưu trữ |
| `DELETE /api/me/journal/items/:id` | | 204, mục riêng được lưu trữ | 409 `CONFLICT` mục có sẵn; 404 |
| `GET /api/me/journal/settings` | | 200 `JournalSettings` `{ reminderTime: "HH:MM", autoPrompt }`; chưa có dòng thì `{ "22:00", true }` | |
| `PUT /api/me/journal/settings` | `PutJournalSettingsRequest` (đủ hai trường) | 200 `JournalSettings` | 400 |
| `GET /api/me/journal/prompt` | | 200 `JournalPrompt`: `{ kind: "evening" \| "backfill", date }` hoặc đúng JSON `null` | |
| `GET /api/me/journal/days?from&to` | | 200 `JournalDayListResponse` `{ days }`, mỗi ngày một phần tử tăng dần, ngày chưa có dòng là `empty` | 400 thiếu ngày, `from > to`, quá 62 ngày |
| `GET /api/me/journal/days/:date` | | 200 `JournalDay` (`empty` nếu chưa có) | 400 ngày sai dạng |
| `PUT /api/me/journal/days/:date` | `PutJournalDayRequest` `{ entries }` | 200 `JournalDay` đã lưu, `status: "filled"`, entry theo `itemId` | 400 ngày ngoài khoảng ghi, mục đã lưu trữ hay của người khác, entry không khớp kiểu (`details[].path` là `entries.N`, câu có "Mục thứ N+1: "); 503 `SERVICE_UNAVAILABLE` khi đổi mục Ốm mà chưa xếp được job tính lại (không có gì được lưu) |
| `POST /api/me/journal/days/:date/skip` | không có thân | 200 `JournalDay` `status: "skipped"`; gọi lại vẫn 200 | 409 `CONFLICT` ngày đã điền; 400 ngày ngoài khoảng ghi |
| `GET /api/me/journal/days/:date/suggestion` | | 200 `JournalDay` của ngày gần nhất trước `:date` đã điền (`date` là ngày nguồn, để hiện "Dùng lại như ngày dd/mm"), chỉ mục đang bật và chưa lưu trữ, liều đúng như đã ghi | 404 chưa có ngày đã điền |

Ghi chú hành vi:
- Ngày nhật ký hiện tại là hôm nay giờ Việt Nam, hoặc hôm qua khi chưa tới 04:00. Ghi và bỏ qua nhận ngày từ 60 ngày
  trước ngày đó tới chính ngày đó. Đọc thì nhận mọi ngày hợp lệ.
- Entry `dose`: bỏ trống `amount` hoặc `unit` thì lấy mặc định của mục tại lúc lưu; sửa liều mặc định sau đó không đổi
  entry cũ. `quantity` bắt buộc `amount`, đơn vị mặc định của mục. `check` chỉ gửi `itemId`. `scale` chỉ `value`, `note`
  chỉ `text`. Mục đang tắt vẫn ghi được (để sửa ngày cũ).
- Lời nhắc: tắt tự hiện thì `null`; 00:00–03:59 `evening` cho hôm qua nếu hôm qua `empty`; từ giờ nhắc tới 23:59
  `evening` cho hôm nay nếu hôm nay `empty`; còn lại `backfill` cho hôm qua nếu hôm qua `empty`. Giờ nhắc trước 04:00
  thì ban ngày chỉ có `backfill`.
- PATCH đổi mục riêng sang kiểu không có liều thì liều và đơn vị cũ tự bỏ; sang `dose`/`quantity` thì phải gửi `unit`.
- Đổi trạng thái mục `sick` của một ngày trong 28 ngày gần nhất (theo ngày lịch) xếp `recompute-scores` (run prefix
  `journal`) từ ngày đó tới hôm nay, ít nhất 28 ngày, trong cùng giao dịch.

## Lệnh và kết quả

| Lệnh | Kết quả |
|---|---|
| `pnpm install`, build `contracts`, `db`, `scoring`, `sources`, `worker` | đạt |
| `pnpm --filter @kinetiq/api test` | đạt: 26 file, 257 qua, 892 todo |
| `pnpm --filter @kinetiq/api typecheck`, `lint` | đạt |
| `pnpm --filter @kinetiq/api isolation:check` trên `kinetiq_e6_journal` | đạt: 100 route, 233 lượt, 0 trượt, 0 chưa phân loại (RLS ba bảng nhật ký: A thấy 0 dòng của B) |
| `pnpm --filter @kinetiq/api seed:admin` trên DB thử | tạo admin trong `kinetiq_e6_journal` để smoke |
| `pnpm --filter @kinetiq/worker queue:migrate` trên DB thử | cài schema `pgboss` v48 và các hàng đợi (DB thử chưa có) |
| Smoke API cổng 4123 trên DB thử (cookie đã xoá, tiến trình đã dừng) | xem dưới |

Smoke (đúng như mong đợi): danh mục 21 mục; PATCH Kẽm 25 mg 200, đổi tên mục có sẵn 400; PUT ngày có Ốm khi chưa cài
pg-boss trả 503 và ngày vẫn trống (rollback đúng); sau khi cài pg-boss PUT 200 và có 2 job `recompute-scores` (thêm rồi
bỏ Ốm); `scale` thiếu `value` 400 "Mục thứ 1: …"; ngày mai 400; skip ngày đã điền 409; suggestion giữ 30 mg đã ghi dù
mặc định đã đổi thành 25 mg, bỏ mục đang tắt; ghi lại ngày thay hết entry cũ; DELETE `sick` 409; POST mục riêng 201
`sortOrder` 21; settings PUT/GET; prompt trả `null` thật (JSON) khi tắt tự hiện. DB thật `kinetiq` không bị chạm.

## Commit

- `95c2ba2` feat(api): add daily journal routes for items, days, settings and prompt
- `0bcda38` test(api): cover the journal routes in the isolation check
- commit báo cáo này và trạng thái phase: xem SHA cuối trong phản hồi bàn giao.

## Quyết định khi hiện thực

- Mục có sẵn không đổi được nhóm hay kiểu (400), không chỉ tên: khoá `key` như `sick`, `coffee` mang nghĩa cố định cho
  điểm và phân tích §10.7. Mục riêng đổi được khi chưa có entry.
- `PUT /items/order` đòi đủ đúng tập mục chưa lưu trữ, tránh trùng `sortOrder`.
- `GET /prompt` ghi thân bằng `res.json` vì Nest gửi thân rỗng khi handler trả `null`.
- Giới hạn 60 mục khoá bằng `pg_advisory_xact_lock` theo người dùng để hai lần thêm cùng lúc không cùng lọt.

## Câu hỏi còn mở

- (Đã đóng, xem phần bổ sung) mã `CONFLICT` và target `journalItem`.
- Các route nhật ký chưa có trong `openapi-document.ts` (giống `body-measurements`).

## Bổ sung sau khi gộp (14/12/2026)

Đóng hai điểm mở; khoá nhóm/kiểu của mục có sẵn được PO chấp nhận (khoá `key` dùng cho điểm và phân tích).

- `ERROR_CODES` có thêm `CONFLICT` (`packages/contracts/src/errors.ts`, kèm test). Mọi 409 của nhật ký trả
  `code: "CONFLICT"`. Bộ lọc lỗi API thêm câu mặc định và ánh xạ 409 không mã sang `CONFLICT`; 409 của đồng bộ giữ
  `SOURCE_NOT_CONNECTED`, 409 của Better Auth (`EMAIL_TAKEN`) không đổi. Web không đổi, `typecheck` của web vẫn đạt.
- `isolation-check.ts` có target `journalItem`: PATCH và DELETE `/api/me/journal/items/:id` dùng mã mục riêng thật của
  B. PATCH gửi thêm một thân hợp lệ để đi tới bước tìm mục: nhận 404. DELETE nhận 404.

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @kinetiq/contracts test`, `typecheck`, `lint` | đạt: 83 qua, 284 todo |
| `pnpm --filter @kinetiq/api test`, `typecheck`, `lint` | đạt: 257 qua, 892 todo |
| `pnpm --filter @kinetiq/web typecheck` (chỉ kiểm, không sửa) | đạt |
| `isolation:check` trên `kinetiq_e6_journal` | đạt: 100 route, 235 lượt, 0 trượt |

Commit: `cadf513` feat(contracts): add the CONFLICT error code for state conflicts; `5fe20d4` test(api): attack journal
item routes with the owner's real item id; commit báo cáo này là SHA cuối trong phản hồi bàn giao.
