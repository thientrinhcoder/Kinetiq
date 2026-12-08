# Spike #13: RLS với connection pool và Drizzle

Ngày 07/12/2026, nhánh `feat/f1.1-spike-rls-pool` (`002c87a`). Chạy: `pnpm --filter @kinetiq/db spike:rls-pool`,
mã nguồn `packages/db/src/spikes/rls-pool-spike.ts`.

**Kết luận:** `set_config(…, true)` trong transaction Drizzle không rò ngữ cảnh qua `pg.Pool` chạy song song.
Bản đối chứng `set_config(…, false)` rò 70 trên 210 tác vụ. AC của #13 đạt.

## Cách đo

Bảng thử `spike_notes` có RLS `ENABLE` và `FORCE`; pool `kinetiq_app` có `max: 2`. Tác vụ xoay vòng giữa A, B
và tác vụ không ngữ cảnh, chạy bằng `Promise.all`. Mỗi tác vụ ghi `pg_backend_pid()` và các `user_id` nhìn thấy;
thấy dòng không phải của mình hoặc sai số dòng đã gieo là rò.

## Kết quả

| Ca | set_config | Tác vụ | Kết nối | Đổi người dùng trên kết nối | Lần rò | Đạt |
|---|---|---|---|---|---|---|
| Tải song song | true | 210 | 2 | 24 | 0 | Đạt |
| Tải có `pg_sleep(0.01)` | true | 60 | 2 | 28 | 0 | Đạt |
| Transaction lỗi giữa chừng, kết nối kế tiếp | true | 2 | 1 | 1 | 0 | Đạt |
| Thiếu ngữ cảnh, ngoài transaction | true | 1 | 1 | 0 | 0 | Đạt |
| Ghi dòng của B trong ngữ cảnh A (bị chặn `42501`) | true | 1 | 1 | 0 | 0 | Đạt |
| Đối chứng: tải song song | false | 210 | 2 | 18 | 70 | Đạt (mong đợi có rò) |

## Vì sao bản `true` an toàn

`set_config(name, value, true)` tương đương `SET LOCAL`: Postgres xoá giá trị khi transaction kết thúc, dù
`COMMIT` hay `ROLLBACK`. Kết nối trả về pool không còn ngữ cảnh, không phụ thuộc việc `pg-pool` có chạy
`DISCARD ALL` hay không (nó không chạy). Bản cấp phiên ở lại sau `COMMIT`, nên tác vụ sau không đặt ngữ cảnh sẽ
thừa hưởng danh tính người trước.

## Quy tắc cho `withUserContext` (#15)

1. `db.transaction(async (tx) => { await tx.execute(sql\`select set_config('app.user_id', ${userId}, true), set_config('app.role', ${role}, true)\`); return run(tx); })`: giá trị đi bằng tham số bind, một câu lệnh cho cả hai GUC, không dùng `SET LOCAL` (không nhận tham số).
2. Mọi truy vấn bảng cá nhân đi qua `tx`. Truy vấn bằng `db` gốc là không ngữ cảnh: 0 dòng, an toàn nhưng là lỗi logic.
3. `app_user_id()` và `app_role()` dùng `nullif(current_setting(…, true), '')`: sau lần đặt đầu trên một kết nối, `current_setting(…, true)` trả chuỗi rỗng chứ không trả `null`.
4. Không bao giờ dùng `set_config(…, false)` hay `SET` cấp phiên cho ngữ cảnh người dùng; không cần hook reset khi trả kết nối.
5. `FORCE ROW LEVEL SECURITY` cộng `NOBYPASSRLS` làm chính sách áp cả cho chủ bảng; gieo dữ liệu sau khi bật RLS phải đặt ngữ cảnh, kể cả với `kinetiq_owner`.
6. Pool nhỏ không lộ tranh chấp nào; không cần ràng buộc kích thước pool vì lý do cách ly.

## Ghi chú

- Worktree mới tinh: `pnpm typecheck` của `apps/web` lỗi tới khi chạy `pnpm build` một lần (cần `dist` của
  `@kinetiq/contracts`). Có sẵn từ trước; chạy build trước typecheck.
- `tsconfig.build.json` đưa cả script spike vào `dist`, vô hại.
