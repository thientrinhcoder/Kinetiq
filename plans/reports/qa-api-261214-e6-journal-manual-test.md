# Báo cáo QA `qa-api`: E6 nhật ký hằng ngày

Ngày chạy 14/12/2026, 18:47–18:53 giờ Asia/Saigon. HEAD `1ed63c2` của `feat/e6-daily-journal` (worktree có
`apps/api/openapi.json` đang sửa, không liên quan). API `http://localhost:4111` chạy trên DB thật `kinetiq` với tài khoản
admin có dữ liệu Garmin thật; worker xử lý `recompute-scores`. Evidence ở
[`../261214-1806-109-e6-daily-journal/evidence/api/`](../261214-1806-109-e6-daily-journal/evidence/api/).

## Kết quả

Cả 14 ca bắt buộc MT-E6-API-01…14 đều đạt. Hai ca bổ sung trượt, cùng một lỗi: liều hoặc số lượng rất nhỏ (0,001) làm
API trả 500 thay vì 400. Không có ca nào lộ dữ liệu giữa người dùng, và không có ca nào tính sai điểm.

| Nhóm | Số ca | Đạt | Trượt |
|---|---|---|---|
| Bắt buộc (01–14) | 14 | 14 | 0 |
| Bổ sung (15–24) | 10 | 8 | 2 |
| Tổng | 24 | 22 | 2 |

Theo phân vùng dữ liệu với QA UI:

- MT-02 dùng Magie (350 mg) thay cho Kẽm.
- MT-07 ghi ngày 2026-12-05 thay cho hôm nay.
- MT-13 ghi ngày 2026-12-12.
- Không đổi cài đặt nhắc.
- Không ghi ngày 13 và 14/12.

| Mã | Ca | Kết quả | Ghi chú chính |
|---|---|---|---|
| 01 | GET danh mục lần đầu | PASS | DB có 0 mục trước khi gọi. Nhận 21 mục, nhóm, kiểu, liều, đơn vị và cờ riêng tư khớp bảng PO. Bật 4 mục: Cà phê, Rượu bia, Giãn cơ, Ốm / mệt |
| 02 | PATCH Magie bật, liều 350 mg | PASS | 200, `defaultAmount` 350, `unit` mg; GET lại thấy giá trị mới |
| 03 | POST "QA Collagen" 5 g | PASS | 201, `key` null, `sortOrder` 21 (cuối danh mục) |
| 04 | Tên 41 ký tự | PASS | 400 ở `name`: "Tên mục phải có từ 1 đến 40 ký tự."; đúng 40 ký tự thì 201 |
| 05 | DELETE mục có sẵn | PASS | Magie và Ốm đều 409 `CONFLICT`: "Mục có sẵn không xoá được, chỉ tắt được."; mục riêng 204 rồi biến khỏi GET; PATCH mục đã lưu trữ 404 |
| 06 | PUT thứ tự | PASS | Đảo ngược 200, GET đúng thứ tự; thiếu id 400, trùng id 400; đã trả lại thứ tự gốc |
| 07 | PUT ngày 8 entry (2026-12-05) | PASS | 200 `filled`, 8 entry; Magie không gửi liều nhận 350 mg; Nước nhận đơn vị ml; mục đang tắt vẫn ghi được |
| 08 | PUT ngày mai (2026-12-15) | PASS | 400 "ngày nhật ký hiện tại chưa tới…"; 2026-10-14 (quá 60 ngày) 400; ngày sai dạng 400; skip ngày mai 400; không có dòng DB nào được tạo |
| 09 | `scale` 6 và các biên | PASS | 17 kiểu entry sai đều 400, path `entries.N…`, câu "Mục thứ N+1: …"; ghi chú đúng 500 ký tự 200 |
| 10 | Skip ngày đã điền | PASS | 409 `CONFLICT` "Ngày này đã có nhật ký nên không bỏ qua được."; ngày vẫn còn 8 entry; skip ngày trống 200 `skipped`, gọi lại vẫn 200 |
| 11 | GET suggestion | PASS | Ngày nguồn 2026-12-05. Magie vẫn 350 mg dù mặc định đã đổi thành 300 mg. Bỏ các mục đang tắt (Nước, Ghi chú) |
| 12 | GET prompt | PASS | Giờ server 18:49:53 giờ Việt Nam; cài đặt `23:30`, tự hiện bật (QA UI đặt); hôm qua `skipped` nên đúng là `null` |
| 13 | PUT có Ốm (2026-12-12) | PASS | Có job, cap 50, Strain mục tiêu 8, đúng headline, bỏ Ốm thì điểm về như cũ; xem chi tiết bên dưới |
| 14 | `isolation:check` | PASS | Chạy trên `kinetiq_e6_journal`, cổng 4199: 100 route, 235 lượt, 0 trượt. RLS ba bảng nhật ký: A thấy 0 dòng của B |
| 15 | Suggestion khi chưa có ngày điền | PASS | 404 "Chưa có ngày nào đã ghi nhật ký trước ngày này để dùng lại." |
| 16 | Không đăng nhập | PASS | 401 `UNAUTHENTICATED` |
| 17 | Lịch sử ngày | PASS | 66 ngày 400; đúng 62 ngày 200 (62 phần tử); `from > to` 400; thiếu `to` 400 |
| 18 | PATCH mục có sẵn sai | PASS | Đổi tên, đổi kiểu, thân rỗng, liều 0, liều 100.001 đều 400 |
| 19 | POST mục riêng sai | PASS | dose thiếu đơn vị, check có liều, tên toàn dấu cách, đơn vị kg, trường lạ đều 400 |
| 20 | Liều 0,001 trong entry | **FAIL** | 500 `INTERNAL`; xem bên dưới |
| 21 | Mục đã lưu trữ; ngày rỗng | PASS | Mục đã lưu trữ 400; `entries: []` 200 `filled` |
| 22 | Liều mặc định 0,001 | **FAIL** | PATCH và POST đều 500 `INTERNAL`; xem bên dưới |
| 23 | PUT ngày đã bỏ qua | PASS | 2026-12-02 `skipped` → 200 `filled` |
| 24 | PATCH mục riêng | PASS | Đổi kiểu khi đã có entry 409 `CONFLICT`; đổi tên và liều 200; đổi sang dose mà thiếu đơn vị 400 |

