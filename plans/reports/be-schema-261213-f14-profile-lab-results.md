# Báo cáo luồng `be-schema` (hồ sơ chiều cao, hút thuốc và kết quả xét nghiệm)

Nhánh `feat/f14-be-schema`, cắt từ `feat/f1.4-health-profile`. Database `kinetiq_f14_schema`, API thử cổng 4921.
Trạng thái: hoàn thành, hai commit cục bộ (hồ sơ; xét nghiệm kèm báo cáo này).

## Đã làm

**Hồ sơ.** Áp và xoá `profile-contract.patch`. Migration `0014_profiles_height_smoking.sql`: `height_cm`, `smoking_status`
(mặc định `unspecified`), `smoking_quit_year`, bốn CHECK (khoảng chiều cao, enum, năm bỏ thuốc 1900 đến năm hiện tại
giờ Việt Nam, năm bỏ thuốc chỉ đi với `former`). `schema/health.ts`, `ProfileService` (cột, `DEFAULT_PROFILE`), câu lỗi
tiếng Việt cho ba trường mới và thông báo thân rỗng liệt kê đủ bảy trường trong `profile-body.pipe.ts`.
`update()` kiểm lại `ProfileSchema` trên hồ sơ sau khi gộp (400 `VALIDATION_FAILED`) và chỉ xếp job tính lại khi thân có
`birthYear`, `sex`, `sleepNeedBaseMin` hoặc `weightKg`. OpenAPI sinh lại.

**Xét nghiệm.** Migration `0015_lab_results.sql`: bảng `lab_results`, CHECK `analyte` (13 mã) và `source`, chỉ mục
`(user_id, measured_on desc)`, RLS đúng mẫu 0009. `lab_results` vào `healthSchema` (nay 13 bảng cá nhân).
`apps/api/src/me/lab-results.{controller,service}.ts` và `lab-results-body.pipe.ts` với bốn endpoint đúng bảng phase-01:
`outOfRange` tính khi đọc bằng `isOutOfReferenceRange`, `PATCH` kiểm lại dòng sau khi gộp bằng `LabResultSchema`
(gồm `checkLine`), dòng của người khác và mã không phải UUID đều 404 cùng một câu. Bốn route vào `isolation-rules.ts`
(target mới `labResult`), fixture B có một dòng `lab_results`, OpenAPI đăng ký và sinh lại, `docs/database-schema.md` cập nhật.
Giá trị xét nghiệm không ghi log (service không log gì).

**Kiểm thử và tài liệu.** `it.todo` tiếng Việt cho service, pipe, controller, schema, OpenAPI, isolation. Test thật: pipe
hồ sơ (9 ca), pipe xét nghiệm (12 ca), `toLabResult` (4 ca). Manual test `manual-tests/262-profile-height-smoking.md`
(28 ca) và `manual-tests/264-lab-results-api.md` (39 ca). Checkbox `be-schema` trong phase-01 đã đánh dấu.

## Kiểm tra (trong worktree)

| Lệnh | Kết quả |
|---|---|
| `pnpm lint` | xanh (một cảnh báo có sẵn ở `apps/web/.../garmin-key-form.tsx`, không phải của luồng này) |
| `pnpm typecheck` | xanh |
| `pnpm test` | xanh; `apps/api` 37 đạt, `packages/contracts` 34 đạt |
| `pnpm run build` | xanh, `apps/api/openapi.json` sinh lại |
| `pnpm --filter @kinetiq/api isolation:check` | 76 route, 165 lượt: 165 đạt, 0 trượt, 0 chưa phân loại; bốn route lab-results và ca DB `lab_results` đều đạt |
| `rls:check` | RLS phủ đủ 13 bảng |
| migrate hai lần trên DB trống | cả hai thành công, lần hai không đổi gì |

Gọi thử API thật cổng 4921 (Admin seed): hồ sơ (400 khi `smokingQuitYear: 2019` lúc hồ sơ không phải `former`, 400 khi
`birthYear: 2020` làm năm bỏ thuốc trước năm sinh, 400 chiều cao 99, 200 chiều cao 172 kèm `former` 2019), xét nghiệm
(`GET` rỗng, `POST` ba dòng với `outOfRange` true/null/true, `POST` sai đơn vị 400 "Dòng 2: ...", `PATCH` 200 và 400,
`PATCH` mã lạ và mã không phải UUID 404, `DELETE` 204 rồi 404, không phiên 401). API đã dừng (PID 3589), không còn
process nào giữ cổng 4921. Dữ liệu thử đã xoá; tài khoản Admin seed còn trong `kinetiq_f14_schema`.

## Quyết định lệch plan hoặc chưa ghi trong plan

- `packages/contracts/src/scores.ts` (ngoài patch): `smokingQuitYear` dùng schema riêng (`QuitYearSchema`) thay vì
  `BirthYearSchema` để năm ở tương lai nhận câu "Năm bỏ thuốc không được ở tương lai", không phải câu về năm sinh. Chỉ đổi câu
  lỗi, miền giá trị không đổi.
- Đổi `smokingStatus` sang giá trị khác `former` khi hồ sơ đang có `smokingQuitYear` thì API trả 400 (ràng buộc kiểm trên hồ sơ
  sau khi gộp), client phải gửi kèm `smokingQuitYear: null`. Không tự xoá năm bỏ thuốc để không đoán ý người dùng. FE cần gửi cả hai.
- `lab_results.unit` là `NOT NULL` (chuỗi rỗng cho `other` không có đơn vị) để khớp `LabResultSchema.unit: string`. Plan chỉ ghi `unit text`.
- Thứ tự trả về: ngày khám giảm dần, cùng ngày giữ thứ tự thêm vào; `create` đặt `created_at` lệch nhau 1 ms theo thứ tự
  gửi để các dòng của một lần khám luôn đứng đúng thứ tự (cùng giao dịch nên `now()` trùng nhau).
- Không thêm CHECK DB cho đơn vị theo chỉ số hay tên của `other`: quy tắc nằm ở hợp đồng và API (ghi ở `docs/database-schema.md`).
- Không thêm gì vào `packages/contracts/src/lab-results.ts`.

## Ghi chú môi trường

- Hàng đợi pg-boss chưa có trong `kinetiq_f14_schema` (chưa chạy `queue:migrate`), nên `PUT { weightKg }` trả 503 và
  `PUT { heightCm }` trả 200: đúng hành vi mong muốn (đổi chiều cao không xếp job) và là ca MT-262-21. Phase 4 cần chạy
  `queue:migrate` trước các ca đếm job.
- `isolation:check` tự mở app ở cổng của `KINETIQ_API_PORT` (4921), nên không chạy cùng lúc với API thử.
- Các luồng sau (`fe-profile`, `fe-labs`, `be-extract`) cần `pnpm build` ở `packages/contracts` và `packages/db` sau khi merge
  vì `healthSchema` và `Profile` đổi.

## Câu hỏi còn mở

Không còn. Có một điểm nên xác nhận khi FE làm biểu mẫu hút thuốc: có chấp nhận việc FE phải gửi `smokingQuitYear: null`
cùng lúc khi đổi từ "Đã bỏ" sang trạng thái khác hay muốn API tự xoá năm bỏ thuốc.
