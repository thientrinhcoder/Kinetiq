---
phase: 1
title: "API tạo tài khoản và thiết kế màn Admin"
status: completed
priority: P0
effort: "2 agent song song"
dependencies: []
---

# Phase 1: API tạo tài khoản và thiết kế màn Admin

Hai luồng chạy song song từ đầu `feat/f1.3-admin-accounts`. Hợp đồng API cố định ở `plan.md`.

## Luồng `be-admin` (BE): #27

Sở hữu: `apps/api/**`, `packages/contracts/src/admin.ts` (mới), `packages/contracts/src/auth.ts`
(thêm `EMAIL_TAKEN`), `packages/contracts/src/index.ts`, `docs/auth-account-rules.md`.

- [x] `packages/contracts/src/admin.ts`: `MemberSummarySchema`, `CreateMemberRequestSchema` (strict,
      dùng `PasswordSchema`), `CreateMemberResponseSchema`, `ListMembersResponseSchema`; thêm
      `EMAIL_TAKEN` (409) vào mã lỗi auth.
- [x] `GET /api/admin/users` và `POST /api/admin/users` trong `AdminUsersController` (`@Roles("admin")`).
      Tạo bằng `auth.api.createUser` (role `member`), băm mật khẩu bằng cấu hình Better Auth, bật
      `mustChangePassword` trong cùng giao dịch; email trùng trả `409 EMAIL_TAKEN`.
- [x] Khép đường plugin `POST /api/auth/admin/create-user` và các đường plugin có thể nâng quyền
      (`set-role`, `impersonate-user`, tạo với `role: "admin"`) để không còn đường tạo hoặc nâng quyền
      vượt quy tắc; giữ lời gọi phía server của `seed:admin`. Kiểm `apps/web` không còn gọi các đường
      đã khép.
- [x] Cập nhật `apps/api/openapi.json`; `docs/auth-account-rules.md` (quy tắc 1, 3, mã `EMAIL_TAKEN`).
- [x] Test case `it.todo` tiếng Việt cho controller, service, hợp đồng.
- [x] Viết `manual-tests/27-be-admin-create-account.md` (curl, mã `MT-27-NN`): admin tạo đúng → 201;
      member gọi GET/POST → 403; chưa đăng nhập → 401; email trùng (khác hoa thường) → 409; mật khẩu
      yếu → 400; gửi `role` → 400; người mới đăng nhập nhận `mustChangePassword: true`; đăng ký công
      khai `/api/auth/sign-up/email` bị từ chối; `/api/auth/admin/create-user` không tạo được Admin.
- [x] Tự chạy kịch bản một lượt trên database `kinetiq_f13_be_admin`, api 4311. (Thay bằng lượt QA của phase 4 trên `kinetiq_f13_qa_api`.)

## Luồng `ds-admin` (Design): #26

Sở hữu: `apps/web/src/components/admin/**`, `apps/web/src/app/thu-quan-tri/**`.

- [x] Thành phần trình bày (không gọi API, nhận props): `CreateMemberForm` (Họ tên, Email, Mật khẩu
      tạm có nút sinh mật khẩu và hiện/ẩn, dùng lại `PasswordField`/`password-rules` của F1.2; trạng thái
      mặc định, đang gửi, lỗi trường, `EMAIL_TAKEN`, thành công kèm lời nhắc gửi mật khẩu tạm),
      `MemberList` (họ tên, email, nhãn `Admin`/`Thành viên`, nhãn `Chờ đổi mật khẩu`, ngày tạo
      `07/12/2026`; trạng thái rỗng, đang tải, lỗi), `AdminForbidden` (trang "Bạn không có quyền xem
      trang này" kèm nút về Hôm nay).
- [x] Không có lối đăng ký công khai: màn đăng nhập không có liên kết "Đăng ký"; lời trên form ghi rõ
      chỉ Admin thêm được thành viên.
- [x] Trang thử `/thu-quan-tri` hiện mọi trạng thái với dữ liệu mẫu Việt Nam.
- [x] Đạt "Tiêu chí chấp nhận chung" của backlog (402×874, 430×932, vùng chạm ≥ 44 pt, tương phản,
      tiếng Việt). Dùng token và thành phần sẵn có, theo `docs/design-guidelines*` trên nhánh.
- [x] Test case `it.todo` cho từng thành phần; ảnh tự kiểm ở `evidence/26/`.

## Verification

Merge `be-admin` rồi `ds-admin` vào `feat/f1.3-admin-accounts`; bốn lệnh xanh.
