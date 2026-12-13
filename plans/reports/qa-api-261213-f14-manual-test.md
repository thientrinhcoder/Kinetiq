# Báo cáo QA `qa-api`: F1.4 hồ sơ sức khoẻ và kết quả xét nghiệm

Ngày chạy 13/12/2026 (giờ Asia/Saigon), HEAD `6826e36` của `feat/f1.4-health-profile`, database riêng
`kinetiq_f14_qaapi`, API cổng 4953. Evidence ở
[`../261212-1600-259-f1-4-health-profile/evidence/`](../261212-1600-259-f1-4-health-profile/evidence/).

## Kết quả

Hành vi API đúng ở mọi ca bắt buộc của phase 4. Ba ca trượt đều về câu báo lỗi, không có ca nào trượt vì sai dữ liệu,
lộ dữ liệu giữa người dùng hay đếm sai lượt. Năm lệnh kiểm tra đều xanh.

| Story | Số ca | Đạt | Trượt | Hoãn |
|---|---|---|---|---|
| #262 chiều cao và hút thuốc | 28 | 26 | 2 | 0 |
| #264 kết quả xét nghiệm | 39 | 38 | 1 | 0 |
| #266 đọc phiếu bằng Claude | 38 | 22 | 0 | 16 |
| Tổng | 105 | 86 | 3 | 16 |

Các ca bắt buộc của phase 4:

- **Chiều cao 99 và 231:** trả 400 tiếng Việt ở `heightCm`, dòng DB không đổi (MT-262-15). Câu chữ lệch tài liệu, xem
  bên dưới.
- **`smokingQuitYear` kèm `current`:** `{ current, 2019 }` trả 400 "Năm bỏ thuốc chỉ dùng khi đã bỏ thuốc"
  (MT-262-08, phần bổ sung).
- **Chỉ đổi chiều cao:** không có job `recompute-scores` mới. Đếm job trong `pgboss.job` vẫn là 0 sau khi đổi chiều
  cao rồi đổi hút thuốc; đổi cân nặng thì tăng đúng 1 job, gồm 28 ngày từ 2026-11-16 đến 2026-12-13 (MT-262-04, 05).
- **A với xét nghiệm của B:** A không đọc, sửa hay xoá được dòng của B; các lệnh đều trả 404 và dấu băm bảng của B
  không đổi (MT-264-23, 27). Admin gọi `/api/me/lab-results` nhận `{"results":[]}`, PATCH và DELETE dòng của Lan đều
  404 (MT-264-28, 29).
- **Kiểm `extract`:**
  - Thiếu `consent` trả 400.
  - Tệp `.txt` đổi đuôi `.jpg` trả 400.
  - Khi thiếu khoá, gửi tệp trả 503 `FEATURE_DISABLED`, còn `extract/status` trả
    `{ enabled: false, dailyLimit: 10, remainingToday: 10 }` (MT-266-01..03).
