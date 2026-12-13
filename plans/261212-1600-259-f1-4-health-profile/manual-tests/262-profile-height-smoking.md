# Manual test: chiều cao và hút thuốc trong hồ sơ (`GET/PUT /api/me/profile`)

Phục vụ story #262. Hợp đồng: `ProfileSchema` (`heightCm`, `smokingStatus`, `smokingQuitYear`, `HEIGHT_CM_RANGE`) trong
`packages/contracts/src/scores.ts`. Migration: `packages/db/drizzle/0014_profiles_height_smoking.sql`. Cách tạo tài
khoản, hàm `login`/`call`/`db` dùng lại từ
[profile-api.md của E3](../../261210-1640-51-e3-core-scores/manual-tests/profile-api.md).

## Chuẩn bị

- Database `kinetiq_f14_qa` trên `kinetiq-postgres` (cổng 5433); `.env` gốc và `apps/api/.env` trỏ về đó, API cổng `4951`.
  Kiểm cổng trống: `lsof -i :4951`.
- `pnpm install && pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate && pnpm --filter @kinetiq/worker queue:migrate`
  (tạo hàng đợi pg-boss, cần cho ca xếp job tính lại), rồi `pnpm build`, tạo Admin (`seed:admin`) và thành viên
  Trần Thị Lan theo tệp E3. Dùng cookie jar của Lan; `DBNAME=kinetiq_f14_qa`.
- Đếm job: `select count(*) from pgboss.job where name = 'recompute-scores' and data->>'userId' = '<id Lan>'`.

## Ca kiểm thử

