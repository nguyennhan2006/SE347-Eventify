# syntax=docker/dockerfile:1
# Build context: the repository root. The API resolves @eventify/contracts at
# ../../packages/contracts, so the image keeps the same folder layout.

FROM node:24-bookworm-slim AS base
# Prisma's engines link against OpenSSL.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /repo/apps/api

# ---- build: full toolchain; compiles the API and the seed script to JavaScript ----
FROM base AS build
# Manifests first: the dependency layer is rebuilt only when they change.
COPY apps/api/package.json apps/api/package-lock.json ./
RUN npm ci
COPY packages/contracts /repo/packages/contracts
COPY apps/api ./
RUN npx prisma generate && npm run build && npx tsc -p tsconfig.seed.json

# ---- prod-deps: what the server needs at run time, nothing from the build.
# --omit=dev keeps the Prisma CLI, an optional peer of @prisma/client; that is
# what lets this same image run `prisma migrate deploy` before the API starts. ----
FROM base AS prod-deps
COPY apps/api/package.json apps/api/package-lock.json ./
COPY apps/api/prisma/schema.prisma ./prisma/
RUN npm ci --omit=dev && node_modules/.bin/prisma generate

# ---- runtime: compiled JavaScript, production dependencies, migrations ----
FROM base AS runtime
ENV NODE_ENV=production NPM_CONFIG_UPDATE_NOTIFIER=false
COPY --from=prod-deps /repo/apps/api/node_modules ./node_modules
COPY apps/api/package.json ./
COPY apps/api/prisma ./prisma
COPY --from=build /repo/apps/api/dist ./dist
USER node
EXPOSE 3100
# Same check as GET /api/v1/health: the process is up and PostgreSQL answers.
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3100) + '/api/v1/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["node", "dist/main.js"]
