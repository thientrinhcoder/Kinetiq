---
phase: 2
title: "Chính sách RLS và withUserContext"
status: completed
priority: P0
effort: "1 agent"
dependencies: [1]
---

# Phase 2: Chính sách RLS và withUserContext

## Luồng `rls` (#15)

AC: A truy vấn `sleeps` nhận 0 dòng của B; truy vấn thiếu ngữ cảnh nhận 0 dòng; Admin đọc được nhưng
không ghi được dòng của người khác.

Sở hữu: `packages/db/drizzle/0003_*` (custom), `meta/`, `packages/db/src/with-user-context.ts`
(+ `.test.ts`), `packages/db/src/index.ts`, `packages/db/src/scripts/check-rls-coverage.ts`
(+ script `rls:check` trong `packages/db/package.json`), cập nhật `docs/database-schema.md`,
`manual-tests/15-rls-and-user-context.md`.

1. `drizzle-kit generate --custom --name rls_personal_tables` rồi viết SQL:
   - hàm `app_user_id()` và `app_role()` (`stable`, đọc `current_setting(…, true)`, `nullif` chuỗi
     rỗng);
   - với từng bảng trong 9 bảng: `ENABLE` + `FORCE ROW LEVEL SECURITY`; policy `select` dùng
     `user_id = app_user_id() or app_role() = 'admin'`; policy `insert` `with check (user_id =
     app_user_id())`; policy `update` `using` và `with check` cùng điều kiện đó; policy `delete`
     `using (user_id = app_user_id())`.
2. `withUserContext(db, { userId, role }, fn)` theo bản đã chứng minh ở spike #13 (kết quả spike ở
   `reports/spike-13-rls-pool.md`): kiểm `userId` không rỗng, `role` thuộc `admin|member`, chạy
   trong `db.transaction`, đặt hai GUC bằng `set_config($1, $2, true)` có tham số, trả kết quả của
   `fn(tx)`. Không xuất hàm nào đặt GUC cấp phiên.
3. Lệnh `pnpm --filter @kinetiq/db rls:check`: truy vấn `pg_class`/`pg_policies` và báo lỗi nếu
   có bảng trong schema `public` có cột `user_id` mà thiếu `relrowsecurity`, `relforcerowsecurity`
   hoặc thiếu đủ 4 policy. Bảng auth nằm trong danh sách loại trừ ghi rõ trong code.
4. `with-user-context.test.ts` chỉ `it.todo`: A đọc 0 dòng của B, thiếu ngữ cảnh 0 dòng, admin đọc
   được mọi dòng, admin không insert/update/delete được dòng của B, userId rỗng ném lỗi, lỗi trong
   callback huỷ transaction và không rò ngữ cảnh.
5. Kịch bản manual test có SQL dựng dữ liệu hai người dùng (A member, B member, C admin) và các ca
   AC, chạy bằng `psql` với role `kinetiq_app`, cộng một ca gọi `withUserContext` từ script nhỏ.

## Verification

- `migrate` trên database mới tinh xong; `rls:check` thoát mã 0.
- Ba ca AC chạy tay bằng `psql` đúng mong đợi.
- Merge vào nhánh tích hợp, bốn lệnh kiểm tra xanh.
