# ORBIT

An intelligent operating system for your personal life: a workspace for goals, projects, tasks and schedule; an assistant that acts on that data through validated operations; and background intelligence that plans your day and tells you what needs attention.

## Status

**Phase 2 (personal workspace) is built and awaiting review.** You can keep goals, projects, milestones, tasks and events, have a daily list proposed from them by fixed rules, work through it, and see what you planned against what you did. The assistant and everything else that uses AI are not built yet.

Current state: [docs/progress/STATUS.md](docs/progress/STATUS.md)

## Where to start

| If you want to | Read |
|---|---|
| Understand the product | [docs/00-PRODUCT-VISION.md](docs/00-PRODUCT-VISION.md) |
| See the architecture | [docs/03-SYSTEM-ARCHITECTURE.md](docs/03-SYSTEM-ARCHITECTURE.md) |
| See the plan | [docs/14-DEVELOPMENT-ROADMAP.md](docs/14-DEVELOPMENT-ROADMAP.md) |
| Learn the concepts | [docs/learning/00-PRODUCT-OVERVIEW.md](docs/learning/00-PRODUCT-OVERVIEW.md) |
| Continue development | [docs/progress/HANDOFF.md](docs/progress/HANDOFF.md) |
| Know why a choice was made | [docs/decisions/](docs/decisions/README.md) |

All documentation is indexed in [docs/README.md](docs/README.md). AI coding agents start at [AGENTS.md](AGENTS.md).

## Requirements

- **Node.js 24** (pinned in `.nvmrc`; 24.15 or later)
- **pnpm 10.33.0** (pinned in `package.json`; provided by Corepack)
- **PostgreSQL 18** running locally, or Docker for the optional container (see below)

## First-time setup

```sh
nvm use                 # selects the pinned Node version
corepack enable         # once per machine: provides the pinned pnpm
pnpm install            # installs everything and generates the Prisma client

cp apps/api/.env.example apps/api/.env
# Edit apps/api/.env:
#   - set DATABASE_URL and TEST_DATABASE_URL for your PostgreSQL
#   - set BETTER_AUTH_SECRET to the output of: openssl rand -base64 32

pnpm db:setup           # creates the orbit_dev and orbit_test databases if missing
pnpm db:migrate         # applies migrations to both and regenerates the Prisma client
pnpm db:seed            # creates a demo account
```

The seed creates `demo@orbit.local` with the password `orbit-demo-password` (a development-only account in your local database) and a small example workspace. Running it again adds nothing.

### Using Docker instead of a local PostgreSQL

```sh
docker compose up -d    # PostgreSQL 18 on localhost:5433
```

Then use `postgresql://orbit:orbit@localhost:5433/orbit_dev` and `.../orbit_test` in `apps/api/.env` and continue with `pnpm db:setup`.

## Running

```sh
pnpm dev
```

| What | Where |
|---|---|
| Web application | http://localhost:3000 |
| API (direct) | http://localhost:4000/api/v1/health |

The browser only ever talks to port 3000; requests to `/api/*` are forwarded to the API.

## Commands

Run from the repository root.

| Command | Does |
|---|---|
| `pnpm dev` | Runs the contracts watcher, the API and the web app |
| `pnpm build` | Builds contracts, API and web for production |
| `pnpm lint` | Lints every package |
| `pnpm typecheck` | Type-checks every package |
| `pnpm test` | Unit and integration tests (the API tests use the `orbit_test` database) |
| `pnpm test:e2e` | Browser tests with Playwright against the test database, on ports 3100/4100 |
| `pnpm format` / `pnpm format:check` | Formats code with Prettier / checks formatting |
| `pnpm db:setup` | Creates the development and test databases if they do not exist |
| `pnpm db:migrate` | Applies migrations to both databases; regenerates the Prisma client. To create a migration after changing the schema: `pnpm db:migrate --name describe_the_change` |
| `pnpm db:seed` | Loads development seed data |
| `pnpm db:reset` | Drops and recreates the **development** database, migrates and seeds |

Before the first `pnpm test:e2e` on a machine: `pnpm --filter @orbit/web test:e2e:install` (downloads the browser).

The database scripts only ever create or drop databases whose names start with `orbit_`.

## Repository layout

```
apps/
  api/          NestJS API. The only code that touches the database.
  web/          Next.js web application. Interface only.
packages/
  contracts/    Zod schemas and types shared by web and API.
docs/           Product, architecture, decisions, learning guides, progress.
```
