# Two images from one file:
#   docker build --target web    -t formline-web    --build-arg NEXT_PUBLIC_TURNSTILE_SITE_KEY=… .
#   docker build --target worker -t formline-worker .
# The worker image also applies database migrations (see docker-compose.prod.yml).

FROM node:24-bookworm-slim AS base
# CI=true: pnpm must not stop to ask questions.
ENV NEXT_TELEMETRY_DISABLED=1 CI=true
# Keep in step with "packageManager" in package.json.
RUN npm install -g pnpm@10.34.9
WORKDIR /repo

# Downloads packages from the lockfile alone, so source changes reuse this layer.
FROM base AS source
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
RUN pnpm fetch
COPY . .

FROM source AS web-build
RUN pnpm install --offline --frozen-lockfile && pnpm db:generate
# Baked into the browser bundle: they must be known now, not only when the container starts.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=""
ARG NEXT_PUBLIC_PADDLE_CLIENT_TOKEN=""
ARG NEXT_PUBLIC_PADDLE_ENVIRONMENT=""
# The build loads server modules that insist on these, but never connects or signs anything.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build \
    BETTER_AUTH_SECRET=build-time-placeholder-never-used-to-sign \
    RESPONSE_SECRET=build-time-placeholder-never-used-to-hash \
    pnpm build

FROM node:24-bookworm-slim AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /repo
COPY --from=web-build --chown=node:node /repo/apps/web/.next/standalone ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/api/health/live`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/web/server.js"]

FROM source AS worker-build
# Drops what `pnpm fetch` unpacked for the web app, so the image only has the worker's packages.
RUN rm -rf node_modules && pnpm install --offline --frozen-lockfile --prod --filter "@formline/worker..." && pnpm db:generate

FROM node:24-bookworm-slim AS worker
ENV NODE_ENV=production
# pg_dump and pg_restore for backups. The major version must not be older than the server's (Postgres 17).
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates postgresql-common \
  && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y \
  && apt-get install -y --no-install-recommends postgresql-client-17 \
  && rm -rf /var/lib/apt/lists/*
COPY --from=worker-build /repo /repo
USER node
WORKDIR /repo/apps/worker
# The worker touches this file while it can reach the database (src/heartbeat.ts).
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=2 \
  CMD ["node", "-e", "process.exit(Date.now() - require('fs').statSync('/tmp/formline-worker-alive').mtimeMs < 120000 ? 0 : 1)"]
CMD ["node", "--import", "tsx", "src/main.ts"]
