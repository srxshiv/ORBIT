# Development log

Append-only. Newest entry at the bottom. One entry per significant session.

Each entry covers: what was done, why, how it works, important files, database changes, API changes, AI-related decisions, tests, known limitations, outstanding tasks.

---

## 2026-12-21 — Phase 0: discovery, product definition and architecture

**What was done**

- Inspected the repository and the development machine.
- Defined the product scope, the MVP and the explicit non-goals.
- Designed the system architecture, data model, API conventions, AI architecture, memory and context system, agent execution model, security model and interface structure.
- Wrote the roadmap with exit criteria and a task list for Phase 1.
- Created the complete documentation structure, eight ADRs, ten learning guides and the progress files.
- Initialised a Git repository on branch `main`. Nothing was committed.

**Findings**

- The project is greenfield: the folder was empty and was not a Git repository.
- Tooling present: Node 22.20.0, pnpm 10.33.0, Git 2.46.0, PostgreSQL 18.3 running natively, Docker installed but not running.
- Tooling absent: Redis, pgvector, GitHub CLI.
- The machine has 8 GB of RAM, which shaped the local-development decision (ADR-008).
- Current package versions were read from the npm registry and recorded in `03-SYSTEM-ARCHITECTURE.md` §7. Several are recent majors, and Prisma's `latest` is a release candidate.

**Why these decisions**

Each is argued in its ADR. In brief:

| ADR | Decision | Core reason |
|---|---|---|
| 001 | Modular monolith, pnpm monorepo | One developer, no scaling pressure, atomic cross-cutting changes |
| 002 | REST with shared Zod contracts, same origin | One schema serves HTTP validation, client types and assistant tools |
| 003 | PostgreSQL, Prisma, pgvector in the same database | One consistent store; a user's memory set is small |
| 004 | Server-side sessions in the API | Revocable, simple, at the security boundary |
| 005 | Own agent loop behind an LLM port | Persistence, approvals and audit must live in our backend |
| 006 | The model proposes, the backend decides | Correctness and permissions cannot depend on model behaviour |
| 007 | Assistant, then planning, then memory | Memory needs real conversations; the daily loop arrives sooner |
| 008 | Infrastructure on demand; native local services | No unused services; small machine |

**How it works**

Nothing runs yet. The intended behaviour is described in documents 03 to 13.

**Important files**

Everything under `docs/`. Root: `README.md`, `AGENTS.md`, `CLAUDE.md`, `.gitignore`.

**Database changes**

None. The intended schema is in `04-DATABASE-DESIGN.md`.

**API changes**

None. The intended surface is in `05-API-DESIGN.md`.

**AI-related decisions**

- Messages API with a self-written, persisted loop; no agent framework and no hosted agent service (ADR-005).
- Tools wrap domain services; four action classes; backend-enforced approvals (ADR-006).
- Structured responses reference record identifiers and are rendered from the API.
- Context is assembled per run: a small pushed part, the rest pulled through tools; prompt layout arranged for caching.
- Planning is a hybrid: code gathers, scores and validates; the model selects and explains.
- All model roles default to `claude-opus-5-5`; cheaper models are a later cost decision backed by evaluations.
- Phase order changed so the assistant precedes memory (ADR-007).

**Tests**

None; there is no code. Verification in this phase was limited to checking the environment (tool versions, PostgreSQL accepting connections) and package versions on the npm registry.

**Known limitations**

- All designs are untested against real code. Details, especially column lists and endpoint lists, will change during implementation.
- Claude API specifics were taken from reference material, not from running code, and must be re-verified in Phase 3.
- No embeddings provider has been chosen.
- Learning guides 02 to 09 teach concepts and planned design only.

**Outstanding**

- Product owner review of the blueprint and the five decisions in `STATUS.md`.
- First commit, once approved.
- Phase 1, starting with task 1.1.

---

## 2026-12-22 — Phase 0 review, Better Auth spike, and Phase 1: application foundation

### Part 1 — Phase 0 review and amendments

The product owner approved Phase 0 with amendments. The Phase 0 documentation was committed first, as reviewed (`52130d4`, "docs: establish ORBIT product and architecture blueprint"), after checking the staged files for secrets and unintended content.

| Decision | Outcome | Recorded in |
|---|---|---|
| Phase order | Approved as proposed | ADR-007 |
| Authentication | Not hand-written; Better Auth after a spike | ADR-004 (rewritten) |
| Local development | Native PostgreSQL, optional Docker, database scripts | ADR-008 |
| Model | `claude-opus-5-5` for every AI operation, configured in one place | ADR-005, `06` §3 |
| Runtime | Node 24 LTS, TypeScript 6, exact pins, lockfile | ADR-009 (new) |

