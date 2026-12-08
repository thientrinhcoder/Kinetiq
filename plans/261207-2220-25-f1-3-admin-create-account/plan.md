---
title: "F1.3: Admin tạo tài khoản"
description: "Trang /quan-tri cho Admin tạo tài khoản thành viên và xem danh sách; API chỉ Admin gọi được; không có đăng ký công khai."
status: completed
priority: P0
effort: "3 đợt agent"
issue: 25
branch: feat/f1.3-admin-accounts
tags: [backend, frontend, design, auth]
blockedBy: []
blocks: []
created: 2026-12-07
---

# F1.3: Admin tạo tài khoản

Feature [#25](https://github.com/thientrinhcoder/Kinetiq/issues/25) có 3 story, đều P0, cỡ S:
#26 (DS), #27 (BE), #28 (FE). F1.3 xây trên F1.2 (#18, đã vào `main` qua PR #249). Kiến trúc và quyết định đã chốt ở [kế hoạch tổng](../261114-1052-family-health-tracker/plan.md);
quy tắc tài khoản ở `docs/auth-account-rules.md` trên `feat/f1.2-auth`; quy ước worktree, commit,
kiểm thử, evidence kế thừa từ kế hoạch F1.2 (`plans/261206-1644-18-f1-2-login-and-roles/` trên nhánh
`claude/cool-joliot-194926`).

## Hợp đồng

- **Outcome:** nhánh `feat/f1.3-admin-accounts` (cắt từ `feat/f1.2-auth`, đồng bộ `main` ở phase 3) có trang `/quan-tri` để Admin
  thêm thành viên (họ tên, email, mật khẩu tạm) và xem danh sách tài khoản; người được tạo đăng nhập
  được và buộc đổi mật khẩu ở lần đầu; `member` gọi API nhận 403, vào `/quan-tri` thấy trang không có
  quyền; không có đường đăng ký công khai.
- **Ràng buộc:** mỗi luồng một worktree trong `.worktrees/` của worktree phiên điều phối
  (phase 1–2: `.claude/worktrees/nifty-zhukovsky-bdd1d9/.worktrees/`; từ phase 3, phiên mới:
  `.claude/worktrees/nostalgic-thompson-6ac350/.worktrees/`); chỉ commit cục bộ, không push, không mở
  PR; conventional commit, không nhắc tới AI. Postgres dev là container `kinetiq-postgres` cổng `5433`
  (cổng 5432 thuộc dự án khác, không đụng). Bí mật chỉ trong `.env` không commit.
- **Ngoài phạm vi:** sửa, xoá, khoá thành viên; đổi vai trò; tạo thêm Admin; gửi email mời; RLS
  (F1.1); chế độ Audit (giai đoạn 6); chuyển thẻ "Đặt lại mật khẩu" khỏi `/toi`.
- **Tiêu chí hoàn thành:** trên `feat/f1.3-admin-accounts` năm lệnh `pnpm lint`, `pnpm typecheck`,
  `pnpm test`, `pnpm build`, `pnpm --filter @kinetiq/api isolation:check` xanh; mỗi story có test case `it.todo`; story BE và FE có kịch bản manual
  test, agent kiểm thử đã chạy và lưu evidence (request/response API dạng JSON, ảnh UI 402×874 và
  430×932) ở [evidence/](./evidence/).

## Tiếp tục ở phiên mới (08/12/2026)

Phiên `nifty-zhukovsky-bdd1d9` dừng sau phase 2. Trong lúc đó `main` nhận F1.1 và CI, nên phase 3
đồng bộ `main` trước khi QA: merge (không rebase) và khai báo hai route mới cho `isolation:check`.

## Quyết định đã chốt (07/12/2026)

| Quyết định | Giá trị |
|---|---|
| Vai trò khi tạo | Chỉ `member`. Form không có ô vai trò; API không nhận trường `role` (gửi kèm bị 400). |
| Mật khẩu ban đầu | Admin đặt mật khẩu tạm; tài khoản mới có `mustChangePassword = true` (cùng luồng quy tắc 8). |
| Danh sách | `/quan-tri` có danh sách tài khoản (cả Admin), người vừa tạo hiện ngay. |
| Lối vào | `/toi` của Admin có liên kết "Quản trị gia đình" tới `/quan-tri`; `member` không thấy liên kết. |
| Đường tạo duy nhất | `POST /api/admin/users`. Đường `POST /api/auth/admin/create-user` của plugin không còn tạo được tài khoản vượt quy tắc (Admin thứ hai, bỏ `mustChangePassword`). |

## Hợp đồng API (`packages/contracts/src/admin.ts`)

| Endpoint | Thân | Thành công | Lỗi |
|---|---|---|---|
| `GET /api/admin/users` | — | `200 { users: MemberSummary[] }`, Admin trước, rồi theo `createdAt` tăng | `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `403 PASSWORD_CHANGE_REQUIRED` |
| `POST /api/admin/users` | `{ name, email, temporaryPassword }` (strict) | `201 { user: MemberSummary }` | `400 VALIDATION_FAILED`, `400 WEAK_PASSWORD`, `409 EMAIL_TAKEN`, `401`, `403 FORBIDDEN` |

`MemberSummary { id, email, name, role, mustChangePassword, createdAt }` (`createdAt` ISO 8601).
`name` cắt khoảng trắng, 1–80 ký tự; `email` chuẩn hoá chữ thường. Mã lỗi mới `EMAIL_TAKEN` (409):
"Email này đã có tài khoản trong gia đình." Ghi vào `AUTH_ERROR_CODES` và `docs/auth-account-rules.md`.

## Quy ước kiểm thử

Không viết thân unit test. Mỗi story ghi test case bằng `it.todo("…")` tiếng Việt trong `*.test.ts`
cạnh code, đủ ca thường, ca biên, ca lỗi; `pnpm test` xanh. Story BE/FE viết kịch bản manual test ở
`manual-tests/<story>-<slug>.md` (mã ca `MT-<story>-NN`, bước, dữ liệu, kết quả mong đợi). Agent kiểm
thử chạy kịch bản, lưu evidence ở `evidence/<story>/`, báo cáo `evidence/api-results.md` và
`evidence/ui-results.md`.

## Thứ tự theo phụ thuộc

| Đợt | Luồng (worktree, nhánh) | Vai trò | Story | Phụ thuộc |
|---|---|---|---|---|
| 1 | `be-admin`, `feat/f1.3-be-admin` | BE | #27 | F1.2 |
| 1 | `ds-admin`, `feat/f1.3-ds-admin` | Design | #26 | F1.2, hợp đồng API ở trên |
| 2 | `fe-admin`, `feat/f1.3-fe-admin` | FE | #28 | #26, #27 |
| 3 | `f13-int`, `feat/f1.3-admin-accounts` | điều phối | merge `main`, khai báo route trong `ROUTE_RULES` | đợt 2 |
| 4 | `qa-api`, `qa-ui` (HEAD tách rời) | QA | manual test #27, #28, trang thử #26 | đợt 3 |
| 5 | `fix/f1.3-admin-qa-<luồng>` | BE, DS, FE | sửa ca Không đạt (nếu có) | đợt 4 |

Sau mỗi đợt, phiên điều phối merge các nhánh vào `feat/f1.3-admin-accounts`, chạy lại bốn lệnh kiểm
tra, rồi mới mở đợt sau từ đầu nhánh tích hợp.

## Phases

| # | Phase | Status |
|---|---|---|
| 1 | [API tạo tài khoản và thiết kế màn Admin](./phase-01-api-and-admin-design.md) | Done |
| 2 | [Trang /quan-tri](./phase-02-admin-page.md) | Done |
| 3 | [Đồng bộ main](./phase-03-sync-main.md) | Done: `abe9258`, `df3d0b7`, `4d982c0`; năm lệnh xanh, `isolation:check` 131/131 đạt |
| 4 | [Manual test và evidence](./phase-04-manual-test-and-evidence.md) | Done: API 15/15 Đạt ([api-results](./evidence/api-results.md)), UI 13 ca × 2 khung + #26 Đạt ([ui-results](./evidence/ui-results.md)) |
| 5 | [Sửa lỗi QA và chạy lại](./phase-05-qa-fixes.md) | Không cần: 0 ca Không đạt |

## Hợp đồng dùng chung giữa các luồng

| Hạng mục | Giá trị |
|---|---|
| DB | `KINETIQ_DATABASE_URL=postgres://kinetiq_app:…@localhost:5433/<db>`; database `kinetiq_f13_<luồng>` |
| Cổng dev | api `43x1`, web `44x1`: be-admin 4311, ds-admin web 4421 (mock), fe-admin 4331/4431, qa-api 4341/4441, qa-ui 4351/4451, f13-int 4361 |
| Tuyến web | `/quan-tri` (Admin), trang thử `/thu-quan-tri` (công khai, như `/thu-*` khác) |
| Thành phần DS | `apps/web/src/components/admin/**` |
| Dữ liệu mẫu | thành viên mẫu: Trần Thị Lan `lan.tran@kinetiq.local`, Nguyễn Minh Khôi `khoi.nguyen@kinetiq.local` |
| Khung hình kiểm | iPhone 16 Pro 402×874 và iPhone 15 Pro Max 430×932 |

<!-- slug: f1-3-admin-create-account -->
