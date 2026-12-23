# Project status

**Last updated:** 2026-12-23

## Current state

| | |
|---|---|
| Current phase | **Phase 2 — Personal workspace and domain model: built, awaiting the product owner's review** |
| Next phase | Phase 3 — AI assistant and tool execution (not started; begins after the Phase 2 review) |
| Phase 1 | Complete. Committed and pushed by the product owner (`cf2c259`), who then asked to continue on 2026-12-23. CI passed on GitHub. |
| Runs locally | Yes: `pnpm dev` (see the root `README.md`) |
| Tests | 100 unit and integration tests and 7 browser tests, all passing on 2026-12-23 |
| Deployed | Nothing |
| Git | `main`, tracking `origin` on GitHub. Phases 0 and 1 are committed. Phase 2 work is uncommitted until the product owner asks for a commit. |

## Phase progress

| Phase | Name | State |
|---|---|---|
| 0 | Discovery and architecture | Complete, approved, committed |
| 1 | Application foundation | Complete |
| 2 | Personal workspace and domain model | Built, awaiting review |
| 3 | AI assistant and tool execution | Not started |
| 4 | Intelligent scheduling and daily planning | Not started |
| 5 | Memory and context engine | Not started |
| 6 | Reminders and proactive intelligence | Not started |
| 7 | MCP and external integrations | Not started |
| 8 | Agent continuity and advanced intelligence | Not started |
| 9 | Production hardening | Not started |

## What works today

- Everything from Phase 1: accounts, onboarding, the shell, themes, settings.
- **Capture:** type a task in the command bar (⌘K) from any screen; it lands in the inbox.
- **Goals, projects, milestones, tasks:** create, edit, reorder milestones, complete, reopen, move, delete with undo. Progress is counted from records.
- **Events:** timed and all-day, correct across timezones; week and day views together with planned and due tasks.
- **The daily loop:** "Plan my day" proposes a list from what is due, left over and scheduled, within the time the calendar leaves, with a reason for each item and a list of what did not fit. Nothing changes until it is accepted. The list then follows its tasks.
- **Insights:** planned versus completed per day, tasks finished, times put off, milestones reached, recent activity.

## What does not exist yet

The assistant and anything that uses a model, memory, notifications, integrations, background jobs. The daily check-in time and quiet hours are stored but nothing uses them yet.

## Phase 2 exit criteria

| Criterion | Result | Evidence |
|---|---|---|
| Flows 2, 3 and 4 (rule-based) pass end-to-end | Met | `apps/web/e2e/workspace.spec.ts`. In flow 4 the plan is prepared on request; the scheduled morning draft is Phase 4. |
| "Today" is correct across midnight and timezone changes | Met | `apps/api/test/today.e2e-spec.ts` ("turns over at local midnight"), `planning.e2e-spec.ts` ("only today's plan can change") |
| Planned versus completed can be computed from stored plans | Met | `planning.e2e-spec.ts` ("carries unfinished work into the next day…"), and shown on the Insights screen |
| New resources have isolation tests | Met | `workspace.e2e-spec.ts` ("isolation"), `planning.e2e-spec.ts` ("keeps plans private") |

## Phase 1 exit criteria

| Criterion | Result | Evidence |
|---|---|---|
| A new user can sign up, sign in, change timezone and settings, sign out | Met | `apps/web/e2e/first-run.spec.ts`; `apps/api/test/auth.e2e-spec.ts`, `me.e2e-spec.ts` |
| A second user cannot see the first user's data | Met | `apps/api/test/me.e2e-spec.ts` ("isolation") |
| Light and dark themes at phone, tablet and desktop widths | Met | Checked in a browser at 390, 820 and 1440 pixels; theme persistence is in the end-to-end test |
| CI runs type checking, linting, tests and builds | Met | First GitHub run passed on 2026-12-23 for `cf2c259`, including the browser tests |
| Setup from a clean checkout is documented and verified | Met | The same CI run installs, creates the databases, migrates, tests and builds from a fresh checkout on Linux |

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

1. **Review Phase 2.**
2. **Git:** commit Phase 2, or ask the agent to.
3. **For Phase 3:** Anthropic API credentials on this machine (`ant auth login`, or `ANTHROPIC_API_KEY` in `apps/api/.env`). Model calls cost money.

## Open questions (none blocking)

- An embeddings provider (Phase 5).
- Whether recurring tasks and events enter scope (Phase 4).

## Next concrete task

After the Phase 2 review: Phase 3. Start by re-checking the Claude API facts in `06-AI-ARCHITECTURE.md` against current documentation, evaluating NestJS 12's own `@nestjs/ai` package against ADR-005 (known issue R7), and testing that the development forwarder does not buffer a streamed response (R5). Then write the Phase 3 task list.
