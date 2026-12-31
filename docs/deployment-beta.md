# Triển khai bản beta

Cách một commit trên `main` trở thành https://kinetiq.rikkaus.capital, và cách xử lý khi nó không thành.

Môi trường beta nằm trên VPS Lightsail Development của Rikkaus Wealth OS (Singapore, `54.179.91.200`,
4 GB RAM, 2 vCPU), dùng chung máy nhưng tách riêng mọi thứ còn lại: Compose project, Postgres, bí mật
và lần deploy. Khuôn triển khai giống hệt Rikkaus: cổng chất lượng → image quét bằng Trivy → GHCR theo
digest → SSH → `deploy-remote.sh` dưới khoá → kiểm URL công khai.

## Những gì có

| Phần | Ở đâu |
|---|---|
| Cổng chất lượng, build, quét, đẩy image, deploy | [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) |
| Bốn image: `api`, `worker`, `web` (Next.js `standalone`), `tools` (db:setup, migrate, queue:migrate, seed:admin) | [`Dockerfile`](../Dockerfile) |
| Những gì chạy trên VPS | [`infra/beta/compose.yaml`](../infra/beta/compose.yaml) |
| Site block giao cho Caddy edge | [`infra/beta/kinetiq.caddy`](../infra/beta/kinetiq.caddy) |
| Một lần deploy làm gì trên VPS | [`infra/beta/deploy-remote.sh`](../infra/beta/deploy-remote.sh) |
| SSH và chép cấu hình lên VPS | [`.github/actions/beta-vps-connect/action.yml`](../.github/actions/beta-vps-connect/action.yml) |

## Đường đi của một yêu cầu

```
trình duyệt ──HTTPS──> Caddy edge :443 (/opt/edge) ─┬─ beta.rikkaus.capital ──> rikkaus-caddy:80 (Rikkaus)
                                                    └─ kinetiq.rikkaus.capital ─┬─ /api/* ──> kinetiq-api:3001 ──> postgres:5432
                                                                                └─ còn lại ──> kinetiq-web:3000
kinetiq-worker (pg-boss, chỉ trong mạng riêng) ──> postgres:5432, Garmin Personal API
```

- **Caddy edge** là container duy nhất mở cổng 80/443 trên VPS. Nó lấy và gia hạn chứng chỉ Let's Encrypt
  cho từng tên miền, rồi chuyển yêu cầu qua mạng Docker ngoài `edge`. Edge thuộc repo Rikkaus
  (`infra/edge`), vì Rikkaus sở hữu máy (OpenTofu, bootstrap); deploy của Rikkaus cài nó ở `/opt/edge`.
- **Kinetiq chỉ đưa site block của mình** cho `/opt/edge/edge-site.sh kinetiq <tệp>`. Script đó kiểm toàn
  bộ cấu hình, reload, và trả lại block cũ nếu block mới bị từ chối, nên một app không làm sập site của
  app kia.
- **Cùng origin.** `/api/*` đi thẳng tới API (Better Auth ở `/api/auth`), phần còn lại tới server Next.
  Cookie phiên và passkey (`rpID = kinetiq.rikkaus.capital`) vì vậy chạy đúng.
- **Không container Kinetiq nào mở cổng ra host.** Postgres chỉ có trong mạng Compose của Kinetiq;
  `kinetiq-api` và `kinetiq-web` nằm thêm trên mạng `edge`. Tên dịch vụ phải có tiền tố app: Compose luôn
  thêm tên dịch vụ làm alias DNS trên mọi mạng, nên một dịch vụ tên `api` sẽ giành tên với API của Rikkaus.
- **IP khách.** API đặt `KINETIQ_TRUST_PROXY=uniquelocal`, nên giới hạn 60 yêu cầu/phút tính theo IP thật
  của người dùng chứ không theo IP của Caddy.

## Pipeline

Push vào `main` chạy bốn job theo thứ tự; pull request chỉ chạy hai job đầu.

