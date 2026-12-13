# Manual test: kết quả xét nghiệm (`/api/me/lab-results`)

Phục vụ story #264. Danh mục và quy tắc ở [lab-results-catalog](../../../docs/lab-results-catalog.md); hợp đồng ở
`packages/contracts/src/lab-results.ts`; migration `packages/db/drizzle/0018_lab_results.sql`; mã ở
`apps/api/src/me/lab-results.*`. Cách tạo tài khoản, hàm `login`/`call`/`db` dùng lại từ
[profile-api.md của E3](../../261210-1640-51-e3-core-scores/manual-tests/profile-api.md).

## Chuẩn bị

- Database `kinetiq_f14_qa`, API cổng `4951` như [262](./262-profile-height-smoking.md). Cần Admin, Trần Thị Lan (A) và
  Nguyễn Minh Anh (B), mỗi người một cookie jar.
- Ghi chú: giá trị xét nghiệm không được xuất hiện trong log API; kiểm bằng cách đọc log sau các ca bên dưới.
- Mã ví dụ: `LAN_ID`, `ANH_ID`; dòng của Lan lưu ở biến `ROW_*`.

## Ca kiểm thử

| Mã | Chuẩn bị | Bước | Dữ liệu | Kỳ vọng |
|---|---|---|---|---|
| MT-264-01 | Lan chưa có kết quả nào | `GET /api/me/lab-results` | không | 200 `{ "results": [] }` |
| MT-264-02 | như MT-264-01 | `POST` | `{ measuredOn: "2026-12-05", labName: "Bệnh viện Đa khoa Hà Đông", source: "manual", items: [ { analyte: "hba1c", value: 6.1, unit: "%", refHigh: 5.7 }, { analyte: "ldl_c", value: 130, unit: "mg/dL", refText: "< 100" }, { analyte: "other", name: "Vitamin D", value: 28.4, unit: "ng/mL", refLow: 30, refHigh: 100 } ] }` | 201 `{ results }` đúng 3 dòng theo thứ tự gửi; mỗi dòng có `id`, `source: "manual"`, `createdAt`; `outOfRange` lần lượt `true`, `null`, `true`; không có `userId` trong thân |
| MT-264-03 | sau MT-264-02 | `psql`: `select analyte, value, unit, source, user_id from lab_results` | không | 3 dòng, `user_id` = `LAN_ID`, `value` 6.1, 130, 28.4 |
| MT-264-04 | sau MT-264-02 | `POST` | `{ measuredOn: "2026-06-03", source: "photo", items: [ { analyte: "glucose_fasting", value: 5.4, unit: "mmol/L", refLow: 3.9, refHigh: 6.1 } ] }` | 201; `outOfRange` `false`; `source` `photo` |
| MT-264-05 | sau MT-264-04 | `GET` | không | 200; 4 dòng, ba dòng ngày 2026-12-05 trước (đúng thứ tự gửi), dòng 2026-06-03 sau cùng |
| MT-264-06 | | `POST` | `items` 40 dòng hợp lệ | 201, trả 40 dòng |
| MT-264-07 | | `POST` | `items` 41 dòng, rồi `items: []` | cả hai 400 `VALIDATION_FAILED`, path `items`, "Cần gửi từ 1 đến 40 dòng kết quả."; không dòng nào được lưu |
| MT-264-08 | | `POST` | dòng 1 hợp lệ, dòng 2 `{ analyte: "ldl_c", value: 130, unit: "mg" }` | 400, `details[0]` `{ path: "items.1.unit", message: "Dòng 2: Đơn vị phải là một trong: mmol/L, mg/dL" }`; dòng 1 cũng không được lưu (đếm `lab_results` không đổi) |
| MT-264-09 | | `POST` | `{ analyte: "other", value: 12, unit: "" }` không có `name` | 400, path `items.0.name`, "Dòng 1: Cần nhập tên chỉ số" |
| MT-264-10 | | `POST` | `{ analyte: "other", name: "Vitamin D", value: 28.4, unit: "" }` | 201 (`other` nhận đơn vị trống) |
| MT-264-11 | | `POST` | `{ analyte: "hba1c", value: 6.1, unit: "%", refLow: 6, refHigh: 5 }` | 400, path `items.0.refHigh`, "Dòng 1: Cận trên phải lớn hơn hoặc bằng cận dưới" |
| MT-264-12 | | `POST` | `measuredOn: "05/12/2026"`; `source: "scan"`; `value: "6.1"`; `analyte: "glucose"` | mỗi ca 400 với câu tiếng Việt theo trường (ví dụ "Ngày đo phải có dạng YYYY-MM-DD, ví dụ 2026-12-05."), không lộ câu tiếng Anh của Zod |
| MT-264-13 | | `POST` thân `null`, `[]`, `"abc"` | không | cả ba 400 `VALIDATION_FAILED`; `[]` có `details` "Thân yêu cầu phải là một đối tượng JSON."; `null` và `"abc"` bị bộ đọc JSON chặn trước nên chỉ có câu chung "Dữ liệu gửi lên không hợp lệ." |
| MT-264-14 | | `POST` kèm `userId` của B | thân hợp lệ có thêm `"userId": "<ANH_ID>"` | 201; `select user_id` ra `LAN_ID`; B không có dòng mới |
| MT-264-15 | Lan có dòng HbA1c `ROW_HBA1C` (6,1, refHigh 5,7) | `PATCH /api/me/lab-results/<ROW_HBA1C>` | `{ "value": 5.5 }` | 200 trả dòng `value` 5.5, `outOfRange` `false`, `updatedAt` mới hơn `createdAt`; `source`, `measuredOn` giữ nguyên |
| MT-264-16 | như MT-264-15 | `PATCH` | `{ "refLow": null, "refHigh": null }` | 200 `outOfRange` `null` |
| MT-264-17 | như MT-264-15 | `PATCH` | `{ "analyte": "other" }` (dòng chưa có tên) | 400, path `name`, "Cần nhập tên chỉ số" |
| MT-264-18 | như MT-264-15 | `PATCH` | `{ "unit": "mg/dL" }` | 400, path `unit`, "Đơn vị phải là một trong: %, mmol/mol"; dòng DB không đổi |
| MT-264-19 | như MT-264-15 | `PATCH` | `{ "refLow": 9 }` khi `refHigh` đang 5,7 | 400, path `refHigh`, "Cận trên phải lớn hơn hoặc bằng cận dưới" |
| MT-264-20 | như MT-264-15 | `PATCH` | `{ "source": "photo" }`, rồi `{}` | cả hai 400 "Cần ít nhất một trường để cập nhật"; `source` vẫn `manual` |
| MT-264-21 | như MT-264-15 | `PATCH` | `{ "value": 5.5, "source": "photo", "userId": "<ANH_ID>" }` | 200; chỉ `value` đổi, `source` và chủ dòng giữ nguyên |
| MT-264-22 | | `PATCH` | `{ "value": "6.1" }`, `{ "measuredOn": "2026-13-40" }` | 400 với câu tiếng Việt theo trường |
| MT-264-23 | B có dòng `ROW_ANH` | Lan `PATCH /api/me/lab-results/<ROW_ANH>` | `{ "value": 1 }` | 404 `NOT_FOUND` "Không tìm thấy kết quả xét nghiệm này."; dòng của B không đổi (so `md5` hàng) |
| MT-264-24 | | `PATCH` mã không tồn tại `00000000-0000-4000-8000-000000000000` và mã `abc` | `{ "value": 1 }` | cả hai 404, cùng thân với MT-264-23 (không phân biệt "không tồn tại" và "của người khác") |
| MT-264-25 | Lan có `ROW_HBA1C` | `DELETE /api/me/lab-results/<ROW_HBA1C>` | không | 204 không thân; `GET` không còn dòng đó |
| MT-264-26 | sau MT-264-25 | `DELETE` lại cùng mã | không | 404 |
| MT-264-27 | | Lan `DELETE /api/me/lab-results/<ROW_ANH>` | không | 404; dòng của B còn nguyên |
| MT-264-28 | | Admin `DELETE` và `PATCH` dòng của Lan | không | 404 (Admin đọc được ở tầng RLS nhưng route `/me` chỉ chạm dòng của chính mình); dòng của Lan còn nguyên |
| MT-264-29 | Lan và B đều có kết quả | Lan `GET`; Admin `GET` | không | mỗi người chỉ thấy dòng của mình; Admin không thấy dòng của Lan |
| MT-264-30 | | Không cookie, không bearer | bốn route | 401 `UNAUTHENTICATED`; tài khoản mật khẩu tạm 403 `PASSWORD_CHANGE_REQUIRED` |
| MT-264-31 | DB đã migrate | `psql`: `insert into lab_results(user_id, measured_on, analyte, value, unit, source) values (<id>, '2026-12-05', 'glucose', 5, 'mmol/L', 'manual')`; thay `source` bằng `'scan'` | không | lỗi `lab_results_analyte_check`, rồi `lab_results_source_check` |
| MT-264-32 | DB đã migrate | `psql` đặt `app.user_id = <ANH_ID>`, `app.role = 'member'` rồi `select * from lab_results`; thêm `insert` với `user_id = <LAN_ID>` | không | `select` chỉ ra dòng của B; `insert` thay mặt Lan bị RLS chặn (`new row violates row-level security policy`) |
| MT-264-33 | | `psql` đặt `app.role = 'admin'` rồi `select`, `update`, `delete` dòng của Lan | không | `select` ra dòng của mọi người; `update` và `delete` tác động 0 dòng |
| MT-264-34 | | Xoá user Lan | `delete from "user" where id = <LAN_ID>` | mọi dòng `lab_results` của Lan bị xoá theo (cascade) |
| MT-264-35 | Chạy migrate hai lần liên tiếp trên database trống | `pnpm --filter @kinetiq/db migrate` ×2 | không | cả hai lần thành công; lần hai không đổi gì; `\d lab_results` có chỉ mục `lab_results_user_measured_idx` (user_id, measured_on DESC) |
| MT-264-36 | DB đã migrate | `pnpm --filter @kinetiq/db rls:check` | không | `lab_results` ĐẠT, RLS phủ đủ 13 bảng cá nhân |
| MT-264-37 | Database sạch | `pnpm --filter @kinetiq/api isolation:check` | không | 4 route `/api/me/lab-results` đều ĐẠT: A nhận 200 danh sách rỗng không chứa dấu của B ở GET, 400 ở POST, 404 ở PATCH và DELETE; ca DB "lab_results của B" ĐẠT; tổng 0 trượt |
| MT-264-38 | Sau MT-264-02 đến MT-264-25 | Đọc log API | không | không dòng log nào chứa giá trị xét nghiệm (6.1, 130, 28.4), tên chỉ số tự nhập hay tên nơi khám |
| MT-264-39 | | Mở `apps/api/openapi.json` | không | có `GET, POST /api/me/lab-results`, `PATCH, DELETE /api/me/lab-results/{id}`; components có `LabResult`, `LabAnalyte` (13 mã), `CreateLabResultsRequest`, `UpdateLabResultRequest`, `LabResultListResponse` |
