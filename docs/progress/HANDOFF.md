# Handoff

**Written:** 2026-12-22, at the end of Phase 1.
**For:** whoever continues this project next, including an AI model with no access to earlier conversations.

## 1. Where the project is

ORBIT is an AI-native personal operating system under construction. **Phase 0 (architecture) is approved and committed. Phase 1 (application foundation) is built and waiting for the product owner's review.** Do not start Phase 2 until that review has happened; record its outcome in `STATUS.md`.

What exists is a working, authenticated application shell with settings and a Today screen. There are no goals, tasks, events or AI features yet.

## 2. What to read first

1. `docs/README.md` — how the documentation works and the session protocol.
2. `docs/progress/STATUS.md` — current state and what is waiting on the product owner.
3. `docs/03-SYSTEM-ARCHITECTURE.md` — the shape of the system; §11 lists every directory that exists.
4. `docs/decisions/` — ADR-004 (authentication), ADR-009 (versions) and ADR-010 (web conventions) matter most for day-to-day work.
5. `apps/api/AGENTS.md` and `apps/web/AGENTS.md` — written by the NestJS and Next.js scaffolds; they point at current framework documentation.

For Phase 2 also read `04-DATABASE-DESIGN.md` (Phase 2 tables), `05-API-DESIGN.md` (Phase 2 resources), `02-USER-FLOWS.md` (flows 2–4) and `11-UI-AND-DESIGN-SYSTEM.md`.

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

**A new API resource** (this is most of Phase 2):

1. Add the request and response schemas to `packages/contracts/src/` and export them from `index.ts`.
2. Add the model to `apps/api/prisma/schema.prisma` with `user_id`, `@default(uuid(7))`, snake_case `@map` names and `onDelete: Cascade` to `User`. Run `pnpm db:migrate --name <what_changed>`.
3. Create `apps/api/src/modules/<name>/` with a module, a service and a controller. Copy the shape of `modules/identity/`: the controller takes `@Ctx() ctx: RequestContext` and `@Body(new ZodPipe(schema))`; the service takes `ctx` first and filters every query by `ctx.userId`.
4. Register the module in `app.module.ts`.
5. Add integration tests in `apps/api/test/` using `test/helpers/app.ts`, **including an isolation test** (a second user cannot read or change the first user's rows).
6. Errors are thrown as `ProblemException` (`platform/http/problem.ts`).

**A new signed-in screen:** add it under `apps/web/src/app/(app)/`; it gets the session gate and the shell automatically. Fetch data in a client component with TanStack Query through `src/lib/api.ts`, passing a contract schema to validate the response. Use the patterns in `src/components/patterns/`.

**A new UI primitive:** `pnpm --filter @orbit/web exec shadcn add <component>`. Do not hand-format files in `src/components/ui/`.

## 6. Environment (checked 2026-12-22)

| Item | State |
|---|---|
| Machine | macOS, Apple Silicon, 8 GB RAM |
| Project path | `/Users/shiv/ORBIT` (case-insensitive filesystem) |
| Node.js | 24.24.0 through nvm, pinned in `.nvmrc`. **The machine's nvm default is still Node 22: run `nvm use` in the repository first**, or commands fail the engine check. |
| pnpm | 10.33.0 through Corepack |
| PostgreSQL | 18.3 (Homebrew), running; connects as the local OS user without a password |
| ORBIT databases | `orbit_dev` (has the seeded demo user) and `orbit_test` |
| `apps/api/.env` | Exists locally, untracked. Contains the database URLs and a generated `BETTER_AUTH_SECRET`. |
| Playwright | Chromium headless shell installed |
| pgvector, Redis | Not installed (Phases 5 and 4) |
| Docker | Installed, not running, not required |
| Git | `main`, one commit, no remote; GitHub CLI not installed |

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

Only the Phase 0 documentation is committed (`52130d4`). Uncommitted, in the working tree:

- the Phase 0 review amendments to the documents (ADR-004 rewrite, ADR-009, status changes);
- everything built in Phase 1 (`apps/`, `packages/`, root tooling, `.github/`, `docker-compose.yml`, `pnpm-lock.yaml`);
- the Phase 1 documentation updates and ADR-010.

Ask the product owner before committing. Before any commit, check that `apps/api/.env` is not staged (it is ignored) and that `apps/api/src/generated/` is not staged (ignored; it is regenerated on install).

## 9. Warnings

1. **Framework versions are newer than most models' training data.** NestJS 12 is ESM-only (relative imports end in `.js`) and scaffolds Vitest and oxlint. Next.js 16 has Cache Components on: anything that reads cookies must be inside a `<Suspense>` boundary, and its documentation is in `node_modules/next/dist/docs/`. Prisma 7 uses `prisma7.config.ts`, generates its client into `apps/api/src/generated/` and connects through `@prisma/adapter-pg`.
2. **Prisma 7 does not regenerate its client on migrate.** Use `pnpm db:migrate`, which does. A stale client makes Better Auth fail at start-up with a schema-mismatch error.
3. **Do not run Better Auth's schema generator on `schema.prisma`.** It overwrites the whole file. The four identity models are maintained by hand; keep their field names as Better Auth expects.
4. **Better Auth protects only `/api/auth`.** ORBIT's own routes rely on `OriginGuard`. A new state-changing route is covered automatically because the guard is global; do not bypass it.
5. **Better Auth disables its origin check under `NODE_ENV=test` unless told not to.** `auth.ts` sets `disableOriginCheck: false`. Do not remove it.
6. **`API_INTERNAL_URL` is fixed into the web app at build time.** Changing it requires a rebuild.
7. **The API tests and the browser tests share `orbit_test`.** Do not run them at the same time.
8. **shadcn's `CommandDialog` needs an explicit `<Command>` wrapper** around its children (see `command-bar.tsx`).
9. **The CI workflow has never run.** Expect small fixes on its first run on GitHub.
10. **NestJS 12 ships first-party packages** for AI, MCP, workflows, queues and idempotency (listed in `apps/api/AGENTS.md`). The architecture documents were written before this was known. Evaluate them against the existing ADRs at the start of the phases they concern (3, 4, 7, 8); do not adopt them without an ADR.
11. **Do not add infrastructure early** (ADR-008), and do not document designs as built.

## 10. How the product owner wants to work

- Incrementally, one phase at a time, with a review at the end of each phase.
- With explanations: the project is also a way to learn full-stack and AI engineering, so decisions go in ADRs and concepts in the learning guides.
- With challenge where a requirement is weak, and without long lists of questions.
- Carefully with dependencies and with Git.
