# Báo cáo QA API: chạy lại toàn bộ E6 nhật ký hằng ngày trên HEAD a17816f

Ngày chạy 14/12/2026, từ 20:36 giờ Asia/Saigon. Worktree `cool-mendel-9150cc`, nhánh `feat/e6-daily-journal`, HEAD `a17816f`, không có thay đổi mã nguồn. API ở `http://localhost:4111` đọc DB `kinetiq` bằng role `kinetiq_app`; worker đang chạy và xử lý `recompute-scores`. Ca cách ly (14) chạy trên DB tạm `kinetiq_e6_journal`, cổng 4199. Evidence nằm ở [`../261214-1806-109-e6-daily-journal/evidence/final/api/`](../261214-1806-109-e6-daily-journal/evidence/final/api/) gồm 33 file `MT-E6-API-01.json` … `MT-E6-API-33.json`.

## Kết quả

Có 32 trên 33 ca đạt. Ca 01 trượt, nhưng lỗi nằm ở môi trường chứ không ở API: QA UI bật thêm sáu mục trong lúc script chạy, nên không còn đúng bốn mục bật như kỳ vọng. Ca 03 và 09 ban đầu cũng trượt, nhưng do kỳ vọng trong script sai, không phải do API. Hai ca này đã được chấm lại từ response thật đã lưu; kết quả chạy đầu vẫn được giữ trong trường `result_run1`. Không tìm thấy lỗi API mới nào. Ca 14 đạt: 235 lượt kiểm, 0 trượt, trên DB tạm.

| Mã | Ca | Kết quả | Ghi chú chính |
|---|---|---|---|
| 01 | GET danh mục | TRƯỢT (môi trường) | 21 mục đúng. Số mục bật là 11, không phải 4: QA UI đã bật Kẽm, Omega-3, Thiền, Bữa ăn, Năng lượng, Tâm trạng, Nước |
| 02 | PATCH Magie bật, 350 mg | PASS | Thay Kẽm theo phân vùng |
| 03 | POST "QA Collagen" 5 g | PASS | Chấm lại: kỳ vọng sortOrder cũ dùng số mục đã cũ |
| 04 | Tên 41 ký tự, 40 ký tự | PASS | 41 ký tự: 400 ở `name`; 40 ký tự: 201 |
| 05 | DELETE | PASS | Magie và Ốm đều 409; mục riêng 204 rồi 404 khi PATCH; id lạ 404 |
| 06 | PUT thứ tự | PASS | Đảo rồi trả lại; thiếu id và trùng id đều 400 |
| 07 | PUT 2026-12-05, 8 entry | PASS | Magie không gửi liều nhận 350 mg; Nước nhận ml |
| 08 | Ngày mai, ngoài 60 ngày, sai dạng | PASS | Không tạo dòng nào; GET 2026-12-14 chỉ đọc |
| 09 | 17 entry sai, ghi chú 500 ký tự | PASS | Chấm lại 3 ca, xem bên dưới |
| 10 | Skip ngày đã điền và ngày trống | PASS | 2026-12-05 409; 2026-12-07 skipped, gọi lại vẫn 200 |
| 11 | GET suggestion cho 2026-12-06 | PASS | Nguồn 2026-12-05; Magie giữ 350 mg dù mặc định đã là 300 mg |
| 12 | GET prompt | PASS | Chỉ đọc; khớp quy tắc theo giờ server (xem ghi chú) |
| 13 | PUT 2026-12-10 có Ốm | PASS | 1 job, hoàn tất trong khoảng 2,5 giây; Hồi phục có `cap_journal_sick`, ≤ 50 |
| 14 | isolation:check trên DB tạm | PASS | exit 0, 235/235 lượt đạt, 0 trượt |
| 15 | Suggestion khi chưa có ngày điền | PASS | 404 đúng câu tiếng Việt |
| 16 | Không đăng nhập | PASS | 401 `UNAUTHENTICATED` cho cả ba route |
| 17 | Lịch sử ngày | PASS | 66 ngày 400; 62 ngày 200 với 62 phần tử; from > to 400; thiếu to 400 |
| 18 | PATCH mục có sẵn sai | PASS | Đổi tên, đổi kiểu, thân rỗng, liều 0, liều 100.001 đều 400 |
| 19 | POST mục riêng sai | PASS | Năm kiểu sai đều 400 và không tạo mục |
| 20 | Entry liều 0,001, 0,004, 1,234 | PASS | 400 ở `entries.0.amount`, không còn 500 |
| 21 | Mục đã lưu trữ; ngày rỗng | PASS | Mục lưu trữ 400; PUT rỗng 200 filled |
| 22 | Liều mặc định 0,001, 1,234, 0,004 | PASS | 400, không tạo mục, Magie giữ 300 mg |
| 23 | PUT sau khi skip | PASS | 2026-12-07 từ skipped sang filled |
| 24 | PATCH mục riêng | PASS | Đổi kiểu khi đã có entry 409; dose thiếu đơn vị 400; có đơn vị 200 |
| 25 | Entry biên 0,01 | PASS | 200, lưu đúng 0,01 |
| 26 | Liều mặc định biên 0,01 | PASS | 200, rồi trả về 300 mg |
| 27 | Số thập phân, biên 100.000 | PASS | 8 giá trị đều lưu đúng; PATCH 4,35 rồi trả 300 |
| 28 | Giờ nhắc 05:00 và 21:50 | PASS | Hai lệnh 400, cài đặt không đổi; không chạy bước 21:45 (xem bên dưới) |
| 29 | Lịch sử mục đã lưu trữ | PASS | Entry 2 gói của "QA Men vi sinh" vẫn còn sau khi lưu trữ |
| 30 | Suggestion cho 2026-12-11 | PASS | Nguồn 2026-12-10; chỉ còn Giãn cơ, không chép Ốm |
| 31 | Skip 2026-12-05 sau khi sửa | PASS | 409 `CONFLICT`, ngày vẫn filled |
| 32 | Headline ngày ốm | PASS | Headline "Bạn ghi ốm / mệt trong nhật ký: nên nghỉ"; `targetStrain.max` = 8 |
| 33 | Bỏ rồi thêm lại Ốm (2026-12-10) | PASS | Mỗi lần đổi xếp một job, hoàn tất; cờ bật và tắt đúng |

