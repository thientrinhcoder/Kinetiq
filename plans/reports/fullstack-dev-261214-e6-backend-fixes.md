# Sửa phía back-end sau rà soát và QA E6 nhật ký

Nhánh `fix/e6-journal-backend`, tách từ `1ed63c2` (`feat/e6-daily-journal`). Không đụng `apps/web`, server đang chạy hay DB
thật `kinetiq`. Kiểm DB trên DB thử `kinetiq_e6_journal`. Không cần migration mới.

## Kết quả

Đã sửa đủ H1, M1, M2 cùng hai ca QA trượt (20 và 22), M4, L1, L2, L3, L6 và hai quyết định PO bổ sung A, B. Quan sát QA về
`targetStrain.min = null` là có chủ ý, nay đã ghi vào Spec.

## Từng lỗi: thay đổi và bằng chứng

| Lỗi | Thay đổi | Bằng chứng |
|---|---|---|
| H1: PUT xoá entry của mục đã lưu trữ | `journal-days.service.ts`: `replaceableEntries` chỉ xoá entry của ngày khi `item_id not in (mục đã lưu trữ của chính người đó)`. Thêm docstring vào `PutJournalDayRequestSchema` | Test service so khớp đúng câu SQL xoá. Smoke trên DB thử: ghi 10/12 với Collagen và Magie 350, lưu trữ Collagen, ghi lại chỉ Magie 300 thì còn `Collagen 10.00` và `Magie 300.00`. Gửi Collagen lên vẫn 400 |
| M1: giờ nhắc | Contracts thêm `JOURNAL_REMINDER`, `isJournalReminderTime`, `JOURNAL_REMINDER_TIME_MESSAGE`. `PutJournalSettingsRequestSchema` giới hạn 18:00–23:30, bước 15 phút. `JournalSettingsSchema` dùng để đọc vẫn nhận mọi `HH:MM`. Pipe trả câu "Giờ nhắc phải từ 18:00 đến 23:30, theo bước 15 phút (ví dụ 21:45)." | Test contracts nhận `18:00`, `21:45`, `23:30`; chặn `05:00`, `17:45`, `23:45`, `22:10`. Test pipe trả 400 đúng câu. Smoke: dòng đã lưu `05:00` vẫn đọc được |
| M2 và QA 20, 22: liều 0,001 gây 500 | `AmountSchema = min(0.01).max(100000).multipleOf(0.01)` (dùng `JOURNAL_LIMITS.amountMin`). Áp cho `defaultAmount` ở POST và PATCH, và `amount` trong entry. Câu lỗi: "…phải từ 0,01 đến 100.000, tối đa hai chữ số thập phân". Pipe gộp các lỗi trùng đường dẫn thành một câu | Test contracts chặn 0,001, 0,004 và 1,234; nhận 0,01, 12,5, 33,33 và 100.000. Test pipe: `entries.0.amount` và `defaultAmount` mỗi chỗ trả đúng một câu 400. OpenAPI có `minimum` 0.01 và `multipleOf` 0.01 |
| M4: nền nhịp nghỉ của Căng thẳng và Năng lượng | `derived-compute.ts` thêm `restingHrBaseline(rows, sickDates)`. `loadDerivedDataset` đọc `readSickDates` trên cùng khoảng `[begin − 28, today]`. Job `recompute-scores` vốn tính lại Căng thẳng rồi xếp `recompute-derived`, nên đổi mục Ốm cũng tính lại `derived_days`. Không tăng phiên bản: `derived_days` dùng chung `ALGO_VERSION` 1.8.0, bản này chưa phát hành | Test: không có nhật ký thì Căng thẳng y hệt cách lọc cũ. Bỏ 9 đêm ốm thì nền giảm và Căng thẳng tăng. Smoke DB: 13 ngày nhịp nghỉ, ghi Ốm 11–13/12 thì còn 10 ngày, các ngày 70 bpm bị bỏ |
| L1: skip đua với PUT | `skip` chỉ còn một câu `insert … on conflict do update set status='skipped' where status <> 'filled' returning`. Không trả dòng nào thì 409 | Test service kiểm `setWhere` và không còn select trước. Smoke: PUT giữ giao dịch thì skip chờ khoá, PUT commit xong skip nhận 409. DB vẫn là `filled` |
| L2: đổi kiểu mục đua với PUT | `select` mục trong PUT thêm `.for("share")` | Test kiểm khoá `share`. Smoke: PATCH `kind` chờ PUT commit, sau đó nhận 409 vì mục đã có entry |
| L3: ngày ốm cũ hơn 28 ngày | Bỏ ngưỡng 28 ngày. Mọi lần đổi mục Ốm (trong cửa sổ ghi 60 ngày) xếp tính lại từ D tới hôm nay, ít nhất 28 ngày, qua `recomputeDayCount` | Test: bỏ Ốm ngày 01/11 xếp 44 ngày. Smoke DB cũng ra `[44]` |
| L6: OpenAPI | `openapi-document.ts` thêm 13 route `/api/me/journal/*` với 400, 401, 403, 404, 409, 429 và 503. Đã sinh lại và commit `apps/api/openapi.json` (gồm cả mã `CONFLICT` đang chờ) | Test mới kiểm đủ 13 route, route nào cũng yêu cầu phiên |
| A: gợi ý không chép Ốm | `suggestion` lọc `key is null or key <> 'sick'`. Không đổi dạng dữ liệu trả về | Test kiểm điều kiện SQL. Smoke: nguồn 11/12 có Ốm và Magie 250 thì gợi ý chỉ còn Magie 250 |
| B: tiêu đề ốm | `JOURNAL_SICK_HEADLINE` = "Bạn ghi ốm / mệt trong nhật ký: nên nghỉ". Test giữ đúng chuỗi. Changelog Spec đã cập nhật | Test `journal-sick.test.ts` |
| QA: Today trả `targetStrain.min = null` | Có chủ ý, không đổi code. `recommend()` theo bảng §10.2 trả dòng "≤ 8" không cận dưới (`{min: null, max: 8}`), y như dải đỏ "≤ 10" đã có từ trước. Điểm §6.5 lưu ở `scores` kẹp khoảng vào trần nên ra `min = max = 8`. Hai cách cùng nghĩa "không quá 8" | Đã thêm đoạn giải thích dưới bảng §10.2 của Spec |