All ADRs moved from Proposed to Accepted.

**Environment change:** Node 24.24.0 was installed through the existing nvm. The machine's nvm default was left at Node 22.

### Part 2 — Better Auth spike

**What:** a throwaway NestJS 12 application with Better Auth and Prisma 7 on a throwaway database, and a minimal Next.js 16 application forwarding `/api` to it. Sixteen checks made with `curl`. The code lived in a scratch directory and was not committed; the database was dropped afterwards.

**Result:** adopted. The global guard, cookie properties, signature checking, identity-from-session and sign-out behaved as required. Full results and findings are in ADR-004.

**The finding that changed the design:** Better Auth's origin check covers only its own routes. A cross-origin `POST` to one of our routes with a valid cookie was accepted, so ORBIT needs its own origin guard.

### Part 3 — Phase 1

**What was implemented**

- Workspace: pnpm monorepo, pinned Node and pnpm, Prettier, `.editorconfig`, `docker-compose.yml`, CI workflow.
- `packages/contracts`: schemas for common values, settings, identity and today.
- `apps/api`: validated environment, Prisma client, problem-details errors, Zod validation pipe, origin guard, request identifiers, request logging, injectable clock, timezone arithmetic; modules for identity (Better Auth, guard, context, profile, settings), audit, health and today; database scripts; seed.
- `apps/web`: design tokens and themes, shadcn/ui components, application shell, sign-in, sign-up, onboarding, Today, Settings, placeholder destinations, API client, session lookup.
- Tests at every level and an end-to-end smoke test.

**Why**

To give every later phase a foundation that already enforces the rules that matter: the backend authenticates everything, identity comes from the session, inputs are validated by shared schemas, "today" is computed by the server, and each of those has a test.

**How it works**

A browser request to `/api/*` on the web origin is forwarded to NestJS. A global guard validates the session cookie with Better Auth; a global origin guard rejects state-changing requests that did not come from the application; a pipe validates the body against a contract schema; the controller receives a context built from the verified session and calls a service that scopes every query to that user. Errors leave in one format. On the web side, the signed-in layout asks the API who the user is (behind a Suspense boundary), redirects if needed, and seeds the client cache.

**Important files**

See `03-SYSTEM-ARCHITECTURE.md` §11 for the full tree. The ones to read first: `apps/api/src/modules/identity/auth.ts`, `ctx.decorator.ts`, `apps/api/src/platform/http/origin.guard.ts`, `apps/api/src/platform/time.ts`, `apps/web/src/app/(app)/layout.tsx`, `apps/web/src/lib/server/session.ts`, `apps/web/src/lib/api.ts`, `packages/contracts/src/`.

**Database changes**

Migration `20261221185911_init`: `users`, `sessions`, `accounts`, `verifications` (Better Auth's models, mapped to ORBIT's naming), `user_settings`, `audit_log`. Databases `orbit_dev` and `orbit_test` created on the local server.

**API changes**

New: `GET /api/v1/health` (public), `GET /api/v1/me`, `PATCH /api/v1/me`, `PATCH /api/v1/me/settings`, `GET /api/v1/today`; Better Auth's routes under `/api/auth`.

**AI-related decisions**

No AI code. Recorded for Phase 3: one model, one configuration value, operations resolved inside the `llm` module. Noted for evaluation: NestJS 12 ships first-party AI, MCP and workflow packages that were unknown when the AI architecture was designed.

**Decisions made during implementation**

| Decision | Reason | Recorded in |
|---|---|---|
| Force Better Auth's origin check on in all environments | It disables itself under `NODE_ENV=test`, which would have hidden behaviour from the tests | ADR-004 finding 12 |
| UUID v7 from Prisma defaults for Better Auth's tables too | Better Auth leaves identifier generation to the database layer when configured for UUIDs | ADR-004, `04` §2 |
| Times of day stored as `HH:MM` text | Prisma maps SQL `time` to a full date object | `04` §5 |
| Settings row created on first read | Simpler and more robust than a sign-up hook | `settings.service.ts` |
| Timezone is not accepted at sign-up; confirmed in onboarding | "Detected" is not "confirmed", and it must be validated by ORBIT's schema | `auth.ts`, `02` flow 1 |
| Keep Next.js Cache Components; session gate behind Suspense | Framework default and documented pattern | ADR-010 |
| Vitest everywhere, oxlint for the API, ESLint for the web | What each scaffold generates | `12` §2 |
| End-to-end tests on separate ports against the test database | Never touch development data | ADR-010 |
| Own small `ZodPipe` instead of NestJS's built-in schema pipe | Full control of the error format | `zod.pipe.ts` |

