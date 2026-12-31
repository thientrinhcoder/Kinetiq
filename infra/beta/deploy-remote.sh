#!/usr/bin/env bash
# Áp một lần deploy beta của Kinetiq lên VPS. Job `deploy` của CI chép tệp này cùng compose.yaml và
# kinetiq.caddy vào một thư mục tạm dưới /opt/kinetiq/incoming, rồi chạy qua SSH:
#
#   SITE_HOST=<tên miền> GHCR_USER=<actor> <staging>/deploy-remote.sh <api@digest> <web@digest> <worker@digest> <tools@digest>
#
# stdin, không bao giờ trên dòng lệnh: dòng đầu là token GHCR; mỗi dòng sau là một cài đặt AI `TÊN=giá trị` lấy từ
# environment `beta` của GitHub (có thể không có dòng nào). Thứ tự: Postgres → db:setup → migrate →
# queue:migrate → API, web, worker (chờ healthcheck) → giao site block cho Caddy edge dùng chung.
set -euo pipefail

home=/opt/kinetiq
edge=/opt/edge
staging="$(cd "$(dirname "$0")" && pwd)"

exec 9> "${home}/.deploy.lock"
flock --wait 900 9 || { echo "một lần deploy khác giữ khoá quá 15 phút" >&2; exit 1; }

# Cấu hình Docker riêng cho lần chạy này. Deploy của Rikkaus chạy cùng user nhưng giữ khoá khác, nên
# dùng chung ~/.docker/config.json thì lần login/logout của app này xoá mất đăng nhập GHCR của app kia.
DOCKER_CONFIG="$(mktemp -d)"
export DOCKER_CONFIG

# shellcheck disable=SC2329 # gọi bởi trap EXIT bên dưới
cleanup() {
  rm -rf "${DOCKER_CONFIG}"
  if [ "${staging}" != "${home}" ]; then rm -rf "${staging}"; fi
}
trap cleanup EXIT

usage="usage: deploy-remote.sh <api@digest> <web@digest> <worker@digest> <tools@digest>"
api_image="${1:?${usage}}"
web_image="${2:?${usage}}"
worker_image="${3:?${usage}}"
tools_image="${4:?${usage}}"
: "${SITE_HOST:?SITE_HOST must be set}"

# Đọc hết stdin ngay từ đầu, trước khi lệnh nào khác kịp đọc mất.
IFS= read -r ghcr_token || true
ai_settings="$(cat)"

cd "${home}"

# Cấu hình của commit này, cài dưới khoá. Một bản script nằm cạnh compose.yaml để chạy tay.
install -m 640 "${staging}/compose.yaml" compose.yaml
if [ "${staging}" != "${home}" ]; then
  install -m 750 "${staging}/deploy-remote.sh" deploy-remote.sh
  install -m 640 "${staging}/kinetiq.caddy" kinetiq.caddy
fi
printf 'SITE_HOST=%s\n' "${SITE_HOST}" > site.env

# Bí mật sinh ngay trên VPS và không bao giờ rời khỏi đó: không qua GitHub, không qua log. Mỗi khoá chỉ
# sinh khi .env chưa có nó, không bao giờ ghi đè: mất khoá nghĩa là đặt lại mật khẩu role, đăng xuất mọi
# người, hoặc (khoá mã hoá) mọi key Garmin đã lưu không giải mã được nữa. Bản sau thêm bí mật mới thì
# lần deploy đầu của nó tự bổ sung.
(umask 077; touch .env)
ensure_secret() {
  if ! grep -q "^$1=" .env; then printf '%s=%s\n' "$1" "$2" >> .env; fi
}
ensure_secret KINETIQ_POSTGRES_PASSWORD "$(openssl rand -hex 24)"
ensure_secret KINETIQ_OWNER_PASSWORD "$(openssl rand -hex 24)"
ensure_secret KINETIQ_APP_PASSWORD "$(openssl rand -hex 24)"
ensure_secret KINETIQ_AUTH_SECRET "$(openssl rand -hex 48)"
# Đúng 32 byte, base64: định dạng packages/db/src/secret-cipher.ts đòi.
ensure_secret KINETIQ_ENCRYPTION_KEY "$(openssl rand -base64 32)"

# Cài đặt AI do Admin quản lý trên GitHub ghi đè dòng cùng tên trong .env; tên GitHub để trống thì không được gửi, nên
# giá trị đang có được giữ. Chỉ nhận tên trong danh sách: pipeline không bao giờ đổi được mật khẩu hay khoá mã hoá ở trên.
# Lời báo chỉ có tên, không có giá trị.
apply_ai_setting() {
  local name="${1%%=*}" value="${1#*=}"
  case "${name}" in
    ANTHROPIC_API_KEY | OPENAI_API_KEY | GEMINI_API_KEY | OPENROUTER_API_KEY) ;;
    AI_DEFAULT_PROVIDER | AI_DEFAULT_MODEL | AI_CHAT_DAILY_LIMIT | AI_ADVICE_DAILY_LIMIT) ;;
    *) echo "cài đặt AI có tên không được phép" >&2; return 1 ;;
  esac
  # Không nhận khoảng trắng, nháy hay `$`: Compose sẽ hiểu chúng theo cách khác khi đọc .env.
  if [[ ! "${value}" =~ ^[A-Za-z0-9._:/@+=-]+$ ]]; then
    echo "${name}: giá trị trống hoặc có ký tự lạ" >&2
    return 1
  fi
  # Ghi ra tệp mới rồi đổi tên, nên .env không bao giờ dở dang. Giá trị đi qua biến môi trường, không qua tham số.
  (
    umask 077
    SETTING_NAME="${name}" SETTING_VALUE="${value}" awk '
      index($0, ENVIRON["SETTING_NAME"] "=") != 1 { print }
      END { print ENVIRON["SETTING_NAME"] "=" ENVIRON["SETTING_VALUE"] }
    ' .env > .env.next
  ) || { rm -f .env.next; return 1; }
  mv .env.next .env
  echo "đã nhận ${name} từ GitHub"
}
while IFS= read -r line; do
  if [ -n "${line}" ]; then apply_ai_setting "${line}"; fi
