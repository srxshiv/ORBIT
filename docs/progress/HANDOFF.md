# Handoff

**Written:** 2026-12-23, at the end of Phase 2.
**For:** whoever continues this project next, including an AI model with no access to earlier conversations.

## 1. Where the project is

ORBIT is an AI-native personal operating system under construction. **Phases 0 and 1 are complete. Phase 2 (personal workspace) is built and waiting for the product owner's review.** Do not start Phase 3 until that review has happened; record its outcome in `STATUS.md`.

What exists is a working personal planner with no AI: goals, projects, milestones, tasks, events, a daily list proposed by fixed rules, and counted insights.

## 2. What to read first

1. `docs/README.md` — how the documentation works and the session protocol.
2. `docs/progress/STATUS.md` — current state and what is waiting on the product owner.
3. `docs/03-SYSTEM-ARCHITECTURE.md` — the shape of the system; §11 lists every directory that exists.
4. `docs/decisions/` — ADR-004 (authentication), ADR-009 (versions), ADR-010 (web conventions) and ADR-011 (workspace and daily plan) matter most for day-to-day work.
5. `apps/api/AGENTS.md` and `apps/web/AGENTS.md` — written by the NestJS and Next.js scaffolds; they point at current framework documentation.

For Phase 3 also read `06-AI-ARCHITECTURE.md`, `08-AGENT-EXECUTION-AND-CONTINUITY.md`, `07-MEMORY-AND-CONTEXT.md` §1–5, ADR-005 and ADR-006, and `02-USER-FLOWS.md` flows 5–7.

## 3. The architecture in one paragraph

A pnpm monorepo with a Next.js web application (`apps/web`, interface only), a NestJS API (`apps/api`, the only thing that touches the database), and shared Zod schemas (`packages/contracts`). PostgreSQL holds everything. Authentication is Better Auth running inside the API; a global guard authenticates every route and a request context `{ userId, actor }` is built only from the verified session. Domain services take that context and are the only way to change data. The browser calls `/api/*` on the web origin and Next.js forwards it to the API. From Phase 3 the assistant will be a self-written, database-persisted agent loop behind a provider port using one centrally configured model. Redis, BullMQ, pgvector and containers are added in the phase that first needs them.

## 4. Non-negotiable rules from the product owner

1. The NestJS backend independently authenticates every request.
2. User identity comes only from the verified session. Never from frontend-provided identifiers or model-generated values.
3. Model identifiers are configured in one place; never hardcoded around the codebase.
4. Do not install "latest" blindly. Versions are pinned exactly (ADR-009); upgrades are deliberate and recorded.
5. Do not expand a phase's scope.
6. Leave the project runnable at every checkpoint, and keep the documentation protocol.
7. Commit only when the product owner asks.

## 5. How to add things, following what is already there

**A new API resource:**