**Tests performed (all passing on 2026-12-22)**

| Check | Result |
|---|---|
| `pnpm lint` | Clean |
| `pnpm typecheck` | Clean |
| `pnpm format:check` | Clean |
| `pnpm test` | 43 passed (contracts 9, web 3, API 31) |
| `pnpm build` | Succeeded |
| `pnpm test:e2e` | 2 passed in Chromium |
| `pnpm dev` | Both servers up; demo account signs in |
| `pnpm db:setup`, `db:migrate`, `db:seed` (twice) | Worked; seed is repeatable |
| Manual `curl` flow through the web origin | Redirects, origin guard and server-computed today behaved as designed |
| Visual check | Screens reviewed at 1440, 820 and 390 pixels wide, light and dark |

`pnpm db:reset` was not executed, because it drops the development database; its steps are the same ones exercised by setup, migrate and seed.

**Bugs found and fixed while testing**

- The command bar crashed on open: shadcn's dialog needs an explicit cmdk provider. Found by the browser test.
- On wide screens the assistant opened both its docked panel and a blurred overlay. Found by looking at a screenshot.
- Time inputs clipped "AM/PM". Found by looking at a screenshot.
- A stale Prisma client made Better Auth fail at runtime. Found in the spike; the migrate script now regenerates the client.

**Known limitations**

Listed in `KNOWN-ISSUES.md`. The main ones: the CI workflow has not run on GitHub; no content security policy; sign-up reveals registered emails; rate limiting is in-memory and untested.

**Outstanding**

- Product owner review of Phase 1.
- Committing the work (everything after `52130d4` is uncommitted).
- A GitHub remote, so CI can run.
- Phase 2.

---

## 2026-12-23 — Phase 2: personal workspace and domain model

**Before starting.** The product owner had committed and pushed the Phase 0 amendments and Phase 1 (`cf2c259`) and asked to continue. The pushed history was scanned and contains no secrets or unintended files. CI ran on GitHub for the first time and passed every step, which also proves the setup from a fresh checkout. Phase 1 is therefore complete.

**What was implemented**

- Contracts, tables, services and endpoints for goals, projects, milestones, tasks and events, with an append-only activity history.
- The daily plan: capacity from working hours and events, rule-based selection with reasons, a proposal that changes nothing until accepted, and a checklist that follows its tasks.
- `GET /today` as one assembled answer, and counted statistics.
- Screens for Today, Calendar, Tasks, Goals, a goal, a project and Insights; quick capture from the command bar; undo for every delete.
- A realistic demo workspace in the seed.

**Why these choices.** ADR-011, including what was left out of the Phase 0 design and why.

**How it works.** A change goes to a service, which locks the row, applies the rule, writes the change and its history in one transaction, and lets planning update today's list in the same transaction. Screens read computed answers. After any change the web application refetches what is on screen.

**Important files.** `apps/api/src/modules/workspace/tasks.service.ts`, `apps/api/src/modules/planning/rules.ts` and `planning.service.ts`, `apps/api/src/platform/time.ts`, `apps/web/src/lib/workspace.ts`, `apps/web/src/components/workspace/task-row.tsx`, `apps/web/src/app/(app)/today/`.

**Database changes.** Migrations `20261223133218_workspace` (eight tables, enums, check constraints) and `20261223133423_task_project_cascade` (corrects a foreign key that would have conflicted with a check constraint when a project row is really removed, as in account deletion).

**API changes.** See `05-API-DESIGN.md` §4, Phase 2.

**AI-related decisions.** None; no AI code. The planning rules are the fallback Phase 4 will use, and every service is ready to be called by a tool.

**Tests.** 100 unit and integration tests and 7 browser tests pass, with lint, types, formatting and the production build. The isolation suite was confirmed to fail when the user filter is removed. `pnpm db:reset`, never executed in Phase 1, was run against a throwaway database and works.

**Found and fixed along the way**

- An item taken off the plan would have counted as "planned and completed" if its task was finished later.
- Two lock orders that could deadlock when a task was completed and taken off the plan at the same moment.
- Responses enforced "end after start" on clock times, which is false for an event that spans the autumn clock change.
- The Next.js development badge covered the Undo button. It is now off; errors still show.
- Date validation accepted dates that do not exist, such as 30 February.

**Known limitations.** `KNOWN-ISSUES.md`.

**Outstanding.** Review of Phase 2; committing it; then Phase 3.
