# Manual test: cân nặng trong hồ sơ (`GET/PUT /api/me/profile`)

Phục vụ #73 (cân nặng làm đầu vào tải sức mạnh của Strain). Luồng `be-weight` trong
[phase-01](../phase-01-design-rules-weight.md); báo cáo [reports/be-weight-report.md](../reports/be-weight-report.md).
Hợp đồng: `ProfileSchema.weightKg`, `WEIGHT_KG_RANGE` trong `packages/contracts/src/scores.ts`.
Migration: `packages/db/drizzle/0012_profiles_weight_kg.sql`. Cách tạo tài khoản, hàm `login`/`call`/`db`
dùng lại từ [profile-api.md của E3](../../261210-1640-51-e3-core-scores/manual-tests/profile-api.md).

## Chuẩn bị

- Database `kinetiq_e4_weight` trên `kinetiq-postgres` (cổng 5433); `.env` gốc và `apps/api/.env` trỏ về đó,
  API cổng `4821`. Kiểm cổng trống: `lsof -i :4821`.
- `pnpm install && pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate && pnpm --filter @kinetiq/worker queue:migrate` (tạo hàng đợi pg-boss, cần cho ca xếp job tính lại), rồi biên dịch
  toàn repo (`pnpm build`) để API chạy được, tạo Admin (`seed:admin`) và thành viên Trần Thị Lan theo tệp E3.
- Dùng cookie jar của Lan; `DBNAME=kinetiq_e4_weight`.

## Ca kiểm thử

| Mã | Chuẩn bị | Bước | Dữ liệu | Kỳ vọng |
|---|---|---|---|---|
| MT-W-01 | Lan chưa có dòng `profiles` | `GET /api/me/profile` | không | 200 `{ birthYear: null, sex: "unspecified", sleepNeedBaseMin: null, weightKg: null }` |
| MT-W-02 | như MT-W-01 | `PUT /api/me/profile` | `{ "weightKg": 68.5 }` | 200, `weightKg` 68.5, ba trường kia mặc định; `select weight_kg from profiles` ra 68.5 |
| MT-W-03 | sau MT-W-02 | `GET /api/me/profile` | không | 200 `weightKg` 68.5 |
| MT-W-04 | sau MT-W-02 | `PUT` | `{ "sex": "female" }` | 200, `weightKg` vẫn 68.5 (trường không gửi giữ nguyên) |
| MT-W-05 | | `PUT` | `{ "weightKg": 30 }` rồi `{ "weightKg": 250 }` | cả hai 200, giá trị lưu đúng 30 và 250 |
| MT-W-06 | | `PUT` | `{ "weightKg": 29.9 }` rồi `{ "weightKg": 250.1 }` | cả hai 400 `VALIDATION_FAILED`, `details[0].path` = `weightKg`, message "Cân nặng phải là số kg từ 30 đến 250, hoặc null để xoá."; dòng DB không đổi |
| MT-W-07 | | `PUT` | `{ "weightKg": "68" }` và `{ "weightKg": true }` | 400 `VALIDATION_FAILED`, path `weightKg` |
| MT-W-08 | Lan đã có `weightKg` | `PUT` | `{ "weightKg": null }` | 200 `weightKg` null; cột DB null; trường khác giữ nguyên |
| MT-W-09 | Lan có `weightKg` | `PUT` | `{ "weightKg": 70 }` | 200; hàng đợi `pgboss.job` có thêm đúng một job `recompute-scores` với `userId` của Lan và 28 ngày kết thúc hôm nay giờ Asia/Saigon (11/12/2026); `updated_at` tăng |
| MT-W-10 | | `PUT` | `{}` | 400 "Cần gửi ít nhất một trường: birthYear, sex, sleepNeedBaseMin hoặc weightKg." |
| MT-W-11 | Lan và Nguyễn Minh Anh đều có hồ sơ | Lan `GET`; Minh Anh `PUT { weightKg: 55 }` | không | `GET` của Lan vẫn trả cân nặng của Lan (RLS theo dòng, không rò) |
| MT-W-12 | worker chạy với DB này, Lan có buổi tập tạ có hiệp không tạ | `PUT { weightKg: 68.5 }`, đợi job tính lại | không | điểm Strain các ngày có hiệp không tạ có tải cơ bắp > 0 và không còn cờ `bodyweight_sets_skipped`; sau `PUT { weightKg: null }` cờ quay lại |
| MT-W-13 | DB đã migrate | `psql`: `insert into profiles(user_id, weight_kg) values (<id>, 29.9)` và `250.1` | không | lỗi `profiles_weight_kg_check`; 30 và 250 được nhận |
| MT-W-14 | DB đã migrate | `pnpm --filter @kinetiq/db rls:check` | không | `profiles` ĐẠT, RLS phủ đủ 12 bảng |
| MT-W-15 | Database chưa có hàng đợi (chưa chạy `queue:migrate`) | `PUT` | `{ "weightKg": 68 }` | 503 `SERVICE_UNAVAILABLE`, message "Chưa lưu được hồ sơ vì hệ thống tạm chưa tính lại được điểm. Hồ sơ của bạn chưa thay đổi, hãy thử lại sau ít phút."; dòng `profiles` không đổi; log API có "Không xếp được job tính lại điểm". Chạy `queue:migrate` rồi gửi lại: 200 và có job `recompute-scores` |
