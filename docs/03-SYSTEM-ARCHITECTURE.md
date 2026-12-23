# 03 — System architecture

> **Status:** Designed in Phase 0 and approved on 2026-12-22. Built through Phase 2; §11 lists what exists. **Last updated:** 2026-12-23

## 1. Shape of the system

ORBIT is a **modular monolith** with two deployable applications and, later, a worker process that runs the same backend code.

```mermaid
flowchart LR
  Browser["Browser"]
  subgraph Web["apps/web — Next.js"]
    UI["Pages, components, design system"]
  end
  subgraph Api["apps/api — NestJS (HTTP process)"]
    Ctl["Controllers: REST + SSE"]
    Svc["Domain services"]
    AI["Assistant runtime"]
  end
  subgraph Worker["apps/api — NestJS (worker process, from Phase 4)"]
    Jobs["Job processors"]
  end
  PG[("PostgreSQL\n+ pgvector from Phase 5")]
  Redis[("Redis\nfrom Phase 4")]
  LLM["Model provider API"]
  Ext["External services and MCP servers\nfrom Phase 7"]

  Browser --> UI
  Browser -- "/api/* (same origin)" --> Ctl
  Ctl --> Svc
  Ctl --> AI
  AI --> Svc
  AI --> LLM
  Svc --> PG
  Jobs --> Svc
  Jobs --> AI
  Ctl -- enqueue --> Redis
  Redis --> Jobs
  Svc --> Ext
```

Three rules define the architecture:

1. **The backend is the only thing that touches the database.** The Next.js app renders the interface and calls the API. It holds no secrets and has no database client.
2. **Domain services are the only way to change data.** REST controllers, the assistant's tools, background jobs and (later) the MCP server all call the same services. There is no second path that skips validation or permissions.
3. **The model proposes; the backend decides.** The model never receives database access, never supplies a user identifier, and cannot bypass the action policy. See `06-AI-ARCHITECTURE.md`.

## 2. Why a modular monolith

One codebase, one database, one deployment unit for the backend. Modules have clear boundaries inside it. This gives most of the organisational benefit of services (separated responsibilities, testable units) without distributed-system costs (network calls between parts, partial failures, versioned internal APIs, several deployments). ORBIT has one developer and no scaling pressure; the costs of microservices would be paid immediately and the benefits never collected.

The worker is not a separate service. It is the same NestJS application started with a different entry point that registers job processors and no HTTP server. It exists so that long or scheduled work does not block or die with web requests.

## 3. Repository layout (planned)

```
orbit/
  apps/
    web/                 Next.js application (UI only)
    api/                 NestJS application
      src/
        main.ts          HTTP entry point
        main.worker.ts   Worker entry point (Phase 4)
        modules/         One folder per module (below)
        platform/        Cross-cutting: config, database, logging, errors, queue
      prisma/            Schema and migrations
      test/              Integration tests
  packages/
    contracts/           Zod schemas and inferred types shared by web and api
  docs/                  This documentation
  evals/                 AI evaluation scenarios and runner (Phase 3)
  docker-compose.yml     Optional local infrastructure
  pnpm-workspace.yaml
  AGENTS.md              Entry instructions for AI coding agents
```

It is a **pnpm workspace** monorepo. `packages/contracts` is the important shared piece: one Zod schema per operation gives request validation on the server, form validation and types on the client, and later the input schema of the matching assistant tool. A build orchestrator such as Turborepo is not added until build times justify it.

## 4. Backend modules

| Module | Responsibility | Phase |
|---|---|---|
| `platform` | Configuration (validated environment), database client, logging, error format, request context, later queues | 1 |
| `identity` | Users, sessions, authentication guard, settings | 1 |
| `workspace` | Goals, projects, milestones, tasks, events | 2 |
| `planning` | Daily plans, checklist, capacity, conflict detection | 2 (rules), 4 (AI) |
| `activity` | Append-only activity history, progress and statistics queries | 2 |
| `assistant` | Conversations, agent runtime, tool registry, context assembly, response blocks, approvals | 3 |
| `llm` | Provider port and adapters, usage accounting | 3 |
| `memory` | Extraction, storage, retrieval, consolidation | 5 |
| `notifications` | Rules, delivery policy, notification centre | 6 |
| `integrations` | OAuth connections, sync, MCP client and server | 7 |
| `audit` | Security and AI action log | 1 (auth events), 3 (AI actions) |

Boundary rules:

- A module exposes services; other modules call those services and never query another module's tables directly.
- Every service method that touches user data takes an explicit context as its first argument: `{ userId, actor }` where actor is `user`, `assistant` or `system`. There is no "current user" global. This is what lets the same method serve a web request, a tool call and a background job.
- Inputs are validated with the shared Zod schemas at the edge (controller or tool executor), so services receive typed, validated data.