| Mã | Chuẩn bị | Bước | Dữ liệu | Kỳ vọng |
|---|---|---|---|---|
| MT-262-01 | Lan chưa có dòng `profiles` | `GET /api/me/profile` | không | 200 `{ birthYear: null, sex: "unspecified", sleepNeedBaseMin: null, weightKg: null, heightCm: null, smokingStatus: "unspecified", smokingQuitYear: null }`; không tạo dòng |
| MT-262-02 | như MT-262-01 | `PUT` | `{ "heightCm": 172, "smokingStatus": "former", "smokingQuitYear": 2019 }` | 200 trả đủ ba trường, các trường còn lại mặc định; `select height_cm, smoking_status, smoking_quit_year from profiles` ra 172, `former`, 2019 |
| MT-262-03 | sau MT-262-02 | `GET` | không | 200 đúng như MT-262-02 |
| MT-262-04 | sau MT-262-02, đếm job N | `PUT` | `{ "heightCm": 175 }` rồi `{ "smokingStatus": "current", "smokingQuitYear": null }` | cả hai 200; số job `recompute-scores` vẫn là N (không xếp job); `updated_at` tăng |
| MT-262-05 | sau MT-262-04, đếm job N | `PUT` | `{ "weightKg": 68.5 }` | 200; số job tăng đúng 1, 28 ngày kết thúc hôm nay giờ Asia/Saigon (13/12/2026) |
| MT-262-06 | như MT-262-05 | `PUT` | `{ "heightCm": 168, "weightKg": 70 }` | 200; số job tăng đúng 1 (thân có trường vào công thức nên xếp job) |
| MT-262-07 | như MT-262-05 | `PUT` | lần lượt `{ "birthYear": 1990 }`, `{ "sex": "female" }`, `{ "sleepNeedBaseMin": 450 }` | mỗi lần 200 và tăng đúng 1 job |
| MT-262-08 | hồ sơ Lan đang `smokingStatus: "never"` | `PUT` | `{ "smokingQuitYear": 2019 }` | 400 `VALIDATION_FAILED`, `details[0]` `{ path: "smokingQuitYear", message: "Năm bỏ thuốc chỉ dùng khi đã bỏ thuốc" }`; dòng DB không đổi, không có job mới |
| MT-262-09 | hồ sơ Lan `former`, `smokingQuitYear: 2019` | `PUT` | `{ "smokingStatus": "never" }` | 400 ở `smokingQuitYear` (năm bỏ thuốc còn lại sau khi gộp); gửi `{ "smokingStatus": "never", "smokingQuitYear": null }` thì 200 |
| MT-262-10 | hồ sơ Lan `former`, `smokingQuitYear: 2019`, `birthYear: 1990` | `PUT` | `{ "birthYear": 2020 }` | 400, path `smokingQuitYear`, message "Năm bỏ thuốc không được trước năm sinh"; `birth_year` giữ 1990 |
| MT-262-11 | | `PUT` | `{ "birthYear": 1988, "smokingStatus": "former", "smokingQuitYear": 1980 }` | 400, path `smokingQuitYear`, "Năm bỏ thuốc không được trước năm sinh" |
| MT-262-12 | | `PUT` | `{ "birthYear": 1988, "smokingStatus": "former", "smokingQuitYear": 1988 }` | 200 (biên: năm bỏ thuốc bằng năm sinh được nhận) |
| MT-262-13 | | `PUT` | `{ "smokingStatus": "former", "smokingQuitYear": 2027 }` | 400, path `smokingQuitYear`, "Năm bỏ thuốc không được ở tương lai"; `2026` thì 200 |
| MT-262-14 | | `PUT` | `{ "heightCm": 100 }` và `{ "heightCm": 230 }` | cả hai 200, giá trị lưu đúng |
| MT-262-15 | | `PUT` | `{ "heightCm": 99.9 }`, `{ "heightCm": 230.1 }`, `{ "heightCm": "172" }` | cả ba 400, path `heightCm`, "Chiều cao phải là số cm từ 100 đến 230, hoặc null để xoá."; dòng DB không đổi |
| MT-262-16 | Lan có `heightCm` | `PUT` | `{ "heightCm": null }` | 200 `heightCm` null; trường khác giữ nguyên |
| MT-262-17 | | `PUT` | `{ "smokingStatus": "quit" }` | 400, path `smokingStatus`, "Tình trạng hút thuốc chỉ nhận never, former, current hoặc unspecified." |
| MT-262-18 | | `PUT` | `{}` | 400, path rỗng, "Cần gửi ít nhất một trường: birthYear, sex, sleepNeedBaseMin, weightKg, heightCm, smokingStatus hoặc smokingQuitYear." |
| MT-262-19 | Lan và Nguyễn Minh Anh đều có hồ sơ | Lan `GET`; Minh Anh `PUT { heightCm: 181, smokingStatus: "current" }` | không | `GET` của Lan vẫn trả chiều cao và hút thuốc của Lan (RLS theo dòng, không rò) |
| MT-262-20 | | `PUT` kèm `userId` của Minh Anh | `{ "heightCm": 160, "userId": "<id Minh Anh>" }` | 200, chỉ hồ sơ của Lan đổi; dòng của Minh Anh giữ nguyên |
| MT-262-21 | Database chưa có hàng đợi (chưa `queue:migrate`) | `PUT` | `{ "heightCm": 170 }` rồi `{ "weightKg": 68 }` | lần đầu 200 (không cần hàng đợi); lần hai 503 `SERVICE_UNAVAILABLE`, hồ sơ không đổi. Chạy `queue:migrate` rồi gửi lại thì 200 |
| MT-262-22 | DB đã migrate | `psql`: `insert into profiles(user_id, height_cm) values (<id>, 99.9)` và `230.1` | không | lỗi `profiles_height_cm_check`; 100 và 230 được nhận |
| MT-262-23 | DB đã migrate | `psql`: `smoking_status = 'quit'`; `smoking_quit_year = 2019` với `smoking_status = 'never'`; `smoking_quit_year = 1899` | không | lần lượt lỗi `profiles_smoking_status_check`, `profiles_smoking_quit_year_former_check`, `profiles_smoking_quit_year_check` |
| MT-262-24 | `psql`: `update profiles set smoking_status = 'unspecified'` trên dòng đã có `smoking_quit_year` | không | không | lỗi `profiles_smoking_quit_year_former_check` |
| MT-262-25 | Chạy migrate hai lần liên tiếp trên database trống | `pnpm --filter @kinetiq/db migrate` ×2 | không | cả hai lần báo thành công; lần hai không đổi gì; dòng `profiles` cũ nhận `smoking_status = 'unspecified'` |
| MT-262-26 | DB đã migrate | `pnpm --filter @kinetiq/db rls:check` | không | `profiles` ĐẠT, RLS phủ đủ 13 bảng cá nhân |
| MT-262-27 | | không có cookie, không bearer | `GET` và `PUT` | 401 `UNAUTHENTICATED`; tài khoản dùng mật khẩu tạm thì 403 `PASSWORD_CHANGE_REQUIRED` |
| MT-262-28 | | Mở `apps/api/openapi.json` | không | `Profile` và `UpdateProfileRequest` có `heightCm` (100–230, nullable), `smokingStatus` (4 giá trị), `smokingQuitYear` (nullable) |
