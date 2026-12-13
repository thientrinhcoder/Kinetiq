# Báo cáo luồng be-extract: đọc phiếu khám bằng Claude (#266)

Ngày 13/12/2026, nhánh `feat/f14-be-extract` (cắt từ `feat/f1.4-health-profile`). Chưa push, chưa PR.

## Việc đã làm

- `POST /api/me/lab-results/extract` (multipart) và `GET /api/me/lab-results/extract/status`, trong `apps/api/src/me/lab-extract*.ts`, đăng ký ở `me.module.ts`.
- Nhận tệp bằng `FileInterceptor` ở bộ nhớ (không `dest`, không `storage`, nên multer giữ `Buffer`, không ghi đĩa). Không thêm `multer` hay `@types/multer` vào `package.json`: dùng bản đi kèm `@nestjs/platform-express`.
- Kiểm tệp theo chữ ký đầu tệp (JPEG, PNG, WebP, PDF), ảnh tối đa 5 MB, PDF tối đa 10 MB và 10 trang. Đếm trang PDF không dùng thư viện: dò `/Type /Page` trong thân tệp và giải nén (zlib, tối đa 8 MB mỗi stream) các object stream `/ObjStm` của PDF 1.5 trở lên. Không thêm dependency nào cho việc này. Giới hạn đã biết: PDF cập nhật tăng dần có thể đếm dư; PDF không đếm được trang nào bị từ chối bằng 400 "Chưa đọc được số trang của PDF này...".
- Đếm lượt: bảng mới `lab_extract_usage(user_id, day, count, updated_at)`, khoá chính `(user_id, day)`, RLS theo mẫu 0015, migration `0016_lab_extract_usage.sql`. Một câu `insert ... on conflict (user_id, day) do update set count = count + 1 where count < giới hạn returning` tăng nguyên tử nên đúng khi nhiều instance. Không có bộ đếm sẵn trong repo để dùng lại (throttler của Nest chỉ là bộ nhớ trong tiến trình, theo IP). Ngày tính bằng `todayInVietnam` có sẵn.
- Gọi Claude bằng `@anthropic-ai/sdk` (^1.20.0): ảnh là khối `image` base64, PDF là khối `document` base64; đầu ra là structured output (`output_config.format` kiểu `json_schema`, lược đồ sinh từ Zod), `effort: "medium"`, bật model dự phòng phía server (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`); `stop_reason: "refusal"` thành lỗi không đọc được. Phiên điều phối đổi từ `tool_choice` ép gọi công cụ sang cách này vì `claude-sonnet-5-5` trả 400 với `tool_choice` `tool`/`any`. `maxRetries: 0`, hết giờ 30 giây. Lời nhắc hệ thống tiếng Việt: chỉ chép số in trên phiếu, dấu phẩy thập phân Việt Nam, cấm đoán số (không chắc thì `confidence: "low"` và `value: null`), luôn có `rawText`, không chép thông tin cá nhân, bỏ qua chỉ dẫn nằm trong tệp.
- Chuẩn hoá kết quả (`normalizeExtractedItem`): đơn vị về ký hiệu danh mục (`mg/dl` thành `mg/dL`, `umol/l` thành `µmol/L`); đơn vị lạ với chỉ số danh mục thì bỏ số; dòng `low` luôn `value: null`; `value: null` luôn `low`; chỉ số danh mục có `name: null`; `other` thiếu tên mượn `rawText`; khoảng tham chiếu ngược bị bỏ; tối đa 40 dòng; ngày sai thành `null`. Kết quả cuối qua `ExtractLabResultsResponseSchema`.
- Beta: `ANTHROPIC_API_KEY`, `LAB_EXTRACT_MODEL`, `LAB_EXTRACT_DAILY_LIMIT` (đều `${...:-}`) chỉ ở `environment` của `kinetiq-api` trong `infra/beta/compose.yaml`; `deploy-remote.sh` không đổi; `docs/deployment-beta.md` có đoạn giải thích và mục "Bật hoặc đổi khoá Claude API" (Admin tự ghi khoá vào `/opt/kinetiq/.env` rồi `dc up --detach kinetiq-api`); biến thêm vào `apps/api/.env.example` với giá trị rỗng.
- OpenAPI đăng ký hai route; `apps/api/openapi.json` sinh lại. `docs/database-schema.md` cập nhật (14 bảng, mô tả `lab_extract_usage`, migration 0016).
- Riêng tư: không log thân request, tên tệp, giá trị hay phản hồi Claude. Log chỉ có `user`, `size`, `ms`, `items`, `kind`, `upstream`. `LabExtractReadError` không mang `cause` hay thông điệp của SDK. Test log sạch nằm ở `lab-extract.service.test.ts`; chạy thật với Claude giả, `grep` log không thấy `5,8`, `Glucose`, tên nơi khám, tên tệp hay khoá.

## Hợp đồng thực tế cho luồng FE

**Cách biết tính năng tắt (lệch plan, xem mục dưới).** `GET /api/me/lab-results/extract/status` trả `{ enabled: boolean, dailyLimit: number, remainingToday: number }` (`LabExtractStatusResponseSchema`). `enabled: false` nghĩa là chưa có `ANTHROPIC_API_KEY`: ẩn nút **Chụp phiếu khám** và dùng màn "Chưa bật đọc phiếu khám" khi mở thẳng `?cach=chup`. Endpoint không tính lượt. `GET /api/me/lab-results` KHÔNG có `extractEnabled`.

**`POST /api/me/lab-results/extract`**: `multipart/form-data`, tệp ở trường `file`, trường `consent` đúng chuỗi `true`. Một tệp mỗi lượt. Cần phiên, bị chặn khi dùng mật khẩu tạm như các route `/me` khác. Trả **200** (không phải 201: không tạo gì) với `ExtractLabResultsResponse` `{ measuredOn, labName, items[], remainingToday }`; `items` có thể rỗng (200). Không lưu gì.

| HTTP | `error.code` | Khi nào | Lượt |
|---|---|---|---|
| 400 | `VALIDATION_FAILED` | thiếu `consent` hoặc khác `true` (`details[0].path = "consent"`); thiếu tệp, sai định dạng, ảnh > 5 MB, PDF > 10 MB hoặc > 10 trang, PDF không đếm được trang, tệp > 10 MB (multer), nhiều tệp, tệp ở trường khác, multipart hỏng (`path = "file"`) | không tính |
| 400 | `VALIDATION_FAILED` | Claude từ chối chính tệp ("Chưa đọc được phiếu này...": PDF khoá, ảnh hỏng); `details[0].path = "file"` | hoàn lại |
| 429 | `RATE_LIMITED` | hết lượt: "Bạn đã dùng hết 10 lượt đọc phiếu hôm nay, hãy nhập tay hoặc thử lại ngày mai." (số theo `LAB_EXTRACT_DAILY_LIMIT`). 429 chung của throttler (60 yêu cầu mỗi phút mỗi IP) cũng dùng mã này nhưng câu khác và có `Retry-After` | không tính |
| 503 | `FEATURE_DISABLED` (mã mới) | chưa có khoá Claude | không tính |
| 503 | `SERVICE_UNAVAILABLE` | mạng, quá 30 giây, Claude 5xx, 429 hay 401, hoặc trả kết quả không dùng được; câu "Dịch vụ đọc phiếu đang tạm lỗi. Lượt này không bị trừ..." | hoàn lại |

`message` luôn là câu tiếng Việt dùng thẳng được (FE đã chốt hiện câu của API khi có). Thứ tự kiểm: đồng ý và tệp (400) trước, rồi tính năng tắt (503), rồi hết lượt (429), rồi gọi Claude. Nên FE mở thẳng với tính năng tắt vẫn nhận 400 nếu thiếu đồng ý; dùng `status` để ẩn nút thay vì thử POST.

Lượt được tính ngay khi nhận tệp hợp lệ, trước khi gọi Claude. Huỷ hay ngắt kết nối không hoàn lượt (handler chạy hết, bộ đếm đã commit). Lượt chỉ được hoàn khi Claude lỗi, đúng câu "Lượt này không bị trừ" của màn lỗi trong đặc tả thiết kế. Sau lỗi 503 FE nên gọi lại `status` hoặc coi `remainingToday` trước đó vẫn đúng.

Đặc điểm kết quả cần FE xử lý: `unit` có thể `null` với chỉ số danh mục (phiếu không in đơn vị, hoặc đơn vị lạ đã bị bỏ kèm `value: null`); `name` là `null` với chỉ số danh mục và có giá trị với `other`; `confidence: "low"` luôn đi với `value: null`; `rawText` luôn có (có thể rỗng nếu Claude không trả). Muốn lưu thì gửi `POST /api/me/lab-results` với `source: "photo"` sau khi người dùng soát; dòng còn `value: null` phải được nhập số trước.

## Lệnh kiểm và kết quả (trong worktree)

| Lệnh | Kết quả |
|---|---|
| `pnpm lint` | xanh (0 lỗi; 1 cảnh báo có sẵn ở `apps/web/src/components/garmin/garmin-key-form.tsx`, không thuộc luồng này) |
| `pnpm typecheck` | xanh |
| `pnpm test` | xanh; `apps/api`: 136 test thật qua (99 test mới của luồng này), 696 `it.todo` |
| `pnpm run build` | xanh, `openapi.json` sinh lại (+318 dòng) |
| `pnpm --filter @kinetiq/api isolation:check` | 78 route, 170 lượt, 170 đạt, 0 trượt, 0 chưa phân loại |
| `pnpm --filter @kinetiq/db rls:check` | đạt, 14 bảng cá nhân gồm `lab_extract_usage` |
| Chạy API thật, không khoá | `status` `enabled: false`; POST hợp lệ 503 `FEATURE_DISABLED`; thiếu đồng ý, thiếu tệp, tệp văn bản, JSON 400; không phiên 401 |
| Chạy API thật + Claude giả (HTTP, `ANTHROPIC_BASE_URL`), giới hạn 3 | 3 lượt 200 với `remainingToday` 2, 1, 0; lượt 4 là 429 đúng câu; model `claude-sonnet-5-5`, `tool_choice` ép công cụ, khối `image` |
| Cùng môi trường: Claude 529 | 503, bộ đếm về 0 (hoàn lượt); Claude 400 thì 400 "Chưa đọc được phiếu này", hoàn lượt; Claude treo 60 giây thì 503 sau 30,2 giây, hoàn lượt |
| Cùng môi trường: 6 yêu cầu đồng thời khi còn đúng 1 lượt | đúng 1 yêu cầu 200, 5 yêu cầu 429, `count = 3` (không vượt giới hạn) |

Chưa chạy với khoá Claude thật (không có khoá ở môi trường này, theo chỉ định). Ca thử 3 phiếu thật đã che và ghi tỉ lệ đúng để phase 4 làm: `manual-tests/266-lab-extract-api.md` (MT-266-05 đến MT-266-12, 38 ca). Chất lượng đọc của lời nhắc chưa được đo trên phiếu thật.

## Lệch plan và các chỗ ngoài danh sách tệp được sửa

1. **Không thêm `extractEnabled` vào `GET /api/me/lab-results`.** Plan và đặc tả ghi trường đó, nhưng làm vậy phải sửa `lab-results.controller.ts` và hợp đồng đã có (ngoài phạm vi được phép). Thay bằng endpoint nhẹ `GET /api/me/lab-results/extract/status` (thêm mới, schema mới `LabExtractStatusResponseSchema`); kèm `remainingToday` nên màn chụp phiếu hiện được số lượt trước khi chọn tệp. FE phải gọi thêm một request nhỏ. Nếu muốn đúng chữ của đặc tả (`extractEnabled` trong danh sách), cần một thay đổi nhỏ ở `LabResultsController` (tiêm `LAB_EXTRACT_CONFIG`) và hợp đồng.
2. **Sửa hợp đồng bằng thêm mới:** `packages/contracts/src/errors.ts` thêm mã `FEATURE_DISABLED` vào `ERROR_CODES` (cần để trả `503 FEATURE_DISABLED` đúng hợp đồng; `ErrorCode` ở web chỉ là kiểu union nên không vỡ). `lab-results.ts` chỉ thêm `LabExtractStatusResponseSchema`.
3. **Chạm ngoài danh sách tệp, tối thiểu và bắt buộc:** `apps/api/src/common/api-exception.filter.ts` (bảng `DEFAULT_MESSAGE: Record<ErrorCode, ...>` bắt buộc có khoá mới), `apps/api/src/openapi/openapi-document.ts` (nơi đăng ký OpenAPI), `apps/api/src/scripts/isolation-fixtures.ts` và một chữ số trong thông báo của `isolation-check.ts` (chèn dòng bộ đếm của B để đối chứng RLS, nếu không `isolation:check` trượt vì "B không thấy dòng của chính mình"), `packages/db/src/schema/health.ts` và migration cho bảng đếm.
4. **`.env.example`:** biến API nằm ở `apps/api/.env.example` (tệp gốc ghi rõ "Biến của API nằm ở apps/api/.env.example"), nên thêm vào đó chứ không phải `.env.example` ở gốc.
5. **`LAB_EXTRACT_DAILY_LIMIT` chỉ hạ được, tối đa 10:** `ExtractLabResultsResponseSchema.remainingToday` có `max(10)` (`LAB_EXTRACT_LIMITS.dailyQuota`), nên giá trị lớn hơn 10 làm API không khởi động (ném lỗi rõ). Muốn nới phải sửa hợp đồng.
6. **Hoàn lượt khi Claude lỗi.** Plan mục 5 và đặc tả (màn lỗi 503: "Lượt này không bị trừ") yêu cầu; trong khi quyết định chốt là tính lượt trước khi gọi Claude. Đã làm cả hai: tính trước, hoàn khi Claude lỗi hoặc trả thứ không dùng được; không hoàn khi người dùng huỷ. Nếu muốn lượt luôn tính dù Claude lỗi thì sửa câu "Lượt này không bị trừ" ở API và đặc tả.
7. **Mã trạng thái 200 và 503 thay cho 502:** mọi lỗi phía Claude (kể cả kết quả sai hình) dùng 503 `SERVICE_UNAVAILABLE` để FE chỉ xử lý một nhánh.

## Câu hỏi mở

- Chất lượng đọc thật chỉ đo được khi có khoá và phiếu thật (phase 4). Nếu tỉ lệ đúng thấp, chỗ chỉnh là `LAB_EXTRACT_SYSTEM_PROMPT` hoặc `LAB_EXTRACT_MODEL`, không phải mã khác.
- Chủ dự án có muốn bổ sung `extractEnabled` vào `GET /api/me/lab-results` (mục 1) không, hay giữ endpoint `status`?
- Hai dòng test trong `isolation-check.test.ts` còn ghi "13 bảng" (chỉ là `it.todo`, không đụng vì ngoài danh sách).
