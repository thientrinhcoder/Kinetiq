# Báo cáo luồng `be-profile` (hồ sơ cho công thức điểm)

Ngày 10/12/2026. Nhánh `feat/e3-be-profile`. Phục vụ #55, #61, #63. Phạm vi theo
[phase-01](../phase-01-spec-design-profile.md) và mục "Quyết định thiết kế" của [plan.md](../plan.md).

## Đã giao

### Migration `0009_profiles_and_score_components.sql`

- Bảng `profiles`: `user_id` khoá chính tham chiếu `user(id) on delete cascade`; `birth_year integer`
  null được, CHECK `profiles_birth_year_check` từ 1900 đến năm hiện tại **giờ Asia/Ho_Chi_Minh**
  (`extract(year from (now() at time zone 'Asia/Ho_Chi_Minh'))`); `sex text not null default
  'unspecified'`, CHECK `profiles_sex_check` (`male`, `female`, `unspecified`); `sleep_need_base_min
  integer` null được, CHECK `profiles_sleep_need_base_min_check` 390–570; `created_at`, `updated_at`.
- RLS: `ENABLE` + `FORCE` và bốn policy đúng khuôn 0003/0008: đọc khi `user_id = app_user_id()` hoặc
  `app_role() = 'admin'` (Admin là chủ gia đình, xem `docs/auth-account-rules.md`); ghi chỉ chủ dòng.
- `scores.components jsonb not null default '{}'::jsonb`; dòng cũ nhận `{}`.
- Sinh bằng `drizzle-kit generate --name profiles_and_score_components` (có `meta/0009_snapshot.json`
  và mục journal), rồi thêm chú thích đầu tệp và khối RLS viết tay như 0008.

Về CHECK dùng `now()`: Postgres giả định CHECK bất biến; ở đây chặn trên chỉ tăng theo thời gian nên dòng
đã ghi không bao giờ thành sai, dump/restore vẫn an toàn.

### Schema và tài liệu

- `packages/db/src/schema/health.ts`: bảng `profiles`, hằng `profileSexes`, `sleepNeedBaseRange`, cột
  `scores.components` (kiểu `Record<string, unknown>`, hình dạng do `@kinetiq/scoring` quyết định),
  thêm `profiles` vào `healthSchema`.
- `docs/database-schema.md`: bảng cá nhân thành mười một, mô tả cột `profiles` và `scores.components`,
  mục RLS, bảng migration.
- `rls:check` tự dò mọi bảng có `user_id` nên không cần sửa; kết quả "RLS phủ đủ 11 bảng cá nhân".

### API (`MeModule`)

- `apps/api/src/me/profile.controller.ts`: `GET /api/me/profile`, `PUT /api/me/profile` (200 trả hồ sơ
  sau khi lưu). Controller riêng, **không** gắn `@AllowPasswordChangeRequired()`, nên người đang dùng mật
  khẩu tạm nhận 403 `PASSWORD_CHANGE_REQUIRED` như các route dữ liệu khác.
- `profile.service.ts`: đọc và upsert trong `UserContextService.run` (tức `withUserContext`), luôn lọc
  theo mã của phiên (Admin đọc được mọi dòng ở tầng RLS nhưng route chỉ trả hồ sơ của mình). Chưa có dòng
  thì trả `{ birthYear: null, sex: "unspecified", sleepNeedBaseMin: null }` và không ghi gì. `PUT` chỉ
  đổi trường có trong thân, `null` là xoá giá trị. Kết quả parse lại bằng `ProfileSchema`.
- `profile-body.pipe.ts`: kiểm thân bằng `UpdateProfileRequestSchema`, sai thì 400 `VALIDATION_FAILED`
  "Dữ liệu gửi lên không hợp lệ." cùng khuôn `ZodValidationPipe`, nhưng `details[].message` là câu tiếng
  Việt theo từng trường (Zod mặc định trả câu tiếng Anh). Trường lạ bị bỏ.
- OpenAPI: thêm hai operation `getProfile`, `updateProfile` trong `openapi-document.ts`; `openapi.json`
  sinh lại khi build.

### Kiểm cách ly

- `isolation-rules.ts`: phân loại `GET`/`PUT /api/me/profile` là `session`.
- `isolation-fixtures.ts`: chèn hồ sơ cho B (`1987`, `female`, `495`) nên ca tầng DB và dấu băm bảng của
  B phủ cả `profiles`. Kết quả: 69 route, 149 lượt kiểm, 149 đạt (A GET nhận hồ sơ của A; A PUT thân mang
  `userId` của B nhận 400; `UserContextService(A)` thấy 0 dòng `profiles` của B, B tự thấy 1).

### Test (`it.todo` tiếng Việt)

`apps/api/src/me/profile.controller.test.ts`, `profile.service.test.ts`, `profile-body.pipe.test.ts`;
thêm mục hồ sơ ở `openapi-document.test.ts`, `isolation-check.test.ts`; thêm `profiles` và
`scores.components` ở `packages/db/src/schema/health.test.ts`. Test chạy thật có sẵn giữ nguyên.

### Kịch bản thủ công

[manual-tests/profile-api.md](../manual-tests/profile-api.md), 13 ca `MT-PROFILE-01` … `13`. Đã tự chạy
một lượt trên `kinetiq_e3_profile`, cổng 4721: **13/13 khớp mong đợi** (ca A không đọc, không ghi được hồ
sơ B: MT-PROFILE-08, 09; SQL RLS: MT-PROFILE-10). Đã dọn tài khoản thử, xoá thư mục bí mật tạm và dừng API.

## Kiểm tra

| Lệnh | Kết quả |
|---|---|
| `pnpm build` | đạt |
| `pnpm lint` | đạt (1 cảnh báo có sẵn ở `apps/web`, không thuộc luồng này) |
| `pnpm typecheck` | đạt |
| `pnpm test` | đạt (contracts 3 test thật đạt; còn lại todo) |
| `pnpm --filter @kinetiq/db migrate` | đạt trên `kinetiq_e3_profile` |
| `pnpm --filter @kinetiq/db rls:check` | 11/11 bảng đạt |
| `pnpm --filter @kinetiq/db spike:rls-pool` | đạt |
| `pnpm --filter @kinetiq/api isolation:check` | 149/149 đạt |

## Không sửa

`packages/contracts` và `packages/scoring` không đổi.

## Điểm cần lưu ý

- `ProfileSchema.birthYear` trong contracts lấy `max` bằng `new Date().getUTCFullYear()` **lúc nạp
  module**. Hệ quả: (1) từ 00:00 đến 07:00 ngày 01/01 giờ Việt Nam, API vẫn từ chối năm mới dù DB đã nhận;
  (2) tiến trình API chạy qua giao thừa vẫn giữ năm cũ tới khi khởi động lại. DB không bao giờ từ chối giá
  trị mà Zod đã nhận, nên không có lỗi 500. Nếu muốn sửa, chủ contracts đổi sang `.refine` tính năm theo
  `Asia/Ho_Chi_Minh` mỗi lần kiểm.
- Câu lỗi Zod gốc trong contracts là tiếng Anh; route hồ sơ thay bằng câu tiếng Việt ở pipe riêng. Các
  route cũ dùng `ZodValidationPipe` vẫn có `details` tiếng Anh khi schema không tự ghi câu lỗi.
- Môi trường cục bộ: `.env` gốc chép sang worktree thiếu `KINETIQ_DATABASE_URL` mà `rls:check` cần; đã
  thêm dòng này vào `.env` (không commit) lấy từ `apps/api/.env`. Không đặt lại mật khẩu role.
