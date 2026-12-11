# CI

Workflow [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) chạy trên mọi pull request, mọi push vào
`main` và khi bấm chạy tay (`workflow_dispatch`). Có hai job; tên job là tên check mà luật bảo vệ nhánh
`main` đòi phải xanh.

| Job | Bước | Chặn PR khi |
|---|---|---|
| `Quality` | `pnpm install --frozen-lockfile` → `pnpm build` → `pnpm lint` → `pnpm typecheck` → `pnpm test` | lockfile lệch, build, lint, kiểu hoặc test hỏng |
| `Isolation` | Postgres 18 thật → `db:setup` → `migrate` → `rls:check` → `spike:rls-pool` → `isolation:check` | migration hỏng, bảng cá nhân thiếu RLS, ngữ cảnh rò qua pool, hoặc một route để lộ dữ liệu người khác |

`pnpm build` chạy trước `pnpm typecheck` vì typecheck của `apps/web` cần `dist` của `@kinetiq/contracts`.

Push vào `main` chạy thêm hai job sau khi cả `Quality` và `Isolation` xanh: `Publish` (build, quét Trivy, đẩy
bốn image lên GHCR) và `Deploy beta` (chạy chúng trên https://kinetiq.rikkaus.capital). Pull request không
chạy hai job này. Chi tiết: [deployment-beta.md](./deployment-beta.md).

## Job Isolation

- Postgres là service container `postgres:18-alpine` ở cổng 5432 của runner; superuser chỉ dùng cho
  `db:setup`.
- Mật khẩu của `kinetiq_owner`, `kinetiq_app` và `KINETIQ_AUTH_SECRET` được sinh ngẫu nhiên ở mỗi lần chạy
  và che khỏi log. Repo không chứa bí mật nào cho CI.
- `isolation:check` ghi JSON từng lượt gọi (token đã che) vào artifact `isolation-check`, giữ 14 ngày, kể
  cả khi job đỏ, để xem route nào trượt.
- Ý nghĩa và cách đọc từng lệnh: mục RLS và ngữ cảnh scheduler trong [database-schema.md](./database-schema.md).

## Chạy giống CI trên máy

Dùng database dev riêng trên `kinetiq-postgres` (cổng 5433). Không đặt mật khẩu role mới: role dùng chung cả
cluster, đổi mật khẩu sẽ làm hỏng `.env` của các worktree khác.

```bash
pnpm install --frozen-lockfile && pnpm build && pnpm lint && pnpm typecheck && pnpm test
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate
pnpm --filter @kinetiq/db rls:check && pnpm --filter @kinetiq/db spike:rls-pool
pnpm --filter @kinetiq/api isolation:check
```