- **Năm lệnh kiểm tra:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm run build` và
  `pnpm --filter @kinetiq/api isolation:check` đều `exit=0`. `isolation:check` cho 78 route, 170 lượt kiểm: 170 đạt,
  0 trượt, 0 chưa phân loại. Đầu ra ở `evidence/checks/`.

## Ca trượt

### MT-262-15: câu báo lỗi chiều cao lệch tài liệu (mức thấp)

Cách tái hiện: gửi `PUT /api/me/profile` với `{ "heightCm": 99.9 }` (hoặc 99, 231, 230.1, `"172"`). API trả 400
`VALIDATION_FAILED` ở path `heightCm` với câu "Chiều cao phải từ 100 đến 230 cm." Manual test kỳ vọng câu "Chiều cao
phải là số cm từ 100 đến 230, hoặc null để xoá."

Nguyên nhân nghi ngờ: `apps/api/src/me/profile-body.pipe.ts:27` cố ý dùng câu cho người dùng, trùng với câu ở form web
`apps/web/src/app/toi/health-profile-form.ts:123`. Tài liệu manual test chưa được cập nhật theo. Hành vi đúng, chỉ cần
chốt câu nào là chuẩn rồi sửa tài liệu hoặc code cho khớp.

### MT-262-17: câu báo lỗi tình trạng hút thuốc lệch tài liệu (mức thấp)

Cách tái hiện: gửi `PUT /api/me/profile` với `{ "smokingStatus": "quit" }`. API trả 400 ở path `smokingStatus` với câu
"Hãy chọn Chưa từng hút, Đã bỏ, Đang hút hoặc Chưa trả lời." Manual test kỳ vọng câu "Tình trạng hút thuốc chỉ nhận
never, former, current hoặc unspecified."

Nguyên nhân nghi ngờ: giống MT-262-15 (`profile-body.pipe.ts:28`). Câu thực tế hợp với quy tắc không lộ mã kỹ thuật cho
người dùng của MT-261-10, nên nhiều khả năng tài liệu cần sửa.

### MT-264-13: thân `null` và `"abc"` không có câu "Thân yêu cầu phải là một đối tượng JSON." (mức thấp)

Cách tái hiện: gửi `POST /api/me/lab-results` với header `Content-Type: application/json` và thân `null` hoặc `"abc"`.
API trả 400 `{"error":{"code":"VALIDATION_FAILED","message":"Dữ liệu gửi lên không hợp lệ."}}` và không có
`details`. Thân `[]` thì trả đúng câu kỳ vọng. `PUT /api/me/profile` với thân `null` cũng cho kết quả như vậy.

Nguyên nhân nghi ngờ: body-parser JSON của Express chạy ở chế độ strict, nên từ chối giá trị JSON không phải object
hay mảng trước khi yêu cầu tới `LabResultsBodyPipe`. `ApiExceptionFilter`
(`apps/api/src/common/api-exception.filter.ts`) đổi lỗi này thành câu chung. Mã HTTP và mã lỗi vẫn đúng, chỉ thiếu
câu cụ thể. Có thể chấp nhận hành vi này và sửa tài liệu, hoặc sửa bộ lọc để trả câu riêng cho lỗi đọc JSON.

## Ca hoãn: chưa có khoá

Không có khoá Claude API và không có phiếu thật, nên các ca sau ghi "Hoãn: chưa có khoá":

- MT-266-05..13: đọc phiếu A, B, C, đọc huyết áp, đơn vị lạ, ảnh không phải phiếu, chèn chỉ dẫn vào phiếu, ba lượt
  liên tiếp.
- MT-266-18: ngắt kết nối giữa chừng.
- MT-266-20: mất mạng.
- MT-266-21: PDF có mật khẩu.
- MT-266-27: grep log sau khi đọc thật.
- MT-266-28: số dòng `lab_results` không đổi sau khi đọc.
- MT-266-29: lưu kết quả đọc qua `POST`.
- MT-266-38: VPS Beta.

Hai ca trong số này đã được kiểm phần làm được mà không cần đọc thật. Ở MT-266-27, log của mọi lượt đã gửi không chứa
tên tệp, giá trị hay khoá, và không có tệp ảnh hay PDF nào mở trên đĩa. Ở MT-266-29, dòng `value: null` gửi vào `POST`
bị 400.

## Cách chạy cần biết khi đọc evidence

- **Tạo thành viên bằng link mời:** thành viên giờ được tạo theo cách này, không còn mật khẩu tạm như tệp E3 mô tả. QA
  mở link mời qua `POST /api/auth/invite/accept`, rồi gắn một dòng `passkey` giả bằng SQL (giống `isolation:check`).
  Ca "mật khẩu tạm" dùng thành viên Lê Văn Tạm có `must_change_password = true` đặt bằng SQL.
- **Ca đếm lượt chạy bằng khoá giả** `ANTHROPIC_API_KEY=sai`:
  - Giá trị này do chính MT-266-19 quy định và không phải khoá thật.
  - Giới hạn lượt là `LAB_EXTRACT_DAILY_LIMIT=3`. Bộ đếm được đặt sẵn bằng SQL.
  - Yêu cầu nào qua được bước tính lượt sẽ nhận 503 và được hoàn lượt, thay vì 200.
  - Nhờ vậy vẫn kiểm được 429, tính nguyên tử khi 6 yêu cầu chạy song song (đúng 1 yêu cầu qua, 5 yêu cầu 429), việc
    đếm theo từng người và việc sang ngày mới. Riêng biên 17:00 UTC chỉ được kiểm bằng cách đọc `todayInVietnam`.
- **MT-266-35:** lần chạy đầu cho 429 từ yêu cầu thứ 37, vì trong cùng phút đã có khoảng 24 yêu cầu extract khác từ
  cùng IP. Khi chạy lại trên API vừa khởi động, 429 xuất hiện đúng từ yêu cầu thứ 61.
- **Số bảng trong `rls:check`:** lệnh báo 14 bảng; MT-262-26 và MT-264-36 ghi 13 vì được viết trước khi
  `lab_extract_usage` ra đời.
- **MT-264-34 (xoá theo cascade):** chạy trên thành viên thử Đỗ Thị Xoá thay vì Lan, để giữ Lan cho các ca #266.

## Rủi ro về độ phủ test tự động

`pnpm test` xanh, nhưng phần lớn ca trong các tệp test của F1.4 vẫn là `it.todo`, chưa phải test thật:

- `apps/api/src/me/lab-results.controller.test.ts`: 22 todo, 0 test thật.
- `profile.controller.test.ts`: 41 todo.
- `profile.service.test.ts`: 20 todo.
- `lab-results.service.test.ts`: 14 todo, 4 test thật.
- Phía web, `lab-results-form.test.ts` có 23 todo và `lab-results-list.test.ts` có 20 todo.

Toàn workspace có 4.274 todo và 526 test chạy thật. Manual test ở đợt này phủ phần hành vi đó, nhưng chưa có
test hồi quy tự động cho controller và service của hồ sơ và xét nghiệm.

Quan sát nhỏ ngoài kỳ vọng: ở MT-264-02, dòng thứ 2 và thứ 3 của cùng một lần gửi có `createdAt` muộn hơn `updatedAt`
từ 1 đến 2 ms. Ngoài ra, `pnpm lint` có 1 cảnh báo cũ ở `apps/web/src/components/garmin/garmin-key-form.tsx:114`, nằm
ngoài F1.4.

## Câu hỏi còn mở

- Câu báo lỗi chuẩn cho `heightCm` và `smokingStatus` là câu trong tài liệu hay câu đang có trong code (MT-262-15, 17)?
- Thân JSON `null` hoặc chuỗi có cần câu riêng không, hay chấp nhận câu chung (MT-264-13)?
- Khi có khoá thật và phiếu đã che thông tin, cần chạy lại 16 ca đang hoãn của #266.
