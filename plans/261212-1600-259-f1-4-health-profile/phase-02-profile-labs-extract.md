---
phase: 2
title: "Thẻ hồ sơ, trang xét nghiệm, API đọc phiếu"
status: completed
priority: P1
effort: "3 luồng song song"
dependencies: [1]
---

# Phase 2: Thẻ hồ sơ, trang xét nghiệm, API đọc phiếu

## Quyết định chốt sau đợt 1 (13/12/2026)

Đọc [đặc tả thiết kế](../../docs/design/health-profile.md) trước; đặc tả là nguồn câu chữ và bố cục, kể cả
chỗ lệch nhỏ so với các mục dưới (trang `/toi/ho-so` thay sheet, ô chọn nhu cầu ngủ thay nút **Dùng mặc
định**, token `attention`, các component đề xuất ở §9).

- **`fe-profile`:** đổi hút thuốc khỏi `Đã bỏ` thì gửi kèm `smokingQuitYear: null` (API không tự xoá và trả
  400 nếu thiếu). Lỗi 400 hiện nguyên `details[].message` của API cạnh ô theo `path`: API đã trả đúng câu
  của đặc tả (`profileFieldMessages()`).
- **`fe-labs`:** thẻ "Nên liên hệ cơ sở y tế" chỉ xét kết quả mới nhất của từng chỉ số (`other` theo tên).
- **`be-extract`:** tính lượt ngay khi nhận tệp hợp lệ và trước khi gọi Claude; client huỷ hay ngắt kết
  nối không hoàn lượt. Câu đồng ý là `LAB_EXTRACT_CONSENT_TEXT` ("Phiếu khám (ảnh hoặc PDF) …").

## `fe-profile` (#263)

`apps/web/src/app/toi/health-profile-card.tsx` (server component đọc `GET /api/me/profile`, chuyển
cookie như `lib/scores/load-score-day.ts`) và biểu mẫu client gọi `PUT /api/me/profile`, chỉ gửi trường
đã đổi. Đặt thẻ trong `toi/page.tsx` theo `health-profile.md`, thêm dòng liên kết **Kết quả xét nghiệm**
tới `/toi/xet-nghiem`. Ô số dùng `inputMode="numeric"` hoặc `decimal`, cân nặng nhận dấu phẩy
(`68,5`). Nhu cầu ngủ hiện mặc định theo tuổi khi `sleepNeedBaseMin = null` (14–17: 8g30p; 18–64:
7g30p; ≥ 65: 7g) và có nút **Dùng mặc định** gửi `null`. Năm bỏ thuốc chỉ hiện khi chọn **Đã bỏ**. Lỗi
400 lấy `details[].message` cạnh ô; 503 hiện câu của API. Chế độ mock dùng fixture.

- [x] Thẻ, biểu mẫu, liên kết; `it.todo` cho định dạng, gửi trường đã đổi, lỗi
- [x] `manual-tests/263-health-profile-card.md` gồm ca: lưu năm sinh rồi kiểm cờ `default_profile_used`
  biến mất sau khi worker tính lại; nhập cân nặng rồi kiểm màn Hôm nay có dòng nước

## `fe-labs` (#265)

`apps/web/src/app/toi/xet-nghiem/page.tsx` (danh sách nhóm theo lần khám) và
`lab-results-form.tsx` (client, nhận `initialValues` để luồng chụp phiếu dùng lại). Chọn chỉ số từ
`LAB_ANALYTES`, đơn vị theo chỉ số, `other` bắt buộc tên. Lưu một lần khám bằng `POST`, sửa dòng bằng
`PATCH`, xoá có xác nhận. Cờ ngoài khoảng tham chiếu và thẻ "Nên liên hệ cơ sở y tế" theo thiết kế.
Số hiển thị dấu phẩy thập phân (`5,8 mmol/L`).

- [x] Trang, biểu mẫu, sửa, xoá; `it.todo` cho quy đổi đơn vị, cờ ngoài khoảng, dòng `other`
- [x] `manual-tests/265-lab-results-pages.md`

## `be-extract` (#266)

**Khoá ở beta** (chủ dự án chốt 13/12/2026): Admin tự cấp khoá và ghi tay dòng
`ANTHROPIC_API_KEY=...` vào `/opt/kinetiq/.env` trên VPS. Luồng này chỉ thêm
`ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY:-}` vào `environment` của `kinetiq-api` trong
`infra/beta/compose.yaml` (không thêm cho web, worker), không sửa `deploy-remote.sh` để sinh khoá, và ghi
bước "Admin thêm khoá Claude API vào `/opt/kinetiq/.env` rồi `dc up --detach kinetiq-api`" vào
`docs/deployment-beta.md`. Khoá rỗng thì tính năng tắt (`503 FEATURE_DISABLED`, nút chụp ẩn) chứ
không làm API dừng.

Nạp skill `claude-api` trước khi viết. Thêm `@anthropic-ai/sdk` vào `apps/api`, biến
`ANTHROPIC_API_KEY` (và `LAB_EXTRACT_MODEL`, `LAB_EXTRACT_DAILY_LIMIT`) vào `.env.example` và
`docs/deployment-beta.md`. Không có khoá thì route trả `503` mã `FEATURE_DISABLED`, và
`GET /api/me/lab-results` thêm `extractEnabled: false` để FE ẩn nút.

`apps/api/src/me/lab-extract.{controller,service}.ts`, `POST /api/me/lab-results/extract`
(multipart: `file`, `consent`):

1. `FileInterceptor` với `memoryStorage`, giới hạn theo #260; kiểm MIME và chữ ký tệp (JPEG, PNG, WebP,
   PDF); `consent !== "true"` thì 400.
2. Đếm lượt trong ngày giờ Việt Nam (bảng nhỏ `lab_extract_usage(user_id, day, count)` có RLS, migration
   `0016`, hoặc bộ đếm có sẵn nếu repo đã có; luồng ghi lý do chọn). Quá lượt thì 429 tiếng Việt.
3. Gọi Claude: ảnh hoặc PDF dạng base64, câu lệnh hệ thống tiếng Việt yêu cầu chỉ chép số in trên
   phiếu, không đoán, không nhận xét y khoa; đầu ra ép theo JSON schema (tool use) khớp
   `ExtractLabResultsResponseSchema`; ánh xạ tên trên phiếu sang mã `LAB_ANALYTES`, không khớp thì
   `other`. Parse lại bằng Zod; dòng sai kiểu thành `value: null, confidence: "low"`.
4. Không log thân request, không log kết quả; log chỉ có mã người dùng, kích thước tệp, thời gian, số dòng.
5. Lỗi mạng, quá thời gian (30 giây), lỗi Claude: 503 tiếng Việt; không trừ lượt.

Thêm route vào `isolation-rules.ts`.

- [x] Route, giới hạn, ẩn tính năng khi thiếu khoá; `it.todo` cho kiểm tệp, đồng ý, lượt, parse
- [ ] Thử trên 3 phiếu thật đã che thông tin, ghi tỉ lệ đúng vào `reports/` (hoãn tới khi có khoá Claude và phiếu mẫu; không chặn Feature)
- [x] `manual-tests/266-lab-extract-api.md`