done <<< "${ai_settings}"
unset ai_settings line

# Caddy edge dùng chung do deploy của Rikkaus dựng (repo Rikkaus, infra/edge). Thiếu thì dừng ở đây,
# trước khi đụng tới bất cứ container nào.
if [ ! -x "${edge}/edge-site.sh" ] || ! docker network inspect edge > /dev/null 2>&1 \
  || [ -z "$(docker compose --project-directory "${edge}" -f "${edge}/compose.yaml" ps --status running --quiet caddy 2> /dev/null)" ]; then
  echo "Caddy edge dùng chung chưa chạy (${edge}, mạng edge). Deploy Rikkaus có infra/edge trước." >&2
  exit 1
fi

compose() {
  docker compose --env-file .env --env-file site.env --env-file images.env "$@"
}

# Token là GITHUB_TOKEN của chính lần chạy CI, chỉ sống trong lần chạy đó; cấu hình Docker chứa nó bị
# xoá khi script kết thúc, nên không có thông tin đăng nhập registry nào ở lại VPS.
printf '%s' "${ghcr_token}" | docker login ghcr.io --username "${GHCR_USER:?GHCR_USER must be set}" --password-stdin > /dev/null
unset ghcr_token
# Mạng giữa VPS và GHCR thỉnh thoảng đứt giữa chừng (connection reset): thử lại, chờ lâu dần. Kéo theo
# digest nên lần sau tiếp tục từ các layer đã tải, không bao giờ lấy nhầm bản khác.
pull() {
  local attempt
  for attempt in 1 2 3 4 5; do
    if docker pull --quiet "$1"; then return 0; fi
    echo "kéo $1 lỗi (lần ${attempt}/5), thử lại sau $((attempt * 10)) giây" >&2
    sleep $((attempt * 10))
  done
  return 1
}
for image in "${api_image}" "${web_image}" "${worker_image}" "${tools_image}"; do pull "${image}"; done
docker logout ghcr.io > /dev/null

{
  printf 'KINETIQ_API_IMAGE=%s\n' "${api_image}"
  printf 'KINETIQ_WEB_IMAGE=%s\n' "${web_image}"
  printf 'KINETIQ_WORKER_IMAGE=%s\n' "${worker_image}"
  printf 'KINETIQ_TOOLS_IMAGE=%s\n' "${tools_image}"
} > images.env

compose up --detach --wait postgres

# Chạy lại được bất cứ lúc nào: tạo hoặc đặt lại mật khẩu role theo .env, tạo database, cấp quyền.
compose run --rm --no-deps tools node packages/db/src/scripts/setup-database.ts
# Bản sao lưu ngay trước migration; lỗi thì dừng, chưa đổi schema nào. Chỉ bản đọc lại được mới mang tên `.dump`, nên
# bản dở không đẩy bản tốt ra khỏi bảy bản được giữ.
mkdir -p backups && chmod 700 backups
backup="backups/kinetiq-$(date -u +%Y%m%dT%H%M%SZ).dump"
partial="backups/pending.partial"
if ! (umask 077; compose exec -T postgres pg_dump -U postgres -Fc kinetiq > "${partial}") ||
  ! compose exec -T postgres pg_restore -f /dev/null < "${partial}"; then
  rm -f backups/pending.partial
  echo "sao lưu trước migration hỏng, chưa đổi schema" >&2
  exit 1
fi
mv "${partial}" "${backup}"
find backups -name 'kinetiq-*.dump' -type f | sort -r | tail -n +8 | xargs -r rm --
compose run --rm --no-deps --workdir /repo/packages/db tools node_modules/.bin/drizzle-kit migrate
# Schema `pgboss` và hàng đợi, bằng kinetiq_owner; API (gửi job) và worker (chạy job) chỉ dùng kinetiq_app.
compose run --rm --no-deps --workdir /repo/apps/worker tools node dist/scripts/migrate-queue.js

compose up --detach --wait --remove-orphans kinetiq-api kinetiq-web kinetiq-worker

# Tên miền công khai, sau cùng: edge chỉ trỏ tới khi API và web đã khoẻ.
sed "s/@@SITE_HOST@@/${SITE_HOST}/" kinetiq.caddy > kinetiq.site.caddy
"${edge}/edge-site.sh" kinetiq kinetiq.site.caddy
