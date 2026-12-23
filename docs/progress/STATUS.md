# Project status

**Last updated:** 2026-12-22

## Current state

| | |
|---|---|
| Current phase | **Phase 1 — Application foundation: built, awaiting the product owner's review** |
| Next phase | Phase 2 — Personal workspace and domain model (not started; begins after the Phase 1 review) |
| Runs locally | Yes: `pnpm dev` (see the root `README.md`) |
| Tests | 43 unit and integration tests and 2 browser tests, all passing on 2026-12-22 |
| Deployed | Nothing |
| Git | `main`; one commit (`52130d4`, Phase 0 documentation). **Everything since is uncommitted**: the Phase 0 review amendments and all Phase 1 work. |

## Phase progress

| Phase | Name | State |
|---|---|---|
| 0 | Discovery and architecture | Complete, approved, committed |
| 1 | Application foundation | Built, awaiting review |
| 2 | Personal workspace and domain model | Not started |
| 3 | AI assistant and tool execution | Not started |
| 4 | Intelligent scheduling and daily planning | Not started |
| 5 | Memory and context engine | Not started |
| 6 | Reminders and proactive intelligence | Not started |
| 7 | MCP and external integrations | Not started |
| 8 | Agent continuity and advanced intelligence | Not started |
| 9 | Production hardening | Not started |

## What works today

- Sign up, sign in and sign out with email and password (Better Auth inside the API).
- Onboarding that asks the user to confirm the timezone their browser reports.
- An application shell: sidebar, phone navigation, command bar (⌘K), assistant panel placeholder (⌘J), light and dark themes.
- Today screen: greeting, date and local time computed by the server from the user's timezone; honest empty states.
- Settings: name, timezone, theme, week start, working hours, daily check-in time, default task length, unplanned-time share, quiet hours, sessions.
- Calendar, Tasks, Goals and Insights exist as destinations that say they arrive in Phase 2.

## What does not exist yet

Goals, projects, tasks, events, daily plans, activity history, the assistant, memory, notifications, integrations, background jobs. The settings for planning and quiet hours are stored but nothing uses them yet.

## Phase 1 exit criteria

| Criterion | Result | Evidence |
|---|---|---|
| A new user can sign up, sign in, change timezone and settings, sign out | Met | `apps/web/e2e/first-run.spec.ts`; `apps/api/test/auth.e2e-spec.ts`, `me.e2e-spec.ts` |
| A second user cannot see the first user's data | Met | `apps/api/test/me.e2e-spec.ts` ("isolation") |
| Light and dark themes at phone, tablet and desktop widths | Met | Checked in a browser at 390, 820 and 1440 pixels; theme persistence is in the end-to-end test |
| CI runs type checking, linting, tests and builds | **Partly met** | `.github/workflows/ci.yml` is written and every step passes locally, but it has never run on GitHub (no remote) |
| Setup from a clean checkout is documented and verified | **Partly met** | Documented in the root `README.md`; every command was run on this machine, but not from a fresh clone on a second machine |

Product-owner requirements from the Phase 0 review:

| Requirement | Result | Evidence |
|---|---|---|
| The backend independently authenticates every request | Met | Global guard; `auth.e2e-spec.ts` "protects every ORBIT route by default" |
| Identity only from the verified session | Met | `ctx.decorator.ts`; `me.e2e-spec.ts` "cannot act as another user by naming them" |
| Better Auth investigated with a spike; ADR-004 updated | Done | ADR-004 |
| Native PostgreSQL primary, Docker optional, setup/migrate/seed/reset scripts | Done | `apps/api/scripts/db.mjs`, `docker-compose.yml` |
| Node 24 LTS pinned, TypeScript 6 with NestJS 12, exact versions, lockfile | Done | `.nvmrc`, `package.json` files, `pnpm-lock.yaml`, ADR-009 |
| Model identifier centralised, not hardcoded | Recorded for Phase 3 | ADR-005, `06-AI-ARCHITECTURE.md` §3. No AI code exists yet. |

## Phase 1 task record

| # | Task | State |
|---|---|---|
| 1.0 | Better Auth spike and ADR-004 | Done |
| 1.1 | Workspace and tooling | Done |
| 1.2 | API scaffold, configuration, logging, errors, health | Done |
| 1.3 | Prisma, database scripts, first migration | Done |
| 1.4 | Contracts package | Done |
| 1.5 | Authentication, guards, request context, `GET /me` | Done |
| 1.6 | Web scaffold and `/api` forwarding | Done |
| 1.7 | Design tokens, themes, primitives | Done (no separate token reference page; the screens are the reference) |
| 1.8 | Application shell | Done |
| 1.9 | Auth screens and onboarding | Done |
| 1.10 | Settings | Done |
| 1.11 | Today screen | Done |
| 1.12 | CI and end-to-end smoke test | End-to-end test done; CI written, not yet run on GitHub |
| 1.13 | Documentation and handoff | Done |

## Waiting on the product owner

1. **Review Phase 1.**
2. **Git:** whether to commit the uncommitted work, and whether future work should be committed at each checkpoint without asking.
3. **GitHub remote:** needed before CI can run.

## Open questions (none blocking)

- Anthropic API credentials on the development machine (Phase 3).
- An embeddings provider (Phase 5).
- Whether a task may link directly to a goal without a project (Phase 2).
- Whether recurring tasks and events enter scope (Phase 4).

## Next concrete task

After the Phase 1 review: Phase 2. Its first step is to break the Phase 2 scope in `14-DEVELOPMENT-ROADMAP.md` §3 into a task list like Phase 1's, starting with the `goals`, `projects`, `milestones` and `tasks` tables and the `activity_events` history.