1. **Quality** và **Isolation**: như trước, xem [ci.md](./ci.md).
2. **Publish api / web / worker / tools** (ma trận, sau khi cả hai job trên xanh):
   - build image từ [`Dockerfile`](../Dockerfile), quét bằng Trivy trước khi đẩy, đẩy lên
     `ghcr.io/thientrinhcoder/kinetiq-{api,web,worker,tools}:<SHA>`
     bằng `GITHUB_TOKEN` của chính job;
   - lỗ hổng HIGH/CRITICAL đã có bản sửa làm đỏ `api`, `web` và `worker`. Image `tools` chỉ báo cáo, vì nó chứa phụ
     thuộc dev và chỉ chạy một lần mỗi deploy;
   - commit đã có image thì dùng lại, không build lần hai.
3. **Deploy beta**: đọc digest của bốn image, SSH vào VPS với host key đã ghim, chạy `deploy-remote.sh`:
   1. cài `compose.yaml` và `kinetiq.caddy` của commit dưới khoá `/opt/kinetiq/.deploy.lock`;
   2. sinh bí mật còn thiếu trong `/opt/kinetiq/.env` (mật khẩu `postgres`, `kinetiq_owner`, `kinetiq_app`,
      khoá auth, khoá mã hoá `KINETIQ_ENCRYPTION_KEY`) bằng `openssl rand` ngay trên VPS. Khoá đã có không bao
      giờ bị ghi đè và không bao giờ đi qua GitHub. Riêng cài đặt AI (khoá của hãng, hãng và mô hình mặc định, trần lượt)
      lấy từ environment `beta` và ghi đè dòng cùng tên;
   3. dừng sớm nếu Caddy edge chưa chạy;
   4. kéo image theo digest bằng token của lần chạy, đăng xuất ngay;
   5. Postgres → `db:setup` → `drizzle-kit migrate` → `queue:migrate` (schema `pgboss`, bằng `kinetiq_owner`)
      → `kinetiq-api`, `kinetiq-web`, `kinetiq-worker`;
   6. giao site block cho edge;
   7. kiểm `https://kinetiq.rikkaus.capital/api/health` và trang `/` từ runner.

Job deploy tự bỏ qua (không đỏ) cho tới khi có hai biến cấp repo `BETA_HOST` và `BETA_SSH_KNOWN_HOSTS`.

Web được build với `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api` và `KINETIQ_API_URL=http://kinetiq-api:3001`.
Hai giá trị này ghi vào bản build, nên đổi chúng nghĩa là sửa [`Dockerfile`](../Dockerfile) và deploy lại.

Worker gọi Garmin Personal API thật (`GARMIN_PERSONAL_API_BASE_URL` để trống). API và worker dùng chung
`KINETIQ_ENCRYPTION_KEY` để mã hoá và giải mã key Garmin người dùng dán vào; **đừng xoá hay đổi khoá này
trong `.env`**, nếu không mọi key đã lưu thành vô dụng và người dùng phải dán lại.

**Khoá Claude API (đọc phiếu khám, trợ lý, nhận định AI).** `kinetiq-api` và `kinetiq-worker` nhận `ANTHROPIC_API_KEY`; web không có. Khoá do
Admin đặt làm secret của environment `beta` trên GitHub; mỗi lần deploy chép nó xuống `/opt/kinetiq/.env`. Chưa có khoá thì
API vẫn chạy: `POST /api/me/lab-results/extract` trả `503 FEATURE_DISABLED`, `GET /api/me/lab-results/extract/status`
trả `enabled: false` và màn hình ẩn nút chụp phiếu; nhập tay vẫn dùng được. Hai biến tuỳ chọn `LAB_EXTRACT_MODEL`
(mặc định `claude-sonnet-5-5`) và `LAB_EXTRACT_DAILY_LIMIT` (mặc định và tối đa 10 lượt mỗi người mỗi ngày giờ
Việt Nam) đặt thẳng trong `/opt/kinetiq/.env` khi cần đổi. Phiếu khám chỉ nằm trong bộ nhớ của API trong lúc đọc: không ghi đĩa,
không ghi log; chỉ bộ đếm lượt (`lab_extract_usage`) được lưu.