### MT-E6-API-13 chi tiết

| | Trước | Sau khi ghi Ốm |
|---|---|---|
| `pgboss.job` `recompute-scores` | 5 job, đều completed | Thêm `f8183fff…`, tạo cùng giây với PUT (11:50:22 UTC), 28 ngày từ 2026-11-17 đến 2026-12-14, xong sau khoảng 2,5 giây |
| Hồi phục 2026-12-12 (`scores`, 1.8.0) | 93,26, `cap` null, `flags` [] | 50, `cap` 50, `flags` `["cap_journal_sick"]` |
| Strain mục tiêu (DB) | 13,69–16,69, `cap` null | `cap` 8, min = max = 8 |
| `GET /api/today?date=2026-12-12` | recovery 93 green; headline "Hồi phục tốt: tập vừa đến cao"; targetStrain 13,7–16,7 | recovery 50 yellow, `cap_journal_sick`; driver `illness`; headline "Bạn ghi ốm / mệt hôm nay: nên nghỉ"; targetStrain `{min: null, max: 8}`; mục đầu "Nghỉ hoàn toàn, đi bộ nhẹ nếu muốn" |

Thử thêm theo tiêu chí "sửa nhật ký thì điểm tính lại":

1. Bỏ Ốm: có job mới, Hồi phục về 93,26, headline cũ.
2. PUT lại cùng nội dung không có Ốm: không xếp job, đúng vì trạng thái Ốm không đổi.
3. Ghi lại Ốm: có job mới, Hồi phục về 50.

Trạng thái cuối của ngày 2026-12-12 là Ốm cộng Giãn cơ.

## Ca trượt

### MT-E6-API-20, 22: liều 0,001 làm API trả 500 (mức trung bình)

Cách tái hiện:

- `PUT /api/me/journal/days/2026-12-03` với `{"entries":[{"itemId":"<Magie>","amount":0.001}]}` (hoặc 0.004) trả
  500 `INTERNAL` "Hệ thống đang gặp sự cố, vui lòng thử lại sau."
- `PATCH /api/me/journal/items/<Magie>` với `{"defaultAmount":0.001}` cũng trả 500.
- `POST /api/me/journal/items` với `defaultAmount: 0.004` cũng trả 500.

Trong cả ba trường hợp không có gì được lưu. Với 1,234, API trả 200 và lưu 1,23; giá trị trả về khớp DB, nên đây chỉ
là việc làm tròn không báo cho người dùng.

Nguyên nhân nghi ngờ: hợp đồng và cột DB không cùng độ chính xác.

- `packages/contracts/src/journal.ts:65` khai báo `AmountSchema = z.number().positive().max(100_000)`, nên chấp nhận
  mọi số lớn hơn 0.