## 5. Request lifecycle

A normal request (complete a task):

1. The browser sends `POST /api/v1/tasks/:id/complete` with the session cookie.
2. In development the Next.js server forwards `/api/*` to NestJS; in production a reverse proxy does. The browser sees one origin, so there is no CORS configuration and the cookie is first-party.
3. A guard loads the session, rejects if invalid, and attaches `{ userId }` to the request context.
4. A validation pipe parses parameters and body with the contract schema.
5. The controller calls `TasksService.complete(ctx, id)`.
6. The service loads the task scoped to `ctx.userId`, applies the change and writes an activity record in one transaction.
7. The response is returned in the standard shape; errors use the standard problem format.

An assistant request follows the same path into the same service, with the tool executor in place of the controller (see `06` and `08`).

## 6. Frontend architecture

- **Next.js App Router** with TypeScript.
- Server components render the application shell and check the session. Interactive screens are client components.
- **TanStack Query** holds server state on the client: caching, optimistic updates for checklist actions, refetch on focus.
- Forms use the contract schemas for validation.
- A typed API client, generated by hand from the contracts package, is the only code that calls `fetch`.
- The assistant panel consumes a server-sent event stream and renders typed blocks through a block registry (see `06` §6 and `11`).
- **Tailwind CSS** with design tokens as CSS variables, **shadcn/ui** components adapted to those tokens, **Recharts** for the few charts that have a purpose, motion only for transitions that aid understanding.

## 7. Technology choices

| Concern | Choice | Reasoning |
|---|---|---|
| Language | TypeScript everywhere | One language, shared types through `packages/contracts`. |
| Web | Next.js (App Router), React | The brief's preference; strong routing, layouts and streaming support. |
| API | NestJS | Modules, dependency injection and guards fit a modular monolith and make boundaries explicit. |
| API style | REST + JSON, SSE for streaming | Simple, debuggable, maps onto tools. See ADR-002. |
| Validation | Zod schemas in `packages/contracts` | One definition for HTTP, forms and AI tools. |
| Database | PostgreSQL | Relational integrity for personal records; pgvector and full-text search in the same database. See ADR-003. |
| ORM | Prisma 7 | Readable schema, migrations, typed client. Vector queries use raw SQL in one module. |
| Runtime | Node.js 24 LTS, TypeScript 6 | Pinned; see ADR-009. |
| Auth | Better Auth inside NestJS; server-side sessions, signed cookie | Maintained library at the security boundary; verified by a spike. See ADR-004. |
| Jobs | BullMQ on Redis, from Phase 4 | Scheduled and retried work. See ADR-008. |
| AI | Own agent loop on the provider's Messages API behind a port | Control over persistence, approvals and provider replacement. See ADR-005. |
| Integrations | MCP SDK, OAuth 2.0, from Phase 7 | Standard tool protocol; business logic stays independent of it. |
| Tests | Vitest for unit and integration (against real Postgres), Playwright end-to-end, AI evaluations | See `12-TESTING-AND-EVALUATION.md`. |

### Versions installed (Phase 1, 2026-12-22)

Pinned exactly in each `package.json`; the lockfile is committed. The policy is ADR-009.

| Component | Version | Note |
|---|---|---|
| Node.js | 24.24.0 | `.nvmrc`; `engines` requires `>=24.15 <25` |
| pnpm | 10.33.0 | `packageManager` field, through Corepack |
| TypeScript | 6.0.3 | Both applications and the contracts package |
| NestJS | 12.7.4 (CLI 12.0.15) | ESM; scaffolds Vitest and oxlint |
| Prisma | 7.10.1 | `prisma7.config.ts`, generated client in `src/generated`, `@prisma/adapter-pg` |
| `pg` | 8.23.1 | |
| Better Auth | 1.7.31 | With `@thallesp/nestjs-better-auth` 2.8.1 |
| Zod | 4.6.7 | |
| Vitest | 4.1.12 (Vite 8.4.5) | API, contracts and web unit tests |
| oxlint | 1.98.0 | API linting (NestJS default) |
| Next.js | 16.5.3 | Turbopack, Cache Components enabled |
| React | 19.3.1 | |
| Tailwind CSS | 4.3.3 | Through `@tailwindcss/turbopack` |
| shadcn CLI | 4.24.1 | `base-nova` style on Base UI 1.10.0 |
| TanStack Query | 5.108.9 | |
| `next-themes`, `cmdk`, `sonner`, `lucide-react` | 0.4.6, 1.1.1, 2.0.8, 1.94.0 | Added by shadcn components |
| ESLint | 10.17.0 | Web linting (Next.js default) |
| Playwright | 1.66.1 | End-to-end tests |
| Prettier | 3.10.3 | Formatting, whole repository |