Số liệu: 33 ca, 32 đạt, 1 trượt do môi trường. Tổng cộng có 150 check nhỏ trong 33 file evidence, trong đó 1 check trượt (ca 01).

## Chi tiết ca không đạt hoặc đã chấm lại

### MT-E6-API-01: trượt do môi trường

Kỳ vọng là bốn mục bật (Cà phê, Rượu bia, Giãn cơ, Ốm / mệt). Lúc tôi đọc thủ công ngay trước khi chạy, đúng là bốn mục đó. Khi script chạy ca 01, sáu mục khác đã được QA UI bật. API trả đúng 21 mục, đúng nhóm, kiểu và cờ, nên không có lỗi API. Để có kết quả sạch, cần chạy lại ca 01 khi QA UI ngừng đổi danh mục. Tôi không tắt các mục đó vì chúng thuộc dữ liệu của QA UI.

### MT-E6-API-03: chấm lại

Kỳ vọng cũ so sánh `sortOrder` của mục mới với `items.length` đếm ở đầu ca. Giữa chừng QA UI thêm một mục, nên số này đã cũ và mục mới có `sortOrder` 22. Kỳ vọng đúng là mục mới đứng sau mọi mục có sẵn. Tôi đối chiếu với GET của ca 06 (chụp sau khi tạo mục) và xác nhận điều đó đúng. Kết quả chạy đầu: FAIL; sau chấm lại: PASS.

### MT-E6-API-09: chấm lại ba ca có kỳ vọng sai

