# 01 — Product requirements

> **Status:** Written in Phase 0. Requirements are targets; the "Phase" column says when each is built. Nothing is implemented yet. **Last updated:** 2026-12-21

Phase numbers follow the proposed order in `14-DEVELOPMENT-ROADMAP.md` (Assistant = 3, Planning = 4, Memory = 5).

## 1. Scope

ORBIT serves a single person managing their own life. Every record belongs to exactly one user. The system supports many users from the start, each fully isolated.

## 2. The MVP

The MVP is the **daily loop**, complete at the end of Phase 4:

1. The user keeps goals, projects, tasks and events in ORBIT.
2. Each morning ORBIT proposes a realistic plan for the day, built from those records.
3. The user accepts or edits it, then works through an interactive checklist.
4. The user can ask the assistant questions about their data and tell it to make changes, and it does so through validated operations.
5. Unfinished work carries over honestly; nothing is invented.

Everything after Phase 4 (memory, proactive notifications, external integrations, multi-step workflows, production hardening) extends this loop.

## 3. Functional requirements

### 3.1 Identity and settings — Phase 1

| ID | Requirement |
|---|---|
| ID-1 | Sign up, sign in and sign out with email and password. |
| ID-2 | Sessions are server-side and revocable; the user can see and end active sessions. |
| ID-3 | Profile: display name and IANA timezone (captured at onboarding, editable). |
| ID-4 | Settings: theme, week start, working hours per weekday, daily check-in time, quiet hours. |
| ID-5 | Every request is authorised on the server against the session's user. |

### 3.2 Workspace — Phase 2

| ID | Requirement |
|---|---|
| WS-1 | Goals with title, description, area, status, optional target date. |
| WS-2 | Projects, optionally linked to a goal, with status and dates. |
| WS-3 | Milestones inside projects, ordered, with optional due date. |
| WS-4 | Tasks with status, priority, due date, scheduled ("do") date, duration estimate, optional project and milestone. |
| WS-5 | Calendar events stored internally (title, start, end, all-day, location). |
| WS-6 | Deferring a task changes its scheduled date and is counted, so repeated postponement is visible. |
| WS-7 | Completing a task updates milestone and project progress, which are computed from records. |
| WS-8 | Every change is recorded in an activity history the user can read. |
| WS-9 | Soft delete with undo for goals, projects, tasks and events. |

### 3.3 Dashboard and checklist — Phases 1, 2, 4

| ID | Requirement | Phase |
|---|---|---|
| DB-1 | Greeting by local time, date, and honest empty states. | 1 |
| DB-2 | Today's schedule, checklist, due and overdue tasks. | 2 |
| DB-3 | Checklist items can be completed, edited, reordered, added, rescheduled and deferred. | 2 |
| DB-4 | Active goals with progress and last-activity date. | 2 |
| DB-5 | Each suggested item can show why it was suggested. | 2 (rule), 4 (AI) |
| DB-6 | The dashboard shows at most a handful of alerts; the rest live in the notification centre. | 6 |

### 3.4 Assistant — Phase 3

| ID | Requirement |
|---|---|
| AS-1 | A conversational interface available on every screen, not a separate chatbot page. |
| AS-2 | Conversations persist across sessions. |
| AS-3 | The assistant reads the user's records through tools before making claims about them. |
| AS-4 | The assistant creates and changes records only through validated backend operations. |
| AS-5 | Responses can contain structured UI (task lists, plans, confirmations) rendered from real records. |
| AS-6 | Consequential actions pause for the user's approval. |
| AS-7 | After acting, the assistant shows what changed and offers undo where possible. |
| AS-8 | When information is missing, the assistant says so; when ambiguity changes the action, it asks. |
| AS-9 | Every run is logged: context used, tools called, inputs, outputs, token usage. |

### 3.5 Daily planning — Phase 4

| ID | Requirement |
|---|---|
| PL-1 | "Plan my day" on demand produces a proposed plan with checklist items and optional time blocks. |
| PL-2 | The plan respects working hours, existing events and a configurable amount of slack. |
| PL-3 | Candidate tasks, capacity and conflicts are computed by deterministic code. |
| PL-4 | The plan is a proposal; the user accepts, edits or rejects it. Nothing changes until acceptance. |
| PL-5 | At the configured check-in time ORBIT prepares the day's draft in the background. |
| PL-6 | The check-in asks about missing information only when it changes the plan. |
| PL-7 | Unknown durations are shown as assumptions. |
| PL-8 | Schedule conflicts between events are detected and shown. |

### 3.6 Memory — Phase 5

| ID | Requirement |
|---|---|
| ME-1 | ORBIT extracts durable facts and preferences from conversations, with source and confidence. |
| ME-2 | Memories have a category: semantic, episodic, procedural or goal-oriented. |
| ME-3 | Inferred memories are marked as inferred and weigh less than what the user stated. |
| ME-4 | Contradictions are never overwritten silently; the old memory is kept as superseded or the conflict is shown to the user. |
| ME-5 | The user can view, edit, confirm and delete every memory and see where it came from. |
| ME-6 | Relevant memories are retrieved into the assistant's context within a token budget. |