Not yet installed: BullMQ (Phase 4), the Anthropic SDK (Phase 3), the MCP SDK (Phase 7), Recharts (when a chart needs it; ADR-011).

> **For whoever works on this next.** These versions are newer than most models' training data. Each application has its own `AGENTS.md` written by its framework's scaffold (`apps/api/AGENTS.md`, `apps/web/AGENTS.md`) pointing at current documentation; Next.js ships its documentation inside `node_modules/next/dist/docs/`. Read those before writing framework code.

## 8. Development environment (this machine, checked 2026-12-22)

| Item | State |
|---|---|
| Hardware | Apple Silicon, 8 GB RAM |
| Node.js | 24.24.0 through nvm (the machine default remains 22; `nvm use` in the repository selects 24) |
| pnpm | 10.33.0 through Corepack |
| PostgreSQL | 18.3 via Homebrew, running; databases `orbit_dev` and `orbit_test` |
| pgvector | Not installed (Phase 5) |
| Redis | Not installed (Phase 4) |
| Docker | Installed, not running, not required |
| Playwright browser | Chromium headless shell installed in the user cache |
| Git | Repository on `main`; no remote; GitHub CLI not installed |

With 8 GB of RAM, local development uses the native PostgreSQL. A `docker-compose.yml` is kept as the reproducible alternative. See ADR-008.

## 9. Cross-cutting concerns

- **Configuration.** Environment variables are parsed by a Zod schema at start-up; the process refuses to start if they are invalid. A committed `.env.example` documents each variable. Secrets never reach the web bundle.
- **Logging.** Structured JSON logs with a request identifier from Phase 1, and an agent-run identifier from Phase 3, so one user action can be traced across controller, service, tool and model call.
- **Errors.** One error format for the API (`05-API-DESIGN.md`). Domain errors are typed; unknown errors are logged with detail and returned without it.
- **Time.** Instants are stored in UTC; calendar dates and times of day are stored as such; "today" is always computed on the server from the user's timezone. See `04-DATABASE-DESIGN.md` §3.
- **Observability.** Logs first. The `agent_runs` and `agent_steps` tables are the primary trace of AI behaviour. OpenTelemetry export is added in Phase 9.

## 10. What is deliberately absent at the start

No Redis, no queue, no vector extension, no containers required, no message bus, no microservices, no GraphQL, no state-management library beyond the query cache, no AI framework. Each is added when a phase needs it, with an ADR.

## 11. What exists (end of Phase 2)

```
apps/api/src/
  main.ts                    Starts the HTTP server
  app.module.ts              Root module
  app.setup.ts               Settings shared by the server and the tests
  seed.ts                    Development seed data
  platform/
    config/env.ts            Validated environment
    database/                Prisma client singleton and the injectable Database
    http/                    Problem format and filter, Zod pipe, origin guard,
                             request identifier, request logger
    context.ts               RequestContext { userId, actor }
    clock.ts                 Injectable clock
    time.ts                  Instant ⇄ local date and time in a timezone
    dates.ts                 Calendar date ⇄ database date
  modules/
    identity/                Better Auth, global guard, @Ctx, @Public, /me, settings
    audit/                   Audit log
    health/                  GET /health
    activity/                Append-only history; GET /activity
    workspace/               Goals, projects, milestones, tasks, events; task observers
    planning/                rules.ts (pure), the daily plan and checklist
    insights/                GET /stats/summary; owns no tables
    today/                   GET /today, assembled from the modules above
apps/api/prisma/             Schema and migrations
apps/api/scripts/            Database scripts; test-database launcher
apps/api/test/               Integration tests

apps/web/src/
  app/
    layout.tsx, providers.tsx, globals.css
    (auth)/sign-in, (auth)/sign-up
    onboarding/
    (app)/layout.tsx         The session gate and the shell
    (app)/today, calendar, tasks, goals, goals/[id], projects/[id], insights, settings
  components/
    ui/                      shadcn/ui components, as generated
    patterns/                Page header, section, empty state, form dialog, quick add, …
    workspace/               Task row, editors for each record, event list, progress
    shell/                   Sidebar, mobile navigation, command bar, assistant panel
    settings/                Settings sections
  lib/
    api.ts                   The API client
    auth-client.ts           Better Auth browser client
    me.tsx                   Current user and settings (TanStack Query)
    workspace.ts             Every workspace query and change
    dates.ts                 Formatting calendar dates and events
    server/session.ts        Server-side session lookup through the API
apps/web/e2e/                Playwright tests

packages/contracts/src/      common, settings, identity, workspace, planning, insights, today
```

Modules from §4 that exist: `platform`, `identity`, `audit`, `activity`, `workspace`, `planning` (rules only), plus `health`, `today` and `insights`. Everything else in §4 is still design.
