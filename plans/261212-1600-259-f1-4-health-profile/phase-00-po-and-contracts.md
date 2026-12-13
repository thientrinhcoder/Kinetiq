---
phase: 0
title: "Chốt PO và hợp đồng"
status: completed
priority: P1
effort: "phiên điều phối"
dependencies: []
---

# Phase 0: Chốt PO và hợp đồng

Phiên điều phối cắt `feat/f1.4-health-profile` từ `origin/main`.

## #260 PO

Đã chốt với chủ dự án ngày 12/12/2026 (bốn dòng acid uric, creatinin, ALT, AST được thêm theo lựa chọn; giới hạn, lượt, model theo đề xuất; câu đồng ý dùng bản ngắn ở mục 5). Hỏi chủ dự án (dùng `AskUserQuestion`, ví dụ tiếng Việt thật theo quy tắc hỏi của chủ dự án) rồi ghi vào
`docs/lab-results-catalog.md` và bảng quyết định của [plan.md](./plan.md):

1. **Danh mục bản đầu.** Đề xuất:

   | Mã | Tên hiển thị | Đơn vị nhận | Ghi chú |
   |---|---|---|---|
   | `glucose_fasting` | Glucose lúc đói | mmol/L, mg/dL | 1 mmol/L = 18,016 mg/dL |
   | `hba1c` | HbA1c | %, mmol/mol | |
   | `cholesterol_total` | Cholesterol toàn phần | mmol/L, mg/dL | 1 mmol/L = 38,67 mg/dL |
   | `ldl_c` | LDL-C | mmol/L, mg/dL | như trên |
   | `hdl_c` | HDL-C | mmol/L, mg/dL | như trên |
   | `triglycerides` | Triglycerid | mmol/L, mg/dL | 1 mmol/L = 88,57 mg/dL |
   | `bp_systolic`, `bp_diastolic` | Huyết áp tâm thu, tâm trương | mmHg | |
   | `uric_acid` | Acid uric | µmol/L, mg/dL | 1 mg/dL = 59,48 µmol/L |
   | `creatinine` | Creatinin | µmol/L, mg/dL | 1 mg/dL = 88,4 µmol/L |
   | `alt`, `ast` | ALT (GPT), AST (GOT) | U/L | |
   | `other` | Chỉ số khác | tự do | tên do người dùng nhập |

2. **Tệp nhận:** JPEG, PNG, WebP (sau thu nhỏ ở FE), PDF; đề xuất ảnh ≤ 5 MB, PDF ≤ 10 trang và ≤ 10 MB.
3. **Lượt đọc:** đề xuất 10 lượt/người/ngày giờ Việt Nam.
4. **Model:** đề xuất `claude-sonnet-5-5`. Phiên `be-extract` nạp skill `claude-api` trước khi viết code.
5. **Câu đồng ý** (đã chốt): *"Phiếu khám (ảnh hoặc PDF) được gửi tới Claude API (Anthropic) để đọc
   số và không được lưu lại. Kết quả chỉ để tham khảo, không phải chẩn đoán."* (đổi ngày 13/12/2026)

- [x] `docs/lab-results-catalog.md` có bảng danh mục, quy đổi, giới hạn, câu đồng ý
- [x] Bảng quyết định trong `plan.md` cập nhật theo câu trả lời

## Hợp đồng

> **Đã chuyển sang `be-schema` (#262), chủ dự án chốt 13/12/2026.** Mở rộng `ProfileSchema` làm
> `ProfileService` đỏ khi bảng `profiles` chưa có cột mới, nên hợp đồng hồ sơ đi cùng migration 0017. Bản
> đã viết và chạy xanh ở phase 0 nằm trong [profile-contract.patch](./profile-contract.patch).

`packages/contracts/src/scores.ts`, mở rộng `ProfileSchema`:

```ts
heightCm: z.number().min(HEIGHT_CM_RANGE.min).max(HEIGHT_CM_RANGE.max).nullable(), // 100–230
smokingStatus: z.enum(["never", "former", "current", "unspecified"]),
smokingQuitYear: BirthYearSchema.nullable(), // chỉ có khi former
```

`UpdateProfileRequestSchema` thêm `refine`: `smokingQuitYear` khác null thì `smokingStatus` phải là
`former` (khi gửi cùng). `DEFAULT_PROFILE` của API thêm `heightCm: null, smokingStatus: "unspecified",
smokingQuitYear: null`.

`packages/contracts/src/lab-results.ts` (mới):

- `LAB_ANALYTES` (danh mục ở trên, mã, tên, đơn vị nhận) và `convertLabValue(value, from, to)`.
- `LabResultSchema`: `id`, `measuredOn` (`YYYY-MM-DD`), `analyte`, `name` (bắt buộc khi `other`),
  `value` (số), `unit`, `refLow`, `refHigh`, `refText`, `labName`, `source` (`manual` | `photo`),
  `outOfRange` (chỉ đọc, `null` khi không có khoảng tham chiếu), `createdAt`, `updatedAt`.
- `CreateLabResultsRequestSchema`: `{ measuredOn, labName?, source, items: [...] }`, 1–40 dòng.
- `UpdateLabResultRequestSchema`: partial của một dòng.
- `LabResultListResponseSchema`: `{ results: LabResult[] }` cho `GET` và `201` của `POST`.
- `ExtractLabResultsFieldsSchema`: trường multipart `consent: "true"`; `LAB_EXTRACT_LIMITS`,
  `LAB_EXTRACT_CONSENT_TEXT`, `isOutOfReferenceRange(value, refLow, refHigh)`.
- `convertLabValue(analyte, value, from, to)` nhận thêm `analyte` vì mmol/L → mg/dL khác hệ số giữa
  glucose, cholesterol, triglycerid.
- `ExtractLabResultsResponseSchema`: `{ measuredOn: string | null, labName: string | null, items:
  { analyte, name, value: number | null, unit, refLow, refHigh, refText, rawText, confidence: "high" |
  "low" }[], remainingToday: number }`.

Fixture tiếng Việt thật trong `packages/contracts/src/fixtures/lab-results.ts` (ví dụ phiếu Medlatec
05/12/2026: glucose 5,8 mmol/L 3,9–6,4; HbA1c 5,9 % < 5,7; LDL-C 3,6 mmol/L < 3,4).

- [x] Hợp đồng `lab-results.ts` và fixture; test và `it.todo` cho schema (ca thường, biên, lỗi)
- [x] Hợp đồng hồ sơ viết xong, chuyển sang #262 dưới dạng patch
- [x] `pnpm typecheck`, `pnpm test` xanh trên nhánh tích hợp