- Cột `amount` (`packages/db/drizzle/0022_journal.sql:23`) và `default_amount` (`:43`) là `numeric(10, 2)` có CHECK
  `> 0`.
- Postgres làm tròn 0,001 về 0,00, nên CHECK bị vi phạm và lỗi DB lọt ra thành 500.

Câu báo lỗi ở `apps/api/src/me/journal-body.pipe.ts:18,26` đã nói "lớn hơn 0". Hướng sửa: trong `AmountSchema`, đặt
`min(0.01)` hoặc `multipleOf(0.01)`, hoặc làm tròn trước khi kiểm. Sau đó sửa câu thành "từ 0,01 đến 100.000". Form
web cũng nên chặn số lẻ quá hai chữ số.

## Quan sát, không tính là trượt

- Strain mục tiêu ngày ốm: DB lưu `min = max = 8`, còn `/api/today` trả `min: null, max: 8`. Hợp với câu "Nghỉ hoàn
  toàn", nhưng nên xác nhận đây là chủ ý.
- Headline ốm dùng chữ "hôm nay" cả khi xem một ngày cũ (`?date=2026-12-12`).
- `recommendation.facts.skipped` vẫn có `journal_habits` "Chưa có nhật ký" dù ngày 12-12 đã có nhật ký. Luật này thuộc
  E8, chỉ ghi lại để không ai hiểu nhầm.
- Va chạm dữ liệu với QA UI: lần chạy đầu của MT-11 ghi FAIL vì script cố định "Năng lượng đang tắt", trong khi QA UI
  đã bật mục này lúc 18:49:09. Đã chạy lại với kỳ vọng tính theo các mục đang bật lúc gọi, và ca đạt.
- Lần chạy đầu của MT-04 gửi nhầm tên 43 ký tự. Lần đó vẫn nhận 400, nhưng đã tạo một mục 40 ký tự
  "QA Thực phẩm bổ sung chất xơ hòa tan buổ". Đã chạy lại với đúng 41 ký tự.

## Dữ liệu đã ghi trên `kinetiq` (không dọn, theo yêu cầu)

- Ngày 01/12 `filled` rỗng.
- Ngày 02/12 `filled` với Giãn cơ (trước đó đã `skipped`).
- Ngày 03/12 Magie 1,23 mg.
- Ngày 04/12 ghi chú 500 ký tự.
- Ngày 05/12 có 8 entry.
- Ngày 12/12 Ốm cộng Giãn cơ.
- Magie đang bật, liều mặc định 300 mg.
- Mục riêng:
  - "QA Collagen thuỷ phân" 10 g;
  - "QA Viên uống bổ sung sắt và axit folic c", kiểu dose, 1 viên;
  - "QA Thực phẩm bổ sung chất xơ hòa tan buổ";
  - "QA Tạm xoá" đã lưu trữ.
- Có 3 job `recompute-scores` mới. Thứ tự danh mục đã được trả về như trước MT-06.

## Câu hỏi còn mở

- Giới hạn 60 mục (409 `CONFLICT`) chưa chạy trên DB thật. Muốn chạm giới hạn phải tạo khoảng 35 mục "QA …" trong danh
  mục mà QA UI đang chụp. Có cần chạy trên DB thử không?
- Chưa thử đường 503 `SERVICE_UNAVAILABLE` (không xếp được job khi ghi Ốm), vì phải dừng pg-boss hay worker và việc đó
  ngoài quyền của QA. Báo cáo phase 2 đã smoke đường này trên DB thử.
- Chưa kiểm trực tiếp rằng ngày ốm bị loại khỏi nền 28 ngày, vì ngày 13/12 không có HRV và chưa có điểm ngày 14/12 để
  so baseline. Có cần một ca riêng trên DB thử không?
- Strain mục tiêu ngày ốm trả `min: null` ở Today nhưng DB lưu `min` 8: đó có phải chủ ý không?

## Vòng kiểm lại sau sửa

Chạy ngày 14/12/2026 trên HEAD `5e5bb70`, sau khi API và worker khởi động lại (`/api/health` 200). Tài khoản và phân vùng
ngày giữ như vòng đầu. Riêng ngày 2026-11-20 được dùng theo yêu cầu của điều phối. Cả 9 ca mới (MT-E6-API-25…33) đều
đạt, và lỗi 500 với liều rất nhỏ đã hết.

