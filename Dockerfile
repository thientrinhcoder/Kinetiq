# Image của Kinetiq cho môi trường beta (infra/beta/compose.yaml), build từ gốc repo:
#
#   docker build --target api    -t kinetiq-api .     # API NestJS
#   docker build --target worker -t kinetiq-worker .  # worker pg-boss: đồng bộ Garmin, tính điểm
#   docker build --target tools  -t kinetiq-tools .   # db:setup, migrate, queue:migrate, seed:admin
#   docker build --target web    -t kinetiq-web .     # Next.js standalone
#
# Node 22 như .nvmrc, ở bản vá mới nhất để bước quét image không vướng CVE đã có bản sửa. Test không chạy
# ở đây: job Quality và Isolation của CI đã chạy toàn bộ trên cùng commit trước khi image được build.

ARG NODE_IMAGE=node:22.24.0-alpine3.24

# ---------------------------------------------------------------------------------------------
# Manifest và lockfile: tầng cài phụ thuộc chỉ đổi khi chúng đổi, không đổi khi sửa src/.
# ---------------------------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS manifests
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/agent/package.json packages/agent/
COPY packages/contracts/package.json packages/contracts/
COPY packages/db/package.json packages/db/
COPY packages/scoring/package.json packages/scoring/
COPY packages/sources/package.json packages/sources/

# ---------------------------------------------------------------------------------------------
# Backend: API và mọi thứ nó phụ thuộc (worker, sources, scoring, db, contracts).
# ---------------------------------------------------------------------------------------------
FROM manifests AS backend
RUN pnpm install --frozen-lockfile --filter "@kinetiq/api..."
COPY tsconfig.base.json ./
COPY packages/ packages/
COPY apps/api/ apps/api/
COPY apps/worker/ apps/worker/
RUN pnpm --filter "@kinetiq/api..." build

# Gói chạy của API và của worker: chỉ phụ thuộc production, workspace package chép kèm bản build.
#
# better-auth khai drizzle-kit và vitest là peer dependency nên pnpm cài chúng vào cả bản production,
# kéo theo binary Go của esbuild mà bước quét image gắn cờ. Không tiến trình nào chạy chúng; xoá binary
# nền tảng của esbuild khỏi gói chạy (image `tools` vẫn giữ, vì drizzle-kit cần nó để migrate).
RUN pnpm --filter @kinetiq/api deploy --prod --legacy /out/api \
    && pnpm --filter @kinetiq/worker deploy --prod --legacy /out/worker \
    && rm -rf /out/api/node_modules/.pnpm/@esbuild+* /out/worker/node_modules/.pnpm/@esbuild+*

# ---------------------------------------------------------------------------------------------
# Công cụ chạy một lần mỗi deploy (infra/beta/deploy-remote.sh), không bao giờ là dịch vụ chạy nền.
# ---------------------------------------------------------------------------------------------
FROM backend AS tools
USER node
WORKDIR /repo

# ---------------------------------------------------------------------------------------------
# Nền runtime chung: npm, npx, corepack và yarn không dùng lúc chạy, và các gói đóng kèm chúng hay
# mang CVE riêng. `apk upgrade` lấy bản vá của Alpine giữa hai bản Node.
# ---------------------------------------------------------------------------------------------
# RUNTIME_REFRESH không dùng trong lệnh nào: CI đổi giá trị để `apk upgrade` luôn chạy lại.
FROM ${NODE_IMAGE} AS runtime
ARG RUNTIME_REFRESH=""
RUN apk upgrade --no-cache \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-* \
              /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
              /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production
WORKDIR /app

FROM runtime AS api
COPY --from=backend --chown=node:node /out/api/ ./
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]

FROM runtime AS worker
COPY --from=backend --chown=node:node /out/worker/ ./
USER node
CMD ["node", "dist/main.js"]

# ---------------------------------------------------------------------------------------------
# Web. NEXT_PUBLIC_KINETIQ_DATA_SOURCE và rewrite /api/* (KINETIQ_API_URL) được ghi vào bản build,
# nên đổi chúng nghĩa là build lại.
# ---------------------------------------------------------------------------------------------
FROM manifests AS web-build
RUN pnpm install --frozen-lockfile --filter "@kinetiq/web..."
COPY tsconfig.base.json ./
COPY packages/contracts/ packages/contracts/
COPY packages/scoring/ packages/scoring/
COPY apps/web/ apps/web/
ARG NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api
ARG KINETIQ_API_URL=http://kinetiq-api:3001
ENV NEXT_PUBLIC_KINETIQ_DATA_SOURCE=${NEXT_PUBLIC_KINETIQ_DATA_SOURCE} \
    KINETIQ_API_URL=${KINETIQ_API_URL} \
    KINETIQ_WEB_STANDALONE=1 \
    NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @kinetiq/contracts build && pnpm --filter @kinetiq/scoring build && pnpm --filter @kinetiq/web build

FROM runtime AS web
ENV NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
# standalone chứa server.js và node_modules đã truy vết; static và public phải chép riêng.
COPY --from=web-build --chown=node:node /repo/apps/web/.next/standalone/ ./
COPY --from=web-build --chown=node:node /repo/apps/web/.next/static/ apps/web/.next/static/
COPY --from=web-build --chown=node:node /repo/apps/web/public/ apps/web/public/
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
