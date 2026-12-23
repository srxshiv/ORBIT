# 14 — Development roadmap

> **Status:** Phase 0 approved by the product owner on 2026-12-22, including the phase order (ADR-007). Phase 1 is complete; Phase 2 is built and awaiting review. See `progress/STATUS.md`. **Last updated:** 2026-12-23

## 1. Order and what changed from the brief

| # | Phase | In the original brief |
|---|---|---|
| 0 | Discovery and architecture | 0 |
| 1 | Application foundation | 1 |
| 2 | Personal workspace and domain model | 2 |
| 3 | AI assistant and tool execution | was 4 |
| 4 | Intelligent scheduling and daily planning | was 5 |
| 5 | Memory and context engine | was 3 |
| 6 | Reminders and proactive intelligence | 6 |
| 7 | MCP and external integrations | 7 |
| 8 | Agent continuity and advanced intelligence | 8 |
| 9 | Production hardening | 9 |

**Memory moves from third to fifth.** Reasons:

1. Memory extraction needs conversations to extract from. Building it before the assistant exists means designing and testing against invented data.
2. Most of what the assistant needs is structured records fetched by SQL. The context assembler ships with the assistant in Phase 3; Phase 5 adds one more source to it.
3. Daily planning is the product's central promise. With this order a usable daily loop exists after Phase 4.
4. Memory is easier to design well once real conversations and real plans show what is worth remembering.

Persistent conversations move with the assistant into Phase 3. The product owner approved this order on 2026-12-22.

Other scope adjustments are listed in `01-PRODUCT-REQUIREMENTS.md` §7.

## 2. Milestones

| Milestone | After phase | What exists |
|---|---|---|
| Usable workspace | 2 | A personal management application that is useful without AI |
| **Daily loop MVP** | 4 | Workspace, assistant acting on real data, proposed daily plans |
| Intelligent MVP | 6 | Plus memory and proactive notifications |
| Connected | 7 | Plus external calendar, email and code hosting |
| Production MVP | 9 | Hardened, observable, deployable |

## 3. Phases

Each phase ends with working software, passing tests, updated documentation and a handoff. Exit criteria are in addition to the checklist in `12-TESTING-AND-EVALUATION.md` §5.

### Phase 0 — Discovery and architecture (complete, approved 2026-12-22)

Delivered: this documentation set. See `progress/STATUS.md`.

### Phase 1 — Application foundation (complete 2026-12-23)

**Goal:** a running, authenticated application shell with the design system in place.

Scope: repository and tooling; API and web scaffolds; database and first migration; sign-up, sign-in, sign-out, sessions; profile and settings; application shell with navigation, command bar and assistant panel as empty shells; Today screen with greeting, date and honest empty states; CI.

Exit criteria:
- A new user can sign up, sign in, change their timezone and settings, and sign out.
- A second user cannot see the first user's data (isolation tests).
- Light and dark themes work at phone, tablet and desktop widths.
- CI runs type checking, linting, tests and builds.
- Setup from a clean checkout is documented and verified.

Not in this phase: any domain entity beyond users and settings; any AI; Redis; Docker as a requirement.

Task list: §4.

### Phase 2 — Personal workspace and domain model (built 2026-12-23, awaiting review; task list in §4b)

**Goal:** a useful personal management application with no AI.

Scope: goals, projects, milestones, tasks, events; inbox capture; defer and reschedule; activity history; computed progress; rule-based daily plan and interactive checklist; Today, Calendar, Tasks, Goals and a basic Insights screen; soft delete with undo; seed data.

Exit criteria:
- Flows 2, 3 and 4 (rule-based) from `02-USER-FLOWS.md` pass end-to-end.
- "Today" is correct across midnight and timezone changes (tests with an injected clock).
- Planned-versus-completed can be computed from stored plans.

Not in this phase: recurrence, external calendars, AI.

### Phase 3 — AI assistant and tool execution

**Goal:** ORBIT understands requests and operates on the user's real data.

Scope: LLM port and first adapter; persistent conversations; agent runtime with persisted steps; tool registry with read, write and presentation tools; action policy and approvals; structured response blocks and their renderers; context assembler (structured sources); assistant panel and command-bar entry; run history view; scripted fake provider; evaluation harness and first scenarios; usage accounting.