1. Add the request and response schemas to `packages/contracts/src/` and export them from `index.ts`.
2. Add the model to `apps/api/prisma/schema.prisma` with `user_id`, `@default(uuid(7))`, snake_case `@map` names and `onDelete: Cascade` to `User`. Run `pnpm db:migrate --name <what_changed>`.
3. Create `apps/api/src/modules/<name>/` with a module, a service and a controller. Copy the shape of `modules/workspace/`: the controller takes `@Ctx() ctx: RequestContext` and `@Body(new ZodPipe(schema))`; the service takes `ctx` first and filters every query by `ctx.userId`. Do the change and `ActivityService.record` in one `database.transaction`.
4. Register the module in `app.module.ts`.
5. Add integration tests in `apps/api/test/` using `test/helpers/app.ts`, **including an isolation test** (a second user cannot read or change the first user's rows).
6. Errors are thrown as `ProblemException` (`platform/http/problem.ts`).

**A new signed-in screen:** add it under `apps/web/src/app/(app)/`; it gets the session gate and the shell automatically. Add its query and changes to `src/lib/workspace.ts` (`useRead`, `useChange`, `useDelete`), so that a change refreshes every screen. Use the patterns in `src/components/patterns/`.

**An assistant tool (Phase 3):** call the existing service with `{ userId, actor: 'assistant' }` from the run. Deferral counting, history, plan updates and isolation come with it.

**A new UI primitive:** `pnpm --filter @orbit/web exec shadcn add <component>`. Do not hand-format files in `src/components/ui/`.

## 6. Environment (checked 2026-12-23)

| Item | State |
|---|---|
| Machine | macOS, Apple Silicon, 8 GB RAM |
| Project path | `/Users/shiv/ORBIT` (case-insensitive filesystem) |
| Node.js | 24.24.0 through nvm, pinned in `.nvmrc`. **The machine's nvm default is still Node 22: run `nvm use` in the repository first**, or commands fail the engine check. |
| pnpm | 10.33.0 through Corepack |
| PostgreSQL | 18.3 (Homebrew), running; connects as the local OS user without a password |
| ORBIT databases | `orbit_dev` (demo user with a small workspace) and `orbit_test` |
| `apps/api/.env` | Exists locally, untracked. Contains the database URLs and a generated `BETTER_AUTH_SECRET`. |
| Playwright | Chromium headless shell installed |
| pgvector, Redis | Not installed (Phases 5 and 4) |
| Docker | Installed, not running, not required |
| Git | `main`, tracking `origin` on GitHub, where CI runs on every push; GitHub CLI not installed |

The local PostgreSQL also holds other projects' databases. ORBIT's scripts refuse to touch any database not named `orbit_*`. Never drop or alter anything else.

## 7. Commands

Full list in the root `README.md`. The ones used most:

```sh
cd /Users/shiv/ORBIT
nvm use                      # Node 24
pnpm install
pnpm dev                     # web on :3000, API on :4000
pnpm lint && pnpm typecheck && pnpm test
pnpm test:e2e                # browser tests, ports 3100/4100, test database
pnpm db:migrate --name xyz   # after changing prisma/schema.prisma
pnpm db:reset                # rebuild the development database and seed it
```

Demo account after seeding: `demo@orbit.local` / `orbit-demo-password`.

## 8. Uncommitted work

Phases 0 and 1 are committed (`52130d4`, `cf2c259`) and pushed. **All of Phase 2 is uncommitted**: the `activity`, `workspace`, `planning` and `insights` modules, two migrations, the screens, the tests, ADR-011 and the documentation updates.

The product owner commits and pushes themselves, or asks. Before any commit, check that `apps/api/.env` and `apps/api/src/generated/` are not staged (both are ignored).

## 9. Warnings

1. **Framework versions are newer than most models' training data.** NestJS 12 is ESM-only (relative imports end in `.js`) and scaffolds Vitest and oxlint. Next.js 16 has Cache Components on: anything that reads cookies must be inside a `<Suspense>` boundary, and its documentation is in `node_modules/next/dist/docs/`. Prisma 7 uses `prisma7.config.ts`, generates its client into `apps/api/src/generated/` and connects through `@prisma/adapter-pg`.
2. **Prisma 7 does not regenerate its client on migrate.** Use `pnpm db:migrate`, which does. A stale client makes Better Auth fail at start-up with a schema-mismatch error.
3. **Do not run Better Auth's schema generator on `schema.prisma`.** It overwrites the whole file. The four identity models are maintained by hand; keep their field names as Better Auth expects.
4. **Better Auth protects only `/api/auth`.** ORBIT's own routes rely on `OriginGuard`. A new state-changing route is covered automatically because the guard is global; do not bypass it.
5. **Better Auth disables its origin check under `NODE_ENV=test` unless told not to.** `auth.ts` sets `disableOriginCheck: false`. Do not remove it.
6. **`API_INTERNAL_URL` is fixed into the web app at build time.** Changing it requires a rebuild.
7. **The API tests and the browser tests share `orbit_test`.** Do not run them at the same time.
8. **shadcn's `CommandDialog` needs an explicit `<Command>` wrapper** around its children (see `command-bar.tsx`).
9. **Locks go in one order: plan, task, plan item** (ADR-011 §7). Code that changes both a plan and its tasks must follow it.
10. **NestJS 12 ships first-party packages** for AI, MCP, workflows, queues and idempotency (listed in `apps/api/AGENTS.md`). The architecture documents were written before this was known. Evaluate them against the existing ADRs at the start of the phases they concern (3, 4, 7, 8); do not adopt them without an ADR.
11. **Browser tests: use `shown()` from `e2e/helpers.ts`** for text and test-id locators, because Next.js keeps the previous screen in the document, hidden. Wait for a page's heading before clicking on it.
12. **Calendar dates are strings everywhere.** Convert only with `platform/dates.ts` (API) and `lib/dates.ts` (web). Never build a `Date` from one in local time.
13. **Do not add infrastructure early** (ADR-008), and do not document designs as built.

## 10. How the product owner wants to work

- Incrementally, one phase at a time, with a review at the end of each phase.
- With explanations: the project is also a way to learn full-stack and AI engineering, so decisions go in ADRs and concepts in the learning guides.
- With challenge where a requirement is weak, and without long lists of questions.
- Carefully with dependencies and with Git.
