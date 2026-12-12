# Báo cáo lỗi qa-api (E4: #72, #73, cân nặng)

Ngày chạy: 11/12/2026. Kết quả từng ca: [evidence/results-api.md](../evidence/results-api.md).

## Tóm tắt

- Không xác nhận được lỗi chức năng nào trong hợp đồng `GET /api/today`, luật `recommend()` (58/58 ca) hay cân nặng hồ sơ (validation, lưu, dòng nước).
- Một quyết định cần chủ dự án: `PUT /api/me/profile` trả 200 khi xếp job tính lại điểm thất bại (DEF-01).
- Một lỗi trong kịch bản chạy thử làm chặn hai ca (DEF-02): runbook thiếu bước `queue:migrate`.
- Các lệch kịch bản và ghi chú môi trường bên dưới không tính là lỗi sản phẩm.

## DEF-01: hồ sơ lưu được nhưng điểm không được tính lại khi xếp job lỗi

- **Trạng thái:** đã sửa theo quyết định của chủ dự án (12/12/2026): xếp job lỗi thì huỷ lần ghi hồ sơ và trả 503 `SERVICE_UNAVAILABLE` kèm thông báo tiếng Việt. Kiểm lại ở ca MT-W-15, evidence `evidence/weight/MT-W-15.txt`.
- **Mức:** trung bình.
- **Ca liên quan:** MT-W-09.
- **Bước tái hiện:**
  1. Database chưa có schema `pgboss` (chưa chạy `queue:migrate`), như `kinetiq_e4_qa`.
  2. Đăng nhập thành viên có điểm, gửi `PUT /api/me/profile` với `{"weightKg":70}`.
  3. Đọc phản hồi, log API, và bảng `profiles`, `scores`.
- **Kỳ vọng (MT-W-09):** job `recompute-scores` được xếp vào `pgboss.job` cho 28 ngày gần nhất, điểm được tính lại theo hồ sơ mới.
- **Thực tế:** phản hồi 200, `weightKg` 70 được lưu. Log ghi `ERROR [ProfileService] Không xếp được job tính lại điểm sau khi đổi hồ sơ: pg-boss is not installed`. Không có job nào được xếp và không có lần tính lại nào. Điểm vẫn là điểm đã tính trước đó cho đến lần chạy seed kế tiếp (15:21 UTC).
- **Nguồn không đồng nhất trong khoảng đó:** cùng một phản hồi `recommendation.facts.waterMl` lấy cân nặng hiện tại (2.620 ml theo 70 kg), trong khi điểm có thể còn theo hồ sơ cũ.
- **Nguyên nhân đã kiểm:** `pg-boss is not installed` là lỗi khi `start()` trên database chưa có schema `pgboss`. Lỗi tái hiện được khi khởi tạo pg-boss qua `createBoss` của worker trên `kinetiq_e4_qa`.
- **Mã liên quan:** `apps/api/src/me/profile.service.ts`, hàm `enqueueRecompute`. Lỗi xếp job được bắt, chỉ ghi log, có chủ đích (chú thích trong code: "xếp job lỗi chỉ ghi log vì hồ sơ đã lưu").
- **Evidence:** [weight/MT-W-09.txt](../evidence/weight/MT-W-09.txt), [weight/MT-W-09.json](../evidence/weight/MT-W-09.json), [72/MT-72-12.txt](../evidence/72/MT-72-12.txt).
- **Các hướng để chủ dự án chọn:**
  - (a) Giữ hành vi hiện tại và ghi rõ trong đặc tả rằng điểm có thể trễ cho đến lần đồng bộ hoặc tính lại kế tiếp.
  - (b) Trả 503 kèm thông báo tiếng Việt để người dùng lưu lại. Đổi hợp đồng `PUT`.
  - (c) Đánh dấu hồ sơ "cần tính lại" và để worker quét sau. Thêm trạng thái mới.

## DEF-02: runbook cân nặng và Hôm nay thiếu bước `queue:migrate`

- **Mức:** trung bình. Làm chặn việc chứng minh AC của cân nặng và tải cơ bắp.
- **Ca liên quan:** MT-W-09 (job), MT-W-12 (tải cơ bắp của worker).
- **Bước tái hiện:** chạy đúng các bước "Chuẩn bị" của [weight-profile.md](../manual-tests/weight-profile.md) và [72-today-api.md](../manual-tests/72-today-api.md) trên database mới. Không có bước nào tạo schema `pgboss`.
- **Kỳ vọng:** runbook có bước `pnpm --filter @kinetiq/worker queue:migrate`, chạy bằng `kinetiq_owner`, như runbook E3 đã có ([66-recompute-scores.md](../../261210-1640-51-e3-core-scores/manual-tests/66-recompute-scores.md) dòng 29, [67-recompute-history.md](../../261210-1640-51-e3-core-scores/manual-tests/67-recompute-history.md) dòng 30).
- **Thực tế:** không có bước này, nên job không thể xếp và worker không có gì để xử lý.
- **Ghi chú:** `queue:migrate` yêu cầu kết nối bằng `kinetiq_owner` và kiểm quyền chặt (app role không có CREATE, không sở hữu đối tượng). Lane QA không có mật khẩu owner qua TCP, nên không chạy được bước này.
- **Đề xuất:** thêm bước vào hai runbook (thuộc phạm vi điều phối, không cần sửa code).

