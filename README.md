# edd-app-template

> Production-ready SaaS starter built on TanStack Start. Bootstrap it with npx, add your domain module, and ship in under 30 minutes.

![TypeScript](https://img.shields.io/badge/TypeScript-7.x-3178c6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TanStack Start](https://img.shields.io/badge/TanStack_Start-1.x-ff4154?logo=react-query&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-green)

---

## What's inside

A battle-tested, opinionated monolith with every cross-cutting concern already wired up:

| Layer         | Choice                                                                 |
| ------------- | ---------------------------------------------------------------------- |
| Framework     | TanStack Start (SSR) + TanStack Router (file-based)                    |
| Language      | TypeScript 7 — strict mode                                             |
| Styling       | Tailwind CSS v4 + shadcn/ui + Base UI                                  |
| Database      | PostgreSQL · Drizzle ORM · drizzle-kit migrations                      |
| Auth          | Better Auth + Clerk — email/password, sessions, RBAC, protected routes |
| AI            | Multi-provider (OpenAI, Anthropic, Ollama) + RAG (ChromaDB)            |
| Forms         | TanStack Form + Zod validation                                         |
| Data fetching | TanStack Query with infinite scroll & optimistic updates               |
| Testing       | Vitest via `vp test` (unit) + Playwright (E2E)                         |
| Toolchain     | [Vite+](https://viteplus.dev): dev, build, test, lint, format, hooks   |
| i18n          | i18next — EN + ES + DK out of the box                                  |
| Infra         | Docker Compose (Postgres + ChromaDB) · Netlify-ready                   |
| Observability | Sentry — error tracking and performance monitoring                     |

---

## Modules

```
src/modules/
├── ai/                # Multi-provider AI client, RAG pipeline, streaming chat
├── auth/              # Sign-in / sign-up / password recovery (Better Auth + Clerk)
├── contact-messages/  # Landing contact form inbox + dashboard widget (admin+)
├── core/              # Module registry, manifest types, navigation, widgets — required kernel
├── dashboard/         # Authenticated app shell, sidebar, default dashboard page
├── database-admin/    # DB connection profiles, migration runner, audit trail (super_admin)
├── help/              # Quick-links widget, help page
├── landing/           # Public marketing page (hero, features, services, contact, footer)
├── settings/          # Theme, language, AI config, dev tools, system settings
├── shared/            # Business code reused by ≥ 2 modules (placeholder today)
├── updates/           # Starter "subscribe to updates" block (disabled by default)
└── users/             # User directory, role helpers, RBAC (admin+)
```

Each module is self-contained: `api/`, `components/`, `model/`, `ui/`, and a `manifest.ts` that registers itself into the sidebar automatically.

---

## Getting started

### Prerequisites

- Node.js ≥ 20
- pnpm ≥ 9
- Docker Desktop (for local Postgres + ChromaDB)

### 1. Bootstrap with npx

```bash
npx @edd_remonts/create-edd-app my-app
cd my-app
```

### 2. Environment

```bash
cp .env.example .env
# Edit .env — set DATABASE_URL, BETTER_AUTH_SECRET, and your AI provider key
```

### 3. Start the database

```bash
pnpm db:up       # starts the shared actives-postgres (actives/.infra)
pnpm db:push     # pushes Drizzle schema to the DB
pnpm db:seed     # optional: loads sample data
```

### 4. Run the dev server

```bash
pnpm dev         # full bootstrap: db:up + db:migrate + db:seed:admin + AI model check + Vite on :2999
pnpm dev:fast    # skip DB setup — fastest startup (DB assumed already running)
pnpm dev:e2e     # dev server with VITE_E2E=true for Playwright runs
```

### Alternative: clone manually

```bash
git clone https://github.com/eddremonts86/edd-app-template.git my-app
cd my-app
pnpm install
```

---

## Using this as a template

1. Change `name` in `package.json`
2. Update `VITE_APP_NAME` in `.env`
3. Add your domain module under `src/modules/<your-module>/`
4. Register it in `src/modules/index.ts` and add a `manifest.ts`. Declare in its `permissions` what
   the module protects and which roles start with it, then call `requirePermission` in every server
   function (a test fails on one that checks nothing)
5. Run `pnpm db:generate && pnpm db:migrate` for any new schema

That's it. Auth, layout, navigation, AI, and testing infrastructure are already done.

---

## AI system

The template ships with a pluggable multi-provider AI layer:

```bash
pnpm ai:switch          # interactive provider switcher (OpenAI / Anthropic / Ollama)
pnpm rag:ingest         # index the documentation for the chat (RAG_SOURCES)
pnpm docker:ai:smoke    # smoke-test the AI stack
```

Supported providers out of the box: **OpenAI**, **Anthropic Claude**, **Ollama** (local), **LM Studio**, **llama.cpp**.

---

## Scripts reference

### Dev

| Command         | Description                                           |
| --------------- | ----------------------------------------------------- |
| `pnpm dev`      | Full bootstrap (DB + migrations + admin seed) → Vite  |
| `pnpm dev:fast` | Skip DB setup, just Vite (DB must already be running) |
| `pnpm dev:e2e`  | Dev server with `VITE_E2E=true` for Playwright        |
| `pnpm build`    | Production build                                      |
| `pnpm preview`  | Preview production build locally                      |

### Database

| Command                  | Description                                                |
| ------------------------ | ---------------------------------------------------------- |
| `pnpm db:up`             | Start the shared actives-postgres (if not already running) |
| `pnpm db:down`           | Stop and remove containers                                 |
| `pnpm db:generate`       | Generate SQL migration files from Drizzle schema           |
| `pnpm db:migrate`        | Create DB (if needed) and run pending migrations           |
| `pnpm db:push`           | Push schema directly (dev only — bypasses migration files) |
| `pnpm db:seed`           | Load sample data                                           |
| `pnpm db:seed:admin`     | Seed the super-admin user                                  |
| `pnpm db:seed:realistic` | Generate + import a realistic dataset                      |
| `pnpm db:seed:complex`   | Alias for `db:seed:realistic`                              |
| `pnpm db:seed:tx232`     | Seed 232 random transactions (perf testing)                |
| `pnpm db:seed:all`       | Run realistic + tx232 seeds end-to-end                     |

### Testing

| Command                           | Description                              |
| --------------------------------- | ---------------------------------------- |
| `pnpm test`                       | Run unit tests (Vitest)                  |
| `pnpm test:unit`                  | Alias for `pnpm test`                    |
| `pnpm test:e2e`                   | Run full Playwright E2E suite            |
| `pnpm test:e2e:auth-local`        | Playwright with local auth bypass config |
| `pnpm test:e2e:auth-local:signup` | Local-auth signup spec                   |
| `pnpm test:e2e:auth-local:logout` | Local-auth logout spec                   |
| `pnpm test:e2e:ci-local`          | CI-equivalent local E2E run              |
| `pnpm test:e2e:ui`                | Open Playwright UI mode                  |
| `pnpm test:seeded:smoke`          | Smoke test against a seeded DB           |
| `pnpm test:ai-integration`        | AI provider integration test             |
| `pnpm test:visual`                | Percy visual regression                  |
| `pnpm type-check`                 | TypeScript strict check — zero errors    |

### Code quality

| Command             | Description                                            |
| ------------------- | ------------------------------------------------------ |
| `pnpm check`        | Format, lint and type-check in one pass (`vp check`)   |
| `pnpm lint`         | Oxlint (`vp lint`)                                     |
| `pnpm lint:fix`     | Oxlint with auto-fix                                   |
| `pnpm format`       | Oxfmt write                                            |
| `pnpm format:check` | Oxfmt check (no writes)                                |
| `pnpm doctor`       | `react-doctor` analysis                                |
| `pnpm validate`     | Full gate: `vp check` + env check + i18n check + tests |

### AI & Docker

| Command                     | Description                                                     |
| --------------------------- | --------------------------------------------------------------- |
| `pnpm ai:switch`            | Interactive AI provider switcher                                |
| `pnpm setup:rag`            | Bring up DB + wait + ingest RAG                                 |
| `pnpm rag:ingest`           | Ingest documents into ChromaDB                                  |
| `pnpm docker:up`            | Full Docker stack (app + AI services) — foreground              |
| `pnpm docker:up:detached`   | Same as `docker:up` but detached                                |
| `pnpm docker:up:full`       | Boot every AI runtime (llama.cpp + Ollama + LM Studio + Chroma) |
| `pnpm docker:down`          | Stop the Docker stack                                           |
| `pnpm docker:logs`          | Tail Docker logs                                                |
| `pnpm docker:check`         | Verify stack health                                             |
| `pnpm docker:reset`         | Soft reset the Docker stack                                     |
| `pnpm docker:reset:hard`    | Hard reset (removes volumes)                                    |
| `pnpm docker:ai:smoke`      | Smoke-test the AI stack                                         |
| `pnpm docker:ai:smoke:chat` | Smoke-test a real chat completion                               |
| `pnpm docker:verify`        | Full healthcheck (`docker:check` + both AI smokes)              |

### Routes & i18n

| Command                 | Description                                                |
| ----------------------- | ---------------------------------------------------------- |
| `pnpm routes:inventory` | Regenerate `docs/testing/routes-inventory.yaml`            |
| `pnpm i18n:check`       | Locale parity, plus every `t()` key — literal and template |

### Third-party verification

Opt-in, never part of `pnpm test` — the integration conventions (§8.4) keep a
live third-party account out of the suite. Point the `STRIPE_*` / `STORAGE_*`
variables at an account you control and run them by hand.

| Command               | Description                                                              |
| --------------------- | ------------------------------------------------------------------------ |
| `pnpm verify:stripe`  | Checkout, portal, and a real signed webhook against Stripe **test mode** |
| `pnpm verify:storage` | Presign/upload/head/move/read/delete against a real S3 server (MinIO)    |

### Release

| Command        | Description                                                |
| -------------- | ---------------------------------------------------------- |
| `pnpm release` | Publish a new `@edd_remonts/create-edd-app` version to npm |

---

## Project structure

```
apps/edd-app-template/
├── src/
│   ├── modules/        # Feature modules (see above)
│   ├── routes/         # TanStack Router file-based routes
│   ├── shared/         # Shared UI components, hooks, utils
│   └── components/     # Global layout components
├── scripts/
│   ├── ai/             # AI provider bootstrap & RAG ingestion
│   ├── db/             # Seed scripts
│   └── testing/        # E2E helpers
├── drizzle/            # SQL migration files
├── tests/
│   ├── e2e/            # Playwright specs
│   ├── integration/    # API-level integration tests
│   └── unit/           # Vitest unit tests
├── docs/               # Architecture, AI, auth, and testing docs
├── .env.example        # All required env vars documented
├── docker-compose.yml  # Postgres + ChromaDB
└── vite.config.ts
```

---

## Docs

- [Documentation index](docs/README.md) — full inventory of internal docs
- [Architecture overview](docs/architecture/modular-architecture-plan.md) — modules, routes, layering
- [Module ownership rules](docs/architecture/module-ownership-audit.md)
- [CRUD sheet protocol](docs/architecture/crud-sheet-protocol.md)
- [Authorization hardening](docs/architecture/authorization-hardening-plan.md)
- [Multi-tenancy & RLS notes](docs/architecture/multi-tenancy-and-rls-notes.md)
- [AI system](docs/ai/architecture.md) — providers, RAG, language detection
- [Auth flows](docs/auth/flow-audit.md) — Better Auth + Clerk dual mode
- [Testing guide](docs/testing/local-auth-bypass.md)
- [Strategic roadmap](docs/planning/strategic-plan.md)
- [Design system](DESIGN.md) — colors, typography, components
- [Product context](PRODUCT.md) — personas, tone, anti-references
- [Spec](SPEC.md) — acceptance criteria per module
- [Claude Code orientation](CLAUDE.md) — entry point for AI agents

---

## Deployment

Coolify, triggered from GitHub Actions. Two workflows:

| Workflow      | Runs on                              | Does                                                                                                    |
| ------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `quality.yml` | PRs and pushes to `main`/`dev`       | `vp check` (format, lint, types), `env:check`, `i18n:check`, tests, **and builds the production image** |
| `deploy.yml`  | pushes to `main`, or manual dispatch | triggers Coolify, then waits for the deployment to finish                                               |

The image build is the step that matters. Coolify does not run `pnpm build` — it
builds this `Dockerfile`. A lockfile that drifted or a dependency added without
committing the lock passes every other check and fails the deploy.

### Migrations

The container applies pending migrations before it serves (`CMD` in the
`Dockerfile`), so a deploy needs no manual step. If one fails, its transaction
rolls back, the container exits, the deploy fails and the previous version keeps
serving. Two rules follow:

- **The released version must survive the new schema.** It keeps serving until
  the new container is healthy, so drop or rename a column one deploy after the
  code stops using it.
- **Run a slow migration by hand first.** The health check gives the container
  about two minutes to start serving.

`scripts/verify/image-migrates.sh` checks this in CI on a throwaway Postgres.

### Enabling it

Three repository secrets. Without them `deploy.yml` skips with a notice rather
than failing, so a fresh clone's Actions tab is not red on day one.

```bash
# Resolve the UUID by name — a stored one points at whichever app was
# provisioned last, and deploying to the wrong app succeeds silently.
curl -s -H "Authorization: Bearer $COOLIFY_API_TOKEN" \
  "$COOLIFY_API_URL/api/v1/applications" | jq -r '.[] | "\(.uuid) \(.name)"'
```

```bash
gh secret set COOLIFY_API_URL
gh secret set COOLIFY_API_TOKEN
gh secret set COOLIFY_APP_UUID
```

The names are not free choices — they are what the values are called in
`ai-os/dev-env/env-config/.env` and in every other app's workflow.

Two traps, both of which fail quietly:

- **Use the write token.** `COOLIFY_API_TOKEN` in env-config is read-only;
  `COOLIFY_API_TOKEN_WRITE` is the one that can trigger a deploy.
- **Do not copy `COOLIFY_APP_UUID` from env-config.** It points at
  `ai-os-landing`. Pasting it here means the first push to `main` deploys over
  that site and reports success.

### The app's Coolify resource

|             |                                                          |
| ----------- | -------------------------------------------------------- |
| Application | `<app name>` — `<application uuid>`                      |
| Domain      | `https://app.example.com`                                |
| Source      | your Coolify GitHub App, branch `main`                   |
| Build       | `dockerfile`, target **`prod`** pinned, port 2999        |
| Health      | `/api/health` — deliberately does not touch the database |

The target is pinned rather than left to default. `prod` is the last stage
today, so the default is correct today; a stage added after it would silently
become what production runs.

Auto-deploy is off: `deploy.yml` is the only trigger, so a push cannot deploy
twice. Coolify does not echo that flag back through the API — check it in the UI
after any change to the resource.

`scripts/verify/coolify-bootstrap.sh` does the remaining setup in one run —
database, environment, deploy, and the wait for a terminal status. Run it once,
by hand, with the values listed at the top of the script; it is not wired into
anything.

**It needs its environment before it serves anything but the landing page.** At
minimum `DATABASE_URL`, `APP_URL`, `BETTER_AUTH_URL` (matching `APP_URL`),
`BETTER_AUTH_SECRET`, `DB_CONFIG_SECRET`, `AUTH_MODE`, `NODE_ENV=production`
and `PORT=2999`; `.env.example` is the full contract. The database is a separate
Coolify resource and is not provisioned yet.

### The rest of the pipeline

`deploy.yml` covers production. The full shape — a `dev` branch, a local replica
on the Mac tracking it, and branch protection — is per-app setup rather than
template content:

1. Create a `dev` branch from `main`.
2. Point a local Coolify resource at it, domain `http://<app>.localhost`.
3. Point the production resource at `main`.
4. Set the three secrets above to **production's** UUID.
5. Make both workflows required status checks on both branches, or they are
   decoration. Neither may carry a `paths` filter once required: a filtered
   workflow does not run when a pull request touches none of its paths, so the
   required check never reports and the pull request can never be merged.
6. Add the app to the local deploy poller — a GitHub-hosted runner cannot reach
   your Mac, so nothing will ever trigger the local Coolify from a workflow.

Verify the chain end to end once before trusting it: push to `dev`, watch the
replica change, open a PR, watch the guardian, merge, watch production.

## Releasing the create-edd-app CLI

The `@edd_remonts/create-edd-app` npm package lives in `tools/create-edd-app/`.
A single command handles the full release flow:

```bash
pnpm release
```

Bumps the version, commits, tags, pushes, and triggers CI to publish to npm.
See [`tools/create-edd-app/README.md`](tools/create-edd-app/README.md) for full details.

---

## License

MIT
