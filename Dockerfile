FROM node:22-bookworm-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

RUN pnpm install --frozen-lockfile

FROM base AS dev

WORKDIR /app

COPY . .

EXPOSE 2999

CMD ["pnpm", "dev:server", "--host", "0.0.0.0", "--port", "2999"]

FROM base AS builder

WORKDIR /app

COPY . .

RUN pnpm build

# What the production container needs to migrate, with its paths kept: a COPY with globs would flatten them.
RUN mkdir /migrator && cp --parents scripts/db/migrate.ts drizzle/*.sql src/modules/*/migrations/*.sql /migrator

# Production dependencies, pruned in their own stage: pruning after the COPY in `prod` only hides the dev
# packages, which stay in the layer below. Native binaries come compiled from `base`.
FROM base AS prod-deps

ENV NODE_ENV=production

# --ignore-scripts because prune removes devDependencies and then runs the
# `prepare` lifecycle (`vp config`), whose tool is now uninstalled. `sh: 1: …: not
# found` once failed every production image build, and nothing noticed because no
# workflow built one. Nothing here needs a lifecycle script to run.
RUN pnpm prune --prod --ignore-scripts

FROM node:22-bookworm-slim AS prod

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV NODE_ENV=production

RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

COPY --from=prod-deps /app/node_modules ./node_modules

COPY --from=builder /app/dist ./dist
COPY server.prod.mjs ./server.prod.mjs
COPY --from=builder /migrator ./

EXPOSE 2999

# Docker reports health, not Coolify. Coolify's own probe shells out to curl or
# wget inside the container, and node:22-bookworm-slim has neither — the first
# deploy built fine, the server logged "Listening on http://0.0.0.0:2999", and
# Coolify rolled it back over ten failed `curl: not found` probes.
#
# node's fetch is already in the image. The endpoint is deliberately shallow
# (no database touch): database liveness belongs to the database's own
# healthcheck, and coupling them turns planned maintenance into a rollback.
# start-period covers the TanStack Start server boot.
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||2999)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Migrate, then serve. A failed migration exits before the server listens, so the deploy fails its health
# check and the previous container keeps serving. That container also runs against the new schema until the
# switch, so a migration must not break the released version. Node runs the .ts by stripping its types.
# ponytail: no lock, one container starts per deploy; add one before running several replicas. The health
# check allows about two minutes: run a longer migration by hand before the deploy.
CMD ["sh", "-c", "node scripts/db/migrate.ts && exec node server.prod.mjs"]
