# CI/CD và bản beta Kinetiq trên VPS dùng chung với Rikkaus

Trạng thái: đã triển khai trong worktree, chờ merge và cấu hình GitHub · 10/12/2026

## Mục tiêu

Push vào `main` tự đưa Kinetiq lên https://kinetiq.rikkaus.capital (VPS Lightsail `54.179.91.200`, chung với
Rikkaus beta), theo đúng khuôn của Rikkaus: cổng chất lượng → image quét Trivy → GHCR theo digest → SSH
→ `deploy-remote.sh` dưới khoá → kiểm URL công khai.

## Quyết định

- **Ingress: Caddy edge dùng chung** (người dùng chọn, thay cho phương án gắn site Kinetiq vào Caddy của
  Rikkaus). Edge ở `/opt/edge`, sở hữu 80/443, mã nằm ở repo Rikkaus `infra/edge` vì Rikkaus sở hữu máy.
  Mỗi app giao site block qua `/opt/edge/edge-site.sh <tên> <tệp>`. Caddy của Rikkaus lùi vào sau edge, chạy
  HTTP `:80`, alias `rikkaus-caddy`.
- **Web dùng API thật** (`NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api`), admin đầu tiên do người dùng tự seed.
- Bí mật sinh trên VPS (`/opt/kinetiq/.env`), không qua GitHub.
- API thêm `KINETIQ_TRUST_PROXY` để giới hạn tần suất tính theo IP khách sau proxy.

## Thay đổi

| Repo | Tệp |
|---|---|
| Kinetiq | `.github/workflows/ci.yml` (job `publish`, `deploy`), `.github/actions/beta-vps-connect/`, `Dockerfile` (api, worker, tools, web), `.dockerignore`, `infra/beta/`, `apps/api/src/config.ts`, `apps/api/src/create-app.ts`, `apps/web/next.config.ts`, `docs/deployment-beta.md`, `docs/ci.md` |
| Rikkaus (nhánh `feat/shared-edge-caddy`) | `infra/edge/`, `infra/lightsail/{compose.yaml,Caddyfile,deploy-remote.sh,bootstrap.sh}`, `.github/actions/dev-vps-connect/action.yml`, `.github/workflows/{backend,frontend}.yml`, `docs/backend-deployment.md` |

## Tiêu chí nghiệm thu

- [x] Bốn image build được (sau khi rebase lên epic Garmin sync: thêm worker pg-boss, `queue:migrate`,
      `KINETIQ_ENCRYPTION_KEY`); API, web, worker qua cổng Trivy HIGH/CRITICAL.
- [x] Stack `infra/beta/compose.yaml` chạy trên máy: `db:setup` và `migrate` chạy lại được, API/web healthy,
      đăng nhập admin qua site block thật trả cookie `__Secure-kinetiq.session_token`, `/api/me` 200.
- [x] `edge-site.sh`: cài site đầu, site thứ hai, block hỏng bị từ chối và khôi phục, tên sai bị chặn.
- [x] actionlint, shellcheck, lint, typecheck, test sạch.
- [x] Review độc lập: đã sửa trùng tên `api` trên mạng `edge` (Kinetiq đổi thành `kinetiq-api`/`kinetiq-web`,
      Rikkaus gọi API qua alias `rikkaus-api`; đã kiểm DNS trên `edge`), biến `BETA_*` chuyển lên cấp repo,
      `DOCKER_CONFIG` riêng mỗi lần deploy, `edge-site.sh` kiểm block trước khi cài và rollback mọi lỗi,
      Rikkaus giao site cho edge ngay sau `compose up`, chép chứng chỉ cũ sang edge khi chuyển đổi.
      Để ngỏ: render phía server của web chung một hạn mức tần suất (xem docs/deployment-beta.md).
- [ ] Rikkaus deploy sau merge chuyển 80/443 sang edge; `https://beta.rikkaus.capital` vẫn trả lời.
- [ ] Environment `beta` của Kinetiq có `BETA_HOST`, `BETA_SSH_KNOWN_HOSTS`, `BETA_SSH_PRIVATE_KEY`.
- [ ] Job `Deploy beta` xanh; `https://kinetiq.rikkaus.capital/api/health` trả `status: ok`.

## Thứ tự triển khai và rủi ro

1. Merge PR Rikkaus → một lần deploy Rikkaus: mất kết nối vài giây khi cổng chuyển sang edge, edge lấy lại
   chứng chỉ `beta.rikkaus.capital` (một lần cấp, trong giới hạn Let's Encrypt).
2. Cấu hình environment `beta` của Kinetiq.
3. Merge PR Kinetiq → deploy beta tự chạy.

Rollback edge: revert PR Rikkaus và chạy lại deploy; Caddy của Rikkaus lấy lại cổng 80/443 sau khi
`docker compose -p edge down` ở `/opt/edge`.

Chi tiết vận hành: [docs/deployment-beta.md](../../docs/deployment-beta.md).