Tài liệu: changelog 1.8.0 của Spec (nền `μ_rhr` của §16 và §17, tiêu đề mới, tính lại từ D tới hôm nay), ghi chú §10.2, và
`docs/database-schema.md` (quy tắc thay entry, giới hạn liều và giờ nhắc ở API).

## Kiểm tra

- `pnpm -r typecheck`: đạt, kể cả `apps/web` với hợp đồng mới.
- Test: contracts 88, db 17, scoring 195, worker 57, api 274; đều đạt.
- `lint` của contracts, db, scoring, api, worker: không có lỗi hay cảnh báo.
- `isolation:check` trên `kinetiq_e6_journal`, cổng 4198: 100 route, 235 lượt, 0 trượt. Ba bảng nhật ký: A thấy 0 dòng của B.
- Smoke DB chạy bằng service thật trên `kinetiq_e6_journal`. Script tạm đã xoá; dữ liệu nhật ký thử đã dọn (0 entry, 0 ngày,
  0 mục riêng). Còn lại một dòng `notification_prefs` 22:00 của tài khoản admin thử.

## Commit

`5a7b01e`, `dd805d2`, `5361b9a`, `66734e3`, `ea0b40b`, `b33481b`. SHA cuối: `b33481b`, chưa tính commit báo cáo này.

## Câu hỏi còn mở

- Web hiện làm tròn liều tới hai chữ số trước khi gửi nên không bị ảnh hưởng. Nhưng client nào gửi 1,234 thì nay nhận 400
  thay vì được lưu thành 1,23. Đây là chủ ý theo yêu cầu "tối đa hai chữ số thập phân".
- Không thêm CHECK cho `journal_reminder_time` ở DB. API là đường ghi duy nhất, và giữ dòng cũ đọc được là yêu cầu.