**Trợ lý AI.** Khoá chung của máy chủ mặc định là `ANTHROPIC_API_KEY` ở trên. Muốn dùng hãng khác thì đặt `AI_DEFAULT_PROVIDER`
(`anthropic`, `openai`, `google`, `openrouter`) cùng khoá của hãng đó (`OPENAI_API_KEY`, `GEMINI_API_KEY`,
`OPENROUTER_API_KEY`). Tuỳ chọn: `AI_DEFAULT_MODEL`, `AI_CHAT_DAILY_LIMIT` (mặc định 30) và `AI_ADVICE_DAILY_LIMIT` (mặc định 10)
lượt mỗi người mỗi ngày. Không có khoá chung thì trợ lý chỉ chạy với người đã nhập khoá riêng, màn Hôm nay dùng bản luật.
Khoá riêng của người dùng nằm trong DB, mã hoá bằng `KINETIQ_ENCRYPTION_KEY`. Trợ lý chỉ chạy đúng với một container
`kinetiq-api`: câu đang trả lời được theo dõi trong bộ nhớ tiến trình.

## Dựng lần đầu

Làm theo thứ tự; bước 1 là điều kiện của mọi bước sau.

1. **Caddy edge.** Merge PR thêm `infra/edge` vào `main` của RIKKAUS_WEALTH_OS. Deploy Backend hoặc
   Frontend kế tiếp của Rikkaus sẽ chuyển cổng 80/443 từ Caddy của Rikkaus sang edge (mất kết nối vài giây,
   edge lấy lại chứng chỉ cho `beta.rikkaus.capital`). Kiểm: `curl -I https://beta.rikkaus.capital`.
2. **DNS.** Bản ghi A `kinetiq.rikkaus.capital → 54.179.91.200` (đã có). Caddy chứng minh quyền với tên miền
   qua cổng 80, nên bản ghi phải phân giải được trước lần deploy đầu.
3. **Biến và secret trên GitHub.** `BETA_HOST` và `BETA_SSH_KNOWN_HOSTS` là biến **cấp repo**: `if` của job
   deploy được tính trước khi environment gắn vào, nên biến của environment ở đó luôn rỗng. Khoá SSH và khoá AI nằm
   trong environment `beta`, chỉ nhánh `main` dùng được:

   ```bash
   printf '{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}' |
     gh api -X PUT repos/thientrinhcoder/Kinetiq/environments/beta --input -
   gh api -X POST repos/thientrinhcoder/Kinetiq/environments/beta/deployment-branch-policies -f name=main -f type=branch
   gh variable set BETA_HOST --body kinetiq.rikkaus.capital
   ssh-keyscan -t ed25519,ecdsa,rsa kinetiq.rikkaus.capital 2>/dev/null | gh variable set BETA_SSH_KNOWN_HOSTS
   gh secret set BETA_SSH_PRIVATE_KEY --env beta < ~/.ssh/rikkaus-dev-deploy
   ```

   So host key với biến `DEV_SSH_KNOWN_HOSTS` của Rikkaus trước khi tin (cùng một máy, cùng một bộ khoá).
   Khoá deploy là khoá Rikkaus đã cài trên VPS, chỉ được chạy lệnh và chép tệp, không forwarding.
4. **Chạy pipeline**: push vào `main`, hoặc `gh workflow run CI --ref main`.
5. **Admin đầu tiên.** Seed chỉ chạy được khi chưa có admin; mật khẩu đi qua stdin của SSH, không nằm trên
   dòng lệnh hay trong `.env`:

   ```bash
   ssh ubuntu@kinetiq.rikkaus.capital
   cd /opt/kinetiq
   read -rs -p 'Mật khẩu admin: ' KINETIQ_SEED_ADMIN_PASSWORD; echo; export KINETIQ_SEED_ADMIN_PASSWORD
   docker compose --env-file .env --env-file site.env --env-file images.env run --rm --no-deps \
     -e KINETIQ_SEED_ADMIN_EMAIL=admin@kinetiq.rikkaus.capital \
     -e 'KINETIQ_SEED_ADMIN_NAME=Nguyễn Minh Anh' \
     -e KINETIQ_SEED_ADMIN_PASSWORD tools node apps/api/dist/scripts/seed-admin.js
   unset KINETIQ_SEED_ADMIN_PASSWORD
   ```