- Ca 5 gửi `{itemId: Magie}` không kèm liều. Magie có liều mặc định 300 mg nên API nhận (200) và ghi 300 mg vào 2026-12-05, ghi đè 100.000 mg của ca 27. Đây là hành vi đúng theo thiết kế, kỳ vọng cũ sai. Ca này không còn dấu vết vì ghi chú hợp lệ ở bước cuối thay toàn bộ ngày. Ca đúng cho "thiếu liều" là mục Nước (quantity, không có mặc định); tôi đã chạy riêng và API trả 400 "Mục thứ 1: Cần nhập số lượng cho mục này." Lần chạy này không ghi gì.
- Ca 9 và 10 gửi amount hoặc value cho mục kiểu check. API trả đúng "Mục có/không không nhận giá trị kèm theo." trong `entries.0`; chuỗi kiểm cũ là "Mục này" nên không khớp.

Kết quả chạy đầu: FAIL; sau chấm lại: PASS.

### Ca 28: không chạy đủ

Bước PUT 21:45 (kỳ vọng 200) ghi vào cài đặt nhắc, nên bị bỏ theo phân vùng. Hai lệnh 400 (05:00 và 21:50) vẫn chạy, không ghi gì. Cài đặt đọc đầu ca và cuối ca giống nhau.

## Thay đổi so với kịch bản vòng 1

- Ca ốm dùng 2026-12-10 theo phân vùng, nên ca 13, 30, 32, 33 không dùng 2026-12-12 và 2026-12-13 như vòng 1.
- Ca 33 không kiểm được "đổi Ốm ở ngày cũ hơn 28 ngày". Ngày 2026-11-20 của vòng 1 bị loại vì ngày ốm phải là 2026-12-10.
- Ca 12 chỉ kiểm nhánh `backfill`: lúc chạy là khoảng 20:40, trước giờ nhắc, và hôm qua 2026-12-13 trống. Nhánh `evening` phụ thuộc giờ thật nên chưa kiểm.
- Ca 15 chạy trước mọi lần ghi. Ca 11 không kiểm lần thứ hai cho 2026-12-05 vì không có ngày nào trước đó.
- Ngày trống dùng cho skip và lịch sử là 2026-12-07, 2026-12-08 và 2026-12-09. Ngày 2026-12-05 chỉ dùng cho ghi chính, theo phân vùng.
- Ca 22 gộp MT-22 và MT-26 của vòng kiểm lại; ca 26 là biên 0,01 của liều mặc định.
- Bước đọc cuối sau ca 14 gặp `ECONNRESET` một lần. Tiến trình API vẫn là PID 45302 và `/api/health` trả 200. Tôi không điều tra thêm.
- Ca 33 ghi hai job: một khi bỏ Ốm, một khi thêm lại. Trường `jobs_off` trong evidence liệt kê cả job thứ hai vì truy vấn lấy mọi job tạo sau thời điểm bắt đầu bước bỏ Ốm.

## Dữ liệu đã ghi trên `kinetiq` (không dọn, để controller dọn)

Mục danh mục của admin:

- "QA Collagen thuỷ phân": dose, 10 g, đang bật (tên ban đầu "QA Collagen", 5 g).
- "QA Viên uống bổ sung sắt và axit folic c": tracking, dose, 1 viên, đang bật.
- "QA Tạm xoá": đã lưu trữ.
- "QA Men vi sinh": đã lưu trữ, đơn vị gói.
- Magie (mục có sẵn): đang bật, mặc định 300 mg. Lúc bắt đầu là 400 mg và tắt. Đây là thay đổi của ca 02 và các ca sau; controller quyết định có khôi phục không.

Ngày nhật ký của admin:

