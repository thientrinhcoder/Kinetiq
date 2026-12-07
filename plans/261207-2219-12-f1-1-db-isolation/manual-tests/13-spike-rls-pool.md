# Manual test #13: Spike RLS với connection pool và Drizzle (BE)

AC: test tải song song không rò ngữ cảnh giữa hai request. Agent phát triển chạy thử 07/12/2026 trên
nhánh `feat/f1.1-spike-rls-pool`: mọi ca dưới đây **đạt**. Agent QA chạy lại và lưu evidence vào
`evidence/13/MT-13-NN.txt` (câu lệnh và kết quả, đã che bí mật).

## Chuẩn bị

- Postgres dev: container `kinetiq-postgres`, cổng **5433**. Không dùng cổng 5432 hay container khác.
- Database của luồng (QA dùng `kinetiq_f11_qa`), khai báo trong `.env` ở gốc worktree theo
  `.env.example`: `KINETIQ_DATABASE_OWNER_URL` (role `kinetiq_owner`) và `KINETIQ_DATABASE_URL`
  (role `kinetiq_app`). Không in, không chép giá trị các biến này vào evidence.
- Chạy ở gốc worktree:

```bash
pnpm install
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate
psql_dev() { docker exec kinetiq-postgres psql -U postgres -d kinetiq_f11_qa -tA "$@"; }
```

Dữ liệu spike tự gieo vào bảng thử `spike_notes` (RLS `ENABLE` và `FORCE`): người dùng
`spike-user-a` có 3 dòng, `spike-user-b` có 2 dòng. Pool `pg` của `kinetiq_app` có `max: 2`; tác vụ
xoay vòng A, B, không ngữ cảnh.

## Các ca

### MT-13-01 Spike chạy xanh và bản `set_config(…, true)` không rò

```bash
pnpm --filter @kinetiq/db spike:rls-pool; echo "exit=$?"
```

Dữ liệu: như phần Chuẩn bị.
Mong đợi: in bảng kết quả có 7 dòng, cột `Đạt` đều `ĐẠT`, dòng cuối `exit=0`. Năm dòng có
`set_config` là `(…, true)` đều có `Lần rò` = `0`:

| Ca | Tác vụ | Kết nối | Lần rò |
|---|---|---|---|
| Tải song song 210 tác vụ | 210 | 2 | 0 |
| Tải có pg_sleep(0.01), 60 tác vụ | 60 | 2 | 0 |
| Transaction lỗi giữa chừng, kết nối kế tiếp | 2 | 1 | 0 |
| Thiếu ngữ cảnh, ngoài transaction | 1 | 1 | 0 |
| Ghi dòng của B trong ngữ cảnh A | 1 | 1 | 0 |

Hai ca tải có `Đổi người dùng/kết nối` > 0 (cùng một kết nối đã phục vụ cả A lẫn B), chứng tỏ pool
thật sự dùng chung kết nối giữa hai người dùng.

### MT-13-02 Ca đối chứng `set_config(…, false)` có rò

Lệnh: đọc lại đầu ra của MT-13-01.
Mong đợi: dòng `Đối chứng: tải song song 210 tác vụ`, `set_config` = `(…, false)`, `Lần rò` > 0 (lần
chạy thử: `70`, tức mọi tác vụ không ngữ cảnh đều thấy dòng của người dùng trước đó), `Mong đợi` =
`có rò`, `Đạt` = `ĐẠT`. Dòng `Transaction lỗi giữa chừng, kết nối kế tiếp` với `(…, false)` có
`Lần rò` = `0`. Dòng kết luận:
`KẾT LUẬN: set_config(…, true) không rò; set_config(…, false) rò sang tác vụ kế tiếp trên cùng kết nối.`

### MT-13-03 Bảng thử được dọn sau khi chạy

```bash
psql_dev -c "select count(*) from pg_tables where schemaname = 'public' and tablename = 'spike_notes'"
```

Dữ liệu: chạy ngay sau MT-13-01.
Mong đợi: đầu ra spike có dòng `Đã xoá bảng thử spike_notes`; câu SQL trả `0`.

### MT-13-04 Hành vi GUC của Postgres làm nền cho kết luận

```bash
psql_dev \
  -c "begin" -c "select set_config('app.user_id', 'spike-user-a', true)" -c "commit" \
  -c "select coalesce(nullif(current_setting('app.user_id', true), ''), '<rỗng>')" \
  -c "begin" -c "select set_config('app.user_id', 'spike-user-a', false)" -c "commit" \
  -c "select coalesce(nullif(current_setting('app.user_id', true), ''), '<rỗng>')" \
  -c "begin" -c "select set_config('app.user_id', 'spike-user-b', false)" -c "rollback" \
  -c "select current_setting('app.user_id', true)"
```

Dữ liệu: một phiên `psql` duy nhất (mô phỏng một kết nối của pool).
Mong đợi, theo thứ tự các dòng `select`:
1. sau `true` + `commit`: `<rỗng>` (Postgres tự xoá GUC cấp transaction);
2. sau `false` + `commit`: `spike-user-a` (GUC cấp phiên ở lại trên kết nối);
3. sau `false` + `rollback`: `spike-user-a` (rollback hoàn tác lệnh đặt `spike-user-b`, giá trị
   cấp phiên trước đó vẫn còn).

### MT-13-05 Thiếu biến môi trường thì dừng trước khi tạo bảng

```bash
KINETIQ_DATABASE_URL= pnpm --filter @kinetiq/db spike:rls-pool; echo "exit=$?"
psql_dev -c "select count(*) from pg_tables where tablename = 'spike_notes'"
```

Dữ liệu: `KINETIQ_DATABASE_URL` đặt rỗng trong shell (biến shell được ưu tiên hơn `.env`).
Mong đợi: báo lỗi `Thiếu KINETIQ_DATABASE_URL (xem .env.example ở gốc repo)`, `exit` khác 0, không
in bảng kết quả; câu SQL trả `0` (không tạo bảng thử).