## Vận hành

Trên VPS, tại `/opt/kinetiq`:

```bash
alias dc='docker compose --env-file .env --env-file site.env --env-file images.env'
dc ps
dc logs --follow kinetiq-api  # hoặc kinetiq-web, kinetiq-worker, postgres
```

**Bật hoặc đổi khoá AI.** Khoá nằm trong environment `beta` của GitHub, chỉ nhánh `main` dùng được. Mỗi lần deploy chép
khoá xuống `/opt/kinetiq/.env` qua stdin của SSH. Lệnh đầu hỏi giá trị và không hiện nó ra màn hình:

```bash
gh secret set ANTHROPIC_API_KEY --env beta --repo thientrinhcoder/Kinetiq
gh workflow run CI --ref main --repo thientrinhcoder/Kinetiq
```

Hãng khác thì đổi tên thành `OPENAI_API_KEY`, `GEMINI_API_KEY` hoặc `OPENROUTER_API_KEY`. Cài đặt không bí mật là biến:
`gh variable set AI_DEFAULT_PROVIDER --env beta --body openai` (tương tự `AI_DEFAULT_MODEL`, `AI_CHAT_DAILY_LIMIT`,
`AI_ADVICE_DAILY_LIMIT`).

Kiểm: log của bước "Kéo image, migrate và khởi động lại" có dòng `đã nhận ANTHROPIC_API_KEY từ GitHub`; đăng nhập rồi gọi
`GET /api/me/lab-results/extract/status`, kết quả phải có `"enabled": true`. Tên để trống trên GitHub thì VPS giữ giá trị đang
có, nên muốn gỡ hẳn khoá phải xoá secret trên GitHub, xoá dòng đó trong `/opt/kinetiq/.env`, rồi
`dc up --detach kinetiq-api kinetiq-worker`.

**Rollback API hoặc web.** Image cũ vẫn còn trên VPS (`docker images --digests | grep kinetiq`). Sửa digest
trong `images.env` rồi `dc up --detach kinetiq-api kinetiq-web kinetiq-worker`. Migration không tự lùi: chỉ rollback qua commit không đổi
lược đồ, hoặc khôi phục snapshot.

**Đừng rollback riêng API hay web về image cũ khi DB đã có dòng điểm từ 1.3.0 trở lên** (Trạng thái tập
luyện, Sẵn sàng tập). `ScoreKindSchema` của API cũ không nhận `training_status`, `readiness`: ngày chỉ có dòng
1.3.0+ (mọi ngày đồng bộ sau lần deploy đó) làm `/api/today` và `/api/scores` trả 500. Web cũ cũng không đọc được
`TodayResponse` mới (enum ô chỉ số và `facts` đã đổi), nên API và web luôn đi cùng nhau. Rollback qua mốc này phải đổi cả
cụm (api, web, worker) kèm khôi phục DB từ bản sao lưu hoặc snapshot trước migration; chỉ đổi digest là không đủ.

**Rollback cả commit.** `gh run rerun <run-id>` trên lượt chạy của commit đó; nó cài lại `compose.yaml` và
site block của commit ấy.

**Đổi công thức điểm (`ALGO_VERSION`).** Migration chạy ở bước 5 của job deploy. Không cần lệnh tay để tính
lại điểm: lúc khởi động, worker xếp job tính lại lịch sử cho mọi người chưa có điểm ở phiên bản mới
(`apps/worker/src/main.ts`). Trong lúc chờ, API trả phiên bản mới nhất đang có. Muốn xếp lại thủ công:
`dc exec kinetiq-worker node dist/scripts/scores-recompute-all.js`. Thêm `-- --force` để tính lại cả người
đã có điểm ở phiên bản hiện hành.