- 2026-12-05: filled, một entry ghi chú 500 ký tự. Trước đó các ca 07–27 ghi nhiều giá trị khác nhau.
- 2026-12-07: filled, một entry Giãn cơ. Trước đó skipped.
- 2026-12-08: filled, hai entry: ghi chú 42 ký tự và entry 2 gói của "QA Men vi sinh" (đã lưu trữ).
- 2026-12-09: filled, không có entry.
- 2026-12-10: filled, hai entry: Ốm / mệt và Giãn cơ.
- 2026-12-06 và 2026-12-11: không ghi, vẫn trống.
- 2026-12-12, 12-13, 12-14 và giờ nhắc: không do tôi ghi. Ngày 12-12 có sáu entry của QA UI. Lúc cuối, giờ nhắc là 18:00, trong khi lúc đầu đọc được 22:00. QA UI đã đổi.

Job `recompute-scores` mới: ba job, tất cả `completed`. Một cho ca 13, một cho bỏ Ốm, một cho thêm lại Ốm trong ca 33.

Thứ tự danh mục đã được trả về như cũ sau ca 06. Sau đó có mục mới nên thứ tự cuối cùng khác với lúc bắt đầu.

Dữ liệu ngoài phạm vi của tôi: mục "Vitamin C" đã lưu trữ, không có trong danh mục mặc định. QA UI đã tạo và lưu trữ mục này, không phải tôi.

Script và file phụ trợ nằm trong scratchpad, không nằm trong repo: `/private/tmp/claude-501/s/051654022362/scratchpad/final/run-e6-api.mjs` và `/private/tmp/claude-501/s/051654022362/scratchpad/final/regrade.mjs`.

## Câu hỏi còn mở

1. Có chạy lại ca 01 được không khi QA UI ngừng đổi danh mục? Nếu được, ca này sẽ đạt đúng kỳ vọng bốn mục bật.
2. Phân vùng "ca ghi ngày thường dùng 2026-12-05" có nên hiểu chặt hơn không? Hiện tôi dùng 2026-12-05 cho các ca ghi chính và bốn ngày khác cho các ca cần ngày trống. Nếu cần một ngày duy nhất, các ca skip và lịch sử mục lưu trữ phải chờ dữ liệu được dọn.
3. Ca 33 chưa kiểm đổi Ốm ở ngày cũ hơn 28 ngày. Có cần một ca riêng trên DB tạm không?
4. Giới hạn 60 mục (409) và đường 503 khi không xếp được job vẫn chưa kiểm trên DB thật. Hai đường này vẫn cần DB tạm.
5. Bước đổi giờ nhắc 21:45 (ca 28) cần chạy trên DB tạm, vì hiện không được ghi cài đặt nhắc trên `kinetiq`.
6. Nhánh `evening` của lời nhắc (ca 12) chỉ kiểm được vào buổi tối có giờ thật ở khoảng 22:00 trở đi, hoặc bằng DB tạm.

Status: DONE_WITH_CONCERNS
Summary: Chạy lại 33 ca trên HEAD a17816f, 32 đạt. Ca 01 trượt do QA UI đổi mục bật giữa chừng; ca 03 và 09 đã chấm lại vì kỳ vọng script sai. Không có lỗi API mới.
Concerns/Blockers: Dữ liệu test còn trên `kinetiq` và cần controller dọn; giờ nhắc và Magie đã thay đổi; ca 28 bước 21:45 và các nhánh chưa kiểm được ở câu hỏi còn mở.

## Sau vòng chạy (controller)

- **MT-E6-API-01 chạy lại và đạt** sau khi dọn dữ liệu QA: 200, 21 mục có sẵn, 4 mục bật (Cà phê, Rượu bia, Giãn cơ, Ốm / mệt). Evidence: `evidence/final/api/MT-E6-API-01-rerun.json`. Lần trượt trước là do luồng UI bật thêm mục trong lúc chạy song song.
- **Tổng vòng API cuối:** 33/33 đạt.
- **Dọn dữ liệu:** đã sao lưu, xoá dữ liệu nhật ký và cài đặt nhắc do QA tạo, rồi tính lại số liệu dẫn xuất và điểm admin từ 15/11 đến 14/12. Bảng nhật ký trở về rỗng.