Exit criteria:
- Flows 5, 6 and 7 pass.
- A consequential action cannot execute without approval (tests with the fake provider).
- A run interrupted mid-step does not repeat a write.
- Evaluation report recorded; no fabrication in the scenario suite.

Not in this phase: long-term memory, background jobs, external tools.

Prerequisite: Anthropic API credentials on the development machine.

### Phase 4 — Intelligent scheduling and daily planning

**Goal:** a daily plan the user trusts.

Scope: availability and capacity; conflict detection; planning engine (code gathers, scores and validates; model selects and explains); proposal, edit and accept; morning check-in prepared by a scheduled job; briefing interface; multi-day rescheduling proposals; Redis, BullMQ and the worker process; review of recurrence.

Exit criteria:
- Flow 4 passes with AI and falls back to rules when the model is unavailable.
- No plan exceeds capacity or overlaps an event (validator tests).
- The scheduled check-in runs once per user per day, including across a daylight-saving change.

### Phase 5 — Memory and context engine

**Goal:** ORBIT remembers what the user tells it and uses it correctly.

Scope: pgvector; embedding port and provider; extraction job; deduplication and contradiction handling; hybrid retrieval into the context assembler; `search_memory` tool; Memory screen; consolidation job; retrieval evaluations.

Exit criteria:
- Flow 8 passes.
- Retrieval evaluation meets an agreed recall target on labelled cases.
- Inferred memories are never presented as stated facts.

### Phase 6 — Reminders and proactive intelligence

**Goal:** ORBIT is useful when the user has not opened it.

Scope: notification model and centre; rule engine for deadlines, upcoming events, conflicts, repeated deferrals, neglected goals; delivery policy (quiet hours, priority, deduplication, cooldown, daily limit); snooze and dismiss; AI-written observations through the same policy; weekly summary.

Exit criteria:
- Flow 9 passes.
- No duplicate notifications under repeated rule evaluation.
- Notification volume stays within the configured limit in a simulated busy week.

### Phase 7 — MCP and external integrations

**Goal:** secure access to the user's external tools.

Scope: see `09-MCP-AND-INTEGRATIONS.md` §6.

Exit criteria:
- Flow 10 passes.
- External actions always require approval.
- Injection-resistance evaluations pass.
- Disconnecting removes credentials and synced data.

### Phase 8 — Agent continuity and advanced intelligence

**Goal:** reliable multi-step workflows.

Scope: worker-executed runs with leases and automatic resumption; multi-step workflows with several approval points; child runs where justified; improved retrieval; decisions on Temporal and a knowledge graph based on evidence gathered so far.

Exit criteria:
- A workflow survives a forced restart at every step without duplicate effects.
- Each new agent or infrastructure component has an ADR stating the problem it solves.

### Phase 9 — Production hardening

**Goal:** a deployable, production-quality MVP.

Scope: security review; row-level security evaluation; rate limits and per-user budgets; export and deletion; email provider with verification and reset; OpenTelemetry; cost and latency work; database tuning; backups and restore; deployment; user documentation.

Exit criteria: deployed, monitored, restorable, with documented operations.

## 4. Phase 1 task list

Each task ends in a runnable state. Work through them in order.