**Deploy nhật ký hằng ngày (`algo_version` 1.8.0, migration `0022_journal`).** Migration thêm ba bảng `journal_*` và
hai cột giờ nhắc trong `notification_prefs`, không sửa dữ liệu cũ. Worker tự tính lại lịch sử 1.8.0 cho mọi người khi
khởi động; người chưa ghi nhật ký có điểm y như 1.7.0, nên không cần chuẩn hoá lại hay lấp dữ liệu. Nếu worker báo
"Thiếu hàng đợi pg-boss", chạy lại bước `queue:migrate`.

**Deploy lần đầu có Trạng thái tập luyện, Sẵn sàng tập (và Căng thẳng, Năng lượng tính lại ở `derived_days`) (`algo_version` 1.7.0).** Migration chạy tự động ở bước 5
của job deploy, nhưng các cột mới (`activities.training_load`, `daily_metrics.hrv_status`, cột stress, calo và mục tiêu của
`daily_metrics`, bảng `fitness_metrics`) null với dữ liệu đã đồng bộ trước đó. Worker khởi động ngay sau
migration và tính lại lịch sử 1.7.0 trên dữ liệu thiếu đó (tải buổi rơi về TRIMP, HRV Status và VO2 max coi như không rõ),
rồi lần khởi động sau bỏ qua vì người đã có điểm 1.7.0. Vì vậy sau deploy phải chuẩn hoá lại và lấp dữ liệu, theo thứ tự:

1. Lấy người dùng và khoảng ngày có bản thô (bằng `postgres`, bỏ qua RLS):

   ```bash
   dc exec -T postgres psql -U postgres -d kinetiq -c \
     "select user_id, min(window_start) as tu, max(window_end) as den from raw_payloads where source = 'garmin' group by user_id"
   ```

2. Chuẩn hoá lại từng người trên toàn khoảng đó. Lệnh tự xếp job tính lại lịch sử 1.7.0 có `force` từ `--from` tới ngày dữ
   liệu muộn nhất (mỗi lượt có mã riêng nên không bị coi là trùng lượt khởi động của worker); worker đang chạy sẽ ghi đè
   điểm tạm:

   ```bash
   dc exec kinetiq-worker node dist/scripts/renormalize.js --user <user_id> --from <tu> --to <den>
   ```

   Chuẩn hoá nhiều khoảng cho một người thì thêm `--no-recompute`, rồi chạy một lần
   `dc exec kinetiq-worker node dist/scripts/scores-recompute-all.js --force`.
3. Lấp VO2 max và tuổi thể lực: hai nhóm này chưa có trong `raw_payloads` cũ, chỉ có khi kéo lại từ Garmin. Kéo 30 ngày
   gần nhất (giới hạn của một lần kéo), từng người; mỗi ngày đổi được xếp tính lại tới hôm nay:

   ```bash
   dc exec kinetiq-worker node dist/scripts/sync-once.js --user <user_id> --from <hôm nay − 29> --to <hôm nay>
   ```

   Ngày xa hơn 30 ngày không có VO2 max cho tới khi đồng bộ định kỳ thu được số mới; nhãn Trạng thái tập luyện ở đó dùng
   "không rõ" cho thành phần này. Garmin giới hạn tần suất theo key: kéo lần lượt từng người, không song song.
   Không cần xếp thứ tự thủ công giữa Căng thẳng và điểm: Sẵn sàng tập đọc Căng thẳng của ngày hôm trước từ
   `derived_days`, và worker tự tính Căng thẳng của đúng các ngày đó trước khi tính điểm (job `recompute-scores` và từng
   lô `recompute-history`), còn Năng lượng, vốn đọc Hồi phục, tính sau điểm ở job `recompute-derived`. Chạy tay
   `scores-recompute-all.js --force` hay `scores:recompute` đều đúng thứ tự đó; `derived-recompute.js` chỉ cần khi muốn
   tính lại riêng Căng thẳng và Năng lượng.
4. Kiểm: `dc logs kinetiq-worker | grep recompute-history` thấy các lô xong, rồi mở màn Hôm nay của một người và xem điểm
   Trạng thái tập luyện không còn cờ `trimp_fallback_used` ở ngày có buổi tập.

