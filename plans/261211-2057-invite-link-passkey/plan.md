---
title: "Thành viên vào bằng link mời và passkey, không mật khẩu"
description: "Admin tạo thành viên chỉ với họ tên và email, nhận link mời dùng một lần; thành viên mở link, tạo passkey, từ đó đăng nhập bằng Face ID / vân tay."
status: pending
priority: P1
effort: "3 phase"
branch: feat/invite-link-passkey
tags: [backend, frontend, auth]
blockedBy: []
blocks: []
created: 2026-12-11
---

# Thành viên vào bằng link mời và passkey

Quyết định của người dùng ngày 11/12/2026: chọn phương án A (link mời + passkey) thay cho OTP email và
đăng nhập Google. Quy tắc đã sửa trước ở [`docs/auth-account-rules.md`](../../docs/auth-account-rules.md)
(quy tắc 1, 3, 4, 7, 8, 9, 10 và bảng mã lỗi); plan này chỉ triển khai các quy tắc đó.

## Hợp đồng

- **Outcome:** Admin thêm `Nguyễn Thị Lan` (họ tên, email) ở `/quan-tri`, thấy link mời và nút
  **Sao chép link**; Lan mở link trên điện thoại, bấm **Tạo passkey**, xác nhận Face ID và vào thẳng
  trang chủ; lần sau đăng nhập ở `/dang-nhap` bằng **Đăng nhập bằng passkey**, không gõ gì. Admin vẫn
  đăng nhập bằng mật khẩu hoặc passkey.
- **Ràng buộc:** quy tắc trong `docs/auth-account-rules.md` là nguồn sự thật; mã mời chỉ lưu dạng
  SHA-256; không gửi email; migration Drizzle có backup trước khi chạy trên beta (Lightsail snapshot +
  `pg_dump` theo `docs/deployment-beta.md`); commit conventional, không nhắc plan hay AI.
- **Ngoài phạm vi:** OTP, Google, gửi email; sửa/xoá/khoá thành viên; đổi vai trò.
- **Tiêu chí hoàn thành:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`,
  `pnpm --filter @kinetiq/api isolation:check` xanh; test tự động cho mọi mã lỗi mới; chạy thử thật trên
  beta: Admin tạo thành viên, mở link trên iPhone, tạo passkey, đăng xuất, đăng nhập lại bằng passkey;
  mở link lần hai nhận `Link mời không còn dùng được`.

## Phase

| # | Phase | Nội dung chính | Trạng thái |
|---|---|---|---|
| 1 | API và dữ liệu | Bảng `member_invite`; `POST /api/admin/users` bỏ mật khẩu, trả link; `POST /api/admin/users/{id}/invite`; `POST /api/auth/invite/accept`; chặn `PASSKEY_REQUIRED`; chặn xoá passkey cuối; bỏ `POST /api/admin/users/reset-password`; seed vẫn có mật khẩu | xong |
| 2 | Web | `/moi` (đọc mã từ `#`, gọi accept, tạo passkey); `/quan-tri` bỏ ô mật khẩu tạm, hiện link + Sao chép + Tạo link mới; `/dang-nhap` đưa nút passkey lên đầu; `/toi` ẩn mục mật khẩu với thành viên | xong (lint, typecheck, test web/API xanh; đã chạy thử trên trình duyệt với DB dev riêng: tạo thành viên → mở link → tạo passkey → dùng app, tạo link mới, link đã dùng/hết hạn) |
| 3 | Kiểm thử và beta | Test API/web, manual test trên điện thoại thật, deploy beta qua CI, cập nhật `docs/deployment-beta.md` (tạo thành viên đầu tiên) | chờ |

## Thiết kế

**Bảng `member_invite`** (`packages/db`): `id`, `user_id` (FK `user`, xoá theo), `token_hash` (unique,
SHA-256 hex), `created_by`, `created_at`, `expires_at` (= tạo + 24 giờ), `used_at`, `revoked_at`.
Một thành viên có tối đa một link còn hiệu lực: tạo link mới thì đặt `revoked_at` cho link cũ trong cùng
giao dịch. Bảng nằm ngoài RLS gia đình như `login_throttle`; khai báo cho `isolation:check`.

**Nhận link** (`POST /api/auth/invite/accept { token }`, plugin Better Auth, không cần phiên): một câu
`UPDATE … WHERE token_hash = … AND used_at IS NULL AND revoked_at IS NULL AND expires_at > now()
RETURNING user_id` nên hai lượt mở cùng lúc chỉ một lượt thắng; tạo phiên Better Auth (internal adapter +
`setSessionCookie`, nên có cả header `set-auth-token`) và trả `{ user: { id, name } }`. Mọi trường hợp
hỏng trả `410 INVITE_INVALID`. Giới hạn tần suất là của Better Auth.

**Cổng `PASSKEY_REQUIRED`**: thêm vào `auth.guard.ts` bên cạnh `PASSWORD_CHANGE_REQUIRED`: vai trò
`member`, không có mật khẩu và chưa có passkey thì chỉ cho `GET /api/me`, các đường passkey của Better
Auth, đăng xuất.

**Tạo thành viên không mật khẩu**: `auth.api.createUser` nhận thiếu `password` và không tạo `account`
credential (đã kiểm). Tạo link mới cho tài khoản cũ có mật khẩu thì xoá `account` credential của họ.

**Chặn xoá passkey cuối** là plugin riêng đọc phiên qua `auth.api.getSession`: trong hook `before`,
`getSessionFromCtx` không thấy header Bearer mà plugin `bearer` đổi thành cookie.

**Rủi ro:**
- Người nhận đóng trang trước khi tạo passkey: phiên vẫn còn, lần mở app sau thấy lại bước tạo
  passkey; nếu phiên mất thì Admin tạo link mới.
- `KINETIQ_PASSKEY_RP_ID` trên beta phải là `kinetiq.rikkaus.capital`; passkey tạo ở localhost không
  dùng được trên beta.
- Trình duyệt trong app Zalo có thể không hỗ trợ WebAuthn: trang `/moi` hướng dẫn mở bằng Safari/Chrome.

## Câu hỏi còn mở

- Không có.