### 3.7 Proactive intelligence — Phase 6

| ID | Requirement |
|---|---|
| PR-1 | In-app notifications for approaching deadlines, upcoming events, conflicts, repeatedly deferred tasks and neglected goals. |
| PR-2 | Quiet hours, per-type preferences, priorities, deduplication, cooldowns, snooze, dismiss and history. |
| PR-3 | Straightforward reminders are produced by rules; contextual observations may use AI and pass through the same limits. |
| PR-4 | Weekly summary of what was planned and what was completed. |

### 3.8 Integrations — Phase 7

| ID | Requirement |
|---|---|
| IN-1 | Connect and disconnect external accounts with scoped OAuth; credentials encrypted at rest. |
| IN-2 | Google Calendar events appear in ORBIT's schedule. |
| IN-3 | Gmail and GitHub are available to the assistant as approved tools. |
| IN-4 | ORBIT exposes its own approved operations through an internal MCP server. |
| IN-5 | External actions (sending, deleting, modifying outside ORBIT) always require approval by default. |

### 3.9 Data rights — Phase 9 (design from Phase 1)

| ID | Requirement |
|---|---|
| DR-1 | Export all of a user's data in a documented format. |
| DR-2 | Delete an account and all its data. |

## 4. Non-functional requirements

| Area | Target |
|---|---|
| Correctness | No claim about personal data without a retrieved record. Dates, sums and permissions are computed by code. |
| Isolation | No request can read or write another user's rows; proven by automated tests for every resource. |
| Responsiveness | Workspace interactions feel instant (optimistic updates); the assistant starts streaming quickly and shows progress while tools run. |
| Recoverability | A crashed or restarted server does not lose or duplicate an assistant action. |
| Cost | Token usage is recorded per run from the first AI phase; budgets per user are enforced before public use. |
| Accessibility | Keyboard-operable, visible focus, reduced-motion respected, contrast meets WCAG AA. |
| Portability | The application runs locally from documented commands and in containers. |

## 5. Explicitly not being built (for now)

| Not building | Why | Revisit |
|---|---|---|
| Teams, sharing, collaboration | ORBIT is personal; this would change the data model. | After MVP, if ever |
| Native mobile apps | Responsive web first. | After Phase 9 |
| Browser push, email and SMS notifications | In-app first; other channels need explicit permission and an email provider. | Late Phase 6 or later |
| Email verification and password-reset emails | Needs an email provider; in development, links are logged. | Phase 9 |
| Recurring tasks and routines | Recurrence rules add real complexity; not needed for the daily loop. | Phase 4 review |
| Time tracking | "Time allocation" charts need data we do not collect; we show planned time only. | If users ask |
| Knowledge graph | The relational model already links goals, projects and tasks. Add only if evaluations show retrieval failures it would fix. | Phase 8 |
| Multiple autonomous agents | One orchestrator with tool groups until a real separation problem appears. | Phase 8 |
| Temporal (workflow engine) | Postgres-backed run state plus a job queue covers the requirements. | Phase 8 |
| Purchases and payments by the assistant | High risk, no MVP need. | Not planned |
| Billing and subscriptions | SaaS concern. | After Phase 9 |

## 6. Assumptions

1. The first user is the author, on a single machine, with a personal Anthropic API account available from Phase 3.
2. English-only interface.
3. One timezone per user at a time; travel is handled by changing the setting.
4. A task belongs to at most one project; a project to at most one goal.
5. Calendar data is internal until Phase 7.
6. The preferred stack in the brief is adopted (see `03-SYSTEM-ARCHITECTURE.md`), with infrastructure introduced only when a phase needs it.

## 7. Requirements challenged in Phase 0

These are places where the original brief was adjusted, with the reasoning. Each is a recommendation for review.

1. **Assistant before memory, planning before memory.** Memory extraction needs real conversations to extract from, and most of the assistant's context is structured records fetched by SQL. See ADR-007.
2. **"Initiate a check-in each morning"** can only mean "prepare the plan and show it when the app is opened" until a push or email channel exists. The requirement is kept; the limitation is stated.
3. **Progress charts** are limited to what the data supports: planned versus completed, milestone completion, deferrals, last activity. Charts that imply life progress or time spent are not built.
4. **Redis, BullMQ, pgvector and Docker** are in the target stack but are not installed until the first phase that uses them. See ADR-008.
5. **Bulk rescheduling by the assistant** ("move my unfinished tasks to appropriate days") is delivered as a proposal the user accepts, because it changes many records at once.

## 8. Open questions for the product owner

See `progress/STATUS.md` → "Decisions waiting for review".