**Lưu ý khi chạy thử worker (đã gặp ở lần chạy thử).**

- Tắt lịch đồng bộ Garmin: đặt `KINETIQ_WORKER_DISABLE_SCHEDULE=1` (hoặc `true`) trong môi trường của worker thử
  (xem `apps/worker/.env.example`). Worker khi đó không đăng ký lịch `sync-schedule`, không chạy cron của pg-boss và
  không nhận job nhịp, nên không tự gọi Garmin theo giờ; `sync-user` đẩy tay, các job tính lại vẫn chạy. Dòng log
  khởi động ghi rõ lịch đã tắt. Bỏ biến này ở môi trường thật.
- Worker chỉ tự xếp tính lại lịch sử khi người đó chưa có dòng điểm nào của phiên bản mới (`ALGO_VERSION`). Người đã có
  điểm phiên bản đó, dù thiếu hay cũ, không được tự tính lại: dùng `renormalize.js` (tự xếp tính lại có `force`) hoặc
  `scores-recompute-all.js --force`.
- Job `recompute-scores` cũ còn treo trong hàng đợi sẽ chạy ngay khi worker khởi động, kể cả khi đang chạy thử trên
  database có sẵn. Trước khi bật worker thử, kiểm hàng đợi (`select name, state, count(*) from pgboss.job group by 1, 2`)
  và dọn job không mong muốn.
- Kiểm chứng chuẩn hoá lại bằng cờ `--compare` của `renormalize.js`: lệnh in băm nội dung chín bảng chuẩn hoá trước và
  sau khi chuẩn hoá lại. Băm giống nhau thì mã thoát 0 (chuẩn hoá lại tất định, không đổi gì); khác nhau thì mã thoát
  1. Khác là đúng mong đợi ở lượt đầu lấp cột mới, nhưng chạy lại lần hai trên cùng khoảng mà vẫn khác là dấu hiệu
  chuẩn hoá không tất định, cần điều tra trước khi tin điểm đã tính.

**Sao lưu.** Lightsail chụp snapshot toàn đĩa mỗi ngày (cấu hình của Rikkaus), gồm cả volume Postgres của
Kinetiq. Ngoài ra `deploy-remote.sh` tự dump database vào `/opt/kinetiq/backups/` ngay trước mỗi lần migrate, đọc lại
để chắc bản dump còn nguyên, và giữ bảy bản gần nhất; dump hỏng thì deploy dừng trước khi đổi schema. Bản dump mang đi được:

```bash
dc exec -T postgres pg_dump -U postgres -d kinetiq --format=custom > kinetiq-$(date +%F).dump
```

**Bộ nhớ.** Giới hạn: Postgres 384 MiB, API 384 MiB (heap 256 MiB), web 384 MiB, worker 256 MiB. Rikkaus dùng khoảng
1,3 GB, máy còn swap 2 GB. Xem `docker stats --no-stream`.

## Khi có sự cố

**Deploy dừng ở "Caddy edge dùng chung chưa chạy".** Bước 1 của phần dựng lần đầu chưa xong: Rikkaus chưa
deploy commit có `infra/edge`.

**Trình duyệt báo lỗi chứng chỉ.** Edge chưa lấy được chứng chỉ: `cd /opt/edge && docker compose logs caddy`.
Cổng 80 phải vào được từ internet và bản ghi A phải đúng.

**`/api/health` trả 502.** Edge không tới được `kinetiq-api`: `dc ps` xem `kinetiq-api` có `healthy` không, rồi
`docker network inspect edge` xem container có trong mạng không.

**Worker khởi động lỗi "pg-boss ... schema".** Bước `queue:migrate` chưa chạy hoặc lỗi: đọc log của bước
đó trong job deploy. `dc logs kinetiq-worker` cho lỗi cụ thể.

**Migration lỗi.** Deploy dừng trước khi thay API, nên bản cũ vẫn chạy. Đọc log của bước
`drizzle-kit migrate` trong job, sửa migration, push lại.