| Mã | Ca | Kết quả | Ghi chú chính |
|---|---|---|---|
| 25 | Kiểm lại MT-20: liều entry 0,001, 0,004, 1,234 | PASS | Cả ba trả 400 ở `entries.0.amount`, câu "Mục thứ 1: Liều hoặc số lượng phải từ 0,01 đến 100.000, tối đa hai chữ số thập phân."; 0,01 trả 200 |
| 26 | Kiểm lại MT-22: liều mặc định 0,001, 1,234 (PATCH), 0,004 (POST) | PASS | 400 "Liều mặc định phải từ 0,01 đến 100.000, tối đa hai chữ số thập phân, hoặc null."; không tạo mục, Magie giữ 300 mg |
| 27 | Số thập phân dễ lệch dấu phẩy động | PASS | 1,1; 0,07; 4,35; 2,35; 0,29; 1,15; 99.999,99; 100.000 đều 200 và lưu đúng giá trị; PATCH liều mặc định 4,35 trả 200 (đã trả lại 300) |
| 28 | Giờ nhắc | PASS | Đọc được `{18:00, bật}`. "05:00" và "21:50" trả 400 "Giờ nhắc phải từ 18:00 đến 23:30, theo bước 15 phút (ví dụ 21:45)."; "21:45" trả 200; đã PUT lại 18:00 và GET khớp |
| 29 | Lịch sử mục đã lưu trữ | PASS | Ghi 2026-12-04 với "QA Men vi sinh" 2 gói, lưu trữ mục, rồi PUT lại ngày không có mục đó. Entry 2 gói vẫn còn ở GET ngày và DB (`archived = t`, 2.00 goi) |
| 30 | Suggestion không chép Ốm | PASS | Gợi ý cho 2026-12-13 lấy ngày 2026-12-12 (có Ốm cộng Giãn cơ) nhưng chỉ trả Giãn cơ |
| 31 | Skip ngày đã điền | PASS | 2026-12-05 trả 409 `code: "CONFLICT"` |
| 32 | Headline ngày ốm | PASS | `/api/today?date=2026-12-12`: "Bạn ghi ốm / mệt trong nhật ký: nên nghỉ"; recovery 50 có `cap_journal_sick`; targetStrain `{min: null, max: 8}` |
| 33 | Ghi rồi bỏ Ốm ở ngày cũ 2026-11-20 | PASS | Có 2 job, xem bên dưới |

Chi tiết MT-E6-API-33:

- Mỗi lần đổi Ốm xếp một job `recompute-scores` (`4d143c9c…` khi thêm, `40c56e27…` khi bỏ), cả hai đều completed.
- Mỗi job có 28 ngày từ 2026-11-17 đến 2026-12-14, tức là có cả 2026-11-20 và kéo tới hôm nay.
- Hồi phục ngày 20/11 là 38,13. Khi có Ốm thì thêm cờ `cap_journal_sick` (`cap` 50, giá trị không đổi vì đã dưới 50),
  headline đổi sang câu ngày ốm và Strain mục tiêu tối đa 8. Khi bỏ Ốm thì hết cờ, headline về "Hồi phục vừa: tập nhẹ
  vùng 2" và Strain mục tiêu về 7,1–10,1.
- Ngày 20/11 lúc đầu là `empty`. API không xoá được dòng ngày, nên sau khi bỏ Ốm ngày này là `filled` với 0 entry.

Dữ liệu ghi thêm trên `kinetiq` trong vòng này:

- Ngày 03/12: Magie 100.000 mg, giá trị cuối của MT-27.
- Ngày 04/12: Ghi chú, cộng entry 2 gói của mục đã lưu trữ "QA Men vi sinh".
- Ngày 20/11: `filled`, không có entry.
- 2 job `recompute-scores` mới, cả hai của MT-33.

Cài đặt nhắc và liều mặc định Magie (300 mg) đã được trả lại như lúc đọc.

Câu hỏi còn mở của vòng này:

- Đổi Ốm ở ngày cũ hơn 28 ngày (vẫn trong 60 ngày ghi được) thì theo PO không xếp job. Ca này chưa thử vì ngoài phân
  vùng ngày.
- Ngày 20/11 giờ ở trạng thái `filled` rỗng thay vì `empty`, và orchestrator sẽ khôi phục DB. Sau này có cần cách đưa
  ngày về `empty` không?

Status: DONE
Summary: Cả 14 ca bắt buộc đều đạt. Vòng kiểm lại đạt 9/9 ca, nên lỗi 500 với liều 0,001 đã được sửa, và các thay đổi về giờ nhắc, lịch sử mục lưu trữ, gợi ý bỏ Ốm, headline mới, tính lại khi đổi Ốm ngày cũ đều chạy đúng.
Concerns/Blockers: Giới hạn 60 mục và đường 503 vẫn chưa kiểm trên DB thật.