| # | Task | Done when |
|---|---|---|
| 1.0 | Better Auth integration spike (Next.js + NestJS) and ADR-004 update | Done 2026-12-22 |
| 1.1 | Initialise the workspace: pnpm workspace, pinned Node and pnpm, root TypeScript and format configuration, `.env.example`, `docker-compose.yml` for optional infrastructure | `pnpm install` succeeds on a clean checkout |
| 1.2 | Scaffold `apps/api` with the NestJS CLI; add validated configuration, structured logging, the standard error format and `GET /api/v1/health` | Health endpoint returns ok and reports database connectivity |
| 1.3 | Add Prisma 7; database setup, migrate, seed and reset scripts; first migration with the Better Auth tables (`users`, `sessions`, `accounts`, `verifications`), `user_settings` and `audit_log` | Scripts work from a clean machine state; migration applies |
| 1.4 | Create `packages/contracts` with the first schemas (auth, profile, settings) | Both applications import from it |
| 1.5 | Authentication with Better Auth inside the `identity` module: global guard, request context from the verified session, origin guard, `GET /me`, audit events | Integration and isolation tests pass |
| 1.6 | Scaffold `apps/web` with the Next.js CLI; Tailwind; shadcn/ui; `/api` forwarding to the API | A page calls the health endpoint through `/api` |
| 1.7 | Design tokens, themes, typography; core primitives | A reference page shows tokens and components in both themes |
| 1.8 | Application shell: sidebar, responsive layout, command bar shell, assistant panel shell | Navigation works at three widths |
| 1.9 | Auth screens and onboarding (timezone confirmation); route protection | Flow 1 works in the browser |
| 1.10 | Settings: profile, timezone, theme, working hours, check-in time, quiet hours, sessions | Changes persist and are validated on the server |
| 1.11 | Today screen: greeting by local time, date, empty states from real data only | Greeting changes with the user's timezone |
| 1.12 | CI workflow; one Playwright smoke test for Flow 1 | CI passes |
| 1.13 | Documentation: record installed versions, commands, the Phase 1 log entry, handoff; extend `learning/01` and `learning/02` with the real file references | A new session can set up and run from the documents alone |

All tasks above were completed on 2026-12-22. Evidence for each exit criterion is in `progress/STATUS.md`. The CI workflow first ran, and passed, on 2026-12-23.

## 4b. Phase 2 task list

Each task ends in a runnable state with its tests.

| # | Task | Done when |
|---|---|---|
| 2.1 | Contracts for goals, projects, milestones, tasks, events, plans, activity and statistics | Contract tests pass |
| 2.2 | Migration for the Phase 2 tables; local-time-to-instant conversion | Migration applies to both databases; conversion is tested across daylight-saving changes |
| 2.3 | `activity` and `workspace` modules: goals, projects, milestones, tasks, events; computed progress; deferral counting; soft delete and restore | Integration and isolation tests pass for every resource |
| 2.4 | `planning` module: capacity, rule-based selection with reasons, proposal, acceptance, checklist changes | Unit tests for the rules; integration tests for the daily loop |
| 2.5 | `GET /today` with schedule, checklist, attention list and goals; statistics; seed data | Tests across midnight and timezones pass |
| 2.6 | Tasks screen, quick capture in the command bar, undo | Flow 2 passes in the browser |
| 2.7 | Goals, goal and project screens | Flow 3 passes in the browser |
| 2.8 | Today screen with plan review and interactive checklist | Flow 4 (rules) passes in the browser |
| 2.9 | Calendar and Insights screens | Checked in the browser at three widths |
| 2.10 | Documentation, learning guide 02, handoff | A new session can continue from the documents alone |

Scope decisions taken when writing this list:

- **A task links to a goal only through a project** (open question Q1): one hierarchy, one way to compute progress.
- **No background job in this phase.** The plan is prepared when the user asks for it. The scheduled morning draft arrives with the worker in Phase 4.
- **No conflict detection between events**; that is Phase 4.
- **Idempotency keys and links to assistant runs** are added to the activity history in Phase 3, when something needs them.

## 5. Standing risks

| Risk | Where it bites | Mitigation |
|---|---|---|
| New major versions of core tools | Phase 1 | Scaffold with official CLIs; read generated files; record versions |
| Date and timezone errors | Phases 2, 4 | Strict type rules, injected clock, server-side "today", tests across boundaries |
| Fabricated or wrong claims about personal data | Phase 3 onward | Reference-not-transcribe blocks, computed numbers, evaluations |
| Duplicate or lost actions | Phases 3, 4, 8 | Persisted steps, idempotency keys |
| Context growth, cost and latency | Phase 3 onward | Push small, pull the rest; caching; usage recorded per run |
| Notification fatigue | Phase 6 | Delivery policy with hard limits |
| Prompt injection through external content | Phase 7 | Untrusted-content rule, approvals, no secrets in context |
| Scope growth | Every phase | Exit criteria; the "not building" list; ADR required for new infrastructure |
| Loss of project context between sessions | Every session | The session protocol in `docs/README.md` |
