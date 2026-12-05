# syntax=docker/dockerfile:1
# Build context: the repository root (the web app imports types from packages/contracts).

# ---- build: type-check and bundle the single-page app ----
FROM node:24-bookworm-slim AS build
WORKDIR /repo/apps/web
# Manifests first: the dependency layer is rebuilt only when they change.
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci
COPY packages/contracts /repo/packages/contracts
COPY apps/web ./
RUN npm run build

# ---- runtime: Caddy serves the static bundle and proxies /api to the API ----
FROM caddy:2-alpine AS runtime
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repo/apps/web/dist /srv
EXPOSE 80 443
