# Sửa lệnh isolation:check cho F1.3

Nhánh `fix/f1.3-isolation-check`, commit `4d982c0`. Chỉ sửa `apps/api/src/scripts/**`.

## Nguyên nhân (đã chạy thật)
1. Bước chuẩn bị: `createAccounts` gọi `POST /api/auth/admin/create-user`, đường này nằm trong `DISABLED_ADMIN_PLUGIN_PATHS` nên trả 404.
2. Phân loại: lượt chạy thử sau khi sửa bước 1 cho 20 lượt TRƯỢT. Router (`auth.api`) vẫn liệt kê cả 10 đường ghi của plugin admin đã tắt; cả A (member) lẫn khách đều nhận **404**, trong khi quy tắc `admin` chỉ chấm đạt với 401/403.
   - Bị tắt, trả 404 cho A và khách: create-user, update-user, set-role, set-user-password, impersonate-user, stop-impersonating, ban-user, unban-user, revoke-user-session, revoke-user-sessions, remove-user.
   - Còn sống, chỉ Admin: get-user, list-users, list-user-sessions (member 403, khách 401); has-permission xếp session (400).

## Cách sửa
- `isolation-check.ts`: A và B tạo qua `POST /api/admin/users` (kỳ vọng 201) bằng bearer của C, rồi đổi mật khẩu tạm qua `POST /api/me/password` (204) và đăng nhập lại. Nếu không đổi, `mustChangePassword` chặn A ở mọi route Nest và các lượt chấm mất ý nghĩa.
- `isolation-rules.ts`: thêm loại `disabled` chấm đạt chỉ khi nhận đúng 404 (401/403/200 là trượt, vì đường còn sống sau lớp phân quyền). 11 đường trên chuyển sang `disabled`. Phán quyết cho route `admin` còn hoạt động giữ nguyên, kiểm đổi trạng thái của B giữ nguyên cho mọi loại.
- Test: thêm `it.todo` tiếng Việt vào `isolation-rules.test.ts`, `isolation-check.test.ts`.

## Kết quả
`pnpm build`, `lint`, `typecheck`, `test` thoát 0; `isolation:check` thoát 0: 61 route, 131 lượt, 131 đạt, 0 trượt, 0 chưa phân loại. Đầu ra: `evidence/27/isolation-check-output.txt`. DB `kinetiq_f13_be_iso` (cổng 5433) giữ lại; lệnh kiểm tự dựng api nên không có tiến trình nào còn chạy, cổng 4371 trống.