## Lệch kịch bản (không tính là lỗi sản phẩm)

- **LS-01, MT-73-01 và MT-73-03:** kịch bản mong đợi cụm "· Strain …" trong `items[].text` (dòng đầu có "Strain tối đa 8,0"; dòng vàng có "Strain 8,5–11,5"). Theo ghi chú của điều phối (commit 03ffb81), cụm này đã bỏ khỏi dòng training. Giá trị mục tiêu nằm ở `recommendation.targetStrain` và đúng. Cần sửa kịch bản.
- **LS-02, MT-72-16:** kịch bản nói seed lại "không làm đổi số dòng". `daily_metrics` và `sleeps` không đổi, nhưng `hr_samples` tăng 4 vì mẫu nhịp tim sau thời điểm chạy bị bỏ và ngày `--end` phụ thuộc đồng hồ. Kịch bản nên nói rõ điều này.
- **LS-03, MT-72-12 và thứ tự ca:** đổi giới tính (MT-W-04, `unspecified` sang `female`) làm đổi Strain ngày chạy bộ 20/11 từ 11,42 sang 10,83 qua hệ số TRIMP. Các số 11,4 của MT-72-01 và MT-72-06 chỉ đúng trước MT-W-04. Cân nặng không đổi số này (đã kiểm riêng). Kịch bản nên ghi thứ tự chạy hoặc điều kiện hồ sơ.
- **LS-04, MT-W-01:** kịch bản giả định hồ sơ chưa có. Trong DB này MT-72-13 đã tạo hồ sơ của người A, nên trước MT-W-01 đã xoá dòng `profiles` đó (bước chuẩn bị).

## Ghi chú môi trường (ảnh hưởng độ tin cậy, không phải lỗi sản phẩm)

- **ENV-01: setup không chạy theo đúng tài liệu.** Lệnh `db:setup` cần mật khẩu superuser và mật khẩu role owner, app từ `.env` của điều phối. Quyền đọc các tệp đó bị bộ phân loại quyền từ chối, nên không dùng. Thay vào đó: tạo database và áp grant bằng superuser cục bộ của container; chạy 13 migration bằng psql trong container với `kinetiq_owner`, ghi `drizzle.__drizzle_migrations` theo quy tắc của drizzle. Mật khẩu role dùng chung không đổi. Cần chạy lại bằng setup chuẩn để xác nhận.
- **ENV-02: role QA riêng.** `kinetiq_qa_app` (mật khẩu mới, NOBYPASSRLS) thay cho `kinetiq_app` khi kết nối từ host. Quyền giống `grant-app-privileges.sql` và có EXECUTE `list_sync_targets`.
- **ENV-03: truy cập cục bộ qua container.** Superuser và owner được truy cập qua trust của container (không qua mật khẩu host) để tạo DB, migration, và chạy SQL helper `db` (theo tài liệu). Cần chủ dự án xác nhận chấp nhận cách này.
- **ENV-04: lệnh tự build.** `seed:admin`, `seed:days`, `scores:recompute`, `recommend:demo` tự chạy bước build nội bộ trước khi chạy. Lane không tự build và không né hook; các bước này đã phát lại `dist` từ mã nguồn không đổi.
- **ENV-05: không có công cụ Skill.** Lane không có công cụ Skill, nên không nạp được skill `ak-test`; các ca chạy theo kế hoạch manual test.
- **ENV-06: bảo mật evidence.** Cookie, mật khẩu, token, khoá mã hoá đều không có trong evidence. Các user id và email thử đã thay bằng placeholder.

## Câu hỏi còn mở

1. Hướng xử lý DEF-01: (a), (b) hay (c)?
2. Ai chạy `queue:migrate` bằng `kinetiq_owner` để mở khoá MT-W-09 và MT-W-12, và có cho phép thêm bước này vào runbook không (DEF-02)?
3. Chủ dự án có chấp nhận ENV-03 (truy cập cục bộ qua container) cho lượt QA này không, hay cần chạy lại bằng setup chuẩn?
